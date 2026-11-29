import {api} from './client';
import {sortCategoriesByPriority, subCategoryParentId} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';

/**
 * Categories and subcategories come from the backend admin panel — never
 * hardcoded here, so web and mobile always show the same taxonomy.
 */

const unwrapList = <T,>(payload: any): T[] => {
  if (Array.isArray(payload)) return payload as T[];
  if (Array.isArray(payload?.data)) return payload.data as T[];
  if (Array.isArray(payload?.data?.data)) return payload.data.data as T[];
  if (Array.isArray(payload?.subCategories)) return payload.subCategories as T[];
  if (Array.isArray(payload?.sub_categories)) return payload.sub_categories as T[];
  if (Array.isArray(payload?.categories)) return payload.categories as T[];
  return [];
};

export const fetchCategories = async (): Promise<Category[]> => {
  // `categories` is the newer public endpoint; `viewCategories` is the legacy
  // one the mobile app still falls back to. Try both, same as mobile.
  try {
    const {data} = await api.get('categories');
    const list = unwrapList<Category>(data);
    if (list.length) return sortCategoriesByPriority(list);
  } catch {
    /* fall through to the legacy endpoint */
  }
  const {data} = await api.get('viewCategories');
  return sortCategoriesByPriority(unwrapList<Category>(data));
};

export const fetchAllSubCategories = async (): Promise<SubCategory[]> => {
  const {data} = await api.get('viewSubCategories');
  return unwrapList<SubCategory>(data);
};

export const fetchSubCategories = async (categoryId: string): Promise<SubCategory[]> => {
  const targetId = String(categoryId);
  try {
    const {data} = await api.get(`subCategoriesByCategory/${encodeURIComponent(targetId)}`);
    const list = unwrapList<SubCategory>(data);
    if (list.length) return list;
  } catch {
    /* fall through to viewSubCategories filtered client-side */
  }

  // Fallback: pull from the full subcategory catalog if the per-category route
  // fails, times out, or answers with an empty payload.
  const all = await fetchAllSubCategories();
  return all.filter(sub => sub.status !== 0 && subCategoryParentId(sub) === targetId);
};
