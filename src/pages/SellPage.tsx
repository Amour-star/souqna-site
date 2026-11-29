import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useLocation, useNavigate, useParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useSeo} from '@/hooks/useSeo';
import {useAuth} from '@/lib/auth/AuthContext';
import {useAllSubCategories, useCategories, useSubCategories} from '@/hooks/useCategories';
import {useToast} from '@/components/ui/ToastProvider';
import {
  createProduct,
  deleteProductImage,
  fetchProduct,
  updateProduct,
  type ProductInput,
} from '@/lib/api/products';
import {errorMessage} from '@/lib/api/errorMessages';
import {classifySaveError, type SaveFailure} from '@/lib/api/saveError';
import {
  SUPPORTED_CURRENCIES,
  formatPrice,
  listingPath,
  mediaUrl,
  parseCustomFields,
} from '@/lib/format';
import {CONDITION, FEATURES} from '@/lib/config';
import {fieldOptions} from '@/lib/fieldOptions';
import {MAX_IMAGES, prepareImageForUpload, validateImageFile} from '@/lib/images';
import {
  Button,
  Field,
  Input,
  LoadingState,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import {PasswordInput} from '@/components/ui/PasswordInput';
import {ImportCallout} from '@/components/ImportCallout';
import {LocationPicker} from '@/components/location/LocationPicker';
import {CategoryTabs} from '@/components/category/CategoryTabs';
import {
  STEP,
  stepAfter,
  visibleStep,
  isValid,
  validateListing,
  validateListingStep,
  type ListingErrors,
  type ListingFormValues,
} from '@/lib/listingForm';
import {localizedField} from '@/lib/i18n';
import {haptics} from '@/lib/haptics';
import {
  predictCategories,
  predictSubCategoryWithinCategory,
  type CategoryPrediction,
} from '@/lib/categoryPredictor';
import type {CategoryField} from '@/types';
import './sell.css';

const DRAFT_KEY = 'souqna.sellDraft';

interface DraftImage {
  id: string;
  file?: File;
  previewUrl: string;
  /** Set for images already stored on the listing (edit mode). */
  remoteId?: string;
}

type SellForm = ListingFormValues;

const EMPTY_FORM: SellForm = {
  categoryID: '',
  subCategoryID: '',
  name: '',
  description: '',
  price: '',
  currency: 'USD',
  condition: '',
  negotiable: false,
  contactInfo: '',
  location: '',
  lat: '',
  long: '',
  customFields: {},
};

const STEPS = [
  'sell.stepCategory',
  'sell.stepPhotos',
  'sell.stepDetails',
  'sell.stepAttributes',
  'sell.stepLocation',
  'sell.stepPreview',
];

/**
 * Multi-step listing composer, used for both creating and editing.
 *
 * Everything the user types is mirrored into localStorage between steps, so a
 * refresh, an accidental back navigation or a dropped connection never loses
 * the listing. Images are held in memory (files cannot be serialised) and the
 * restore notice says so.
 */
const SellPage = () => {
  const {t, i18n} = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const {listingId} = useParams();
  const queryClient = useQueryClient();
  const {show} = useToast();
  const {user, isSeller, becomeSeller} = useAuth();

  const isEditing = Boolean(listingId);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<SellForm>(EMPTY_FORM);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [errors, setErrors] = useState<ListingErrors>({});
  const [saveFailure, setSaveFailure] = useState<SaveFailure | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [sellerPassword, setSellerPassword] = useState('');
  const [sellerType, setSellerType] = useState<1 | 2>(1);
  const [sellerError, setSellerError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [userManualCategory, setUserManualCategory] = useState(isEditing);
  const [userManualSubCategory, setUserManualSubCategory] = useState(isEditing);
  const [autoPredicted, setAutoPredicted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {categories, isLoading: categoriesLoading} = useCategories();
  const {byCategoryId, isLoading: allSubsLoading} = useAllSubCategories();
  const {
    subCategories: fetchedSubCategories,
    isLoading: subCategoriesQueryLoading,
    isError: subCategoriesQueryError,
    refetch: refetchSubCategories,
  } = useSubCategories(form.categoryID || null);

  const subCategories = useMemo(() => {
    if (!form.categoryID) return [];
    if (fetchedSubCategories.length > 0) return fetchedSubCategories;
    return byCategoryId[String(form.categoryID)] ?? [];
  }, [form.categoryID, fetchedSubCategories, byCategoryId]);

  const predictionSubMap = useMemo(() => {
    if (!form.categoryID || subCategories.length === 0) return byCategoryId;
    return {...byCategoryId, [String(form.categoryID)]: subCategories};
  }, [byCategoryId, form.categoryID, subCategories]);

  const subCategoriesLoading =
    Boolean(form.categoryID) &&
    subCategories.length === 0 &&
    (subCategoriesQueryLoading || allSubsLoading);

  const subCategoriesError =
    Boolean(form.categoryID) && subCategories.length === 0 && subCategoriesQueryError;

  const predictions = useMemo(
    () =>
      predictCategories(
        {
          title: form.name,
          description: form.description,
          preferredCategoryId: userManualCategory ? form.categoryID : undefined,
          limit: 3,
        },
        categories,
        predictionSubMap,
      ),
    [
      form.name,
      form.description,
      form.categoryID,
      userManualCategory,
      categories,
      predictionSubMap,
    ],
  );

  const topPrediction = predictions[0] ?? null;

  const categoryFields: CategoryField[] = useMemo(() => {
    const category = categories.find(entry => String(entry.id) === String(form.categoryID));
    return Array.isArray(category?.fields) ? category!.fields! : [];
  }, [categories, form.categoryID]);

  // The attributes step only exists when the category defines attributes.
  const hasAttributes = categoryFields.length > 0;
  const activeSteps = useMemo(
    () =>
      STEPS.map((key, index) => ({key, index})).filter(
        entry => entry.index !== STEP.ATTRIBUTES || hasAttributes,
      ),
    [hasAttributes],
  );
  const position = Math.max(
    0,
    activeSteps.findIndex(entry => entry.index === step),
  );
  const goToStep = (direction: 1 | -1) => setStep(stepAfter(step, direction, hasAttributes));

  // A stale draft (or a category change) can leave us on the attributes step of a category without
  // attributes: move to the next visible step instead of rendering an empty one.
  useEffect(() => {
    if (categories.length === 0) return;   // categories still loading: attributes are not known yet
    const visible = visibleStep(step, hasAttributes);
    if (visible !== step) setStep(visible);
  }, [categories.length, hasAttributes, step]);

  useSeo({
    title: isEditing ? t('sell.editListing') : t('sell.title'),
    canonicalPath: '/sell',
    noIndex: true,
  });

  const existing = useQuery({
    queryKey: ['product', listingId],
    queryFn: () => fetchProduct(listingId as string),
    enabled: isEditing,
  });

  // Prefill when editing.
  useEffect(() => {
    const product = existing.data;
    if (!product) return;

    setForm({
      categoryID: product.categoryID ?? '',
      subCategoryID: product.subCategoryID ?? '',
      name: product.name ?? '',
      description: product.description ?? '',
      price: String(product.price ?? ''),
      currency: product.currency ?? 'USD',
      condition: product.condition ? String(product.condition) : '',
      negotiable: Boolean(product.negotiable),
      contactInfo: product.contactInfo ?? '',
      location: product.location ?? '',
      lat: product.lat ? String(product.lat) : '',
      long: product.long ? String(product.long) : '',
      cityId: product.city_id ?? undefined,
      customFields: parseCustomFields(product.custom_fields).reduce<Record<string, string>>(
        (accumulator, field) => {
          accumulator[field.name] = field.value;
          return accumulator;
        },
        {},
      ),
    });

    setImages(
      (product.images ?? []).map(image => ({
        id: image.id,
        remoteId: image.id,
        previewUrl: mediaUrl(image.path) ?? '',
      })),
    );
  }, [existing.data]);

  // Restore an unfinished draft (create mode only).
  useEffect(() => {
    if (isEditing) return;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {form?: SellForm; step?: number};
      if (parsed?.form && parsed.form.name?.trim()) {
        setForm({...EMPTY_FORM, ...parsed.form});
        setStep(Math.min(parsed.step ?? 0, STEPS.length - 1));
        setDraftRestored(true);
      }
    } catch {
      /* corrupted draft — start clean */
    }
  }, [isEditing]);

  // Persist the draft as the user works.
  useEffect(() => {
    if (isEditing || publishedId) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({form, step}));
    } catch {
      /* storage unavailable */
    }
  }, [form, step, isEditing, publishedId]);

  // Default the contact number to the account's phone.
  useEffect(() => {
    if (!form.contactInfo && user?.phone) {
      setForm(current => ({...current, contactInfo: user.phone as string}));
    }
  }, [user?.phone, form.contactInfo]);

  useEffect(
    () => () => {
      images.forEach(image => {
        if (image.file) URL.revokeObjectURL(image.previewUrl);
      });
    },
    // Revoke object URLs only when leaving the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const update = useCallback(<K extends keyof SellForm>(key: K, value: SellForm[K]) => {
    setForm(current => ({...current, [key]: value}));
    setSaveFailure(null);
    setErrors(current => {
      if (!current[key as string]) return current;
      const next = {...current};
      delete next[key as string];
      return next;
    });
  }, []);

  const applyPrediction = useCallback(
    (prediction: CategoryPrediction, manualSelection: boolean) => {
      const nextCatId = String(prediction.category.id);
      const nextSubId = prediction.subCategory ? String(prediction.subCategory.id) : '';
      setForm(current => {
        const categoryChanged = String(current.categoryID) !== nextCatId;
        if (!categoryChanged && String(current.subCategoryID) === nextSubId) {
          return current;
        }
        return {
          ...current,
          categoryID: nextCatId,
          subCategoryID: nextSubId,
          customFields: categoryChanged ? {} : current.customFields,
        };
      });
      setSaveFailure(null);
      setErrors(current => {
        if (!current.categoryID && !current.subCategoryID) return current;
        const next = {...current};
        delete next.categoryID;
        delete next.subCategoryID;
        return next;
      });
      if (manualSelection) {
        haptics.selection();
        setUserManualCategory(true);
        setUserManualSubCategory(Boolean(nextSubId));
        setAutoPredicted(false);
      } else {
        setAutoPredicted(true);
      }
    },
    [],
  );

  // Auto-predict category & subcategory from the offer title on Step 1 when the
  // user hasn't manually locked their own choice yet.
  useEffect(() => {
    if (isEditing || step !== STEP.CATEGORY || !topPrediction) return;
    if (topPrediction.confidence === 'low') return;

    if (!userManualCategory) {
      applyPrediction(topPrediction, false);
      return;
    }

    if (
      form.categoryID &&
      !form.subCategoryID &&
      !userManualSubCategory &&
      String(topPrediction.category.id) === String(form.categoryID) &&
      topPrediction.subCategory
    ) {
      applyPrediction(topPrediction, false);
    }
  }, [
    isEditing,
    step,
    topPrediction,
    userManualCategory,
    userManualSubCategory,
    form.categoryID,
    form.subCategoryID,
    applyPrediction,
  ]);

  // If a chosen category has only one active subcategory (e.g. Spare Parts),
  // pre-select it automatically so the user doesn't have to make a trivial tap.
  useEffect(() => {
    if (form.categoryID && !form.subCategoryID && subCategories.length === 1) {
      update('subCategoryID', String(subCategories[0].id));
    }
  }, [form.categoryID, form.subCategoryID, subCategories, update]);

  const addFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList?.length) return;
      const room = MAX_IMAGES - images.length;
      if (room <= 0) {
        show(t('sell.photosHint', {max: MAX_IMAGES}), 'error');
        return;
      }

      const accepted: DraftImage[] = [];
      for (const file of Array.from(fileList).slice(0, room)) {
        const invalid = validateImageFile(file);
        if (invalid) {
          show(`${file.name}: ${t('common.errorBody')}`, 'error');
          continue;
        }
        const prepared = await prepareImageForUpload(file);
        accepted.push({
          id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          file: prepared,
          previewUrl: URL.createObjectURL(prepared),
        });
      }

      if (accepted.length) setImages(current => [...current, ...accepted]);
    },
    [images.length, show, t],
  );

  const removeImage = async (image: DraftImage) => {
    if (image.remoteId && isEditing) {
      try {
        await deleteProductImage(image.remoteId);
      } catch (error) {
        show(errorMessage(error), 'error');
        return;
      }
    }
    if (image.file) URL.revokeObjectURL(image.previewUrl);
    setImages(current => current.filter(entry => entry.id !== image.id));
  };

  const moveImage = (index: number, delta: number) => {
    setImages(current => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  /** Translates a field error into the active language for display. */
  const errorText = (field: string): string | undefined => {
    const error = errors[field];
    return error ? t(error.key, error.values) : undefined;
  };

  const validationContext = () => ({
    form,
    imageCount: images.length,
    hasSubCategories: subCategories.length > 0,
    subCategoriesLoading,
    categoryFields,
    fieldLabel: (field: CategoryField) =>
      (i18n.language === 'ar' && field.ar_label ? field.ar_label : field.label) ||
      field.name,
  });

  const validateStep = (index: number): boolean => {
    const next = validateListingStep(index, validationContext());
    setErrors(next);
    return isValid(next);
  };

  const buildInput = (): ProductInput => ({
    name: form.name.trim(),
    description: form.description.trim(),
    price: String(Math.round(Number(form.price) || 0)),
    currency: form.currency,
    categoryID: form.categoryID,
    subCategoryID: form.subCategoryID,
    contactInfo: form.contactInfo.trim(),
    location: form.location.trim(),
    lat: form.lat,
    long: form.long,
    cityId: form.cityId,
    condition: form.condition ? Number(form.condition) : null,
    negotiable: form.negotiable,
    customFields: categoryFields
      .map(field => ({
        name: field.name,
        // Same `{name, value}` shape the mobile app sends; the backend derives the Arabic fields.
        value: form.customFields[field.name] ?? '',
      }))
      .filter(entry => entry.value !== ''),
    images: images.filter(image => image.file).map(image => image.file as File),
  });

  const mutation = useMutation({
    mutationFn: async () => {
      setSaveFailure(null);
      const input = buildInput();
      return isEditing
        ? updateProduct(listingId as string, input)
        : createProduct(input);
    },
    onSuccess: product => {
      haptics.offerSubmitted();
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* storage unavailable */
      }
      void queryClient.invalidateQueries({queryKey: ['products']});
      void queryClient.invalidateQueries({queryKey: ['my-products']});

      if (isEditing) {
        void queryClient.invalidateQueries({queryKey: ['product', listingId]});
        show(t('profile.saved'), 'success');
        navigate('/profile/listings');
        return;
      }

      setPublishedId(product?.id ?? null);
    },
    onError: error => {
      haptics.error();
      const failure = classifySaveError(error);
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.error('[sell] save failed', failure, error);
      }

      if (failure.kind === 'validation') {
        // Map the server's field errors onto the form and jump to the first one.
        const next: ListingErrors = {};
        failure.fields.forEach(({field, message}) => {
          const label = t(`field.${field}`, {defaultValue: t('field.generic')});
          next[field] = /required/i.test(message)
            ? {key: 'error.fieldRequired', values: {field: label}}
            : {key: 'error.fieldInvalid', values: {field: label}};
        });
        setErrors(next);
        if (failure.step !== null) setStep(failure.step);
      }

      if (failure.kind === 'unauthenticated') {
        // The client already tried a token refresh; the session is gone.
        show(t('error.sessionExpired'), 'error');
        navigate('/login', {state: {from: location.pathname}});
        return;
      }

      setSaveMessage(errorMessage(error));
      setSaveFailure(failure);
    },
  });

  const confirmSellerSwitch = async () => {
    setSwitching(true);
    setSellerError(null);
    try {
      await becomeSeller({password: sellerPassword || undefined, sellerType});
      setSellerModalOpen(false);
      setSellerPassword('');
    } catch (error) {
      setSellerError(errorMessage(error));
    } finally {
      setSwitching(false);
    }
  };

  // ---- Seller gate -------------------------------------------------------
  if (!isSeller) {
    return (
      <div className="container page">
        <div className="card card--pad sell-gate">
          <h1>{t('sell.becomeSellerTitle')}</h1>
          <p className="muted">{t('sell.becomeSellerBody')}</p>
          <Button variant="primary" size="lg" onClick={() => setSellerModalOpen(true)}>
            {t('sell.becomeSellerConfirm')}
          </Button>
        </div>

        <Modal
          open={sellerModalOpen}
          onClose={() => setSellerModalOpen(false)}
          title={t('sell.becomeSellerTitle')}
          actions={
            <>
              <Button variant="ghost" onClick={() => setSellerModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button variant="primary" loading={switching} onClick={confirmSellerSwitch}>
                {t('sell.becomeSellerConfirm')}
              </Button>
            </>
          }>
          <div className="stack">
            {sellerError ? (
              <p className="auth-alert" role="alert">
                {sellerError}
              </p>
            ) : null}

            <Field label={t('sell.sellerTypeLabel')} htmlFor="seller-type">
              <Select
                id="seller-type"
                value={sellerType}
                onChange={event => setSellerType(Number(event.target.value) as 1 | 2)}>
                <option value={1}>{t('sell.sellerTypePrivate')}</option>
                <option value={2}>{t('sell.sellerTypeBusiness')}</option>
              </Select>
            </Field>

            {user?.provider === 'email' || !user?.provider ? (
              <Field
                label={t('sell.becomeSellerPassword')}
                htmlFor="seller-password"
                required>
                <PasswordInput
                  id="seller-password"
                  autoComplete="current-password"
                  value={sellerPassword}
                  onChange={event => setSellerPassword(event.target.value)}
                />
              </Field>
            ) : null}
          </div>
        </Modal>
      </div>
    );
  }

  if (isEditing && existing.isLoading) return <LoadingState />;

  // ---- Success screen ----------------------------------------------------
  if (publishedId) {
    return (
      <div className="container page">
        <div className="card card--pad sell-success">
          <span className="sell-success__icon" aria-hidden="true">
            🎉
          </span>
          <h1>{t('sell.successTitle')}</h1>
          <p className="muted">{t('sell.successBody')}</p>
          <div className="row-wrap" style={{justifyContent: 'center'}}>
            <Link
              className="btn btn--primary"
              to={listingPath({id: publishedId, name: form.name, location: form.location})}>
              {t('sell.viewListing')}
            </Link>
            <Link className="btn btn--secondary" to={`/sell/${publishedId}`}>
              {t('sell.editListing')}
            </Link>
            <Button
              variant="ghost"
              onClick={() => {
                setPublishedId(null);
                setForm(EMPTY_FORM);
                setImages([]);
                setStep(0);
                setUserManualCategory(false);
                setUserManualSubCategory(false);
                setAutoPredicted(false);
              }}>
              {t('sell.postAnother')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isLastStep = step === STEP.PREVIEW;

  return (
    <div className="container page sell-page">
      <h1>{isEditing ? t('sell.editListing') : t('sell.title')}</h1>

      {isEditing || !FEATURES.doushehImport ? null : <ImportCallout />}

      <ol className="sell-steps" aria-label={t('sell.step', {current: position + 1, total: activeSteps.length})}>
        {activeSteps.map(({key, index: stepIndex}, displayIndex) => (
          <li
            key={key}
            className={`sell-steps__item${stepIndex === step ? ' sell-steps__item--active' : ''}${
              displayIndex < position ? ' sell-steps__item--done' : ''
            }`}
            aria-current={stepIndex === step ? 'step' : undefined}>
            <span className="sell-steps__index">{displayIndex + 1}</span>
            <span className="sell-steps__label">{t(key)}</span>
          </li>
        ))}
      </ol>

      {draftRestored && !isEditing ? (
        <div className="sell-draft-notice">
          <span>{t('sell.draftRestored')}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setForm(EMPTY_FORM);
              setImages([]);
              setStep(0);
              setDraftRestored(false);
              setUserManualCategory(false);
              setUserManualSubCategory(false);
              setAutoPredicted(false);
              try {
                window.localStorage.removeItem(DRAFT_KEY);
              } catch {
                /* storage unavailable */
              }
            }}>
            {t('sell.discardDraft')}
          </Button>
        </div>
      ) : null}

      <div className="card card--pad sell-panel">
        {/* Step 1 — category */}
        {step === 0 ? (
          <div className="stack">
            <div className="sell-predictor">
              <Field
                label={t('sell.predictLabel')}
                htmlFor="sell-quick-title"
                hint={t('sell.predictHint')}>
                <Input
                  id="sell-quick-title"
                  value={form.name}
                  maxLength={255}
                  placeholder={t('sell.predictPlaceholder')}
                  onChange={event => update('name', event.target.value)}
                />
              </Field>

              {predictions.length > 0 ? (
                <div className="sell-prediction-card" role="status" aria-live="polite">
                  {(() => {
                    const top = predictions[0];
                    const topCatName = localizedField(top.category, 'name', i18n.language);
                    const topSubName = top.subCategory
                      ? localizedField(top.subCategory, 'name', i18n.language)
                      : '';
                    const topIsSelected =
                      String(form.categoryID) === String(top.category.id) &&
                      String(form.subCategoryID) === String(top.subCategory?.id ?? '');
                    const alternatives = predictions.slice(1);

                    return (
                      <>
                        <div className="sell-prediction-card__row">
                          <div className="sell-prediction-card__summary">
                            <span className="badge badge--brand">
                              {topIsSelected && autoPredicted
                                ? `✨ ${t('sell.predictAutoApplied')}`
                                : `✨ ${t('sell.predictSuggested')}`}
                            </span>
                            <strong className="sell-prediction-card__path">
                              {topCatName}
                              {topSubName ? ` › ${topSubName}` : ''}
                            </strong>
                          </div>

                          {!topIsSelected ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => applyPrediction(top, true)}>
                              {t('sell.predictApply')}
                            </Button>
                          ) : null}
                        </div>

                        {topIsSelected && autoPredicted ? (
                          <p className="sell-prediction-card__hint">
                            {t('sell.predictChangeHint')}
                          </p>
                        ) : null}

                        {alternatives.length > 0 ? (
                          <div className="sell-prediction-card__alts">
                            <span className="sell-prediction-card__alts-label">
                              {t('sell.predictAlternatives')}
                            </span>
                            <div className="sell-prediction-card__chips">
                              {alternatives.map(alt => {
                                const altCatId = String(alt.category.id);
                                const altSubId = alt.subCategory ? String(alt.subCategory.id) : '';
                                const isCurrent =
                                  String(form.categoryID) === altCatId &&
                                  String(form.subCategoryID) === altSubId;
                                const label = [
                                  localizedField(alt.category, 'name', i18n.language),
                                  alt.subCategory
                                    ? localizedField(alt.subCategory, 'name', i18n.language)
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(' › ');

                                return (
                                  <button
                                    key={`${altCatId}:${altSubId}`}
                                    type="button"
                                    className={`chip${isCurrent ? ' chip--active' : ''}`}
                                    aria-pressed={isCurrent}
                                    onClick={() => applyPrediction(alt, true)}>
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              ) : null}
            </div>

            <p className="field__hint">{t('categories.selectCategoryHint')}</p>

            <CategoryTabs
              categories={categories}
              activeCategoryId={form.categoryID || undefined}
              activeSubCategoryId={form.subCategoryID || undefined}
              subCategories={subCategories}
              isLoading={categoriesLoading}
              subCategoriesLoading={subCategoriesLoading}
              subCategoriesError={subCategoriesError}
              onRetrySubCategories={() => void refetchSubCategories()}
              hideAllSubOption
              hideSubCounts
              allowDeselectSub={false}
              wrapSubcategories
              onSelectCategory={nextId => {
                haptics.selection();
                const chosenId = nextId ?? '';
                setUserManualCategory(true);
                setUserManualSubCategory(false);
                update('categoryID', chosenId);
                update('customFields', {});

                // Predict best-fitting subcategory within the newly picked category if title/description exist.
                const nextCategory = categories.find(entry => String(entry.id) === chosenId);
                const nextSubs = chosenId ? byCategoryId[chosenId] ?? [] : [];
                const subPreds =
                  form.name.trim() || form.description.trim()
                    ? predictSubCategoryWithinCategory(
                        {title: form.name, description: form.description, limit: 1},
                        nextCategory,
                        nextSubs,
                      )
                    : [];

                if (subPreds[0]?.subCategory && subPreds[0].confidence !== 'low') {
                  update('subCategoryID', String(subPreds[0].subCategory.id));
                  setAutoPredicted(true);
                } else if (nextSubs.length === 1) {
                  update('subCategoryID', String(nextSubs[0].id));
                  setAutoPredicted(false);
                } else {
                  update('subCategoryID', '');
                  setAutoPredicted(false);
                }
              }}
              onSelectSubCategory={nextSubId => {
                haptics.selection();
                setUserManualCategory(true);
                setUserManualSubCategory(true);
                setAutoPredicted(false);
                update('subCategoryID', nextSubId ?? '');
              }}
            />

            {errorText('categoryID') ? (
              <span className="field__error" role="alert">
                {errorText('categoryID')}
              </span>
            ) : null}

            {errorText('subCategoryID') ? (
              <span className="field__error" role="alert">
                {errorText('subCategoryID')}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Step 2 — photos */}
        {step === 1 ? (
          <div className="stack">
            <p className="field__hint">{t('sell.photosHint', {max: MAX_IMAGES})}</p>

            <button
              type="button"
              className="dropzone"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();
                void addFiles(event.dataTransfer.files);
              }}>
              <span aria-hidden="true">📷</span>
              <span>{t('sell.dropzone')}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={event => {
                void addFiles(event.target.files);
                event.target.value = '';
              }}
            />

            {errors.images ? (
              <span className="field__error" role="alert">
                {errorText('images')}
              </span>
            ) : null}

            {images.length ? (
              <ul className="photo-grid">
                {images.map((image, index) => (
                  <li key={image.id} className="photo-grid__item">
                    <img src={image.previewUrl} alt="" loading="lazy" />
                    {index === 0 ? (
                      <span className="photo-grid__cover">{t('sell.coverPhoto')}</span>
                    ) : null}
                    <div className="photo-grid__actions">
                      <button
                        type="button"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        aria-label={t('sell.movePhotoLeft')}>
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        aria-label={t('sell.movePhotoRight')}>
                        ▶
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeImage(image)}
                        aria-label={t('sell.removePhoto')}>
                        ✕
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {/* Step 3 — basics */}
        {step === 2 ? (
          <div className="stack">
            <Field label={t('sell.titleLabel')} htmlFor="sell-name" error={errorText('name')} required>
              <Input
                id="sell-name"
                value={form.name}
                maxLength={255}
                placeholder={t('sell.titlePlaceholder')}
                aria-invalid={Boolean(errors.name)}
                onChange={event => update('name', event.target.value)}
              />
            </Field>

            <Field
              label={t('sell.descriptionLabel')}
              htmlFor="sell-description"
              error={errorText('description')}
              required>
              <Textarea
                id="sell-description"
                value={form.description}
                placeholder={t('sell.descriptionPlaceholder')}
                aria-invalid={Boolean(errors.description)}
                onChange={event => update('description', event.target.value)}
              />
            </Field>

            {topPrediction?.subCategory &&
            topPrediction.confidence === 'high' &&
            (String(topPrediction.category.id) !== String(form.categoryID) ||
              String(topPrediction.subCategory.id) !== String(form.subCategoryID)) ? (
              <div className="sell-prediction-inline" role="status">
                <div className="sell-prediction-inline__copy">
                  <span className="small muted">{t('sell.predictDetailsHint')}</span>
                  <strong>
                    {localizedField(topPrediction.category, 'name', i18n.language)} ›{' '}
                    {localizedField(topPrediction.subCategory, 'name', i18n.language)}
                  </strong>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => applyPrediction(topPrediction, true)}>
                  {t('sell.predictSwitch')}
                </Button>
              </div>
            ) : null}

            <div className="sell-row">
              <Field label={t('sell.priceLabel')} htmlFor="sell-price" error={errorText('price')} required>
                <Input
                  id="sell-price"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={form.price}
                  aria-invalid={Boolean(errors.price)}
                  onChange={event => update('price', event.target.value)}
                />
              </Field>

              <Field label={t('sell.currencyLabel')} htmlFor="sell-currency">
                <Select
                  id="sell-currency"
                  value={form.currency}
                  onChange={event => update('currency', event.target.value)}>
                  {SUPPORTED_CURRENCIES.map(currency => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label={t('sell.conditionLabel')} htmlFor="sell-condition" optional>
              <Select
                id="sell-condition"
                value={form.condition}
                onChange={event => update('condition', event.target.value)}>
                <option value="">—</option>
                <option value={CONDITION.NEW}>{t('listing.new')}</option>
                <option value={CONDITION.USED}>{t('listing.used')}</option>
              </Select>
            </Field>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={form.negotiable}
                onChange={event => update('negotiable', event.target.checked)}
              />
              {t('sell.negotiableLabel')}
            </label>

            <Field label={t('sell.contactLabel')} htmlFor="sell-contact" optional>
              <Input
                id="sell-contact"
                type="tel"
                inputMode="tel"
                value={form.contactInfo}
                onChange={event => update('contactInfo', event.target.value)}
              />
            </Field>
          </div>
        ) : null}

        {/* Step 4 — category attributes */}
        {step === 3 ? (
          <div className="stack">
            {categoryFields.length ? (
              categoryFields.map(field => {
                const label =
                  i18n.language === 'ar' && field.ar_label ? field.ar_label : field.label;
                const options = fieldOptions(field, i18n.language);
                const value = form.customFields[field.name] ?? '';
                const error = errorText(`custom.${field.name}`);
                const id = `custom-${field.name}`;

                const setValue = (next: string) =>
                  setForm(current => ({
                    ...current,
                    customFields: {...current.customFields, [field.name]: next},
                  }));

                return (
                  <Field
                    key={field.id}
                    label={label}
                    htmlFor={id}
                    error={error}
                    required={Boolean(field.required)}>
                    {field.type === 'select' || field.type === 'radio' ? (
                      <Select id={id} value={value} onChange={event => setValue(event.target.value)}>
                        <option value="">—</option>
                        {options.map(option => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                        {/* A value saved earlier that is no longer in the list stays selectable. */}
                        {value && !options.some(option => option.value === value) ? (
                          <option value={value}>{value}</option>
                        ) : null}
                      </Select>
                    ) : field.type === 'textarea' ? (
                      <Textarea
                        id={id}
                        value={value}
                        onChange={event => setValue(event.target.value)}
                      />
                    ) : field.type === 'checkbox' ? (
                      <label className="checkbox">
                        <input
                          id={id}
                          type="checkbox"
                          checked={value === '1'}
                          onChange={event => setValue(event.target.checked ? '1' : '')}
                        />
                        {label}
                      </label>
                    ) : (
                      <Input
                        id={id}
                        type={field.type === 'number' ? 'number' : 'text'}
                        value={value}
                        onChange={event => setValue(event.target.value)}
                      />
                    )}
                  </Field>
                );
              })
            ) : (
              <p className="muted">{t('sell.noAttributes')}</p>
            )}
          </div>
        ) : null}

        {/* Step 5 — location */}
        {step === 4 ? (
          <LocationPicker
            idPrefix="sell-location"
            value={{location: form.location, lat: form.lat, long: form.long, cityId: form.cityId}}
            error={errorText('location')}
            onChange={next => setForm(current => ({...current, ...next}))}
          />
        ) : null}

        {/* Step 6 — preview */}
        {step === 5 ? (
          <div className="stack">
            <p className="field__hint">{t('sell.previewHint')}</p>
            <div className="sell-preview">
              {images[0] ? (
                <img className="sell-preview__image" src={images[0].previewUrl} alt="" />
              ) : null}
              <div>
                <h2>{form.name}</h2>
                <p className="listing-detail__price">
                  {formatPrice(form.price, form.currency) ??
                    t('listing.priceOnRequest')}
                </p>
                <p className="muted small">{form.location}</p>
                <p className="listing-detail__description">{form.description}</p>
              </div>
            </div>
          </div>
        ) : null}

        {saveFailure ? (
          <div className="sell-save-error" role="alert">
            <p>
              {saveFailure.kind === 'validation'
                ? t('sell.error.fixFields')
                : saveFailure.kind === 'tooLarge'
                  ? t('sell.error.tooLarge')
                  : saveFailure.kind === 'forbidden'
                    ? t('sell.error.noPermission')
                    : saveFailure.kind === 'server' || saveFailure.kind === 'network'
                      ? t('sell.error.saveRetry')
                      : saveMessage}
            </p>
            {saveFailure.kind === 'server' ||
            saveFailure.kind === 'network' ||
            saveFailure.kind === 'unknown' ? (
              <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                {t('common.retry')}
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="sell-actions">
          <Button
            variant="ghost"
            disabled={step === 0 || mutation.isPending}
            onClick={() => goToStep(-1)}>
            {t('sell.back')}
          </Button>

          {isLastStep ? (
            <Button
              variant="primary"
              size="lg"
              loading={mutation.isPending}
              onClick={() => {
                if (mutation.isPending) return;
                const all = validateListing(validationContext());
                setErrors(all);
                if (!isValid(all)) {
                  haptics.error();
                  show(t('sell.error.fixFields'), 'error');
                  return;
                }
                haptics.light();
                mutation.mutate();
              }}>
              {mutation.isPending
                ? t('sell.publishing')
                : isEditing
                  ? t('sell.saveChanges')
                  : t('sell.publish')}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                if (validateStep(step)) {
                  haptics.light();
                  goToStep(1);
                } else {
                  haptics.error();
                }
              }}>
              {t('sell.next')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SellPage;
