import React, { useCallback, useEffect, useState } from 'react';
import type { SpecialtySummaryResponse } from '../../../shared/taxonomy';
import { Icon } from '../../components/Icon';
import { AdminQuestionItem, api } from '../../services/api';
import { QuestionSummary, UserRole } from '../../types';
import { formatExamBadge } from '../../utils/exams';
import {
  AdminSpecialtySummaryPanel,
  type SummaryCountMode,
} from './AdminSpecialtySummaryPanel';
import { AdminTaxonomyTreeView } from './AdminTaxonomyTreeView';

interface AdminQuestionsViewProps {
  userId?: string;
  userRole: UserRole;
  onCreateNew: (prefill?: {
    specialtyId: string;
    subspecialtyId?: string | null;
    subjectId?: string | null;
    topic?: string;
  }) => void;
  onEditQuestion: (q: AdminQuestionItem) => void;
  onOpenImport: () => void;
  onNotify: (msg: string) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: 'Ativa', cls: 'bg-success-container text-on-success-container' },
  draft: { label: 'Rascunho', cls: 'bg-warning-container text-on-warning-container' },
  inactive: { label: 'Inativa', cls: 'bg-surface-container-highest text-on-surface-variant' },
  review: { label: 'Em revisão', cls: 'bg-primary-container text-on-primary-container' },
  archived: { label: 'Arquivada', cls: 'bg-error-container text-on-error-container' },
};

