import {fetchProduct, updateProduct, type ProductInput} from '@/lib/api/products';
import {parseCustomFields} from '@/lib/format';
import type {ID, Product} from '@/types';

export interface ReassignTarget {
  categoryID: ID;
  subCategoryID: ID;
}

/** True when the listing's current category or subcategory differs from the target. */
export const needsReassignment = (product: Product, target: ReassignTarget): boolean =>
  String(product.categoryID ?? '') !== String(target.categoryID) ||
  String(product.subCategoryID ?? '') !== String(target.subCategoryID);

/**
 * Builds a complete `ProductInput` payload for `updateProduct` that preserves
 * every existing listing field while switching category and subcategory.
 *
 * Custom attributes are kept when staying inside the same parent category
 * (only changing subcategory) and cleared when moving to a different parent
 * category whose attribute schema does not match.
 */
export const buildReassignProductInput = (
  product: Product,
  target: ReassignTarget,
): ProductInput => {
  const sameCategory = String(product.categoryID ?? '') === String(target.categoryID);
  const customFields = sameCategory
    ? parseCustomFields(product.custom_fields).map(field => ({
        name: field.name,
        value: field.value,
      }))
    : [];

  return {
    name: (product.name ?? '').trim(),
    description: (product.description ?? '').trim(),
    price: String(Math.round(Number(product.price) || 0)),
    currency: product.currency || 'USD',
    categoryID: String(target.categoryID),
    subCategoryID: String(target.subCategoryID),
    contactInfo: (product.contactInfo ?? '').trim(),
    location: (product.location ?? '').trim(),
    lat: product.lat != null && product.lat !== '' ? String(product.lat) : '',
    long: product.long != null && product.long !== '' ? String(product.long) : '',
    cityId: product.city_id ?? undefined,
    condition: product.condition ? Number(product.condition) : null,
    negotiable: Boolean(product.negotiable),
    customFields,
    images: [],
  };
};

export interface BulkReassignResult {
  succeededIds: ID[];
  skippedIds: ID[];
  failed: {id: ID; error: unknown}[];
}

export interface BulkReassignDeps {
  fetchDetail?: (id: ID) => Promise<Product>;
  update?: (id: ID, input: ProductInput) => Promise<Product | null>;
  concurrency?: number;
  onProgress?: (completed: number, total: number) => void;
}

/**
 * Reassigns categories/subcategories for a batch of listings with bounded
 * concurrency, per-item failure isolation, and live progress reporting.
 */
export const bulkReassignProducts = async (
  products: Product[],
  target: ReassignTarget,
  deps: BulkReassignDeps = {},
): Promise<BulkReassignResult> => {
  const fetchDetail = deps.fetchDetail ?? fetchProduct;
  const update = deps.update ?? updateProduct;
  const concurrency = Math.max(1, deps.concurrency ?? 3);

  const succeededIds: ID[] = [];
  const skippedIds: ID[] = [];
  const failed: {id: ID; error: unknown}[] = [];

  const total = products.length;
  let completed = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < products.length) {
      const current = products[cursor];
      cursor += 1;

      if (!needsReassignment(current, target)) {
        skippedIds.push(current.id);
        completed += 1;
        deps.onProgress?.(completed, total);
        continue;
      }

      try {
        // Hydrate full details if the list endpoint omitted the description.
        const hydrated =
          current.description && current.description.trim().length > 0
            ? current
            : await fetchDetail(current.id).catch(() => current);
        const input = buildReassignProductInput(hydrated, target);
        await update(current.id, input);
        succeededIds.push(current.id);
      } catch (error) {
        failed.push({id: current.id, error});
      } finally {
        completed += 1;
        deps.onProgress?.(completed, total);
      }
    }
  };

  const workers = Array.from({length: Math.min(concurrency, total)}, () => worker());
  await Promise.all(workers);

  return {succeededIds, skippedIds, failed};
};
