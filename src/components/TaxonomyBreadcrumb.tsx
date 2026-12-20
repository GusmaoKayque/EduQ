import React from 'react';
import type { TaxonomyBreadcrumbItem } from '../../shared/taxonomy';
import { Icon } from './Icon';

interface TaxonomyBreadcrumbProps {
  items?: TaxonomyBreadcrumbItem[];
  onSelectNode?: (node: TaxonomyBreadcrumbItem) => void;
  className?: string;
}

export const TaxonomyBreadcrumb: React.FC<TaxonomyBreadcrumbProps> = ({
  items,
  onSelectNode,
  className = '',
}) => {
  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label="Caminho do tema"
      className={`flex flex-wrap items-center gap-1 text-[12px] text-on-surface-variant ${className}`}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={item.id}>
            {idx > 0 && (
              <Icon name="chevron_right" size={14} className="text-on-surface-variant/60 shrink-0" />
            )}
            {onSelectNode ? (
              <button
                type="button"
                onClick={() => onSelectNode(item)}
                className={`hover:text-primary-light hover:underline transition-colors text-left ${
                  isLast ? 'font-semibold text-on-surface' : 'font-medium'
                }`}
              >
                {item.displayName}
              </button>
            ) : (
              <span className={isLast ? 'font-semibold text-on-surface' : 'font-medium'}>
                {item.displayName}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