export const AdminQuestionsView: React.FC<AdminQuestionsViewProps> = ({
  userId,
  userRole,
  onCreateNew,
  onEditQuestion,
  onOpenImport,
  onNotify,
}) => {
  const canViewSpecialtySummary = userRole === 'admin' || userRole === 'editor';
  const summaryStorageKey = `eduq_admin_spec_summary_open_${userId || userRole}`;
  const [summaryOpen, setSummaryOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(summaryStorageKey);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [summaryCountMode, setSummaryCountMode] = useState<SummaryCountMode>('all_bank');
  const [specialtySummary, setSpecialtySummary] = useState<SpecialtySummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
  const [taxonomyNodeFilter, setTaxonomyNodeFilter] = useState<{
    id: string;
    displayName: string;
  } | null>(null);

  const [items, setItems] = useState<AdminQuestionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('all');
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [subspecialty, setSubspecialty] = useState('all');
  const [subject, setSubject] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [board, setBoard] = useState('all');
  const [exam, setExam] = useState('all');
  const [year, setYear] = useState('all');
  const [status, setStatus] = useState('all');
  const [origin, setOrigin] = useState('all');

  const [filtersMeta, setFiltersMeta] = useState<{
    exams: Array<{ slug: string; name: string; count: number }>;
    unclassifiedExamCount: number;
    specialties: QuestionSummary['specialties'];
    boards: Array<{ board: string; count: number }>;
    years: Array<{ year: number; count: number }>;
    knownSpecialtyLabels: Record<string, string>;
  } | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSpecialty, setBulkSpecialty] = useState('clinica-medica');
  const [bulkDifficulty, setBulkDifficulty] = useState('Média');
  const [bulkExam, setBulkExam] = useState('revalida');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadFilters = useCallback(() => {
    api.getAdminFilters().then(setFiltersMeta).catch(() => {});
  }, []);

  const loadQuestions = useCallback(() => {
    setLoading(true);
    api
      .listAdminQuestions({
        search: search || undefined,
        specialty: selectedSpecialties.length === 0 && specialty !== 'all' ? specialty : undefined,
        specialties: selectedSpecialties.length > 0 ? selectedSpecialties.join(',') : undefined,
        subspecialty: subspecialty !== 'all' ? subspecialty : undefined,
        subject: subject !== 'all' ? subject : undefined,
        taxonomyNodeId: taxonomyNodeFilter?.id || undefined,
        difficulty: difficulty !== 'all' ? difficulty : undefined,
        board: board !== 'all' ? board : undefined,
        exam: exam !== 'all' ? exam : undefined,
        year: year !== 'all' ? year : undefined,
        status: status !== 'all' ? status : undefined,
        origin: origin !== 'all' ? origin : undefined,
        page,
        limit: 25,
      })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
        setSelectedIds([]);
      })
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Erro ao listar questões.'))
      .finally(() => setLoading(false));
  }, [search, specialty, selectedSpecialties, subspecialty, subject, taxonomyNodeFilter, difficulty, board, exam, year, status, origin, page, onNotify]);

  const loadSpecialtySummary = useCallback(() => {
    if (!canViewSpecialtySummary) return;
    setSummaryLoading(true);
    const params =
      summaryCountMode === 'filtered'
        ? {
            search: search || undefined,
            specialty: selectedSpecialties.length === 0 && specialty !== 'all' ? specialty : undefined,
            specialties: selectedSpecialties.length > 0 ? selectedSpecialties.join(',') : undefined,
            subspecialty: subspecialty !== 'all' ? subspecialty : undefined,
            subject: subject !== 'all' ? subject : undefined,
            taxonomyNodeId: taxonomyNodeFilter?.id || undefined,
            difficulty: difficulty !== 'all' ? difficulty : undefined,
            board: board !== 'all' ? board : undefined,
            exam: exam !== 'all' ? exam : undefined,
            year: year !== 'all' ? year : undefined,
            status: status !== 'all' ? status : undefined,
            origin: origin !== 'all' ? origin : undefined,
          }
        : {};
    api
      .getAdminSpecialtySummary(params)
      .then(setSpecialtySummary)
      .catch(() => {})
      .finally(() => setSummaryLoading(false));
  }, [
    canViewSpecialtySummary,
    summaryCountMode,
    search,
    specialty,
    selectedSpecialties,
    subspecialty,
    subject,
    taxonomyNodeFilter,
    difficulty,
    board,
    exam,
    year,
    status,
    origin,
  ]);

  useEffect(() => {
    loadFilters();
  }, [loadFilters]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    loadSpecialtySummary();
  }, [loadSpecialtySummary]);

  const toggleSummaryOpen = () => {
    setSummaryOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(summaryStorageKey, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleSummarySpecialty = (specId: string) => {
    setSpecialty('all');
    setSubspecialty('all');
    setSubject('all');
    setSelectedSpecialties((prev) =>
      prev.includes(specId) ? prev.filter((id) => id !== specId) : [...prev, specId]
    );
    setPage(1);
  };

  const activeSpecObj = filtersMeta?.specialties.find((s) => s.specialtyId === specialty);
  const allVisibleSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const runBulk = async (
    action: 'activate' | 'deactivate' | 'set_specialty' | 'set_difficulty' | 'add_exam' | 'remove_exam' | 'delete'
  ) => {
    if (selectedIds.length === 0) return;
    try {
      const res = await api.bulkAdminQuestions({
        ids: selectedIds,
        action,
        specialtyId: action === 'set_specialty' ? bulkSpecialty : undefined,
        difficulty: action === 'set_difficulty' ? bulkDifficulty : undefined,
        examSlug: action === 'add_exam' || action === 'remove_exam' ? bulkExam : undefined,
      });
      onNotify(`Ação aplicada em ${res.affected} questão(ões).`);
      setConfirmDeleteOpen(false);
      loadQuestions();
      loadFilters();
      loadSpecialtySummary();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro na ação em massa.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            Gestão de questões
          </h1>
          <p className="text-[14px] text-on-surface-variant tabular-nums">
            {total.toLocaleString('pt-BR')} questões encontradas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Visualização de questões"
            className="inline-grid grid-cols-2 p-1 rounded-2xl bg-surface-container border border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold ${
                viewMode === 'table' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Tabela
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'tree'}
              onClick={() => setViewMode('tree')}
              className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold ${
                viewMode === 'tree' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Árvore
            </button>
          </div>
          <button
            type="button"
            onClick={() => onCreateNew()}
            className="min-h-[42px] px-4 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:opacity-95"
          >
            <Icon name="add" size={18} />
            Nova questão
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[42px] px-4 rounded-2xl bg-surface-container border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
          >
            <Icon name="upload_file" size={18} className="text-primary-light" />
            Importar JSON
          </button>
        </div>
      </div>

      {viewMode === 'tree' ? (
        <AdminTaxonomyTreeView
          onFilterTableByNode={(node) => {
            setTaxonomyNodeFilter({ id: node.id, displayName: node.displayName });
            setSpecialty('all');
            setSubspecialty('all');
            setSubject('all');
            setPage(1);
            setViewMode('table');
          }}
          onCreateQuestionForNode={(prefill) => onCreateNew(prefill)}
          onNotify={onNotify}
        />
      ) : (
      <>
      {canViewSpecialtySummary && (
        <AdminSpecialtySummaryPanel
          userRole={userRole}
          isOpen={summaryOpen}
          onToggleOpen={toggleSummaryOpen}
          loading={summaryLoading}
          summary={specialtySummary}
          countMode={summaryCountMode}
          onChangeCountMode={setSummaryCountMode}
          selectedSpecialties={selectedSpecialties}
          onToggleSpecialty={toggleSummarySpecialty}
          onNewQuestionInSpecialty={(specId) =>
            onCreateNew({
              specialtyId: specId === '__none__' ? 'clinica-medica' : specId,
            })
          }
          onViewDraftsAndReview={(specId) => {
            setSpecialty('all');
            setSelectedSpecialties([specId]);
            setStatus('draft,review');
            setPage(1);
          }}
          onGoalUpdated={loadSpecialtySummary}
          onNotify={onNotify}
          exportQueryParams={
            summaryCountMode === 'filtered'
              ? {
                  search: search || undefined,
                  specialty: selectedSpecialties.length === 0 && specialty !== 'all' ? specialty : undefined,
                  specialties: selectedSpecialties.length > 0 ? selectedSpecialties.join(',') : undefined,
                  difficulty: difficulty !== 'all' ? difficulty : undefined,
                  board: board !== 'all' ? board : undefined,
                  exam: exam !== 'all' ? exam : undefined,
                  year: year !== 'all' ? year : undefined,
                  status: status !== 'all' ? status : undefined,
                  origin: origin !== 'all' ? origin : undefined,
                }
              : {}
          }
        />
      )}

      {(taxonomyNodeFilter || selectedSpecialties.length > 0 || status === 'draft,review') && (
        <div className="flex flex-wrap items-center gap-2">
          {taxonomyNodeFilter && (
            <button
              type="button"
              onClick={() => {
                setTaxonomyNodeFilter(null);
                setPage(1);
              }}
              className="min-h-[36px] px-3 rounded-full bg-primary-container border border-primary-light text-on-primary-container text-[12px] font-semibold inline-flex items-center gap-1.5"
            >
              <Icon name="account_tree" size={15} />
              <span>Ramo: {taxonomyNodeFilter.displayName}</span>
              <Icon name="close" size={14} />
            </button>
          )}
          {selectedSpecialties.map((specId) => {
            const label =
              specId === '__none__'
                ? 'Sem especialidade'
                : filtersMeta?.knownSpecialtyLabels?.[specId] || specId;
            return (
              <button
                key={specId}
                type="button"
                onClick={() => toggleSummarySpecialty(specId)}
                className="min-h-[36px] px-3 rounded-full bg-primary-container border border-primary-light text-on-primary-container text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <span>Especialidade: {label}</span>
                <span aria-hidden="true">×</span>
              </button>
            );
          })}
          {status === 'draft,review' && (
            <button
              type="button"
              onClick={() => {
                setStatus('all');
                setPage(1);
              }}
              className="min-h-[36px] px-3 rounded-full bg-warning-container border border-warning/40 text-on-warning-container text-[12px] font-semibold inline-flex items-center gap-1.5"
            >
              <span>Rascunho e Em revisão</span>
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
      )}

      {/* Filtros */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col gap-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative flex items-center md:col-span-1">
            <Icon name="search" size={18} className="text-on-surface-variant absolute left-3.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar enunciado, tema ou ID..."
              className="min-h-[42px] w-full rounded-xl bg-surface-container-low border border-outline pl-10 pr-3 text-[13px] text-on-surface focus:border-primary-light focus:outline-none"
            />
          </div>

          <select
            aria-label="Especialidade"
            value={specialty}
            onChange={(e) => {
              setSpecialty(e.target.value);
              setSelectedSpecialties([]);
              setSubspecialty('all');
              setSubject('all');
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas as especialidades</option>
            {filtersMeta?.specialties.map((s) => (
              <option key={s.specialtyId} value={s.specialtyId}>
                {s.specialtyName} ({s.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Subespecialidade"
            value={subspecialty}
            onChange={(e) => {
              setSubspecialty(e.target.value);
              setPage(1);
            }}
            className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
          >
            <option value="all">Todas as subespecialidades</option>
            {activeSpecObj?.subspecialties.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.id} ({sub.count})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
          <select
            aria-label="Prova"
            value={exam}
            onChange={(e) => {
              setExam(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todas as provas</option>
            <option value="unclassified">
              Sem classificação ({filtersMeta?.unclassifiedExamCount ?? 0})
            </option>
            {filtersMeta?.exams.map((ex) => (
              <option key={ex.slug} value={ex.slug}>
                {ex.name} ({ex.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Assunto"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todos assuntos</option>
            {activeSpecObj?.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.id} ({sub.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Dificuldade"
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todas dificuldades</option>
            <option value="Fácil">Fácil</option>
            <option value="Média">Média</option>
            <option value="Difícil">Difícil</option>
            <option value="null">Sem informação</option>
          </select>

          <select
            aria-label="Banca"
            value={board}
            onChange={(e) => {
              setBoard(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todas bancas</option>
            {filtersMeta?.boards.map((b) => (
              <option key={b.board} value={b.board}>
                {b.board} ({b.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Ano"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todos anos</option>
            {filtersMeta?.years.map((y) => (
              <option key={y.year} value={String(y.year)}>
                {y.year} ({y.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todos status</option>
            <option value="active">Ativa</option>
            <option value="draft">Rascunho</option>
            <option value="inactive">Inativa</option>
            <option value="review">Em revisão</option>
            <option value="draft,review">Rascunho e Em revisão</option>
          </select>

          <select
            aria-label="Origem"
            value={origin}
            onChange={(e) => {
              setOrigin(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[12px] text-on-surface"
          >
            <option value="all">Todas origens</option>
            <option value="importada">Importada</option>
            <option value="manual">Manual</option>
          </select>
        </div>
      </section>

      {/* Ações em massa */}
      {selectedIds.length > 0 && (
        <div className="bg-primary-container border border-primary-light/40 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-on-primary-container tabular-nums">
            {selectedIds.length} questão(ões) selecionada(s)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runBulk('activate')}
              className="min-h-[36px] px-3 rounded-xl bg-success-container text-on-success-container text-[12px] font-semibold"
            >
              Ativar
            </button>
            <button
              type="button"
              onClick={() => runBulk('deactivate')}
              className="min-h-[36px] px-3 rounded-xl bg-surface-container text-on-surface text-[12px] font-semibold border border-outline"
            >
              Desativar
            </button>
            <div className="inline-flex items-center gap-1">
              <select
                value={bulkSpecialty}
                onChange={(e) => setBulkSpecialty(e.target.value)}
                className="min-h-[36px] rounded-xl bg-surface-container border border-outline px-2 text-[12px] text-on-surface"
              >
                {Object.entries(filtersMeta?.knownSpecialtyLabels || {}).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => runBulk('set_specialty')}
                className="min-h-[36px] px-2.5 rounded-xl bg-surface-container border border-outline text-[12px] font-semibold text-on-surface"
              >
                Aplicar espec.
              </button>
            </div>
            <div className="inline-flex items-center gap-1">
              <select
                value={bulkDifficulty}
                onChange={(e) => setBulkDifficulty(e.target.value)}
                className="min-h-[36px] rounded-xl bg-surface-container border border-outline px-2 text-[12px] text-on-surface"
              >
                <option value="Fácil">Fácil</option>
                <option value="Média">Média</option>
                <option value="Difícil">Difícil</option>
              </select>
              <button
                type="button"
                onClick={() => runBulk('set_difficulty')}
                className="min-h-[36px] px-2.5 rounded-xl bg-surface-container border border-outline text-[12px] font-semibold text-on-surface"
              >
                Aplicar dif.
              </button>
            </div>
            <div className="inline-flex items-center gap-1">
              <select
                aria-label="Definir prova em massa"
                value={bulkExam}
                onChange={(e) => setBulkExam(e.target.value)}
                className="min-h-[36px] rounded-xl bg-surface-container border border-outline px-2 text-[12px] text-on-surface"
              >
                {(filtersMeta?.exams || [{ slug: 'revalida', name: 'Revalida' }, { slug: 'enamed', name: 'ENAMED' }]).map((ex) => (
                  <option key={ex.slug} value={ex.slug}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => runBulk('add_exam')}
                className="min-h-[36px] px-2.5 rounded-xl bg-surface-container border border-outline text-[12px] font-semibold text-on-surface"
              >
                + Prova
              </button>
              <button
                type="button"
                onClick={() => runBulk('remove_exam')}
                className="min-h-[36px] px-2.5 rounded-xl bg-surface-container border border-outline text-[12px] font-semibold text-on-surface"
              >
                − Prova
              </button>
            </div>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="min-h-[36px] px-3 rounded-xl bg-error-container text-on-error-container text-[12px] font-semibold"
              >
                Excluir
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabela */}
      <div className="bg-surface-container border border-outline-variant rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low text-[12px] font-semibold text-on-surface-variant">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Selecionar todas da página"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-primary cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Questão</th>
                <th className="py-3 px-3">Prova</th>
                <th className="py-3 px-3">Especialidade</th>
                <th className="py-3 px-3">Dificuldade</th>
                <th className="py-3 px-3">Banca / Ano</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-on-surface-variant">
                    Carregando questões...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-on-surface-variant">
                    Nenhuma questão encontrada com estes filtros.
                  </td>
                </tr>
              ) : (
                items.map((q) => {
                  const badge = STATUS_BADGE[q.status] || STATUS_BADGE.active;
                  return (
                    <tr key={q.id} className="hover:bg-surface-container-high/50">
                      <td className="py-3 px-4 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar questão ${q.id}`}
                          checked={selectedIds.includes(q.id)}
                          onChange={() => toggleSelectOne(q.id)}
                          className="w-4 h-4 accent-primary cursor-pointer mt-1"
                        />
                      </td>
                      <td className="py-3 px-3 max-w-md">
                        <p className="text-on-surface font-medium line-clamp-2">{q.stem}</p>
                        <span className="text-[11px] font-mono text-on-surface-variant">
                          {q.id.slice(0, 12)} · {q.options.length} alt. · {q.origin}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {q.exams && q.exams.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {q.exams.map((slug) => (
                              <span
                                key={slug}
                                className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold"
                              >
                                {formatExamBadge(slug, filtersMeta?.exams)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-semibold">
                            Geral
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-on-surface">{q.specialtyName}</div>
                        <div className="text-[11px] text-on-surface-variant">{q.topic}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-on-surface-variant">
                        {q.difficulty || 'Sem informação'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-on-surface-variant">
                        {q.board || 'Sem informação'} · {q.year ?? 'Sem informação'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditQuestion(q)}
                          className="min-h-[34px] px-3 rounded-xl bg-surface-container-high border border-outline-variant text-[12px] font-semibold text-on-surface hover:border-primary-light/50"
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        <div className="px-4 py-3 border-t border-outline-variant flex items-center justify-between gap-3 text-[13px]">
          <span className="text-on-surface-variant tabular-nums">
            Página {page} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[36px] px-3 rounded-xl bg-surface-container-low border border-outline text-on-surface disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[36px] px-3 rounded-xl bg-surface-container-low border border-outline text-on-surface disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      </div>

      {/* Modal de confirmação de exclusão */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-surface-container border border-outline rounded-3xl p-6 flex flex-col gap-4">
            <h2 className="font-title text-[18px] font-bold text-on-surface">
              Confirmar exclusão em massa
            </h2>
            <p className="text-[14px] text-on-surface-variant">
              Você está prestes a excluir permanentemente{' '}
              <span className="font-semibold text-error">{selectedIds.length}</span> questão(ões). Essa
              ação não pode ser desfeita.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[13px] font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => runBulk('delete')}
                className="min-h-[44px] rounded-2xl bg-error text-white text-[13px] font-semibold"
              >
                Confirmar exclusão
              </button>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
