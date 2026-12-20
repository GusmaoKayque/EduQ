import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  TaxonomyDuplicateSuggestion,
  TaxonomyGapConfig,
  TaxonomyGapItem,
  TaxonomyNodeRecord,
  TaxonomyTreeNode,
} from '../../../shared/taxonomy';
import { Icon } from '../../components/Icon';
import { api } from '../../services/api';

interface AdminTaxonomyTreeViewProps {
  onFilterTableByNode: (node: TaxonomyTreeNode) => void;
  onCreateQuestionForNode: (prefill: {
    specialtyId: string;
    subspecialtyId?: string | null;
    subjectId?: string | null;
    topic?: string;
  }) => void;
  onNotify: (msg: string) => void;
}

const GAP_BADGE: Record<'red' | 'yellow' | 'green', { label: string; cls: string }> = {
  red: { label: 'Crítico', cls: 'bg-error-container text-on-error-container border border-error/40' },
  yellow: { label: 'Atenção', cls: 'bg-warning-container text-on-warning-container border border-warning/40' },
  green: { label: 'OK', cls: 'bg-success-container text-on-success-container border border-success/40' },
};

function findNodePath(
  nodes: TaxonomyTreeNode[],
  targetId: string,
  trail: TaxonomyTreeNode[] = []
): TaxonomyTreeNode[] | null {
  for (const n of nodes) {
    const next = [...trail, n];
    if (n.id === targetId) return next;
    const found = findNodePath(n.children, targetId, next);
    if (found) return found;
  }
  return null;
}

