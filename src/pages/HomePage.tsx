import {useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {MetaTags} from '@/components/seo/MetaTags';
import {useAllSubCategories, useCategories} from '@/hooks/useCategories';
import {useProductSearch} from '@/hooks/useProductSearch';
import {useRecommendedListings} from '@/hooks/useRecommendedListings';
import {clearRecentSearches, rememberSearch} from '@/hooks/useSearchFilters';
import {ListingGrid, ListingGridSkeleton} from '@/components/listing/ListingCard';
import {CategoryDirectory} from '@/components/category/CategoryDirectory';
import {Button, EmptyState, ErrorState, Select} from '@/components/ui';
import {PlaceCombobox} from '@/components/location/PlaceCombobox';
import {localizedField} from '@/lib/i18n';
import {clearBrowsingHistory} from '@/lib/browsingHistory';
import {SITE_URL, STORE_LINKS} from '@/lib/config';
import {HOME_DESCRIPTION, HOME_TITLE} from '@/lib/seoCopy';
import './home.css';

const HomePage = () => {
  const {t, i18n} = useTranslation();
  const navigate = useNavigate();
  const {categories, isLoading: categoriesLoading, isError: categoriesError, refetch} =
    useCategories();
  const {byCategoryId} = useAllSubCategories();
  const latest = useProductSearch({page: 1, pageSize: 12, sort: 'newest'});
  const [historyRevision, setHistoryRevision] = useState(0);
  const recommended = useRecommendedListings(historyRevision);

  const [term, setTerm] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [location, setLocation] = useState('');

  const recommendationContext = useMemo(() => {
    const signal = recommended.signal;
    if (!signal) return null;

    if (signal.kind === 'query' && signal.q) {
      return {
        subtitle: t('home.forYouSubtitleQuery', {query: signal.q}),
        viewAllTo: `/search?q=${encodeURIComponent(signal.q)}`,
      };
    }

    if (signal.categoryID) {
      const matched = categories.find(c => String(c.id) === String(signal.categoryID));
      const catLabel = matched ? localizedField(matched, 'name', i18n.language) : '';
      return {
        subtitle: catLabel
          ? t('home.forYouSubtitleCategory', {category: catLabel})
          : t('home.forYouSubtitleDefault'),
        viewAllTo: signal.subCategoryID
          ? `/category/${signal.categoryID}/${signal.subCategoryID}`
          : `/category/${signal.categoryID}`,
      };
    }

    return {
      subtitle: t('home.forYouSubtitleDefault'),
      viewAllTo: '/search',
    };
  }, [recommended.signal, categories, i18n.language, t]);

  const handleClearRecommendations = () => {
    clearBrowsingHistory();
    clearRecentSearches();
    setHistoryRevision(rev => rev + 1);
  };

  const homeStructuredData = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Souqna — سوقنا',
      url: SITE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    }),
    [],
  );

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTerm = term.trim();
    const trimmedLocation = location.trim();

    if (trimmedTerm) {
      rememberSearch(trimmedTerm);
    }

    if (categoryId && !trimmedTerm && !trimmedLocation) {
      navigate(`/category/${categoryId}`);
      return;
    }

    const params = new URLSearchParams();
    if (trimmedTerm) params.set('q', trimmedTerm);
    if (categoryId) params.set('category', categoryId);
    if (trimmedLocation) params.set('location', trimmedLocation);
    navigate(`/search${params.toString() ? `?${params}` : ''}`);
  };

  const showForYou =
    Boolean(recommended.signal && recommendationContext) &&
    (recommended.isLoading || recommended.products.length > 0);

  return (
    <>
      <MetaTags
        title={HOME_TITLE}
        description={HOME_DESCRIPTION}
        canonicalPath="/"
        language={i18n.language}
        structuredData={homeStructuredData}
      />
      <section className="hero">
        <div className="container">
          <h1 className="hero__title">{t('home.heroTitle')}</h1>
          <p className="hero__subtitle">{t('home.heroSubtitle')}</p>

          <form className="hero__search" onSubmit={submitSearch} role="search">
            <div className="hero__field">
              <label className="sr-only" htmlFor="hero-term">
                {t('common.searchLabel')}
              </label>
              <input
                id="hero-term"
                className="input"
                type="search"
                value={term}
                placeholder={t('home.searchPlaceholder')}
                onChange={event => setTerm(event.target.value)}
              />
            </div>

            <div className="hero__field hero__field--category">
              <label className="sr-only" htmlFor="hero-category">
                {t('search.category')}
              </label>
              <Select
                id="hero-category"
                value={categoryId}
                onChange={event => setCategoryId(event.target.value)}>
                <option value="">{t('search.allCategories')}</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {localizedField(category, 'name', i18n.language)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="hero__field hero__field--location">
              <label className="sr-only" htmlFor="hero-location">
                {t('search.location')}
              </label>
              <PlaceCombobox
                id="hero-location"
                value={location}
                placeholder={t('home.locationPlaceholder')}
                includeGovernorates
                onValueChange={setLocation}
                onSelect={place => setLocation(place.name)}
              />
            </div>

            <Button type="submit" variant="primary" size="lg">
              {t('home.searchButton')}
            </Button>
          </form>
        </div>
      </section>

      <section className="container home-section" aria-labelledby="home-categories">
        <div className="home-section__head">
          <h2 id="home-categories">{t('home.browseCategories')}</h2>
          <Link to="/search">{t('home.viewAll')}</Link>
        </div>

        {categoriesError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : (
          <CategoryDirectory
            categories={categories}
            byCategoryId={byCategoryId}
            isLoading={categoriesLoading}
          />
        )}
      </section>

      {showForYou && recommendationContext ? (
        <section
          className="container home-section home-section--for-you"
          aria-labelledby="home-for-you">
          <div className="home-section__head">
            <div className="home-section__head-group">
              <h2 id="home-for-you">{t('home.forYouTitle')}</h2>
              <p className="home-section__sub">{recommendationContext.subtitle}</p>
            </div>
            <div className="home-section__actions">
              <Link to={recommendationContext.viewAllTo}>{t('home.forYouViewAll')}</Link>
              <span aria-hidden="true" className="muted">
                ·
              </span>
              <button
                type="button"
                className="home-section__clear-btn"
                onClick={handleClearRecommendations}>
                {t('home.clearHistory')}
              </button>
            </div>
          </div>

          {recommended.isLoading ? (
            <ListingGridSkeleton count={4} />
          ) : (
            <ListingGrid
              products={recommended.products}
              animate
              animationKey={`for-you-${historyRevision}`}
            />
          )}
        </section>
      ) : null}

      <section className="container home-section" aria-labelledby="home-latest">
        <div className="home-section__head">
          <h2 id="home-latest">{t('home.latestListings')}</h2>
          <Link to="/search">{t('home.viewAll')}</Link>
        </div>

        {latest.isError ? (
          <ErrorState onRetry={() => void latest.refetch()} />
        ) : latest.isLoading ? (
          <ListingGridSkeleton count={8} />
        ) : latest.data?.data.length ? (
          <ListingGrid products={latest.data.data} />
        ) : (
          <EmptyState icon="📭" title={t('search.emptyTitle')} body={t('search.emptyBody')} />
        )}
      </section>

      <section className="container home-section">
        <div className="sell-cta">
          <div>
            <h2>{t('home.sellCtaTitle')}</h2>
            <p className="muted">{t('home.sellCtaBody')}</p>
          </div>
          <Link className="btn btn--primary btn--lg" to="/sell">
            {t('home.sellCtaButton')}
          </Link>
        </div>
      </section>

      <section className="container home-section">
        <div className="app-cta">
          <p>{t('home.getTheApp')}</p>
          <div className="row-wrap">
            <a
              className="btn btn--secondary"
              href={STORE_LINKS.android}
              target="_blank"
              rel="noreferrer noopener">
              Google Play
            </a>
            <a
              className="btn btn--secondary"
              href={STORE_LINKS.ios}
              target="_blank"
              rel="noreferrer noopener">
              App Store
            </a>
          </div>
        </div>
      </section>
    </>
  );
};

export default HomePage;
