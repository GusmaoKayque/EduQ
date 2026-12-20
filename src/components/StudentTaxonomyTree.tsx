import React, { useEffect, useMemo, useState } from 'react';
import type { TaxonomyTreeNode } from '../../shared/taxonomy';
import { Icon } from './Icon';

interface StudentTaxonomyTreeProps {
  tree: TaxonomyTreeNode[];
  loading: boolean;
  search: string;
  onResolveNode: (node: TaxonomyTreeNode) => void;
  onViewNodeQuestions: (node: TaxonomyTreeNode) => void;
  onStartExamFromNode: (node: TaxonomyTreeNode) => void;
}

const LEVEL_BADGE: Record<string, string> = {
  area: 'Área',
  specialty: 'Especialidade',
  subspecialty: 'Subespecialidade',
  subject: 'Tema',
};

function filterTreeBySearch(
  nodes: TaxonomyTreeNode[],
  query: string,
  expandedMatches: Set<string>
): TaxonomyTreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const res: TaxonomyTreeNode[] = [];
  for (const node of nodes) {
    const matchesSelf =
      node.displayName.toLowerCase().includes(q) ||
      node.slug.toLowerCase().includes(q) ||
      node.aliases.some((a) => a.toLowerCase().includes(q));
    const filteredChildren = filterTreeBySearch(node.children, q, expandedMatches);
    if (matchesSelf || filteredChildren.length > 0) {
      if (filteredChildren.length > 0) {
        expandedMatches.add(node.id);
      }
      res.push({
        ...node,
        children: matchesSelf ? node.children : filteredChildren,
      });
    }
  }
  return res;
}

export const StudentTaxonomyTree: React.FC<StudentTaxonomyTreeProps> = ({
  tree,
  loading,
  search,
  onResolveNode,
  onViewNodeQuestions,
  onStartExamFromNode,
}) => {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const { filteredTree, autoExpanded } = useMemo(() => {
    const auto = new Set<string>();
    const ft = filterTreeBySearch(tree, search, auto);
    return { filteredTree: ft, autoExpanded: auto };
  }, [tree, search]);

  useEffect(() => {
    if (search.trim()) {
      setExpanded((prev) => new Set([...prev, ...autoExpanded]));
    }
  }, [search, autoExpanded]);

  const toggleNode = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderNode = (node: TaxonomyTreeNode, depth = 0): React.ReactNode => {
    if (node.total === 0 && node.children.length === 0) return null;
    const isExpanded = expanded.has(node.id) || (Boolean(search.trim()) && autoExpanded.has(node.id));
    const hasChildren = node.children.some((c) => c.total > 0 || c.children.length > 0);
    const solved = node.solved ?? 0;
    const accuracy = node.accuracyPct ?? 0;
    const progressPct = node.total > 0 ? Math.round((solved / node.total) * 100) : 0;

    return (
      <div
        key={node.id}
        className={`flex flex-col ${depth > 0 ? 'ml-4 sm:ml-6 border-l border-outline-variant/60 pl-3' : ''}`}
      >
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col gap-2.5 transition-colors mb-2 ${
            depth === 0
              ? 'bg-surface-container border-outline-variant'
              : 'bg-surface-container-low/80 border-outline-variant/70 hover:bg-surface-container'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => hasChildren && toggleNode(node.id)}
              aria-expanded={hasChildren ? isExpanded : undefined}
              className="flex items-start gap-2 text-left min-w-0 flex-1"
            >
              {hasChildren ? (
                <Icon
                  name={isExpanded ? 'expand_more' : 'chevron_right'}
                  size={20}
                  className="text-primary-light mt-0.5 shrink-0"
                />
              ) : (
                <span className="w-5 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-semibold text-on-surface ${
                      depth === 0 ? 'text-[15px]' : 'text-[14px]'
                    }`}
                  >
                    {node.displayName}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
                    {LEVEL_BADGE[node.level] || node.level}
                  </span>
                  {node.isUnclassified && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                      Sem classificação
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-on-surface-variant">
                  <span className="font-mono font-semibold text-on-surface tabular-nums">
                    {node.total.toLocaleString('pt-BR')} {node.total === 1 ? 'questão' : 'questões'}
                  </span>
                  <span className="tabular-nums">
                    {solved} resolvida{solved === 1 ? '' : 's'}
                  </span>
                  {solved > 0 && (
                    <span
                      className={`font-semibold tabular-nums ${
                        accuracy >= 70
                          ? 'text-success'
                          : accuracy >= 50
                          ? 'text-warning'
                          : 'text-error'
                      }`}
                    >
                      {accuracy}% acerto
                    </span>
                  )}
                </div>
                <div className="mt-1.5 w-full max-w-xs h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      accuracy >= 70 ? 'bg-success' : solved > 0 ? 'bg-primary-light' : 'bg-transparent'
                    }`}
                    style={{ width: `${Math.min(100, progressPct)}%` }}
                  />
                </div>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-7">
            <button
              type="button"
              disabled={node.total === 0}
              onClick={() => onResolveNode(node)}
              className="min-h-[34px] px-3 rounded-xl bg-primary border border-primary-light/40 text-on-primary text-[12px] font-semibold inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-40"
            >
              <Icon name="play_arrow" size={16} />
              Resolver este tema
            </button>
            <button
              type="button"
              disabled={node.total === 0}
              onClick={() => onViewNodeQuestions(node)}
              className="min-h-[34px] px-3 rounded-xl bg-surface-container border border-outline-variant text-on-surface text-[12px] font-semibold inline-flex items-center gap-1 hover:bg-surface-container-high disabled:opacity-40"
            >
              <Icon name="list" size={16} className="text-primary-light" />
              Ver questões
            </button>
            <button
              type="button"
              disabled={node.total === 0}
              onClick={() => onStartExamFromNode(node)}
              className="min-h-[34px] px-3 rounded-xl bg-surface-container border border-outline-variant text-on-surface-variant text-[12px] font-semibold inline-flex items-center gap-1 hover:text-on-surface hover:bg-surface-container-high disabled:opacity-40"
            >
              <Icon name="assignment" size={16} />
              Montar simulado
            </button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="flex flex-col">{node.children.map((c) => renderNode(c, depth + 1))}</div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
        Carregando árvore de taxonomia...
      </div>
    );
  }

  if (filteredTree.length === 0) {
    return (
      <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 flex flex-col items-center text-center gap-2">
        <Icon name="account_tree" size={32} className="text-on-surface-variant" />
        <p className="text-[14px] font-semibold text-on-surface">
          Nenhum tema encontrado na árvore
        </p>
        <p className="text-[13px] text-on-surface-variant">
          Ajuste a busca ou os filtros ativos.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {filteredTree.map((root) => renderNode(root, 0))}
    </div>
  );
};
