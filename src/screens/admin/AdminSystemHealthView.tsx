import React, { useCallback, useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { api, SystemHealthData } from '../../services/api';

interface AdminSystemHealthViewProps {
  onNotify: (msg: string) => void;
}

export const AdminSystemHealthView: React.FC<AdminSystemHealthViewProps> = ({ onNotify }) => {
  const [data, setData] = useState<SystemHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningChecks, setRunningChecks] = useState(false);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(() => {
    setLoading(true);
    api
      .getSystemHealth(includeResolved)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Erro ao carregar saúde do sistema.');
      })
      .finally(() => setLoading(false));
  }, [includeResolved]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const handleRunChecks = async () => {
    if (runningChecks) return;
    setRunningChecks(true);
    try {
      const { integrity } = await api.runSystemIntegrityChecks();
      setData((prev) => (prev ? { ...prev, integrity } : prev));
      onNotify(
        integrity.healthy
          ? 'Checagens de dados concluídas: banco íntegro.'
          : 'Checagens concluídas com alertas de integridade.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao executar checagens.');
    } finally {
      setRunningChecks(false);
    }
  };

  const handleResolve = async (source: 'frontend' | 'server', message: string) => {
    try {
      await api.resolveSystemError(source, message);
      onNotify('Erro marcado como tratado.');
      loadHealth();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar ocorrência.');
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
        Carregando saúde do sistema...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-error-container border border-error/40 rounded-3xl p-6 text-on-error-container text-[14px]">
        {error || 'Não foi possível carregar os dados.'}
      </div>
    );
  }

  const { integrity, latestVerify, verifyHistory, errors } = data;

  const integrityCards = [
    {
      label: 'Total de questões',
      value: integrity.totalQuestions.toLocaleString('pt-BR'),
      ok: integrity.totalQuestions > 0,
      note: `${integrity.activeQuestions.toLocaleString('pt-BR')} ativas`,
    },
    {
      label: 'Sem especialidade',
      value: integrity.questionsWithoutSpecialty.toLocaleString('pt-BR'),
      ok: integrity.questionsWithoutSpecialty === 0,
      note: integrity.questionsWithoutSpecialty === 0 ? 'Íntegro' : 'Corrigir taxonomia',
    },
    {
      label: 'Gabarito inválido',
      value: integrity.invalidCorrectOptionCount.toLocaleString('pt-BR'),
      ok: integrity.invalidCorrectOptionCount === 0,
      note: integrity.invalidCorrectOptionCount === 0 ? 'Íntegro' : 'Fora das opções',
    },
    {
      label: 'IDs duplicados',
      value: integrity.duplicateIdsCount.toLocaleString('pt-BR'),
      ok: integrity.duplicateIdsCount === 0,
      note: integrity.duplicateIdsCount === 0 ? 'Únicos' : 'Duplicidade detectada',
    },
    {
      label: 'Usuários sem papel',
      value: integrity.usersWithoutRoleCount.toLocaleString('pt-BR'),
      ok: integrity.usersWithoutRoleCount === 0,
      note: integrity.usersWithoutRoleCount === 0 ? 'Todos válidos' : 'Corrigir papéis',
    },
    {
      label: 'Explic. alt. incompleta',
      value: integrity.incompleteAltExplanationsCount.toLocaleString('pt-BR'),
      ok: true,
      warning: integrity.incompleteAltExplanationsCount > 0,
      note: 'Aviso informativo',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            Saúde do sistema
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Relatórios do <code>npm run verify</code>, integridade dos dados e erros capturados em execução.
          </p>
        </div>

        <button
          type="button"
          disabled={runningChecks}
          onClick={handleRunChecks}
          className="min-h-[42px] px-4 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold inline-flex items-center gap-2 hover:opacity-95 disabled:opacity-50"
        >
          <Icon name="fact_check" size={18} />
          <span>{runningChecks ? 'Verificando...' : 'Rodar checagens agora'}</span>
        </button>
      </div>

      {/* Checagens de integridade ao vivo */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon
              name={integrity.healthy ? 'verified' : 'warning'}
              size={22}
              className={integrity.healthy ? 'text-success' : 'text-error'}
            />
            <h2 className="text-[16px] font-semibold text-on-surface">
              Integridade do banco ao vivo
            </h2>
          </div>
          <span className="text-[12px] text-on-surface-variant tabular-nums">
            Atualizado em{' '}
            {new Date(integrity.checkedAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {integrityCards.map((c) => (
            <article
              key={c.label}
              className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-1"
            >
              <span className="text-[11px] font-semibold text-on-surface-variant">{c.label}</span>
              <span
                className={`font-headline text-[22px] font-bold tabular-nums ${
                  c.warning ? 'text-warning' : c.ok ? 'text-on-surface' : 'text-error'
                }`}
              >
                {c.value}
              </span>
              <span className="text-[11px] text-on-surface-variant">{c.note}</span>
            </article>
          ))}
        </div>
      </section>

      {/* Último resultado do verify + Histórico */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-semibold text-on-surface">
            Último <code>npm run verify</code> e histórico
          </h2>
          <span className="text-[12px] text-on-surface-variant">
            Execute <code>npm run verify</code> no terminal para suíte completa (lint, build, unit/API, dados e E2E)
          </span>
        </div>

        {!latestVerify ? (
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 text-[13px] text-on-surface-variant">
            Nenhum relatório encontrado em <code>data/reports/verify-latest.json</code> ainda.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                latestVerify.passed
                  ? 'bg-success-container/30 border-success/40'
                  : 'bg-error-container/40 border-error/40'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon
                  name={latestVerify.passed ? 'check_circle' : 'cancel'}
                  size={24}
                  filled
                  className={latestVerify.passed ? 'text-success' : 'text-error'}
                />
                <div>
                  <div className="text-[14px] font-bold text-on-surface">
                    {latestVerify.passed ? 'Todas as etapas passaram' : 'Falha detectada no verify'}
                  </div>
                  <div className="text-[12px] text-on-surface-variant tabular-nums">
                    {new Date(latestVerify.runAt).toLocaleString('pt-BR')} ·{' '}
                    {(latestVerify.durationMs / 1000).toFixed(1)}s
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {latestVerify.commands.map((cmd) => (
                  <span
                    key={cmd.name}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      cmd.ok
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {cmd.name}: {cmd.ok ? 'OK' : 'FALHOU'} ({(cmd.durationMs / 1000).toFixed(1)}s)
                  </span>
                ))}
              </div>
            </div>

            {verifyHistory.length > 0 && (
              <div className="overflow-x-auto border border-outline-variant rounded-2xl">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-surface-container-low text-on-surface-variant">
                    <tr>
                      <th className="py-2 px-3">Data</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Duração</th>
                      <th className="py-2 px-3">Etapas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant">
                    {verifyHistory.slice(0, 10).map((run, idx) => (
                      <tr key={`${run.runAt}-${idx}`}>
                        <td className="py-2 px-3 font-mono tabular-nums">
                          {new Date(run.runAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              run.passed
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-error-container text-on-error-container'
                            }`}
                          >
                            {run.passed ? 'Passou' : 'Falhou'}
                          </span>
                        </td>
                        <td className="py-2 px-3 tabular-nums">
                          {(run.durationMs / 1000).toFixed(1)}s
                        </td>
                        <td className="py-2 px-3 text-on-surface-variant">
                          {run.commands.filter((c) => c.ok).length}/{run.commands.length} OK
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Erros capturados em produção/dev */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-on-surface">
              Erros capturados (frontend e servidor)
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Agrupados por mensagem · sem dados sensíveis ou conteúdo de formulários
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-on-surface-variant cursor-pointer">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Mostrar tratados</span>
          </label>
        </div>

        {errors.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-6 text-center text-[13px] text-on-surface-variant">
            Nenhum erro pendente registrado.
          </div>
        ) : (
          <div className="divide-y divide-outline-variant border border-outline-variant rounded-2xl overflow-hidden">
            {errors.map((errItem) => (
              <div key={errItem.groupKey} className="p-4 flex flex-col gap-2 bg-surface-container-low/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          errItem.source === 'server'
                            ? 'bg-error-container text-on-error-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {errItem.source}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-[11px] font-mono font-semibold tabular-nums">
                        {errItem.count}x
                      </span>
                      <span className="text-[12px] font-mono text-on-surface-variant">
                        {errItem.sampleRoute}
                      </span>
                    </div>
                    <p className="text-[14px] font-semibold text-on-surface break-words">
                      {errItem.message}
                    </p>
                    <span className="text-[11px] text-on-surface-variant tabular-nums">
                      Último registro: {new Date(errItem.lastSeenAt).toLocaleString('pt-BR')}
                    </span>
                  </div>

                  {errItem.unresolvedCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => handleResolve(errItem.source, errItem.message)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-success-container text-on-success-container text-[12px] font-semibold shrink-0 hover:opacity-90"
                    >
                      Marcar como tratado
                    </button>
                  ) : (
                    <span className="px-3 py-1 rounded-xl bg-surface-container-high text-on-surface-variant text-[12px] font-semibold">
                      Tratado
                    </span>
                  )}
                </div>

                {errItem.sampleStack && (
                  <details className="text-[11px] text-on-surface-variant">
                    <summary className="cursor-pointer font-semibold hover:text-on-surface">
                      Ver stack trace
                    </summary>
                    <pre className="mt-2 p-3 rounded-xl bg-surface border border-outline-variant overflow-x-auto font-mono text-[11px] whitespace-pre-wrap">
                      {errItem.sampleStack}
                    </pre>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
