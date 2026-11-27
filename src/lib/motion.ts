import type {Transition} from 'framer-motion';

/** Smooth, snappy ease-out curve tailored for marketplace card entrances. */
export const CARD_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Cap stagger index so lower cards in long lists never feel sluggish. */
export const MAX_STAGGER_INDEX = 11;
export const STAGGER_STEP_SECONDS = 0.03;
export const CARD_ENTRY_DURATION = 0.28;

export const cardEntryInitial = (reducedMotion: boolean) =>
  reducedMotion ? false : {opacity: 0, y: 12};

export const cardEntryAnimate = {opacity: 1, y: 0};

export const cardEntryExit = (reducedMotion: boolean) =>
  reducedMotion ? undefined : {opacity: 0, y: -8, transition: {duration: 0.16, ease: CARD_EASE}};

export const cardEntryTransition = (index: number, reducedMotion: boolean): Transition =>
  reducedMotion
    ? {duration: 0}
    : {
        duration: CARD_ENTRY_DURATION,
        delay: Math.min(Math.max(index, 0), MAX_STAGGER_INDEX) * STAGGER_STEP_SECONDS,
        ease: CARD_EASE,
      };
