import {describe, expect, it} from 'vitest';
import {
  countActiveFilters,
  filterSubCategories,
  filterTaxonomy,
  groupSubCategoriesByCategory,
  normalizeSearchText,
  subCategoryCount,
  subCategoryParentId,
} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';

const CATS: Category[] = [
  {id: '1', name: 'Vehicles', ar_name: 'المركبات', image: null, status: 1},
  {id: '2', name: 'Real Estate', ar_name: 'عقارات', image: null, status: 1},
  {id: '3', name: 'Hidden', ar_name: 'مخفي', image: null, status: 0},
];

const SUBS: SubCategory[] = [
  {id: '10', categoryID: '1', name: 'Cars', ar_name: 'سيارات', image: null, productsCount: 120},
  {id: '11', categoryID: '1', name: 'Motorcycles', ar_name: 'دراجات نارية', image: null, productsCount: 15},
  {id: '12', categoryID: '1', name: 'Spare Parts', ar_name: 'قطع غيار', image: null, products_count: 250},
  {id: '13', categoryID: '1', name: 'Disabled', ar_name: 'معطل', image: null, status: 0},
  {id: '20', categoryID: '2', name: 'Apartments', ar_name: 'شقق', image: null},
  {id: '21', categoryID: '2', name: 'Villas', ar_name: 'فيلات', image: null},
];

describe('category taxonomy helpers', () => {
  it('normalizes Arabic letter variants, diacritics, and Latin case', () => {
    expect(normalizeSearchText('أراضي ومَزارِع')).toBe('اراضي ومزارع');
    expect(normalizeSearchText('إلكترونيات')).toBe('الكترونيات');
    expect(normalizeSearchText('سيارة مُستعملة')).toBe('سياره مستعمله');
    expect(normalizeSearchText('  CARS  ')).toBe('cars');
  });

  it('extracts parent IDs across camelCase, snake_case, and nested category', () => {
    expect(subCategoryParentId(SUBS[0])).toBe('1');
    const legacy = {
      id: '99',
      name: 'Legacy',
      ar_name: null,
      image: null,
      category_id: '7',
    } as unknown as SubCategory;
    expect(subCategoryParentId(legacy)).toBe('7');
  });

  it('groups active subcategories by parent and sorts by count when available', () => {
    const grouped = groupSubCategoriesByCategory(SUBS);
    expect(Object.keys(grouped)).toEqual(['1', '2']);
    // Inactive subcategory '13' is omitted; sorted descending by count (250, 120, 15).
    expect(grouped['1'].map(s => s.id)).toEqual(['12', '10', '11']);
    expect(grouped['2'].map(s => s.id)).toEqual(['20', '21']);
    expect(subCategoryCount(SUBS[2])).toBe(250);
    expect(subCategoryCount(SUBS[4])).toBeNull();
  });

  it('filters taxonomy by category name or nested subcategory name in Arabic and English', () => {
    const grouped = groupSubCategoriesByCategory(SUBS);

    // Excludes inactive category '3'
    expect(filterTaxonomy(CATS, grouped, '', 'ar').map(e => e.category.id)).toEqual(['1', '2']);

    // Matches subcategory in Arabic even with variant ta marbuta / alef
    const bySub = filterTaxonomy(CATS, grouped, 'دراجات ناريه', 'ar');
    expect(bySub).toHaveLength(1);
    expect(bySub[0].category.id).toBe('1');
    expect(bySub[0].subCategories.map(s => s.id)).toEqual(['11']);

    // Matches category directly in English and returns all its subcategories
    const byCat = filterTaxonomy(CATS, grouped, 'real estate', 'ar');
    expect(byCat).toHaveLength(1);
    expect(byCat[0].category.id).toBe('2');
    expect(byCat[0].subCategories.map(s => s.id)).toEqual(['20', '21']);
  });

  it('filters a flat list of subcategories', () => {
    expect(filterSubCategories(SUBS, 'شقق', 'ar').map(s => s.id)).toEqual(['20']);
    expect(filterSubCategories(SUBS, 'cars', 'ar').map(s => s.id)).toEqual(['10']);
  });

  it('counts active filters accurately with optional route locks', () => {
    const filters = {
      categoryID: '1',
      subCategoryID: '10',
      minPrice: 100,
      maxPrice: 500,
      currency: 'USD',
      condition: 1,
      location: 'دمشق',
      attrs: {brand: 'Toyota', transmission: 'Automatic'},
    };
    // category(1) + sub(1) + price(1) + currency(1) + condition(1) + location(1) + 2 attrs = 8
    expect(countActiveFilters(filters)).toBe(8);
    expect(countActiveFilters(filters, {ignoreCategory: true})).toBe(7);
    expect(countActiveFilters(filters, {ignoreCategory: true, ignoreLocation: true})).toBe(6);
    expect(countActiveFilters({})).toBe(0);
  });
});
