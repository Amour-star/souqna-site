import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {useSeo} from '@/hooks/useSeo';
import {useAllSubCategories, useCategories, useSubCategories} from '@/hooks/useCategories';
import {useAuth} from '@/lib/auth/AuthContext';
import {useToast} from '@/components/ui/ToastProvider';
import {deleteProduct, fetchMyProducts, updateProductStatus} from '@/lib/api/products';
import {errorMessage} from '@/lib/api/errorMessages';
import {bulkReassignProducts} from '@/lib/bulkReassign';
import {FEATURES, PRODUCT_STATUS, SITE_URL, isPublished} from '@/lib/config';
import {
  formatPrice,
  listingPath,
  mediaUrl,
  productSaves,
  productViews,
  relativeTime,
} from '@/lib/format';
import {haptics} from '@/lib/haptics';
import {localizedField} from '@/lib/i18n';
import {
  CARD_EASE,
  cardEntryAnimate,
  cardEntryExit,
  cardEntryInitial,
  cardEntryTransition,
} from '@/lib/motion';
import {CategoryTabs} from '@/components/category/CategoryTabs';
import {MyListingsListSkeleton} from '@/components/listing/PageSkeletons';
import {Badge, Button, EmptyState, ErrorState, Modal, Skeleton} from '@/components/ui';
import type {Category, Product, SubCategory} from '@/types';
import './my-listings.css';

type TabKey = 'active' | 'sold' | 'inactive';

/**
 * Sold and paused only exist once the backend patch is deployed, so without it
 * there is a single list and no tab strip at all.
 */
const TABS: {key: TabKey; labelKey: string; match: (status: number) => boolean}[] = [
  {key: 'active', labelKey: 'myListings.tab.active', match: isPublished},
  {
    key: 'sold',
    labelKey: 'myListings.tab.sold',
    match: status => status === PRODUCT_STATUS.SOLD,
  },
  {
    key: 'inactive',
    labelKey: 'myListings.tab.inactive',
    match: status => status === PRODUCT_STATUS.INACTIVE,
  },
];

