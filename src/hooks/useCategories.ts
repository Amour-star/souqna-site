import {useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import {fetchAllSubCategories, fetchCategories, fetchSubCategories} from '@/lib/api/catalog';
import {groupSubCategoriesByCategory, sortCategoriesByPriority} from '@/lib/categories';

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
  const query = useQuery({
    queryKey: ['subcategories', categoryId],
    queryFn: () => fetchSubCategories(categoryId as string),
    enabled: Boolean(categoryId),
    staleTime: 10 * 60 * 1000,
  });

  return {
    subCategories: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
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
