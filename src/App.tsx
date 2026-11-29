import {Suspense, lazy, useEffect} from 'react';
import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {MotionConfig} from 'framer-motion';
import {ErrorBoundary} from '@/components/ErrorBoundary';
import {Header} from '@/components/layout/Header';
import {MobileAppBanner} from '@/components/layout/MobileAppBanner';
import {MarketplaceBreadcrumbs} from '@/components/layout/MarketplaceBreadcrumbs';
import {BottomNav} from '@/components/layout/BottomNav';
import {Footer} from '@/components/layout/Footer';
import {LoadingState} from '@/components/ui';
import {
  CategoryPageSkeleton,
  MyListingsPageSkeleton,
  ProfilePageSkeleton,
  SearchPageSkeleton,
  SellerProfilePageSkeleton,
} from '@/components/listing/PageSkeletons';
import {routeSkeletonKind} from '@/lib/routeSkeleton';
import {FEATURES} from '@/lib/config';
import {RequireAuth} from '@/components/layout/RequireAuth';

// Route-level code splitting keeps the first paint small; the home and search
// routes are the common entry points and load eagerly with the shell.
const HomePage = lazy(() => import('@/pages/HomePage'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const CategoryPage = lazy(() => import('@/pages/CategoryPage'));
const CityPage = lazy(() => import('@/pages/CityPage'));
const ListingPage = lazy(() => import('@/pages/ListingPage'));
const SellPage = lazy(() => import('@/pages/SellPage'));
const FavoritesPage = lazy(() => import('@/pages/FavoritesPage'));
const MessagesPage = lazy(() => import('@/pages/MessagesPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const MyListingsPage = lazy(() => import('@/pages/MyListingsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const VerificationPage = lazy(() => import('@/pages/VerificationPage'));
const SellerProfilePage = lazy(() => import('@/pages/SellerProfilePage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const VerifyOtpPage = lazy(() => import('@/pages/VerifyOtpPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const LogoutPage = lazy(() => import('@/pages/LogoutPage'));
const ImportPage = lazy(() => import('@/pages/ImportPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

/** Restores the top of the page on navigation, as a document-style site would. */
const ScrollToTop = () => {
  const {pathname} = useLocation();
  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [pathname]);
  return null;
};

/**
 * The previous single-page site used hash anchors (`/#privacy`) that are
 * linked from the app stores. Redirect those to the standalone documents so
 * external links keep working.
 */
const LEGACY_HASH_ROUTES: Record<string, string> = {
  '#privacy': '/privacy.html',
  '#terms': '/terms.html',
  '#contact': '/support.html',
  '#support': '/support.html',
};

const LegacyHashRedirect = () => {
  const {hash} = useLocation();
  useEffect(() => {
    const target = LEGACY_HASH_ROUTES[hash];
    if (target) window.location.replace(target);
  }, [hash]);
  return null;
};

const RouteSuspenseFallback = ({pathname}: {pathname: string}) => {
  const kind = routeSkeletonKind(pathname);
  if (kind === 'search') return <SearchPageSkeleton />;
  if (kind === 'category') return <CategoryPageSkeleton />;
  if (kind === 'profile') return <ProfilePageSkeleton />;
  if (kind === 'my-listings') return <MyListingsPageSkeleton />;
  if (kind === 'seller-profile') return <SellerProfilePageSkeleton />;
  return <LoadingState />;
};

const AppShell = () => {
  const {t} = useTranslation();
  const location = useLocation();

  return (
    <>
      <a className="skip-link" href="#main">
        {t('nav.skipToContent')}
      </a>
      <ScrollToTop />
      <LegacyHashRedirect />
      <MobileAppBanner />
      <Header />

      <main id="main">
        <MarketplaceBreadcrumbs />
        <ErrorBoundary scope="route" resetKeys={[location.pathname, location.search]}>
          <Suspense fallback={<RouteSuspenseFallback pathname={location.pathname} />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/category/:categoryId" element={<CategoryPage />} />
              <Route path="/category/:categoryId/:subCategoryId" element={<CategoryPage />} />
              <Route path="/city/:slug" element={<CityPage />} />
              <Route path="/city/:slug/:categoryId" element={<CityPage />} />
              <Route path="/listing/:slug" element={<ListingPage />} />
              <Route path="/seller/:sellerId" element={<SellerProfilePage />} />
              <Route
                path="/import"
                element={FEATURES.doushehImport ? <ImportPage /> : <Navigate to="/sell" replace />}
              />

              <Route
                path="/sell"
                element={
                  <RequireAuth>
                    <SellPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/sell/:listingId"
                element={
                  <RequireAuth>
                    <SellPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/favorites"
                element={
                  <RequireAuth>
                    <FavoritesPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/messages"
                element={
                  <RequireAuth>
                    <MessagesPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/messages/:conversationId"
                element={
                  <RequireAuth>
                    <MessagesPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/notifications"
                element={
                  <RequireAuth>
                    <NotificationsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile"
                element={
                  <RequireAuth fallback={<ProfilePageSkeleton />}>
                    <ProfilePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile/listings"
                element={
                  <RequireAuth fallback={<MyListingsPageSkeleton />}>
                    <MyListingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile/settings"
                element={
                  <RequireAuth>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/profile/verification"
                element={
                  <RequireAuth>
                    <VerificationPage />
                  </RequireAuth>
                }
              />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify" element={<VerifyOtpPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/logout" element={<LogoutPage />} />

              {/* Legacy paths from the previous site */}
              <Route path="/index.html" element={<Navigate to="/" replace />} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />
      <BottomNav />
    </>
  );
};

export const App = () => (
  <MotionConfig reducedMotion="user">
    <ErrorBoundary scope="app">
      <AppShell />
    </ErrorBoundary>
  </MotionConfig>
);
