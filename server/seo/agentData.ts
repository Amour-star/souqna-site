import {AGENT_PAGE_SIZE, type AgentToolName} from '../../src/lib/agentTools.js';
import type {Backend} from './backend.js';
import {SITE} from './config.js';
import {arabicName, categoryPath, isIndexableListing, listingCity, listingPath, listingState, type Product} from './model.js';
import {clip, isUuid, stripContactDetails, usablePrice} from './text.js';

/**
 * Runs an agent tool against a `Backend`. Used by the MCP server and by WebMCP
 * in the browser, so both return the same contact-free view of a listing.
 */
const summary = (product: Product, descriptionLength: number) => {
  const price = usablePrice(product.price);
  return {
    id: product.id,
    title: stripContactDetails(product.name),
    url: `${SITE}${encodeURI(listingPath(product))}`,
    price,
    currency: price === null ? null : String(product.currency || 'USD').toUpperCase(),
    city: listingCity(product) || null,
    description: clip(stripContactDetails(product.description || product.ar_description), descriptionLength),
  };
};

export const runAgentTool = async (backend: Backend, name: AgentToolName, args: Record<string, unknown>): Promise<unknown> => {
  if (name === 'list_categories') {
    const categories = await backend.categories();
    return categories.map(category => ({id: category.id, name: category.name, arabicName: arabicName(category), url: `${SITE}${categoryPath(category.id)}`}));
  }
  if (name === 'get_listing') {
    const id = String(args.id ?? '');
    if (!isUuid(id)) throw new Error('id must be a listing UUID');
    const result = await backend.detail(id);
    if (result.kind === 'error') throw new Error('Souqna is temporarily unavailable');
    const state = result.kind === 'ok' ? listingState(result.product) : null;
    if (result.kind !== 'ok' || state === 'paused' || state === 'expired') throw new Error('listing not found');
    return {...summary(result.product, 2000), sold: state === 'sold'};
  }
  const page = Math.min(Math.max(Math.floor(Number(args.page)) || 1, 1), 1000);
  const query = String(args.query ?? '').trim().slice(0, 100);
  const categoryID = String(args.categoryID ?? '');
  if (categoryID && !isUuid(categoryID)) throw new Error('categoryID must be a category UUID');
  const feed = await backend.search(
    {...(query ? {productName: query} : {}), ...(categoryID ? {categoryID} : {})},
    page,
    AGENT_PAGE_SIZE,
  );
  return {total: feed.total, page, listings: feed.items.filter(item => isIndexableListing(item)).map(item => summary(item, 200))};
};
