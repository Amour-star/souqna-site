import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  detectMobilePlatform,
  dismissAppBanner,
  isAppBannerDismissed,
  isRunningStandaloneApp,
  storeLinkForPlatform,
  type MobilePlatform,
} from '@/lib/mobilePlatform';

export interface MobileAppBannerProps {
  /** Optional platform override used in deterministic tests. */
  platformOverride?: MobilePlatform;
}

/**
 * Smart app download notification shown to visitors on Android or iOS mobile
 * browsers. Links directly to Google Play on Android and the App Store on iOS,
 * stays in normal document flow above the sticky header, and remembers dismissal.
 */
export const MobileAppBanner = ({platformOverride}: MobileAppBannerProps = {}) => {
  const {t} = useTranslation();
  const platform = platformOverride ?? detectMobilePlatform();
  const storeUrl = storeLinkForPlatform(platform);

  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (platform === 'other') return true;
    if (isRunningStandaloneApp()) return true;
    return isAppBannerDismissed();
  });

  if (dismissed || !storeUrl || platform === 'other') {
    return null;
  }

  const subtitle =
    platform === 'ios' ? t('appBanner.subtitleIos') : t('appBanner.subtitleAndroid');

  const handleDismiss = () => {
    dismissAppBanner();
    setDismissed(true);
  };

  return (
    <aside
      className="app-banner"
      role="region"
      aria-label={t('appBanner.regionLabel')}
      data-platform={platform}>
      <div className="container app-banner__inner">
        <button
          type="button"
          className="app-banner__close"
          aria-label={t('appBanner.dismiss')}
          onClick={handleDismiss}>
          ×
        </button>

        <img
          className="app-banner__icon"
          src="/logo.png"
          alt=""
          width={36}
          height={36}
        />

        <div className="app-banner__copy">
          <p className="app-banner__title">{t('appBanner.title')}</p>
          <p className="app-banner__subtitle">{subtitle}</p>
        </div>

        <a
          className="app-banner__cta"
          href={storeUrl}
          target="_blank"
          rel="noreferrer noopener">
          {t('appBanner.download')}
        </a>
      </div>
    </aside>
  );
};
