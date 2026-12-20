import React, { useEffect, useState } from 'react';
import type { TaxonomyTreeNode } from '../../shared/taxonomy';
import { Difficulty, Question, QuestionSummary, Specialty, UserAnswerRecord } from '../types';
import { api } from '../services/api';
import { formatExamBadge } from '../utils/exams';
import { Icon } from '../components/Icon';
import { StudentTaxonomyTree } from '../components/StudentTaxonomyTree';

interface QuestionBankScreenProps {
  summary: QuestionSummary | null;
  answers: Record<string, UserAnswerRecord>;
  initialSpecialty?: Specialty | 'Todas';
  initialTaxonomyNode?: { id: string; displayName: string } | null;
  onOpenQuestion: (questionId: string, queueIds: string[]) => void;
  onStartQueue: (queueIds: string[]) => void;
  onStartExamForNode?: (nodeId: string, nodeName: string) => void;
}

const PAGE_SIZE = 24;

function toggleInList<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export const QuestionBankScreen: React.FC<QuestionBankScreenProps> = ({
  summary,
  answers,
  initialSpecialty = 'Todas',
  initialTaxonomyNode = null,
  onOpenQuestion,
  onStartQueue,
  onStartExamForNode,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'tree'>('list');
  const [selectedTaxonomyNode, setSelectedTaxonomyNode] = useState<{
    id: string;
    displayName: string;
  } | null>(initialTaxonomyNode);
  const [treeData, setTreeData] = useState<TaxonomyTreeNode[]>([]);
  const [treeTotal, setTreeTotal] = useState(0);
  const [treeLoading, setTreeLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [selectedExams, setSelectedExams] = useState<string[]>([]);
  const [includeGeneral, setIncludeGeneral] = useState(false);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>(
    initialSpecialty !== 'Todas' ? [initialSpecialty] : []
  );
  const [selectedYears, setSelectedYears] = useState<number[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<Difficulty[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [items, setItems] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (viewMode !== 'list') return;
    let active = true;
    setLoading(true);
    api
      .listQuestions({
        search: search.trim() || undefined,
        exams: selectedExams.length > 0 ? selectedExams.join(',') : undefined,
        includeGeneral: selectedExams.length > 0 ? includeGeneral : undefined,
        specialties: selectedSpecialties.length > 0 ? selectedSpecialties.join(',') : undefined,
        taxonomyNodeId: selectedTaxonomyNode?.id || undefined,
        difficulties: selectedDifficulties.length > 0 ? selectedDifficulties.join(',') : undefined,
        boards: selectedBoards.length > 0 ? selectedBoards.join(',') : undefined,
        year: selectedYears.length > 0 ? selectedYears.join(',') : undefined,
        onlyUnanswered,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        if (active) {
          setItems([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    viewMode,
    search,
    selectedExams,
    includeGeneral,
    selectedSpecialties,
    selectedTaxonomyNode,
    selectedDifficulties,
    selectedBoards,
    selectedYears,
    onlyUnanswered,
    page,
  ]);

  useEffect(() => {
    if (viewMode !== 'tree') return;
    let active = true;
    setTreeLoading(true);
    api
      .getTaxonomyTree({
        exams: selectedExams.length > 0 ? selectedExams.join(',') : undefined,
        includeGeneral: selectedExams.length > 0 ? includeGeneral : undefined,
        difficulties: selectedDifficulties.length > 0 ? selectedDifficulties.join(',') : undefined,
        boards: selectedBoards.length > 0 ? selectedBoards.join(',') : undefined,
        includeAdminStats: false,
      })
      .then((res) => {
        if (!active) return;
        setTreeData(res.tree);
        setTreeTotal(res.totalQuestions);
      })
      .catch(() => {
        if (active) {
          setTreeData([]);
          setTreeTotal(0);
        }
      })
      .finally(() => {
        if (active) setTreeLoading(false);
      });

    return () => {
      active = false;
    };
  }, [viewMode, selectedExams, includeGeneral, selectedDifficulties, selectedBoards]);

  const activeFilterCount =
    selectedExams.length +
    selectedBoards.length +
    selectedSpecialties.length +
    (selectedTaxonomyNode ? 1 : 0) +
    selectedYears.length +
    selectedDifficulties.length +
    (onlyUnanswered ? 1 : 0);

  const clearFilters = () => {
    setSelectedExams([]);
    setIncludeGeneral(false);
    setSelectedBoards([]);
    setSelectedSpecialties([]);
    setSelectedTaxonomyNode(null);
    setSelectedYears([]);
    setSelectedDifficulties([]);
    setOnlyUnanswered(false);
    setSearch('');
    setPage(1);
  };

  const launchFilteredQueue = async (startAtId?: string, overrideNodeId?: string) => {
    try {
      const { ids } = await api.getQuestionQueue({
        search: overrideNodeId ? undefined : search.trim() || undefined,
        exams: selectedExams.length > 0 ? selectedExams.join(',') : undefined,
        includeGeneral: selectedExams.length > 0 ? includeGeneral : undefined,
        specialties: overrideNodeId
          ? undefined
          : selectedSpecialties.length > 0
          ? selectedSpecialties.join(',')
          : undefined,
        taxonomyNodeId: overrideNodeId || selectedTaxonomyNode?.id || undefined,
        difficulties: selectedDifficulties.length > 0 ? selectedDifficulties.join(',') : undefined,
        boards: selectedBoards.length > 0 ? selectedBoards.join(',') : undefined,
        year: selectedYears.length > 0 ? selectedYears.join(',') : undefined,
        onlyUnanswered,
      });
      if (ids.length > 0) {
        onStartQueue(startAtId ? [startAtId, ...ids.filter((id) => id !== startAtId)] : ids);
      }
    } catch {
      if (items.length > 0) {
        const ids = items.map((q) => q.id);
        if (startAtId) onOpenQuestion(startAtId, ids);
        else onStartQueue(ids);
      }
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const examList = summary?.exams || [];
  const unclassifiedCount = summary?.unclassifiedExamCount ?? 0;
  const specialtyList = summary?.specialties || [];
  const boardList = summary?.boards || [];
  const yearList = summary?.years || [];

  return (
    <div className="flex flex-col pb-44 lg:pb-12">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-headline text-[24px] lg:text-[28px] leading-[32px] font-bold text-on-surface">
            Banco de questões
          </h1>
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Modo de visualização"
              className="inline-grid grid-cols-2 p-1 rounded-full bg-surface-container border border-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`min-h-[36px] px-3.5 rounded-full text-[12px] font-semibold transition-all ${
                  viewMode === 'list'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Lista
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'tree'}
                onClick={() => setViewMode('tree')}
                className={`min-h-[36px] px-3.5 rounded-full text-[12px] font-semibold transition-all ${
                  viewMode === 'tree'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Árvore
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="min-h-[44px] px-4 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container-high transition-colors shrink-0"
            >
              <Icon name="tune" size={18} className="text-primary-light" />
              <span className="text-[13px] font-semibold">
                Filtros{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* Busca por palavra-chave */}
        <div className="relative flex items-center">
          <Icon
            name="search"
            size={20}
            className="text-on-surface-variant absolute left-4 pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar por tema, doença ou banca..."
            className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline pl-12 pr-4 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
          />
        </div>

        {/* Chips de filtro rápido (inclui Provas) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-5 px-5 lg:mx-0 lg:px-0 no-scrollbar">
          {examList.map((ex) => {
            const active = selectedExams.includes(ex.slug);
            return (
              <button
                key={ex.slug}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedExams((prev) => toggleInList(prev, ex.slug));
                  setPage(1);
                }}
                className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-primary-container border border-primary-light text-on-primary-container'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span>{ex.name}</span>
                <span className="font-mono text-[11px] opacity-80 tabular-nums">{ex.count}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={onlyUnanswered}
            onClick={() => {
              setOnlyUnanswered((v) => !v);
              setPage(1);
            }}
            className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold inline-flex items-center shrink-0 transition-colors ${
              onlyUnanswered
                ? 'bg-primary-container border border-primary-light text-on-primary-container'
                : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Não resolvidas
          </button>

          {(['INEP', 'FGV'] as const).map((b) => {
            const active = selectedBoards.includes(b);
            return (
              <button
                key={b}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedBoards((prev) => toggleInList(prev, b));
                  setPage(1);
                }}
                className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold inline-flex items-center shrink-0 transition-colors ${
                  active
                    ? 'bg-primary-container border border-primary-light text-on-primary-container'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {b}
              </button>
            );
          })}

          {selectedTaxonomyNode && (
            <button
              type="button"
              onClick={() => {
                setSelectedTaxonomyNode(null);
                setPage(1);
              }}
              className="min-h-[40px] px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 bg-primary-container border border-primary-light text-on-primary-container shrink-0"
            >
              <Icon name="account_tree" size={15} />
              <span>{selectedTaxonomyNode.displayName}</span>
              <Icon name="close" size={14} />
            </button>
          )}

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[40px] px-3 text-[12px] font-semibold text-primary-light hover:underline shrink-0"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Aviso quando há filtro por prova ativa */}
        {selectedExams.length > 0 && unclassifiedCount > 0 && (
          <div className="bg-surface-container border border-outline-variant rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="text-on-surface-variant tabular-nums">
              {unclassifiedCount.toLocaleString('pt-BR')} questões ainda não classificadas por prova
              (exibidas como Geral).
            </span>
            <label className="inline-flex items-center gap-2 font-semibold text-primary-light cursor-pointer">
              <input
                type="checkbox"
                checked={includeGeneral}
                onChange={(e) => {
                  setIncludeGeneral(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-primary cursor-pointer"
              />
              <span>Incluir questões gerais</span>
            </label>
          </div>
        )}
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-3.5">
        {viewMode === 'tree' ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-on-surface-variant tabular-nums">
                {treeTotal.toLocaleString('pt-BR')} questões na árvore (Área › Especialidade › Subespecialidade › Tema)
              </span>
            </div>
            <StudentTaxonomyTree
              tree={treeData}
              loading={treeLoading}
              search={search}
              onResolveNode={(node) => {
                launchFilteredQueue(undefined, node.id);
              }}
              onViewNodeQuestions={(node) => {
                setSelectedTaxonomyNode({ id: node.id, displayName: node.displayName });
                setSelectedSpecialties([]);
                setPage(1);
                setViewMode('list');
              }}
              onStartExamFromNode={(node) => {
                if (onStartExamForNode) {
                  onStartExamForNode(node.id, node.displayName);
                } else {
                  launchFilteredQueue(undefined, node.id);
                }
              }}
            />
          </>
        ) : (
        <>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-on-surface-variant tabular-nums">
            {total.toLocaleString('pt-BR')}{' '}
            {total === 1 ? 'questão encontrada' : 'questões encontradas'}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[12px] font-semibold text-primary-light tabular-nums">
              Pág. {page}/{totalPages}
            </span>
            {total > 0 && (
              <button
                type="button"
                onClick={() => launchFilteredQueue()}
                className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold hover:opacity-95 transition-opacity"
              >
                <Icon name="play_arrow" size={18} />
                Resolver estas ({total.toLocaleString('pt-BR')})
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
            Carregando questões...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 flex flex-col items-center text-center gap-3">
            <Icon name="search_off" size={36} className="text-on-surface-variant" />
            <h2 className="text-[16px] font-semibold text-on-surface">Nenhuma questão encontrada</h2>
            <p className="text-[14px] text-on-surface-variant">
              {selectedExams.length > 0 && !includeGeneral && unclassifiedCount > 0
                ? 'Nenhuma questão foi classificada nessa prova ainda. Você pode incluir questões gerais ou ajustar os filtros.'
                : 'Tente remover algum filtro ou buscar por outro termo clínico.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2 mt-1">
              {selectedExams.length > 0 && !includeGeneral && unclassifiedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setIncludeGeneral(true);
                    setPage(1);
                  }}
                  className="min-h-[44px] px-5 rounded-2xl bg-primary-container border border-primary-light text-on-primary-container text-[13px] font-semibold"
                >
                  Incluir questões gerais
                </button>
              )}
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[44px] px-5 rounded-2xl bg-primary text-on-primary text-[13px] font-semibold"
              >
                Limpar filtros
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {items.map((q) => {
                const rec = answers[q.id];
                const diffStyle =
                  q.difficulty === 'Fácil'
                    ? 'bg-success-container text-on-success-container'
                    : q.difficulty === 'Média'
                    ? 'bg-warning-container text-on-warning-container'
                    : q.difficulty === 'Difícil'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-surface-container-highest text-on-surface-variant';
                const examLabel =
                  q.exams && q.exams.length > 0
                    ? q.exams.map((slug) => formatExamBadge(slug, examList)).join(', ')
                    : 'Geral';

                return (
                  <article
                    key={q.id}
                    onClick={() => launchFilteredQueue(q.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        launchFilteredQueue(q.id);
                      }
                    }}
                    className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex flex-col gap-3 hover:bg-surface-container-high hover:border-primary-light/40 transition-all text-left cursor-pointer"
                  >
                    <header className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container">
                          {q.specialty}
                        </span>
                        <span className={`text-[12px] font-semibold px-2.5 py-1 rounded-full ${diffStyle}`}>
                          {q.difficulty || 'Sem informação'}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-surface-container-high border border-outline-variant text-on-surface-variant">
                          {examLabel}
                        </span>
                      </div>
                      {rec ? (
                        rec.isCorrect ? (
                          <Icon name="check_circle" size={20} filled className="text-success" label="Acertada" />
                        ) : (
                          <Icon name="cancel" size={20} filled className="text-error" label="Errada" />
                        )
                      ) : (
                        <Icon
                          name="radio_button_unchecked"
                          size={20}
                          className="text-on-surface-variant"
                          label="Não resolvida"
                        />
                      )}
                    </header>

                    <p className="text-[14px] leading-[22px] text-on-surface line-clamp-2 flex-1">
                      {q.stem}
                    </p>

                    <footer className="flex items-center justify-between text-on-surface-variant pt-1">
                      <span className="text-[12px] font-semibold">
                        {q.board || 'Sem informação'} • {q.year ?? 'Sem informação'}
                      </span>
                      <span className="text-[12px] font-semibold text-primary-light">
                        {rec ? 'Revisar →' : 'Resolver →'}
                      </span>
                    </footer>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[40px] px-4 rounded-xl bg-surface-container border border-outline text-[13px] font-semibold text-on-surface disabled:opacity-40"
                >
                  Anterior
                </button>
                <span className="text-[13px] text-on-surface-variant tabular-nums">
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[40px] px-4 rounded-xl bg-surface-container border border-outline text-[13px] font-semibold text-on-surface disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            )}
          </>
        )}
        </>
        )}
      </main>

      {/* Botão flutuante mobile Resolver estas questões */}
      {total > 0 && (
        <div className="lg:hidden fixed bottom-20 left-0 right-0 px-5 z-30 pointer-events-none">
          <div className="max-w-[440px] mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => launchFilteredQueue()}
              className="min-h-[48px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-2 shadow-xl shadow-black/40 active:scale-[0.98] transition-transform"
            >
              <Icon name="play_arrow" size={20} />
              <span className="text-[14px] font-semibold tabular-nums">
                Resolver estas questões ({total.toLocaleString('pt-BR')})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Sheet de Filtros (OU dentro do mesmo grupo, E entre grupos) */}
      {sheetOpen && (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filtrar questões"
        >
          <div
            className="w-full max-w-[480px] bg-surface-container border border-outline rounded-t-3xl sm:rounded-3xl p-6 flex flex-col gap-5 max-h-[85vh] overflow-y-auto animate-eduq-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-outline mx-auto sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[18px] font-bold text-on-surface">Filtrar questões</h2>
              <button
                type="button"
                aria-label="Fechar filtros"
                onClick={() => setSheetOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Prova */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">Prova</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExams([]);
                      setIncludeGeneral(false);
                      setPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                      selectedExams.length === 0
                        ? 'bg-primary-container border border-primary-light text-on-primary-container'
                        : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    Todas
                  </button>
                  {examList.map((ex) => {
                    const active = selectedExams.includes(ex.slug);
                    return (
                      <button
                        key={ex.slug}
                        type="button"
                        onClick={() => {
                          setSelectedExams((prev) => toggleInList(prev, ex.slug));
                          setPage(1);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                          active
                            ? 'bg-primary-container border border-primary-light text-on-primary-container'
                            : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                        }`}
                      >
                        {ex.name} ({ex.count})
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExams((prev) => toggleInList(prev, 'general'));
                      setPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                      selectedExams.includes('general')
                        ? 'bg-primary-container border border-primary-light text-on-primary-container'
                        : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    Geral ({unclassifiedCount})
                  </button>
                </div>
                {selectedExams.some((s) => s !== 'general') && unclassifiedCount > 0 && (
                  <label className="inline-flex items-center gap-2 text-[12px] text-on-surface-variant cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={includeGeneral}
                      onChange={(e) => {
                        setIncludeGeneral(e.target.checked);
                        setPage(1);
                      }}
                      className="w-4 h-4 accent-primary"
                    />
                    <span>Incluir {unclassifiedCount.toLocaleString('pt-BR')} questões gerais</span>
                  </label>
                )}
              </div>

              {/* Especialidade */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">Especialidade</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSpecialties([]);
                      setPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                      selectedSpecialties.length === 0
                        ? 'bg-primary-container border border-primary-light text-on-primary-container'
                        : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    Todas
                  </button>
                  {specialtyList.map((s) => {
                    const active = selectedSpecialties.includes(s.specialtyName);
                    return (
                      <button
                        key={s.specialtyId}
                        type="button"
                        onClick={() => {
                          setSelectedSpecialties((prev) => toggleInList(prev, s.specialtyName));
                          setPage(1);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                          active
                            ? 'bg-primary-container border border-primary-light text-on-primary-container'
                            : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                        }`}
                      >
                        {s.specialtyName} ({s.count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dificuldade */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">Dificuldade</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDifficulties([]);
                      setPage(1);
                    }}
                    className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold border transition-all ${
                      selectedDifficulties.length === 0
                        ? 'bg-primary-container text-on-primary-container border-primary-light'
                        : 'bg-surface-container-high border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    Todas
                  </button>
                  {(['Fácil', 'Média', 'Difícil'] as const).map((d) => {
                    const active = selectedDifficulties.includes(d);
                    const color =
                      d === 'Fácil'
                        ? 'bg-success-container text-on-success-container'
                        : d === 'Média'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-error-container text-on-error-container';
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedDifficulties((prev) => toggleInList(prev, d));
                          setPage(1);
                        }}
                        className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold border transition-all ${
                          active
                            ? `${color} border-current`
                            : 'bg-surface-container-high border-outline-variant text-on-surface-variant'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Banca */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">Banca</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBoards([]);
                      setPage(1);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                      selectedBoards.length === 0
                        ? 'bg-primary-container border border-primary-light text-on-primary-container'
                        : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    Todas
                  </button>
                  {boardList.map((b) => {
                    const active = selectedBoards.includes(b.board);
                    return (
                      <button
                        key={b.board}
                        type="button"
                        onClick={() => {
                          setSelectedBoards((prev) => toggleInList(prev, b.board));
                          setPage(1);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                          active
                            ? 'bg-primary-container border border-primary-light text-on-primary-container'
                            : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                        }`}
                      >
                        {b.board} ({b.count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ano */}
              {yearList.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Ano</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedYears([]);
                        setPage(1);
                      }}
                      className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                        selectedYears.length === 0
                          ? 'bg-primary-container border border-primary-light text-on-primary-container'
                          : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      Todos
                    </button>
                    {yearList.map((y) => {
                      const active = selectedYears.includes(y.year);
                      return (
                        <button
                          key={y.year}
                          type="button"
                          onClick={() => {
                            setSelectedYears((prev) => toggleInList(prev, y.year));
                            setPage(1);
                          }}
                          className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold ${
                            active
                              ? 'bg-primary-container border border-primary-light text-on-primary-container'
                              : 'bg-surface-container-high border border-outline-variant text-on-surface-variant'
                          }`}
                        >
                          {y.year} ({y.count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[48px] rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[14px] font-semibold"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="min-h-[48px] rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold"
              >
                Aplicar filtros
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
