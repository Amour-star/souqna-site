import {describe, expect, it} from 'vitest';
import {
  CARD_ENTRY_DURATION,
  MAX_STAGGER_INDEX,
  STAGGER_STEP_SECONDS,
  cardEntryExit,
  cardEntryInitial,
  cardEntryTransition,
} from '@/lib/motion';

describe('listing card motion presets', () => {
  it('returns subtle fade + upward slide initial/exit states when motion is enabled', () => {
    expect(cardEntryInitial(false)).toEqual({opacity: 0, y: 12});
    expect(cardEntryExit(false)).toMatchObject({opacity: 0, y: -8});
  });

  it('staggers card entry delays linearly and caps delay for long lists', () => {
    const first = cardEntryTransition(0, false) as {duration: number; delay: number};
    const fourth = cardEntryTransition(3, false) as {duration: number; delay: number};
    const fiftieth = cardEntryTransition(50, false) as {duration: number; delay: number};

    expect(first.duration).toBe(CARD_ENTRY_DURATION);
    expect(first.delay).toBe(0);
    expect(fourth.delay).toBeCloseTo(3 * STAGGER_STEP_SECONDS);
    expect(fiftieth.delay).toBeCloseTo(MAX_STAGGER_INDEX * STAGGER_STEP_SECONDS);
  });

  it('disables motion cleanly when reducedMotion is preferred', () => {
    expect(cardEntryInitial(true)).toBe(false);
    expect(cardEntryExit(true)).toBeUndefined();
    expect(cardEntryTransition(4, true)).toEqual({duration: 0});
  });
});