/** Seller dashboard: every listing the signed-in user owns, grouped by status. */
const MyListingsPage = () => {
  const {t, i18n} = useTranslation();
  const {isSeller} = useAuth();
  const queryClient = useQueryClient();
  const {show} = useToast();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [tab, setTab] = useState<TabKey>('active');
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  // Bulk-selection state for reassigning categories & subcategories across multiple listings.
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [reassignOpen, setReassignOpen] = useState(false);
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [targetSubCategoryId, setTargetSubCategoryId] = useState('');
  const [reassignError, setReassignError] = useState<string | null>(null);
  const [reassignProgress, setReassignProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const selectAllRef = useRef<HTMLInputElement>(null);

  useSeo({title: t('myListings.title'), canonicalPath: '/profile/listings', noIndex: true});

  const query = useQuery({
    queryKey: ['my-products'],
    queryFn: () => fetchMyProducts(1, 60),
    enabled: isSeller,
  });

  const {categories, isLoading: categoriesLoading} = useCategories();
  const {subCategories: allSubCategories} = useAllSubCategories();
  const {subCategories: targetSubCategories, isLoading: loadingTargetSubs} =
    useSubCategories(targetCategoryId || undefined);

  const categoryById = useMemo(() => {
    const map = new Map<string, Category>();
    for (const category of categories) {
      map.set(String(category.id), category);
    }
    return map;
  }, [categories]);

  const subCategoryById = useMemo(() => {
    const map = new Map<string, SubCategory>();
    for (const sub of allSubCategories) {
      map.set(String(sub.id), sub);
    }
    return map;
  }, [allSubCategories]);

  const grouped = useMemo(() => {
    const products = query.data?.data ?? [];
    return TABS.reduce<Record<TabKey, Product[]>>(
      (accumulator, entry) => {
        accumulator[entry.key] = products.filter(product =>
          entry.match(Number(product.status)),
        );
        return accumulator;
      },
      {active: [], sold: [], inactive: []},
    );
  }, [query.data]);

  const listings = grouped[tab];

  const selectedListings = useMemo(
    () => listings.filter(product => selectedIds.has(String(product.id))),
    [listings, selectedIds],
  );

  const allSelected = listings.length > 0 && selectedListings.length === listings.length;
  const someSelected = selectedListings.length > 0 && !allSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  // Exit bulk mode cleanly if the active tab becomes empty (e.g. after deleting or filtering).
  useEffect(() => {
    if (bulkMode && !query.isLoading && listings.length === 0) {
      setBulkMode(false);
      setSelectedIds(new Set());
    }
  }, [bulkMode, listings.length, query.isLoading]);

  const removal = useMutation({
    mutationFn: (product: Product) => deleteProduct(product.id),
    onSuccess: () => {
      haptics.success();
      show(t('myListings.deleted'), 'success');
      void queryClient.invalidateQueries({queryKey: ['my-products']});
      void queryClient.invalidateQueries({queryKey: ['products']});
    },
    onError: error => {
      haptics.error();
      show(errorMessage(error), 'error');
    },
    onSettled: () => setPendingDelete(null),
  });

  const statusChange = useMutation({
    mutationFn: ({product, status}: {product: Product; status: number}) =>
      updateProductStatus(product.id, status),
    onSuccess: () => {
      haptics.success();
      void queryClient.invalidateQueries({queryKey: ['my-products']});
      void queryClient.invalidateQueries({queryKey: ['products']});
    },
    onError: error => {
      haptics.error();
      show(errorMessage(error), 'error');
    },
  });

  const bulkReassign = useMutation({
    mutationFn: async ({
      items,
      categoryID,
      subCategoryID,
    }: {
      items: Product[];
      categoryID: string;
      subCategoryID: string;
    }) => {
      setReassignProgress({done: 0, total: items.length});
      return bulkReassignProducts(
        items,
        {categoryID, subCategoryID},
        {
          onProgress: (done, total) => setReassignProgress({done, total}),
        },
      );
    },
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({queryKey: ['my-products']});
      void queryClient.invalidateQueries({queryKey: ['products']});
      void queryClient.invalidateQueries({queryKey: ['product']});

      const handledCount = result.succeededIds.length + result.skippedIds.length;
      if (result.failed.length === 0) {
        haptics.success();
        show(t('myListings.reassignSuccess', {count: handledCount}), 'success');
        setReassignOpen(false);
        setSelectedIds(new Set());
        setBulkMode(false);
      } else if (handledCount > 0) {
        haptics.warning();
        setSelectedIds(new Set(result.failed.map(entry => String(entry.id))));
        setReassignOpen(false);
        show(
          t('myListings.reassignPartial', {
            updated: handledCount,
            total: variables.items.length,
          }),
          'error',
        );
      } else {
        haptics.error();
        const firstError = result.failed[0]?.error;
        setReassignError(firstError ? errorMessage(firstError) : t('myListings.reassignFailed'));
        show(t('myListings.reassignFailed'), 'error');
      }
    },
    onError: error => {
      haptics.error();
      const msg = errorMessage(error);
      setReassignError(msg);
      show(msg, 'error');
    },
    onSettled: () => {
      setReassignProgress(null);
    },
  });

  const shareListing = async (product: Product) => {
    haptics.light();
    const url = `${SITE_URL}${listingPath(product)}`;
    try {
      await navigator.clipboard.writeText(url);
      show(t('listing.shareCopied'), 'success');
    } catch {
      show(url);
    }
  };

  const handleTabChange = (nextTab: TabKey) => {
    haptics.selection();
    setTab(nextTab);
    setSelectedIds(new Set());
  };

  const toggleBulkMode = () => {
    haptics.selection();
    if (bulkMode) {
      setBulkMode(false);
      setSelectedIds(new Set());
    } else {
      setBulkMode(true);
    }
  };

  const toggleSelectItem = (id: string) => {
    haptics.selection();
    setSelectedIds(previous => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(listings.map(product => String(product.id))));
    }
  };

  const openReassignModal = () => {
    if (!selectedListings.length) return;
    const distinctCategoryIds = new Set(
      selectedListings.map(item => String(item.categoryID ?? '')).filter(Boolean),
    );
    const distinctSubIds = new Set(
      selectedListings.map(item => String(item.subCategoryID ?? '')).filter(Boolean),
    );
    const sharedCategory =
      distinctCategoryIds.size === 1 ? Array.from(distinctCategoryIds)[0] : '';
    const sharedSub =
      sharedCategory && distinctSubIds.size === 1 ? Array.from(distinctSubIds)[0] : '';

    setTargetCategoryId(sharedCategory);
    setTargetSubCategoryId(sharedSub);
    setReassignError(null);
    setReassignOpen(true);
  };

  const handleCloseReassignModal = () => {
    if (bulkReassign.isPending) return;
    setReassignOpen(false);
    setReassignError(null);
  };

  const handleApplyReassign = () => {
    if (!targetCategoryId) {
      haptics.error();
      setReassignError(t('myListings.reassignPickCategory'));
      return;
    }
    if (!loadingTargetSubs && targetSubCategories.length > 0 && !targetSubCategoryId) {
      haptics.error();
      setReassignError(t('myListings.reassignPickSubCategory'));
      return;
    }
    haptics.light();
    setReassignError(null);
    bulkReassign.mutate({
      items: selectedListings,
      categoryID: targetCategoryId,
      subCategoryID: targetSubCategoryId,
    });
  };

  const resolveTaxonomy = (product: Product) => {
    const category =
      categoryById.get(String(product.categoryID ?? '')) ?? product.category;
    const subCategory =
      subCategoryById.get(String(product.subCategoryID ?? '')) ?? product.sub_category;

    const categoryName = category
      ? localizedField(category, 'name', i18n.language) || category.name
      : '';
    const subCategoryName = subCategory
      ? localizedField(subCategory, 'name', i18n.language) || subCategory.name
      : '';

    return {categoryName, subCategoryName};
  };

  const changesParentCategory =
    Boolean(targetCategoryId) &&
    selectedListings.some(
      product => String(product.categoryID ?? '') !== String(targetCategoryId),
    );

  if (!isSeller) {
    return (
      <div className="container page">
        <EmptyState
          icon="🏷️"
          title={t('sell.becomeSellerTitle')}
          body={t('sell.becomeSellerBody')}
          action={
            <Link className="btn btn--primary" to="/sell">
              {t('sell.becomeSellerConfirm')}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="my-listings-header">
        <h1>{t('myListings.title')}</h1>
        <div className="my-listings-header__actions">
          {listings.length > 0 ? (
            <Button
              variant={bulkMode ? 'secondary' : 'ghost'}
              onClick={toggleBulkMode}
              aria-pressed={bulkMode}>
              {bulkMode ? t('myListings.exitBulkSelect') : t('myListings.bulkSelect')}
            </Button>
          ) : null}
          <Link className="btn btn--primary" to="/sell">
            + {t('nav.sell')}
          </Link>
        </div>
      </div>

      {FEATURES.listingStatus ? (
        <div className="tabs" role="tablist" aria-label={t('myListings.title')}>
          {TABS.map(entry => (
            <button
              key={entry.key}
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === entry.key}
              onClick={() => handleTabChange(entry.key)}>
              {t(entry.labelKey)}
              {grouped[entry.key].length ? ` (${grouped[entry.key].length})` : ''}
            </button>
          ))}
        </div>
      ) : null}

      <AnimatePresence initial={false}>
        {bulkMode && listings.length > 0 ? (
          <motion.div
            key="bulk-bar"
            className="bulk-bar"
            role="region"
            aria-label={t('myListings.bulkSelect')}
            initial={prefersReducedMotion ? false : {opacity: 0, y: -6}}
            animate={{opacity: 1, y: 0}}
            exit={prefersReducedMotion ? undefined : {opacity: 0, y: -6}}
            transition={
              prefersReducedMotion ? {duration: 0} : {duration: 0.18, ease: CARD_EASE}
            }>
            <div className="bulk-bar__left">
              <label className="bulk-bar__select-all">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                />
                <span>{t('myListings.selectAll')}</span>
              </label>
              <span className="bulk-bar__count" aria-live="polite">
                {t('myListings.selectedCount', {count: selectedListings.length})}
              </span>
            </div>

            <div className="bulk-bar__right">
              {selectedListings.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(new Set())}>
                  {t('myListings.clearSelection')}
                </Button>
              ) : null}
              <Button
                variant="primary"
                size="sm"
                disabled={selectedListings.length === 0}
                onClick={openReassignModal}>
                {t('myListings.reassignCategory')}
              </Button>
              <Button variant="ghost" size="sm" onClick={toggleBulkMode}>
                {t('common.cancel')}
              </Button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="my-listings" role="tabpanel">
        {query.isError ? (
          <ErrorState onRetry={() => void query.refetch()} />
        ) : query.isLoading ? (
          <MyListingsListSkeleton count={4} />
        ) : listings.length ? (
          <AnimatePresence mode="popLayout" initial>
            {listings.map((product, index) => {
              const id = String(product.id);
              const isSelected = bulkMode && selectedIds.has(id);
              const cover = mediaUrl(product.images?.[0]?.path);
              const title = localizedField(product, 'name', i18n.language) || product.name;
              const {categoryName, subCategoryName} = resolveTaxonomy(product);

              return (
                <motion.article
                  key={`${tab}-${id}`}
                  className={`my-listing card${bulkMode ? ' my-listing--selectable' : ''}${isSelected ? ' my-listing--selected' : ''}`}
                  initial={cardEntryInitial(prefersReducedMotion)}
                  animate={cardEntryAnimate}
                  exit={cardEntryExit(prefersReducedMotion)}
                  transition={cardEntryTransition(index, prefersReducedMotion)}
                  onClick={bulkMode ? () => toggleSelectItem(id) : undefined}>
                {bulkMode ? (
                  <label
                    className="my-listing__check"
                    onClick={event => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      className="my-listing__checkbox"
                      checked={isSelected}
                      aria-label={t('myListings.selectListing', {title})}
                      onChange={() => toggleSelectItem(id)}
                    />
                  </label>
                ) : null}

                {bulkMode ? (
                  <div className="my-listing__media">
                    {cover ? (
                      <img src={cover} alt="" loading="lazy" />
                    ) : (
                      <span className="muted small">{t('listing.noImage')}</span>
                    )}
                  </div>
                ) : (
                  <Link className="my-listing__media" to={listingPath(product)}>
                    {cover ? (
                      <img src={cover} alt="" loading="lazy" />
                    ) : (
                      <span className="muted small">{t('listing.noImage')}</span>
                    )}
                  </Link>
                )}

                <div className="my-listing__body">
                  {bulkMode ? (
                    <span className="my-listing__title">{title}</span>
                  ) : (
                    <Link className="my-listing__title" to={listingPath(product)}>
                      {title}
                    </Link>
                  )}
                  <p className="my-listing__price">
                    {formatPrice(product.price, product.currency) ??
                      t('listing.priceOnRequest')}
                  </p>
                  <p className="my-listing__taxonomy">
                    {categoryName ? (
                      <>
                        <span>{categoryName}</span>
                        {subCategoryName ? (
                          <>
                            <span className="my-listing__taxonomy-sep" aria-hidden="true">
                              /
                            </span>
                            <span>{subCategoryName}</span>
                          </>
                        ) : null}
                      </>
                    ) : categoriesLoading && product.categoryID ? (
                      <span className="my-listing__taxonomy-skeleton" aria-hidden="true">
                        <Skeleton width={136} height={14} />
                      </span>
                    ) : (
                      <span>{t('myListings.uncategorized')}</span>
                    )}
                  </p>
                  <p className="muted small">
                    {relativeTime(product.created_at, i18n.language, t)}
                    {' · '}
                    {t('myListings.stats', {
                      views: productViews(product),
                      saves: productSaves(product),
                    })}
                  </p>
                  {Number(product.status) === PRODUCT_STATUS.SOLD ? (
                    <Badge tone="danger">{t('listing.soldBadge')}</Badge>
                  ) : Number(product.status) === PRODUCT_STATUS.INACTIVE ? (
                    <Badge tone="warning">{t('listing.inactiveBadge')}</Badge>
                  ) : null}
                </div>

                {!bulkMode ? (
                  <div className="my-listing__actions">
                    <Link className="btn btn--secondary btn--sm" to={`/sell/${product.id}`}>
                      {t('myListings.edit')}
                    </Link>
                    <Link className="btn btn--ghost btn--sm" to={listingPath(product)}>
                      {t('myListings.preview')}
                    </Link>
                    <Button variant="ghost" size="sm" onClick={() => void shareListing(product)}>
                      {t('listing.share')}
                    </Button>

                    {/* Status controls need the optional backend endpoint; they
                        stay hidden rather than failing silently without it. */}
                    {FEATURES.listingStatus ? (
                      isPublished(product.status) ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={statusChange.isPending}
                            onClick={() =>
                              statusChange.mutate({product, status: PRODUCT_STATUS.SOLD})
                            }>
                            {t('myListings.markSold')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              statusChange.mutate({product, status: PRODUCT_STATUS.INACTIVE})
                            }>
                            {t('myListings.deactivate')}
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            statusChange.mutate({product, status: PRODUCT_STATUS.ACTIVE})
                          }>
                          {t('myListings.reactivate')}
                        </Button>
                      )
                    ) : null}

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setPendingDelete(product)}
                      style={{color: 'var(--danger)'}}>
                      {t('myListings.delete')}
                    </Button>
                  </div>
                ) : null}
                </motion.article>
              );
            })}
          </AnimatePresence>
        ) : (
          <EmptyState
            icon="📄"
            title={t('myListings.emptyTitle')}
            body={t('myListings.emptyBody')}
            action={
              <Link className="btn btn--primary" to="/sell">
                {t('home.sellCtaButton')}
              </Link>
            }
          />
        )}
      </div>

      <Modal
        open={reassignOpen}
        onClose={handleCloseReassignModal}
        title={t('myListings.reassignTitle')}
        size="lg"
        actions={
          <>
            <Button
              variant="ghost"
              disabled={bulkReassign.isPending}
              onClick={handleCloseReassignModal}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              loading={bulkReassign.isPending}
              disabled={!targetCategoryId || (loadingTargetSubs && !targetSubCategoryId)}
              onClick={handleApplyReassign}>
              {t('myListings.reassignApply')}
            </Button>
          </>
        }>
        <div className="bulk-modal">
          <p className="bulk-modal__summary">
            {t('myListings.reassignSummary', {count: selectedListings.length})}
          </p>

          <CategoryTabs
            categories={categories}
            activeCategoryId={targetCategoryId || undefined}
            activeSubCategoryId={targetSubCategoryId || undefined}
            subCategories={targetSubCategories}
            isLoading={categoriesLoading}
            subCategoriesLoading={loadingTargetSubs}
            hideAllSubOption
            onSelectCategory={nextCategoryId => {
              setTargetCategoryId(nextCategoryId ?? '');
              setTargetSubCategoryId('');
              setReassignError(null);
            }}
            onSelectSubCategory={nextSubId => {
              setTargetSubCategoryId(nextSubId ?? '');
              setReassignError(null);
            }}
          />

          {changesParentCategory ? (
            <p className="bulk-modal__notice">{t('myListings.reassignCustomFieldsHint')}</p>
          ) : null}

          {reassignProgress ? (
            <p className="bulk-modal__progress" role="status" aria-live="polite">
              {t('myListings.reassignProgress', {
                done: reassignProgress.done,
                total: reassignProgress.total,
              })}
            </p>
          ) : null}

          {reassignError ? (
            <p className="bulk-modal__error" role="alert">
              {reassignError}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title={t('myListings.deleteConfirmTitle')}
        actions={
          <>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              loading={removal.isPending}
              onClick={() => {
                if (!pendingDelete) return;
                haptics.warning();
                removal.mutate(pendingDelete);
              }}>
              {t('myListings.delete')}
            </Button>
          </>
        }>
        <p className="muted">{t('myListings.deleteConfirmBody')}</p>
      </Modal>
    </div>
  );
};

export default MyListingsPage;
