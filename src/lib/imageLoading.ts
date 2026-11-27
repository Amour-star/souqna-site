/** Cards in the first row(s) of a grid are above the fold: load them eagerly and at high priority (LCP). */
export const ABOVE_THE_FOLD_CARDS = 4;

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ImgHTMLAttributes<T> {
    /** React 18 forwards lowercase `fetchpriority` without warning on DOM `<img>` elements. */
    fetchpriority?: 'high' | 'low' | 'auto';
  }
}

export const imageLoadingProps = (
  index: number,
): {loading: 'eager' | 'lazy'; fetchpriority?: 'high'} =>
  index < ABOVE_THE_FOLD_CARDS ? {loading: 'eager', fetchpriority: 'high'} : {loading: 'lazy'};
