import {useTranslation} from 'react-i18next';
import {Skeleton} from '@/components/ui';
import {ListingGridSkeleton} from '@/components/listing/ListingCard';
import {FEATURES} from '@/lib/config';
import '@/components/listing/listing.css';
import '@/components/category/category.css';
import '@/pages/profile.css';
import '@/pages/my-listings.css';

const TREE_ROW_WIDTHS = ['58%', '76%', '68%', '82%', '64%', '74%', '60%'];
const SUBCAT_TILE_WIDTHS = ['66%', '78%', '58%', '72%', '64%', '80%', '62%', '70%'];
const PROFILE_LINK_LABEL_WIDTHS = ['54%', '46%', '50%', '58%', '44%', '40%'];
const MY_LISTING_TITLE_WIDTHS = ['72%', '62%', '78%', '66%'];

/**
 * Placeholder drawer matching CategoryTabs' expandable subcategories panel.
 */
export const SubcategoryDrawerSkeleton = ({count = 8}: {count?: number}) => (
  <div className="subcat-drawer subcat-drawer--open" aria-hidden="true">
    <div className="subcat-drawer__header">
      <div className="subcat-drawer__toggle">
        <Skeleton width={176} height={16} />
      </div>
    </div>
    <div className="subcat-drawer__body">
      <div className="subcat-drawer__grid">
        {Array.from({length: count}, (_, index) => (
          <div key={index} className="subcat-item subcat-item--skeleton">
            <Skeleton
              width={SUBCAT_TILE_WIDTHS[index % SUBCAT_TILE_WIDTHS.length]}
              height={14}
            />
            <Skeleton width={24} height={12} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/**
 * Placeholder category tab bar, optionally paired with the subcategory drawer
 * skeleton (used on CategoryPage where an active category is always selected).
 */
export const CategoryTabsSkeleton = ({
  showSubcategories = false,
  tabCount = 7,
}: {
  showSubcategories?: boolean;
  tabCount?: number;
}) => (
  <div className="cat-tabs-shell" aria-hidden="true">
    <div className="cat-tabs-track">
      {Array.from({length: tabCount}, (_, index) => (
        <div key={index} className="cat-tab cat-tab--skeleton">
          <Skeleton width={28} height={28} radius="8px" />
          <Skeleton width={index % 2 === 0 ? 78 : 66} height={14} />
        </div>
      ))}
    </div>
    {showSubcategories ? <SubcategoryDrawerSkeleton /> : null}
  </div>
);

/**
 * Sidebar filter skeleton matching Filters' category tree, price range,
 * currency, condition, location, and action button geometry.
 */
export const FiltersSkeleton = () => (
  <div className="filters stack filters--skeleton" aria-hidden="true">
    <div className="filters-skeleton__group">
      <Skeleton width={88} height={14} />
      <Skeleton width="100%" height={36} />
      <div className="filters-skeleton__tree">
        {TREE_ROW_WIDTHS.map((width, index) => (
          <div key={index} className="cat-tree__skeleton-row">
            <Skeleton width={width} height={14} />
          </div>
        ))}
      </div>
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={64} height={14} />
      <div className="filters__row">
        <Skeleton width="100%" height={44} />
        <Skeleton width="100%" height={44} />
      </div>
      <Skeleton width="100%" height={44} />
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={76} height={14} />
      <Skeleton width="100%" height={44} />
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={72} height={14} />
      <Skeleton width="100%" height={44} />
      <Skeleton width="100%" height={44} />
    </div>

    <Skeleton width="100%" height={44} />
  </div>
);

/**
 * Toolbar skeleton matching results count + sort dropdown alignment.
 */
export const ResultsToolbarSkeleton = () => (
  <div className="search-toolbar" aria-hidden="true">
    <Skeleton width={132} height={18} />
    <div className="search-toolbar__controls">
      <Skeleton width={168} height={44} />
    </div>
  </div>
);

/**
 * Full-page skeleton screen for SearchPage (/search).
 * Used as the Suspense fallback while the route bundle loads so users never
 * see a generic centered spinner before the search layout appears.
 */
export const SearchPageSkeleton = ({cardCount = 12}: {cardCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="search-box" aria-hidden="true">
        <div className="search-box__form">
          <div className="page-skeleton__search-input">
            <Skeleton width="100%" height={46} />
          </div>
          <div className="page-skeleton__search-submit">
            <Skeleton width={104} height={46} />
          </div>
        </div>
      </div>

      <CategoryTabsSkeleton />

      <div className="search-layout">
        <div>
          <div className="filters-toggle" aria-hidden="true">
            <Skeleton width="100%" height={44} />
          </div>
          <div className="filters-panel">
            <FiltersSkeleton />
          </div>
        </div>

        <div>
          <ResultsToolbarSkeleton />
          <ListingGridSkeleton count={cardCount} />
        </div>
      </div>
    </div>
  );
};

/**
 * Full-page skeleton screen for CategoryPage (/category/:categoryId/:subCategoryId?).
 * Mirrors the heading, category tabs + subcategory drawer, sidebar filters,
 * toolbar, and listing grid to prevent layout shift while loading.
 */
export const CategoryPageSkeleton = ({cardCount = 12}: {cardCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="page-skeleton__heading" aria-hidden="true">
        <Skeleton width={220} height={32} />
      </div>

      <CategoryTabsSkeleton showSubcategories />

      <div className="search-layout">
        <div>
          <div className="filters-toggle" aria-hidden="true">
            <Skeleton width="100%" height={44} />
          </div>
          <div className="filters-panel">
            <FiltersSkeleton />
          </div>
        </div>

        <div>
          <ResultsToolbarSkeleton />
          <ListingGridSkeleton count={cardCount} />
        </div>
      </div>
    </div>
  );
};

/**
 * Identity card skeleton matching ProfilePage and SellerProfilePage headers
 * (64x64 circular avatar, display name, optional subtitle/email, and badges).
 */
export const ProfileIdentitySkeleton = ({
  showEmail = true,
}: {
  showEmail?: boolean;
}) => (
  <div
    className="card card--pad profile-identity profile-identity--skeleton"
    aria-hidden="true">
    <Skeleton width={64} height={64} radius="50%" />
    <div className="profile-identity__meta-skeleton">
      <Skeleton width={176} height={22} />
      {showEmail ? <Skeleton width={210} height={14} /> : null}
      <div className="row-wrap">
        <Skeleton width={108} height={24} radius="999px" />
        <Skeleton width={138} height={14} />
      </div>
    </div>
  </div>
);

/**
 * Full-page skeleton screen for User Profile (/profile).
 * Mirrors the heading, identity card, and responsive 2-column account link grid.
 */
export const ProfilePageSkeleton = ({linkCount = 6}: {linkCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="page-skeleton__heading" aria-hidden="true">
        <Skeleton width={168} height={32} />
      </div>

      <ProfileIdentitySkeleton showEmail />

      <div className="profile-links" aria-hidden="true">
        {Array.from({length: linkCount}, (_, index) => (
          <div key={index} className="profile-link card profile-link--skeleton">
            <Skeleton width={40} height={40} radius="var(--radius)" />
            <div className="profile-link__label-skeleton">
              <Skeleton
                width={PROFILE_LINK_LABEL_WIDTHS[index % PROFILE_LINK_LABEL_WIDTHS.length]}
                height={16}
              />
            </div>
            {index < 3 ? (
              <div className="profile-link__count-skeleton">
                <Skeleton width={28} height={20} radius="999px" />
              </div>
            ) : null}
            <Skeleton width={10} height={16} />
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Full-page skeleton screen for Public Seller Profile (/seller/:sellerId).
 */
export const SellerProfilePageSkeleton = ({cardCount = 8}: {cardCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <ProfileIdentitySkeleton showEmail={false} />

      <div className="page-skeleton__heading" aria-hidden="true">
        <Skeleton width={180} height={24} />
      </div>

      <ListingGridSkeleton count={cardCount} />
    </div>
  );
};

/**
 * Single row skeleton matching a seller listing card on MyListingsPage
 * across mobile (stacked) and desktop (150px media | details | actions).
 */
export const MyListingCardSkeleton = ({index = 0}: {index?: number}) => (
  <div className="my-listing card my-listing--skeleton" aria-hidden="true">
    <div className="my-listing__media my-listing__media--skeleton">
      <Skeleton width="100%" height="100%" radius="var(--radius)" />
    </div>

    <div className="my-listing__body my-listing__body--skeleton">
      <Skeleton
        width={MY_LISTING_TITLE_WIDTHS[index % MY_LISTING_TITLE_WIDTHS.length]}
        height={20}
      />
      <Skeleton width="34%" height={18} />
      <Skeleton width="52%" height={14} />
      <Skeleton width="44%" height={13} />
    </div>

    <div className="my-listing__actions my-listing__actions--skeleton">
      <Skeleton width={92} height={32} />
      <Skeleton width={92} height={32} />
      <Skeleton width={92} height={32} />
    </div>
  </div>
);

/**
 * List of seller listing skeletons used inside MyListingsPage while fetching.
 */
export const MyListingsListSkeleton = ({count = 4}: {count?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="my-listings my-listings--skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>
      {Array.from({length: count}, (_, index) => (
        <MyListingCardSkeleton key={index} index={index} />
      ))}
    </div>
  );
};

/**
 * Full-page skeleton screen for My Listings (/profile/listings).
 * Mirrors the header, status tabs (when enabled), and listing card rows.
 */
export const MyListingsPageSkeleton = ({count = 4}: {count?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="my-listings-header" aria-hidden="true">
        <Skeleton width={186} height={32} />
        <div className="my-listings-header__actions">
          <Skeleton width={128} height={42} />
        </div>
      </div>

      {FEATURES.listingStatus ? (
        <div className="tabs my-listings-tabs--skeleton" aria-hidden="true">
          <div className="my-listings-tab--skeleton">
            <Skeleton width={76} height={16} />
          </div>
          <div className="my-listings-tab--skeleton">
            <Skeleton width={64} height={16} />
          </div>
          <div className="my-listings-tab--skeleton">
            <Skeleton width={72} height={16} />
          </div>
        </div>
      ) : null}

      <div className="my-listings" aria-hidden="true">
        {Array.from({length: count}, (_, index) => (
          <MyListingCardSkeleton key={index} index={index} />
        ))}
      </div>
    </div>
  );
};