export const AdminTaxonomyTreeView: React.FC<AdminTaxonomyTreeViewProps> = ({
  onFilterTableByNode,
  onCreateQuestionForNode,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'tree' | 'gaps' | 'manage'>('tree');
  const [tree, setTree] = useState<TaxonomyTreeNode[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [gapConfig, setGapConfig] = useState<TaxonomyGapConfig>({
    minQuestionsPerTopic: 10,
    difficultyTargets: { facil: 30, media: 50, dificil: 20 },
  });
  const [gaps, setGaps] = useState<TaxonomyGapItem[]>([]);
  const [unmapped, setUnmapped] = useState<TaxonomyNodeRecord[]>([]);
  const [duplicates, setDuplicates] = useState<TaxonomyDuplicateSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [search, setSearch] = useState('');

  // Management modals / inline state
  const [editingNode, setEditingNode] = useState<{
    id: string;
    displayName: string;
    sortOrder: number;
    active: boolean;
  } | null>(null);
  const [mergePreview, setMergePreview] = useState<{
    source: TaxonomyNodeRecord;
    target: TaxonomyNodeRecord;
    sourceQuestionsCount: number;
    targetQuestionsCount: number;
    sourceChildrenCount: number;
  } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.getTaxonomyTree({ includeAdminStats: true, includeInactive: true, status: 'all' }),
      api.getAdminTaxonomyGaps({ status: 'all' }),
      api.getAdminTaxonomyUnmapped(),
      api.getAdminTaxonomyDuplicates(0.8),
    ])
      .then(([treeRes, gapsRes, unmappedRes, dupRes]) => {
        setTree(treeRes.tree);
        setTotalQuestions(treeRes.totalQuestions);
        if (treeRes.gapConfig) setGapConfig(treeRes.gapConfig);
        setGaps(gapsRes.items);
        setUnmapped(unmappedRes.items);
        setDuplicates(dupRes.items);
      })
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Erro ao carregar taxonomia.'))
      .finally(() => setLoading(false));
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const areas = useMemo(() => tree.filter((n) => n.level === 'area'), [tree]);

  const toggleNode = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleNewQuestionFromNode = (node: TaxonomyTreeNode) => {
    const trail = findNodePath(tree, node.id) || [node];
    const spec = trail.find((n) => n.level === 'specialty');
    const sub = trail.find((n) => n.level === 'subspecialty' && !n.isUnclassified);
    const subj = trail.find((n) => n.level === 'subject' && !n.isUnclassified);
    onCreateQuestionForNode({
      specialtyId: spec?.slug || 'clinica-medica',
      subspecialtyId: sub?.slug || null,
      subjectId: subj?.slug || null,
      topic: subj?.displayName || sub?.displayName || spec?.displayName || '',
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const saved = await api.updateAdminTaxonomySettings(gapConfig);
      setGapConfig(saved);
      onNotify('Metas de lacuna atualizadas.');
      loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar metas.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveNodeEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNode) return;
    try {
      await api.updateAdminTaxonomyNode(editingNode.id, {
        displayName: editingNode.displayName,
        sortOrder: editingNode.sortOrder,
        active: editingNode.active,
      });
      setEditingNode(null);
      onNotify('Nó atualizado.');
      loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar nó.');
    }
  };

  const handleMapSpecialty = async (specialtyNodeId: string, areaNodeId: string) => {
    try {
      await api.mapSpecialtyToArea(specialtyNodeId, areaNodeId);
      onNotify('Especialidade mapeada para a área.');
      loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao mapear especialidade.');
    }
  };

  const openMergePreview = async (dup: TaxonomyDuplicateSuggestion) => {
    try {
      const preview = await api.previewMergeTaxonomyNodes(dup.source.id, dup.target.id);
      setMergePreview({
        source: dup.source,
        target: dup.target,
        sourceQuestionsCount: preview.sourceQuestionsCount,
        targetQuestionsCount: preview.targetQuestionsCount,
        sourceChildrenCount: preview.sourceChildrenCount,
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao pré-visualizar mesclagem.');
    }
  };

  const confirmMerge = async () => {
    if (!mergePreview) return;
    try {
      const res = await api.mergeTaxonomyNodes(mergePreview.source.id, mergePreview.target.id);
      setMergePreview(null);
      onNotify(`Mesclagem concluída: ${res.movedQuestions} questão(ões) atualizada(s).`);
      loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao mesclar nós.');
    }
  };

  const filteredTree = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tree;
    const filter = (nodes: TaxonomyTreeNode[]): TaxonomyTreeNode[] => {
      const out: TaxonomyTreeNode[] = [];
      for (const n of nodes) {
        const matchSelf = n.displayName.toLowerCase().includes(q) || n.slug.toLowerCase().includes(q);
        const kids = filter(n.children);
        if (matchSelf || kids.length > 0) {
          out.push({ ...n, children: matchSelf ? n.children : kids });
        }
      }
      return out;
    };
    return filter(tree);
  }, [tree, search]);

  const renderAdminNode = (node: TaxonomyTreeNode, depth = 0): React.ReactNode => {
    const isExpanded = expanded.has(node.id) || Boolean(search.trim());
    const hasChildren = node.children.length > 0;
    const stats = node.adminStats;
    const gapInfo = stats?.gap;
    const badge = gapInfo ? GAP_BADGE[gapInfo.status] : GAP_BADGE.green;

    return (
      <div
        key={node.id}
        className={`flex flex-col ${depth > 0 ? 'ml-4 border-l border-outline-variant/60 pl-3' : ''}`}
      >
        <div className="rounded-2xl bg-surface-container border border-outline-variant p-3 mb-2 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  aria-label={isExpanded ? `Recolher ${node.displayName}` : `Expandir ${node.displayName}`}
                  onClick={() => toggleNode(node.id)}
                  className="text-primary-light hover:bg-surface-container-high rounded-lg p-0.5"
                >
                  <Icon name={isExpanded ? 'expand_more' : 'chevron_right'} size={18} />
                </button>
              ) : (
                <span className="w-5 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => onFilterTableByNode(node)}
                className="font-semibold text-[13px] text-on-surface hover:text-primary-light hover:underline text-left"
              >
                {node.displayName}
              </button>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge.cls}`}>
                {badge.label}
              </span>
              {!node.active && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant">
                  Inativo
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNewQuestionFromNode(node)}
                className="min-h-[30px] px-2.5 rounded-lg bg-primary-container border border-primary-light/40 text-on-primary-container text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
              >
                <Icon name="add" size={14} />
                Nova questão neste tema
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditingNode({
                    id: node.id,
                    displayName: node.displayName,
                    sortOrder: node.sortOrder,
                    active: node.active,
                  })
                }
                className="min-h-[30px] px-2 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface-variant text-[11px] font-semibold hover:text-on-surface"
              >
                Editar
              </button>
            </div>
          </div>

          {stats && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-7 text-[11px] text-on-surface-variant">
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                Total: {node.total.toLocaleString('pt-BR')}
              </span>
              <span className="tabular-nums">
                Dif: F {stats.byDifficulty.facil} · M {stats.byDifficulty.media} · D {stats.byDifficulty.dificil}
                {stats.byDifficulty.semInfo > 0 ? ` · S/I ${stats.byDifficulty.semInfo}` : ''}
              </span>
              <span className="tabular-nums">
                Exp. alt: {stats.completeAltExplanationsPct}%
              </span>
              <span className="tabular-nums">
                Origem: Imp {stats.byOrigin.importada} · IA {stats.byOrigin.ia} · Man {stats.byOrigin.manual}
              </span>
              <span className="tabular-nums">
                Provas: Rev {stats.byExam.revalida} · EN {stats.byExam.enamed} · Ger {stats.byExam.geral}
              </span>
            </div>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div className="flex flex-col">{node.children.map((c) => renderAdminNode(c, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-abas da Árvore */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Seções de taxonomia"
          className="inline-grid grid-cols-3 p-1 rounded-2xl bg-surface-container border border-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'tree'}
            onClick={() => setSubTab('tree')}
            className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold ${
              subTab === 'tree' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            Árvore ({totalQuestions.toLocaleString('pt-BR')})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'gaps'}
            onClick={() => setSubTab('gaps')}
            className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold ${
              subTab === 'gaps' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            Mapa de lacunas
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'manage'}
            onClick={() => setSubTab('manage')}
            className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold ${
              subTab === 'manage' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            Gestão ({unmapped.length + duplicates.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={api.getAdminTaxonomyGapsExportUrl({ format: 'csv', status: 'all' })}
            download="eduq-lacunas-taxonomia.csv"
            className="min-h-[38px] px-3.5 rounded-xl bg-surface-container border border-outline text-on-surface text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
          >
            <Icon name="download" size={16} className="text-primary-light" />
            Exportar lacunas (CSV)
          </a>
          <a
            href={api.getAdminTaxonomyGapsExportUrl({ format: 'json', status: 'all' })}
            download="eduq-lacunas-taxonomia.json"
            className="min-h-[38px] px-3.5 rounded-xl bg-surface-container border border-outline text-on-surface text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
          >
            <Icon name="data_object" size={16} className="text-primary-light" />
            JSON
          </a>
        </div>
      </div>

      {editingNode && (
        <form
          onSubmit={handleSaveNodeEdit}
          className="bg-surface-container border border-primary-light/50 rounded-2xl p-4 flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-1 flex-1 min-w-[200px]">
            <span className="text-[11px] font-semibold text-on-surface-variant">Nome de exibição</span>
            <input
              type="text"
              value={editingNode.displayName}
              onChange={(e) => setEditingNode({ ...editingNode, displayName: e.target.value })}
              className="min-h-[38px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1 w-24">
            <span className="text-[11px] font-semibold text-on-surface-variant">Ordem</span>
            <input
              type="number"
              value={editingNode.sortOrder}
              onChange={(e) =>
                setEditingNode({ ...editingNode, sortOrder: Number(e.target.value) || 0 })
              }
              className="min-h-[38px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
            />
          </label>
          <label className="inline-flex items-center gap-2 min-h-[38px] text-[12px] font-semibold text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={editingNode.active}
              onChange={(e) => setEditingNode({ ...editingNode, active: e.target.checked })}
              className="w-4 h-4 accent-primary"
            />
            Ativo
          </label>
          <button
            type="submit"
            className="min-h-[38px] px-4 rounded-xl bg-primary text-on-primary text-[12px] font-semibold"
          >
            Salvar nó
          </button>
          <button
            type="button"
            onClick={() => setEditingNode(null)}
            className="min-h-[38px] px-3 rounded-xl bg-surface-container-low border border-outline-variant text-[12px]"
          >
            Cancelar
          </button>
        </form>
      )}

      {mergePreview && (
        <div className="bg-warning-container/30 border border-warning/60 rounded-2xl p-4 flex flex-col gap-3">
          <div className="text-[13px] text-on-surface font-semibold">
            Confirmar mesclagem: "{mergePreview.source.displayName}" → "{mergePreview.target.displayName}"
          </div>
          <p className="text-[12px] text-on-surface-variant">
            Impacto estimado: <strong>{mergePreview.sourceQuestionsCount}</strong> questão(ões) e{' '}
            <strong>{mergePreview.sourceChildrenCount}</strong> nó(s) filho(s) serão redirecionados na mesma transação.
            O destino já possui {mergePreview.targetQuestionsCount} questão(ões).
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmMerge}
              className="min-h-[36px] px-4 rounded-xl bg-primary text-on-primary text-[12px] font-semibold"
            >
              Confirmar mesclagem
            </button>
            <button
              type="button"
              onClick={() => setMergePreview(null)}
              className="min-h-[36px] px-3 rounded-xl bg-surface-container border border-outline-variant text-[12px]"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[13px] text-on-surface-variant">
          Carregando taxonomia...
        </div>
      ) : subTab === 'tree' ? (
        <div className="flex flex-col gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar área, especialidade, subespecialidade ou tema..."
            className="min-h-[42px] w-full rounded-xl bg-surface-container border border-outline px-4 text-[13px] text-on-surface"
          />
          {filteredTree.map((root) => renderAdminNode(root, 0))}
        </div>
      ) : subTab === 'gaps' ? (
        <div className="flex flex-col gap-4">
          <form
            onSubmit={handleSaveSettings}
            className="bg-surface-container border border-outline-variant rounded-2xl p-4 flex flex-wrap items-end gap-3"
          >
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Meta mínima por tema
              </span>
              <input
                type="number"
                min={1}
                value={gapConfig.minQuestionsPerTopic}
                onChange={(e) =>
                  setGapConfig({ ...gapConfig, minQuestionsPerTopic: Number(e.target.value) || 10 })
                }
                className="min-h-[38px] w-28 rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-variant">Meta Fácil (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={gapConfig.difficultyTargets.facil}
                onChange={(e) =>
                  setGapConfig({
                    ...gapConfig,
                    difficultyTargets: { ...gapConfig.difficultyTargets, facil: Number(e.target.value) || 0 },
                  })
                }
                className="min-h-[38px] w-24 rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-variant">Meta Média (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={gapConfig.difficultyTargets.media}
                onChange={(e) =>
                  setGapConfig({
                    ...gapConfig,
                    difficultyTargets: { ...gapConfig.difficultyTargets, media: Number(e.target.value) || 0 },
                  })
                }
                className="min-h-[38px] w-24 rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-variant">Meta Difícil (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                value={gapConfig.difficultyTargets.dificil}
                onChange={(e) =>
                  setGapConfig({
                    ...gapConfig,
                    difficultyTargets: { ...gapConfig.difficultyTargets, dificil: Number(e.target.value) || 0 },
                  })
                }
                className="min-h-[38px] w-24 rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[38px] px-4 rounded-xl bg-primary text-on-primary text-[12px] font-semibold disabled:opacity-60"
            >
              {savingSettings ? 'Salvando...' : 'Salvar metas'}
            </button>
          </form>

          <div className="bg-surface-container border border-outline-variant rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-surface-container-low border-b border-outline-variant text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Caminho do tema</th>
                    <th className="px-3 py-3 font-semibold">Total / Meta</th>
                    <th className="px-3 py-3 font-semibold">Faltam</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Dificuldades faltantes</th>
                    <th className="px-3 py-3 font-semibold text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {gaps.slice(0, 150).map((g) => (
                    <tr key={g.nodeId} className="hover:bg-surface-container-high/50">
                      <td className="px-4 py-2.5 text-on-surface font-medium">{g.fullPath}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-on-surface">
                        {g.total} / {g.target}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums font-semibold text-error">
                        {g.missing}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${GAP_BADGE[g.status].cls}`}>
                          {GAP_BADGE[g.status].label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-on-surface-variant">
                        {g.missingDifficulties.length > 0 ? g.missingDifficulties.join(', ') : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onCreateQuestionForNode({
                              specialtyId: g.specialtyId || 'clinica-medica',
                              subspecialtyId: g.subspecialtyId,
                              subjectId: g.subjectId,
                              topic: g.displayName,
                            })
                          }
                          className="text-primary-light font-semibold hover:underline"
                        >
                          + Nova questão
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Especialidades sem área */}
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col gap-3">
            <h2 className="text-[15px] font-bold text-on-surface">
              Especialidades sem área ({unmapped.length})
            </h2>
            {unmapped.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">
                Todas as especialidades estão mapeadas para uma área.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {unmapped.map((spec) => (
                  <li
                    key={spec.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-surface-container-low border border-outline-variant"
                  >
                    <span className="text-[13px] font-semibold text-on-surface">{spec.displayName}</span>
                    <select
                      aria-label={`Mapear área para ${spec.displayName}`}
                      defaultValue="area-sem-area"
                      onChange={(e) => {
                        if (e.target.value !== 'area-sem-area') {
                          handleMapSpecialty(spec.id, e.target.value);
                        }
                      }}
                      className="min-h-[34px] rounded-xl bg-surface-container border border-outline px-2.5 text-[12px] text-on-surface"
                    >
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.displayName}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Duplicatas sugeridas */}
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col gap-3">
            <h2 className="text-[15px] font-bold text-on-surface">
              Possíveis duplicatas ({duplicates.length})
            </h2>
            {duplicates.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">
                Nenhuma duplicata sugerida no momento.
              </p>
            ) : (
              <ul className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                {duplicates.map((dup) => (
                  <li
                    key={`${dup.source.id}-${dup.target.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-surface-container-low border border-outline-variant"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-on-surface">
                        {dup.source.displayName} ({dup.sourceQuestionCount}) → {dup.target.displayName} ({dup.targetQuestionCount})
                      </div>
                      <div className="text-[11px] text-on-surface-variant">
                        Nível: {dup.level} · Similaridade: {dup.similarity}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openMergePreview(dup)}
                      className="min-h-[32px] px-3 rounded-xl bg-primary-container border border-primary-light/40 text-on-primary-container text-[11px] font-semibold"
                    >
                      Pré-visualizar mesclagem
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
