import {STORE_LINKS} from '@/lib/config';

export type MobilePlatform = 'android' | 'ios' | 'other';

export const APP_BANNER_DISMISS_KEY = 'souqna.appBannerDismissedAt';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Detects whether the visitor is browsing from an Android or iOS mobile device.
 * Pure helper accepting optional UA/touch arguments for deterministic testing.
 */
export const detectMobilePlatform = (
  userAgent?: string,
  maxTouchPoints?: number,
): MobilePlatform => {
  const ua =
    userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const touchPoints =
    maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);

  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  // Modern iPadOS reports a Macintosh user agent alongside multi-touch support.
  if (/macintosh/i.test(ua) && touchPoints > 1) return 'ios';
  return 'other';
};

export const storeLinkForPlatform = (platform: MobilePlatform): string | null => {
  if (platform === 'android') return STORE_LINKS.android;
  if (platform === 'ios') return STORE_LINKS.ios;
  return null;
};

export const isRunningStandaloneApp = (): boolean => {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & {standalone?: boolean};
  if (nav.standalone) return true;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
};

export const isAppBannerDismissed = (now = Date.now()): boolean => {
  try {
    const raw = window.localStorage.getItem(APP_BANNER_DISMISS_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt)) return false;
    return now - dismissedAt < DISMISS_TTL_MS;
  } catch {
    return false;
  }
};

export const dismissAppBanner = (now = Date.now()): void => {
  try {
    window.localStorage.setItem(APP_BANNER_DISMISS_KEY, String(now));
  } catch {
    /* storage unavailable */
  }
};
