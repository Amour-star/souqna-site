import {useMemo} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {fetchAllSubCategories, fetchCategories, fetchSubCategories} from '@/lib/api/catalog';
import {
  groupSubCategoriesByCategory,
  sortCategoriesByPriority,
  subCategoryParentId,
} from '@/lib/categories';
import type {SubCategory} from '@/types';

/** Category taxonomy, cached for the session — sorted with Properties & Vehicles first. */
export const useCategories = () => {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
    staleTime: 10 * 60 * 1000,
  });

  const categories = useMemo(
    () => sortCategoriesByPriority(query.data ?? []),
    [query.data],
  );

  return {
    categories,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
};

export const useSubCategories = (categoryId?: string | null) => {
  const queryClient = useQueryClient();
  const normalizedId = categoryId ? String(categoryId) : null;

  const query = useQuery({
    queryKey: ['subcategories', normalizedId],
    queryFn: () => fetchSubCategories(normalizedId as string),
    enabled: Boolean(normalizedId),
    staleTime: 10 * 60 * 1000,
  });

  const cachedAll = queryClient.getQueryData<SubCategory[]>(['all-subcategories']);
  const cachedForCategory = useMemo(() => {
    if (!normalizedId || !cachedAll?.length) return [];
    return cachedAll.filter(
      sub => sub.status !== 0 && subCategoryParentId(sub) === normalizedId,
    );
  }, [cachedAll, normalizedId]);

  const subCategories =
    query.data && query.data.length > 0 ? query.data : cachedForCategory;

  return {
    subCategories,
    isLoading: query.isLoading && subCategories.length === 0,
    isError: query.isError && subCategories.length === 0,
    refetch: query.refetch,
  };
};

/**
 * Full subcategory list grouped by parent category ID. Used by the homepage
 * category directory, header mega-menu, and filter tree so users can jump
 * straight to any subcategory in one click.
 */
export const useAllSubCategories = () => {
  const query = useQuery({
    queryKey: ['all-subcategories'],
    queryFn: async () => {
      try {
        return await fetchAllSubCategories();
      } catch {
        return [];
      }
    },
    staleTime: 10 * 60 * 1000,
  });

  const subCategories = useMemo(() => query.data ?? [], [query.data]);
  const byCategoryId = useMemo(
    () => groupSubCategoriesByCategory(subCategories),
    [subCategories],
  );

  return {
    subCategories,
    byCategoryId,
    isLoading: query.isLoading,
    isError: query.isError,
  };
};
