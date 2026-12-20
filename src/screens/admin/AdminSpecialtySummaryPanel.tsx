import React, { useMemo, useState } from 'react';
import type {
  SpecialtySummaryResponse,
  SpecialtySummaryRow,
} from '../../../shared/taxonomy';
import { Icon } from '../../components/Icon';
import { api } from '../../services/api';
import type { UserRole } from '../../types';

export type SpecialtySortBy = 'total_asc' | 'total_desc' | 'name_asc' | 'complete_pct';
export type SummaryCountMode = 'all_bank' | 'filtered';

interface AdminSpecialtySummaryPanelProps {
  userRole: UserRole;
  isOpen: boolean;
  onToggleOpen: () => void;
  loading: boolean;
  summary: SpecialtySummaryResponse | null;
  countMode: SummaryCountMode;
  onChangeCountMode: (mode: SummaryCountMode) => void;
  selectedSpecialties: string[];
  onToggleSpecialty: (specialtyId: string) => void;
  onNewQuestionInSpecialty: (specialtyId: string) => void;
  onViewDraftsAndReview: (specialtyId: string) => void;
  onGoalUpdated: () => void;
  onNotify: (msg: string) => void;
  exportQueryParams: Record<string, string | undefined>;
}

const GOAL_BAR_COLOR: Record<'red' | 'yellow' | 'green', string> = {
  red: 'bg-error',
  yellow: 'bg-warning',
  green: 'bg-success',
};

const GOAL_TEXT_COLOR: Record<'red' | 'yellow' | 'green', string> = {
  red: 'text-error',
  yellow: 'text-warning',
  green: 'text-success',
};

