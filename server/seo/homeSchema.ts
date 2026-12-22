import {BRAND, BRAND_EN, BUSINESS_ADDRESS, BUSINESS_PHONE, SITE, STORE_LINKS, SUPPORT_EMAIL} from './config.js';
import {escapeHtml} from './text.js';

/** Questions shown on the home page; wording matches public/faq.html. */
export const HOME_FAQ = [
  {q: 'ما هو سوقنا؟', a: 'سوقنا منصة إلكترونية سورية آمنة وموثوقة للبيع والشراء، تتيح للأفراد والشركات نشر الإعلانات والبحث عن السيارات والعقارات والموبايلات والأثاث والخدمات والوظائف والتواصل المباشر بين البائعين والمشترين عبر الموقع والتطبيق.'},
  {q: 'هل التسجيل في سوقنا مجاني؟', a: 'نعم، إنشاء الحساب في سوقنا مجاني بالكامل دون أي رسوم خفية. يمكنك التسجيل خلال أقل من دقيقة واستخدام الحساب نفسه على الموقع وتطبيق الهاتف.'},
  {q: 'هل هناك رسوم على نشر الإعلانات؟', a: 'لا، نشر الإعلانات الأساسية على سوقنا مجاني تماماً.'},
];

export const faqSection = (): string =>
  `<section aria-labelledby="faq-h"><h2 id="faq-h">الأسئلة الشائعة</h2>${HOME_FAQ.map(
    item => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`,
  ).join('')}<p><a href="/faq.html">كل الأسئلة الشائعة</a></p></section>`;

const organizationLd = () => {
  const address = Object.fromEntries(Object.entries(BUSINESS_ADDRESS).filter(([, value]) => value));
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE}/#organization`,
    name: BRAND_EN,
    alternateName: BRAND,
    url: `${SITE}/`,
    logo: {'@type': 'ImageObject', url: `${SITE}/logo.png`, width: 512, height: 512},
    description: 'منصة سورية مجانية للبيع والشراء تعمل على الويب وعلى أندرويد وآيفون.',
    email: SUPPORT_EMAIL,
    ...(BUSINESS_PHONE ? {telephone: BUSINESS_PHONE} : {}),
    ...(Object.keys(address).length ? {address: {'@type': 'PostalAddress', ...address}} : {}),
    areaServed: {'@type': 'Country', name: 'Syria'},
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: SUPPORT_EMAIL,
        ...(BUSINESS_PHONE ? {telephone: BUSINESS_PHONE} : {}),
        url: `${SITE}/support.html`,
        availableLanguage: ['ar', 'en'],
      },
    ],
    sameAs: [STORE_LINKS.android, STORE_LINKS.ios],
  };
};

export const homeLd = () => [
  organizationLd(),
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    name: `${BRAND_EN} – ${BRAND}`,
    url: `${SITE}/`,
    inLanguage: 'ar',
    publisher: {'@id': `${SITE}/#organization`},
    // /search?q= is a working public search page (it is noindex, which is fine for a SearchAction target).
    potentialAction: {
      '@type': 'SearchAction',
      target: {'@type': 'EntryPoint', urlTemplate: `${SITE}/search?q={search_term_string}`},
      'query-input': 'required name=search_term_string',
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `${BRAND_EN} classified ads`,
    serviceType: 'Online classified ads marketplace',
    provider: {'@id': `${SITE}/#organization`},
    areaServed: {'@type': 'Country', name: 'Syria'},
    offers: {'@type': 'Offer', price: 0, priceCurrency: 'USD', description: 'Posting basic ads is free'},
  },
  {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    name: BRAND_EN,
    operatingSystem: 'Android, iOS',
    applicationCategory: 'ShoppingApplication',
    installUrl: [STORE_LINKS.android, STORE_LINKS.ios],
    publisher: {'@id': `${SITE}/#organization`},
    offers: {'@type': 'Offer', price: 0, priceCurrency: 'USD'},
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOME_FAQ.map(item => ({'@type': 'Question', name: item.q, acceptedAnswer: {'@type': 'Answer', text: item.a}})),
  },
];
