import {useEffect} from 'react';
import {SITE_URL} from '@/lib/config';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  buildCanonicalUrl,
  formatSeoTitle,
  ogLocaleForLanguage,
  type JsonLdObject,
  type MetaTagsConfig,
} from '@/lib/seoMeta';

export type SeoInput = MetaTagsConfig;

const setMetaByName = (name: string, content: string) => {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('name', name);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
};

const setMetaByProperty = (property: string, content: string) => {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[property="${property}"]`,
  );
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute('property', property);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
};

const setCanonical = (href: string) => {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
};

const STRUCTURED_DATA_ID = 'souqna-structured-data';
const MANAGED_JSONLD_ATTR = 'data-souqna-jsonld';

const decode = (value: string) => {
  try {
    return decodeURI(value).normalize('NFC');
  } catch {
    return value;
  }
};

/**
 * Server-rendered pages (api/page.ts) ship the final title, description,
 * canonical, robots, Open Graph and JSON-LD in the first response and mark the
 * document with `data-ssr-path`. While the visitor is still on that page the
 * server owns the head — rewriting it from client state could only introduce
 * conflicts (a second canonical, a second JSON-LD block, a different title
 * between what a crawler fetched and what it renders). Once the user navigates
 * client-side, ownership is released and the hook works as before.
 */
const serverOwnsHead = (): boolean => {
  const root = document.documentElement;
  const owned = root.dataset.ssrPath;
  if (!owned) return false;
  if (decode(owned) === decode(window.location.pathname)) return true;
  delete root.dataset.ssrPath;
  document.head.querySelectorAll('script[data-ssr]').forEach(element => element.remove());
  return false;
};

/**
 * Per-route document head management: title, description, canonical URL,
 * Open Graph, Twitter Cards, robots directives, and Schema.org JSON-LD.
 * Shared by the declarative `<MetaTags />` component and direct hook callers.
 */
export const useSeo = ({
  title,
  description,
  canonicalPath,
  image,
  type = 'website',
  noIndex,
  language,
  structuredData,
}: SeoInput) => {
  const serializedStructuredData = structuredData ? JSON.stringify(structuredData) : '';

  useEffect(() => {
    if (serverOwnsHead()) return undefined;

    const activeLang = language || document.documentElement.lang || 'ar';
    const fullTitle = formatSeoTitle(title, activeLang);
    const resolvedDescription = description?.trim() || DEFAULT_DESCRIPTION;
    const resolvedImage = image || DEFAULT_OG_IMAGE;
    const canonicalUrl = buildCanonicalUrl(
      canonicalPath,
      SITE_URL,
      window.location.pathname,
    );
    const siteName = activeLang.startsWith('en') ? 'Souqna' : 'سوقنا';

    document.title = fullTitle;

    setMetaByName('description', resolvedDescription);
    setMetaByName('robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    setCanonical(canonicalUrl);

    setMetaByProperty('og:title', fullTitle);
    setMetaByProperty('og:description', resolvedDescription);
    setMetaByProperty('og:type', type === 'product' ? 'product' : type);
    setMetaByProperty('og:url', canonicalUrl);
    setMetaByProperty('og:image', resolvedImage);
    setMetaByProperty('og:site_name', siteName);
    setMetaByProperty('og:locale', ogLocaleForLanguage(activeLang));

    setMetaByName('twitter:card', image ? 'summary_large_image' : 'summary');
    setMetaByName('twitter:title', fullTitle);
    setMetaByName('twitter:description', resolvedDescription);
    setMetaByName('twitter:image', resolvedImage);

    return () => {
      // Reset the indexing directive so a private page never leaves a stale
      // noindex behind for the next route.
      setMetaByName('robots', 'index, follow');
    };
  }, [title, description, canonicalPath, image, type, noIndex, language]);

  useEffect(() => {
    if (serverOwnsHead()) return undefined;

    document.getElementById(STRUCTURED_DATA_ID)?.remove();
    document.head
      .querySelectorAll(`script[${MANAGED_JSONLD_ATTR}="true"]`)
      .forEach(node => node.remove());

    if (!serializedStructuredData) return undefined;

    let items: JsonLdObject[] = [];
    try {
      const parsed = JSON.parse(serializedStructuredData) as JsonLdObject | JsonLdObject[];
      items = Array.isArray(parsed) ? parsed.filter(Boolean) : [parsed];
    } catch {
      return undefined;
    }

    const scripts: HTMLScriptElement[] = items.map((entry, index) => {
      const script = document.createElement('script');
      if (index === 0) script.id = STRUCTURED_DATA_ID;
      script.setAttribute(MANAGED_JSONLD_ATTR, 'true');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(entry);
      document.head.appendChild(script);
      return script;
    });

    return () => {
      scripts.forEach(script => script.remove());
    };
  }, [serializedStructuredData]);
};
