import {SITE} from './config.js';
import type {PageDoc} from './document.js';

/**
 * Markdown view of a server-rendered page. It only has to understand the HTML
 * this repository generates (all user text in it is already escaped).
 */
const ENTITIES: Record<string, string> = {'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' '};
const decode = (text: string) => text.replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, entity => ENTITIES[entity]);
const absolute = (url: string) => (url.startsWith('/') ? `${SITE}${url}` : url);
const attr = (tag: string, name: string) => decode(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '');

export const htmlToMarkdown = (html: string): string => {
  let out = '';
  const links: {href: string; start: number}[] = [];
  const tokens = html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').match(/<[^>]*>|[^<]+/g) ?? [];
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      out += decode(token.replace(/\s+/g, ' '));
      continue;
    }
    const closing = token.startsWith('</');
    const tag = token.match(/^<\/?([a-z0-9]+)/i)?.[1].toLowerCase() ?? '';
    const heading = tag.match(/^h([1-6])$/);
    if (heading) out += closing ? '\n\n' : `\n\n${'#'.repeat(Number(heading[1]))} `;
    else if (tag === 'a') {
      if (closing) {
        const link = links.pop();
        if (link?.href) {
          // A block element right inside <li> must not detach the bullet from its text.
    .replace(/^-\n+(?=[^-\n])/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const renderMarkdown = (doc: PageDoc): string =>
  `${htmlToMarkdown(doc.body)}\n\n---\nSource: ${SITE}${encodeURI(doc.canonicalPath)}\n`;

/** True when the Accept header names text/markdown at least as strongly as text/html. */
export const prefersMarkdown = (accept: string): boolean => {
  const quality: Record<string, number> = {};
  for (const part of accept.toLowerCase().split(',')) {
    const [type, ...params] = part.split(';').map(item => item.trim());
    const q = params.find(item => item.startsWith('q='));
    quality[type] = q ? Number(q.slice(2)) || 0 : 1;
  }
  const markdown = quality['text/markdown'] ?? 0;
  return markdown > 0 && markdown >= (quality['text/html'] ?? 0);
};
