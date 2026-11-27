import {useSeo, type SeoInput} from '@/hooks/useSeo';

export type MetaTagsProps = SeoInput;

/**
 * Declarative dynamic head manager for marketplace routes.
 *
 * Updates `<title>`, `<meta name="description">`, `<link rel="canonical">`,
 * OpenGraph, Twitter Cards, robots directives, and Schema.org JSON-LD blocks
 * whenever route parameters, fetched category/listing data, or language change.
 */
export const MetaTags = (props: MetaTagsProps) => {
  useSeo(props);
  return null;
};
