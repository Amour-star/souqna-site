import {describe, expect, it, vi} from 'vitest';
import {
  buildReassignProductInput,
  bulkReassignProducts,
  needsReassignment,
} from '@/lib/bulkReassign';
import type {ID, Product} from '@/types';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: '101',
  userID: '42',
  name: 'Toyota Corolla 2021',
  ar_name: null,
  description: 'Well-maintained family sedan in Damascus.',
  ar_description: null,
  price: 14500,
  currency: 'USD',
  categoryID: '1',
  subCategoryID: '11',
  location: 'Damascus, Mezzeh',
  ar_location: null,
  city_id: 1,
  lat: '33.501',
  long: '36.255',
  contactInfo: '+963944123456',
  condition: 2,
  negotiable: true,
  date: null,
  expDate: null,
  created_at: '2026-01-15T10:00:00Z',
  updated_at: '2026-01-15T10:00:00Z',
  custom_fields: JSON.stringify([
    {name: 'Year', value: '2021'},
    {name: 'Mileage', value: '45000'},
  ]),
  images: [{id: '1', productID: '101', path: 'products/corolla.jpg'}],
  status: 1,
  ...overrides,
});

describe('needsReassignment', () => {
  it('returns false when both category and subcategory match the target', () => {
    const product = makeProduct({categoryID: '1', subCategoryID: '11'});
    expect(needsReassignment(product, {categoryID: '1', subCategoryID: '11'})).toBe(false);
  });

  it('returns true when subcategory differs inside the same category', () => {
    const product = makeProduct({categoryID: '1', subCategoryID: '11'});
    expect(needsReassignment(product, {categoryID: '1', subCategoryID: '12'})).toBe(true);
  });

  it('returns true when parent category differs', () => {
    const product = makeProduct({categoryID: '1', subCategoryID: '11'});
    expect(needsReassignment(product, {categoryID: '2', subCategoryID: '21'})).toBe(true);
  });
});

describe('buildReassignProductInput', () => {
  it('preserves existing listing fields and custom fields when changing subcategory in the same category', () => {
    const product = makeProduct();
    const input = buildReassignProductInput(product, {categoryID: '1', subCategoryID: '15'});

    expect(input.name).toBe('Toyota Corolla 2021');
    expect(input.description).toBe('Well-maintained family sedan in Damascus.');
    expect(input.price).toBe('14500');
    expect(input.currency).toBe('USD');
    expect(input.categoryID).toBe('1');
    expect(input.subCategoryID).toBe('15');
    expect(input.location).toBe('Damascus, Mezzeh');
    expect(input.cityId).toBe(1);
    expect(input.condition).toBe(2);
    expect(input.negotiable).toBe(true);
    expect(input.images).toEqual([]);
    expect(input.customFields).toEqual([
      {name: 'Year', value: '2021'},
      {name: 'Mileage', value: '45000'},
    ]);
  });

  it('clears custom fields when moving a listing to a different parent category', () => {
    const product = makeProduct();
    const input = buildReassignProductInput(product, {categoryID: '4', subCategoryID: '42'});

    expect(input.categoryID).toBe('4');
    expect(input.subCategoryID).toBe('42');
    expect(input.customFields).toEqual([]);
    expect(input.images).toEqual([]);
  });
});

describe('bulkReassignProducts', () => {
  it('skips listings that already match the target category and subcategory', async () => {
    const alreadyMatching = makeProduct({id: '1', categoryID: '3', subCategoryID: '31'});
    const needsMove = makeProduct({id: '2', categoryID: '1', subCategoryID: '11'});
    const update = vi.fn().mockResolvedValue(null);
    const progress: [number, number][] = [];

    const result = await bulkReassignProducts(
      [alreadyMatching, needsMove],
      {categoryID: '3', subCategoryID: '31'},
      {
        update,
        concurrency: 2,
        onProgress: (done, total) => progress.push([done, total]),
      },
    );

    expect(result.skippedIds).toEqual(['1']);
    expect(result.succeededIds).toEqual(['2']);
    expect(result.failed).toEqual([]);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      '2',
      expect.objectContaining({categoryID: '3', subCategoryID: '31'}),
    );
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ]);
  });

  it('hydrates full listing details when description is missing before updating', async () => {
    const partial = makeProduct({
      id: '55',
      description: '',
      categoryID: '1',
      subCategoryID: '11',
    });
    const full = makeProduct({
      id: '55',
      description: 'Hydrated full description',
      categoryID: '1',
      subCategoryID: '11',
    });
    const fetchDetail = vi.fn().mockResolvedValue(full);
    const update = vi.fn().mockResolvedValue(full);

    const result = await bulkReassignProducts(
      [partial],
      {categoryID: '1', subCategoryID: '19'},
      {fetchDetail, update},
    );

    expect(fetchDetail).toHaveBeenCalledWith('55');
    expect(update).toHaveBeenCalledWith(
      '55',
      expect.objectContaining({
        description: 'Hydrated full description',
        subCategoryID: '19',
      }),
    );
    expect(result.succeededIds).toEqual(['55']);
  });

  it('isolates per-item failures so successful listings still complete', async () => {
    const first = makeProduct({id: '10', categoryID: '1', subCategoryID: '11'});
    const second = makeProduct({id: '20', categoryID: '1', subCategoryID: '11'});
    const third = makeProduct({id: '30', categoryID: '1', subCategoryID: '11'});

    const boom = new Error('Network timeout');
    const update = vi.fn().mockImplementation(async (id: ID) => {
      if (id === '20') throw boom;
      return null;
    });

    const result = await bulkReassignProducts(
      [first, second, third],
      {categoryID: '2', subCategoryID: '22'},
      {update, concurrency: 2},
    );

    expect(result.succeededIds.sort()).toEqual(['10', '30']);
    expect(result.failed).toEqual([{id: '20', error: boom}]);
    expect(result.skippedIds).toEqual([]);
  });
});
