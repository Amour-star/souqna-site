/**
 * Lightweight, accessible haptic feedback utility backed by the Web Vibration API.
 *
 * - Gracefully no-ops on desktop browsers or platforms without `navigator.vibrate` (e.g. iOS Safari).
 * - Respects the user's `prefers-reduced-motion: reduce` setting.
 * - Never throws if the browser rejects vibration outside a user gesture.
 */

export type HapticStyle =
  | 'selection'
  | 'light'
  | 'medium'
  | 'success'
  | 'warning'
  | 'error';

export const HAPTIC_PATTERNS: Record<HapticStyle, number | number[]> = {
  /** Subtle tick for tab switches, category taps, and deselects. */
  selection: 8,
  /** Crisp confirmation tap for step advances, phone reveal, and link copy. */
  light: 12,
  /** Distinct tactile double-pulse for liking a listing or sending a message. */
  medium: [14, 28, 18],
  /** Celebratory two-beat confirmation for publishing a new offer or saving changes. */
  success: [16, 45, 28],
  /** Caution pulse for destructive confirmations such as deleting a listing. */
  warning: [20, 40, 20],
  /** Triple error pulse when validation fails or a submission is rejected. */
  error: [30, 45, 30, 45, 40],
};

export const isHapticsSupported = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/**
 * Triggers a semantic haptic vibration pattern when supported and permitted.
 * Returns `true` if the vibration request was dispatched to the device.
 */
export const triggerHaptic = (style: HapticStyle): boolean => {
  if (!isHapticsSupported() || prefersReducedMotion()) return false;
  try {
    const pattern = HAPTIC_PATTERNS[style];
    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
};

/** Semantic haptic helpers for key marketplace interactions. */
export const haptics = {
  selection: () => triggerHaptic('selection'),
  light: () => triggerHaptic('light'),
  like: () => triggerHaptic('medium'),
  unlike: () => triggerHaptic('selection'),
  messageSent: () => triggerHaptic('medium'),
  offerSubmitted: () => triggerHaptic('success'),
  success: () => triggerHaptic('success'),
  warning: () => triggerHaptic('warning'),
  error: () => triggerHaptic('error'),
};
