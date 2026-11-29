import {useEffect, type ReactNode} from 'react';
import {useTranslation} from 'react-i18next';
import {Button} from '@/components/ui';

export interface MobileFilterDrawerProps {
  id: string;
  open: boolean;
  activeCount: number;
  resultsCount?: number;
  onClose: () => void;
  onClear?: () => void;
  children: ReactNode;
}

/**
 * Responsive filter container:
 * - On desktop (>= 1000px): renders inline as the left/right 280px sidebar.
 * - On mobile/tablet (< 1000px): slides up as an ergonomic bottom sheet with
 *   drag handle, sticky header, scrollable body, and thumb-zone Apply/Clear bar.
 */
export const MobileFilterDrawer = ({
  id,
  open,
  activeCount,
  resultsCount,
  onClose,
  onClear,
  children,
}: MobileFilterDrawerProps) => {
  const {t} = useTranslation();

  useEffect(() => {
    if (!open) return undefined;

    const isMobileSheet = typeof window !== 'undefined' && window.innerWidth < 1000;
    const prevOverflow = document.body.style.overflow;
    if (isMobileSheet) {
      document.body.style.overflow = 'hidden';
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      if (isMobileSheet) {
        document.body.style.overflow = prevOverflow;
      }
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const applyLabel =
    typeof resultsCount === 'number'
      ? t('search.resultsCount', {count: resultsCount})
      : t('common.close');

  return (
    <>
      {open ? (
        <div
          className="filters-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
      ) : null}

      <div
        id={id}
        className={`filters-panel${open ? ' filters-panel--open' : ''}`}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? 'true' : undefined}
        aria-label={open ? t('search.showFilters') : undefined}>
        <div className="filters-sheet__handle" aria-hidden="true" />

        <div className="filters-sheet__header">
          <h2 className="filters-sheet__title">
            {activeCount > 0
              ? t('search.filterCount', {count: activeCount})
              : t('search.showFilters')}
          </h2>
          <button
            type="button"
            className="icon-btn filters-sheet__close"
            aria-label={t('common.close')}
            onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="filters-sheet__body">{children}</div>

        <div className="filters-sheet__footer">
          {onClear && activeCount > 0 ? (
            <Button variant="secondary" onClick={onClear}>
              {t('search.clearFilters')}
            </Button>
          ) : null}
          <Button variant="primary" block onClick={onClose}>
            {applyLabel}
          </Button>
        </div>
      </div>
    </>
  );
};