export const AdminSpecialtySummaryPanel: React.FC<AdminSpecialtySummaryPanelProps> = ({
  userRole,
  isOpen,
  onToggleOpen,
  loading,
  summary,
  countMode,
  onChangeCountMode,
  selectedSpecialties,
  onToggleSpecialty,
  onNewQuestionInSpecialty,
  onViewDraftsAndReview,
  onGoalUpdated,
  onNotify,
  exportQueryParams,
}) => {
  const canEditGoals = userRole === 'admin' || userRole === 'editor';
  const [sortBy, setSortBy] = useState<SpecialtySortBy>('total_asc');
  const [groupByArea, setGroupByArea] = useState(true);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalDraft, setGoalDraft] = useState<string>('');
  const [savingGoal, setSavingGoal] = useState(false);

  const sortRows = (rows: SpecialtySummaryRow[]) => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortBy === 'total_asc') {
        if (a.total !== b.total) return a.total - b.total;
        return a.specialtyName.localeCompare(b.specialtyName, 'pt-BR');
      }
      if (sortBy === 'total_desc') {
        if (b.total !== a.total) return b.total - a.total;
        return a.specialtyName.localeCompare(b.specialtyName, 'pt-BR');
      }
      if (sortBy === 'name_asc') {
        return a.specialtyName.localeCompare(b.specialtyName, 'pt-BR');
      }
      // complete_pct
      if (a.completeAltExplanationsPct !== b.completeAltExplanationsPct) {
        return a.completeAltExplanationsPct - b.completeAltExplanationsPct;
      }
      return a.total - b.total;
    });
    return copy;
  };

  const sortedFlatItems = useMemo(
    () => (summary ? sortRows(summary.items) : []),
    [summary, sortBy]
  );

  const sortedAreaGroups = useMemo(() => {
    if (!summary) return [];
    return summary.areas.map((area) => ({
      ...area,
      specialties: sortRows(area.specialties),
    }));
  }, [summary, sortBy]);

  const handleSaveGoal = async (specialtyId?: string) => {
    if (!canEditGoals || savingGoal) return;
    const parsed = Math.round(Number(goalDraft));
    if (!Number.isFinite(parsed) || parsed < 1) {
      onNotify('Informe uma meta numérica maior que zero.');
      return;
    }
    setSavingGoal(true);
    try {
      await api.updateAdminSpecialtyGoals(
        specialtyId ? { specialtyId, goal: parsed } : { defaultGoal: parsed }
      );
      setEditingGoalId(null);
      onNotify(specialtyId ? 'Meta da especialidade atualizada.' : 'Meta global atualizada.');
      onGoalUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar meta.');
    } finally {
      setSavingGoal(false);
    }
  };

  const csvExportUrl = api.getAdminSpecialtySummaryExportUrl({
    format: 'csv',
    ...exportQueryParams,
  });
  const jsonExportUrl = api.getAdminSpecialtySummaryExportUrl({
    format: 'json',
    ...exportQueryParams,
  });
  const gapsExportUrl = api.getAdminTaxonomyGapsExportUrl({ format: 'csv', status: 'all' });

  const renderRow = (row: SpecialtySummaryRow) => {
    const isSelected = selectedSpecialties.includes(row.specialtyId);
    const totalDiff = Math.max(
      1,
      row.byDifficulty.facil +
        row.byDifficulty.media +
        row.byDifficulty.dificil +
        row.byDifficulty.semInfo
    );

    return (
      <div
        key={row.specialtyId}
        className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 transition-colors ${
          isSelected
            ? 'bg-primary-container/35 border-primary-light'
            : 'bg-surface-container-low border-outline-variant hover:border-outline'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onToggleSpecialty(row.specialtyId)}
              aria-pressed={isSelected}
              className="text-[14px] font-bold text-on-surface hover:text-primary-light hover:underline text-left"
            >
              {row.specialtyName}
            </button>
            <span className="font-mono text-[12px] font-bold px-2.5 py-0.5 rounded-full bg-surface-container border border-outline-variant text-on-surface tabular-nums">
              {row.total.toLocaleString('pt-BR')}
            </span>
            {isSelected && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary text-on-primary">
                Filtrada
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNewQuestionInSpecialty(row.specialtyId)}
              className="min-h-[30px] px-2.5 rounded-lg bg-primary-container border border-primary-light/40 text-on-primary-container text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-90"
            >
              <Icon name="add" size={14} />
              Nova questão nesta especialidade
            </button>
            <button
              type="button"
              onClick={() => onViewDraftsAndReview(row.specialtyId)}
              className="min-h-[30px] px-2.5 rounded-lg bg-surface-container border border-outline-variant text-on-surface text-[11px] font-semibold hover:bg-surface-container-high"
            >
              Ver só rascunhos e em revisão
            </button>
            <a
              href={gapsExportUrl}
              download="eduq-lacunas-taxonomia.csv"
              className="min-h-[30px] px-2.5 rounded-lg bg-surface-container border border-outline-variant text-on-surface-variant text-[11px] font-semibold inline-flex items-center gap-1 hover:text-on-surface"
            >
              Exportar lacunas
            </a>
          </div>
        </div>

        {/* Métricas detalhadas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-[11px] text-on-surface-variant">
          <div className="lg:col-span-5 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span>Ativas: <strong className="text-success">{row.active}</strong></span>
            <span>Rasc.: <strong className="text-warning">{row.draft}</strong></span>
            <span>Rev.: <strong className="text-primary-light">{row.review}</strong></span>
            <span>Inat.: <strong>{row.inactive}</strong></span>
            <span>Sinal.: <strong className={row.flagged > 0 ? 'text-error' : ''}>{row.flagged}</strong></span>
          </div>

          {/* Barra pequena de distribuição de dificuldade */}
          <div className="lg:col-span-3 flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] tabular-nums">
              <span>F {row.byDifficulty.facil} · M {row.byDifficulty.media} · D {row.byDifficulty.dificil} · S/I {row.byDifficulty.semInfo}</span>
              <span className="font-semibold text-on-surface">Exp: {row.completeAltExplanationsPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden flex">
              <div
                className="bg-success h-full"
                style={{ width: `${(row.byDifficulty.facil / totalDiff) * 100}%` }}
                title={`Fácil: ${row.byDifficulty.facil}`}
              />
              <div
                className="bg-warning h-full"
                style={{ width: `${(row.byDifficulty.media / totalDiff) * 100}%` }}
                title={`Média: ${row.byDifficulty.media}`}
              />
              <div
                className="bg-error h-full"
                style={{ width: `${(row.byDifficulty.dificil / totalDiff) * 100}%` }}
                title={`Difícil: ${row.byDifficulty.dificil}`}
              />
            </div>
          </div>

          {/* Provas e Origem */}
          <div className="lg:col-span-4 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span>Rev {row.byExam.revalida} · EN {row.byExam.enamed} · Ger {row.byExam.geral}</span>
            <span>IA {row.byOrigin.ia} · Imp {row.byOrigin.importada}</span>
          </div>
        </div>

        {/* Meta por especialidade */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-outline-variant/60">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <div className="w-full max-w-[200px] h-2 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${GOAL_BAR_COLOR[row.goalStatus]}`}
                style={{ width: `${row.progressPct}%` }}
              />
            </div>
            <span className={`text-[12px] font-semibold tabular-nums ${GOAL_TEXT_COLOR[row.goalStatus]}`}>
              {row.progressPct}% · {row.missing > 0 ? `faltam ${row.missing}` : 'meta atingida'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[12px]">
            {editingGoalId === row.specialtyId ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  aria-label={`Meta de questões para ${row.specialtyName}`}
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  className="w-20 min-h-[30px] rounded-lg bg-surface-container border border-outline px-2 text-[12px] text-on-surface"
                />
                <button
                  type="button"
                  disabled={savingGoal}
                  onClick={() => handleSaveGoal(row.specialtyId)}
                  className="min-h-[30px] px-2.5 rounded-lg bg-primary text-on-primary text-[11px] font-semibold"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingGoalId(null)}
                  className="min-h-[30px] px-2 rounded-lg bg-surface-container border border-outline-variant text-[11px]"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-on-surface-variant tabular-nums">
                  Meta: <strong className="text-on-surface">{row.goal}</strong>
                </span>
                {canEditGoals && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoalId(row.specialtyId);
                      setGoalDraft(String(row.goal));
                    }}
                    className="text-[11px] font-semibold text-primary-light hover:underline"
                  >
                    Editar meta
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="Painel resumo por especialidade"
      className="bg-surface-container border border-outline-variant rounded-3xl overflow-hidden"
    >
      <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          className="flex items-center gap-2.5 text-left"
        >
          <Icon
            name={isOpen ? 'expand_more' : 'chevron_right'}
            size={20}
            className="text-primary-light"
          />
          <div>
            <h2 className="text-[15px] font-bold text-on-surface">
              Resumo por especialidade
            </h2>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              {summary
                ? `Total geral: ${summary.totals.total.toLocaleString('pt-BR')} questões · Modo: ${
                    countMode === 'all_bank' ? 'Total do banco' : 'Conforme filtros ativos'
                  }`
                : 'Carregando resumo...'}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Modo de contagem"
            className="inline-grid grid-cols-2 p-0.5 rounded-xl bg-surface-container-low border border-outline-variant text-[11px]"
          >
            <button
              type="button"
              onClick={() => onChangeCountMode('all_bank')}
              className={`min-h-[30px] px-2.5 rounded-lg font-semibold ${
                countMode === 'all_bank' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Total do banco
            </button>
            <button
              type="button"
              onClick={() => onChangeCountMode('filtered')}
              className={`min-h-[30px] px-2.5 rounded-lg font-semibold ${
                countMode === 'filtered' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Conforme filtros ativos
            </button>
          </div>

          <a
            href={csvExportUrl}
            download="eduq-resumo-especialidades.csv"
            className="min-h-[34px] px-3 rounded-xl bg-surface-container-low border border-outline text-on-surface text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
          >
            <Icon name="download" size={15} className="text-primary-light" />
            Exportar resumo (CSV)
          </a>
          <a
            href={jsonExportUrl}
            download="eduq-resumo-especialidades.json"
            className="min-h-[34px] px-3 rounded-xl bg-surface-container-low border border-outline text-on-surface text-[12px] font-semibold inline-flex items-center gap-1 hover:bg-surface-container-high"
          >
            JSON
          </a>
        </div>
      </div>

      {isOpen && (
        <div className="px-5 pb-5 pt-2 border-t border-outline-variant flex flex-col gap-4">
          {/* Controles + Linha de Total Geral */}
          {summary && (
            <div className="rounded-2xl bg-primary-container/25 border border-primary-light/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] tabular-nums">
                <span className="font-bold text-on-surface text-[13px]">
                  Total geral: {summary.totals.total.toLocaleString('pt-BR')}
                </span>
                <span>Ativas: <strong className="text-success">{summary.totals.active}</strong></span>
                <span>Rascunho: <strong className="text-warning">{summary.totals.draft}</strong></span>
                <span>Revisão: <strong className="text-primary-light">{summary.totals.review}</strong></span>
                <span>Inativas: <strong>{summary.totals.inactive}</strong></span>
                <span>Sinalizadas: <strong className="text-error">{summary.totals.flagged}</strong></span>
                <span>Exp. completas: <strong>{summary.totals.completeAltExplanationsPct}%</strong></span>
                <span>Faltam p/ metas: <strong className="text-error">{summary.totals.missingTotal}</strong></span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Ordenar especialidades"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SpecialtySortBy)}
                  className="min-h-[34px] rounded-xl bg-surface-container border border-outline px-2.5 text-[12px] text-on-surface"
                >
                  <option value="total_asc">Menos questões primeiro</option>
                  <option value="total_desc">Mais questões primeiro</option>
                  <option value="name_asc">Nome (A–Z)</option>
                  <option value="complete_pct">% explicação completa</option>
                </select>

                {summary.hasTaxonomy && (
                  <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupByArea}
                      onChange={(e) => setGroupByArea(e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                    Agrupar por Área
                  </label>
                )}

                {canEditGoals && (
                  editingGoalId === '__global__' ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        aria-label="Meta global padrão"
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                        className="w-20 min-h-[30px] rounded-lg bg-surface-container border border-outline px-2 text-[12px] text-on-surface"
                      />
                      <button
                        type="button"
                        disabled={savingGoal}
                        onClick={() => handleSaveGoal(undefined)}
                        className="min-h-[30px] px-2.5 rounded-lg bg-primary text-on-primary text-[11px] font-semibold"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingGoalId(null)}
                        className="min-h-[30px] px-2 rounded-lg bg-surface-container border border-outline-variant text-[11px]"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGoalId('__global__');
                        setGoalDraft(String(summary.defaultGoal));
                      }}
                      className="min-h-[32px] px-2.5 rounded-xl bg-surface-container border border-outline-variant text-[12px] font-semibold text-primary-light hover:bg-surface-container-high"
                    >
                      Meta padrão: {summary.defaultGoal}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-6 text-center text-[13px] text-on-surface-variant">
              Carregando resumo por especialidade...
            </div>
          ) : !summary || summary.items.length === 0 ? (
            <div className="py-6 text-center text-[13px] text-on-surface-variant">
              Nenhuma questão encontrada para o resumo.
            </div>
          ) : summary.hasTaxonomy && groupByArea ? (
            <div className="flex flex-col gap-4">
              {sortedAreaGroups.map((area) => (
                <div key={area.areaId} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h3 className="text-[13px] font-bold text-primary-light uppercase tracking-wide">
                      {area.areaName}
                    </h3>
                    <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
                      Subtotal: {area.subtotal.toLocaleString('pt-BR')} · Meta: {area.goalSubtotal.toLocaleString('pt-BR')}
                      {area.missingSubtotal > 0 ? ` · Faltam ${area.missingSubtotal}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {area.specialties.map(renderRow)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {sortedFlatItems.map(renderRow)}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
