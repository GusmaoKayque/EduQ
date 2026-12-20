import React, { useState } from 'react';
import { QuestionSummary, StudentPerformanceData } from '../types';

interface PerformanceScreenProps {
  performance: StudentPerformanceData | null;
  summary: QuestionSummary | null;
  examFilter: string;
  onChangeExamFilter: (examSlug: string) => void;
  streak: number;
}

export const PerformanceScreen: React.FC<PerformanceScreenProps> = ({
  performance,
  summary,
  examFilter,
  onChangeExamFilter,
  streak,
}) => {
  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('7d');

  const data = performance?.weeklyEvolution[period] || {
    labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    values: [0, 0, 0, 0, 0, 0, 0],
    solved: 0,
    accuracy: '0%',
    avgTime: '0m 00s',
    delta: 'Sem respostas no período',
  };

  const width = 320;
  const height = 110;
  const padX = 12;
  const padY = 14;
  const minVal = 0;
  const maxVal = 100;
  const points = data.values.map((val, idx) => {
    const x =
      data.values.length === 1
        ? width / 2
        : padX + (idx / (data.values.length - 1)) * (width - padX * 2);
    const y = height - padY - ((val - minVal) / (maxVal - minVal)) * (height - padY * 2);
    return { x, y, val, label: data.labels[idx] };
  });
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const last = points[points.length - 1];

  const solvedNum = data.solved.toLocaleString('pt-BR');
  const specialtyBars = (performance?.bySpecialty || []).slice(0, 6);
  const heatmap = performance?.heatmap21d || Array.from({ length: 21 }, () => 0);

  return (
    <div className="flex flex-col pb-28 lg:pb-10">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-headline text-[24px] lg:text-[28px] leading-[32px] font-bold text-on-surface">
            Desempenho
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onChangeExamFilter('all')}
              className={`min-h-[34px] px-3 rounded-full text-[12px] font-semibold transition-colors ${
                examFilter === 'all'
                  ? 'bg-primary-container border border-primary-light text-on-primary-container'
                  : 'bg-surface-container border border-outline-variant text-on-surface-variant'
              }`}
            >
              Todas as provas
            </button>
            {(summary?.exams || []).map((ex) => (
              <button
                key={ex.slug}
                type="button"
                onClick={() => onChangeExamFilter(ex.slug)}
                className={`min-h-[34px] px-3 rounded-full text-[12px] font-semibold transition-colors ${
                  examFilter === ex.slug
                    ? 'bg-primary-container border border-primary-light text-on-primary-container'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                }`}
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>
        {/* Seletor de período */}
        <div className="grid grid-cols-3 p-1 rounded-2xl bg-surface-container border border-outline-variant sm:w-72">
          {(
            [
              { id: '7d', label: '7 dias' },
              { id: '30d', label: '30 dias' },
              { id: 'all', label: 'Tudo' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`min-h-[40px] rounded-xl text-[12px] font-semibold transition-all ${
                period === tab.id
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-5 mt-2">
        {/* Resumo 2x2 (4 col desktop) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              Questões resolvidas
            </span>
            <span className="font-headline text-[24px] font-bold text-on-surface tabular-nums">
              {solvedNum}
            </span>
          </article>
          <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-variant">Acerto geral</span>
            <span className="font-headline text-[24px] font-bold text-success tabular-nums">
              {data.accuracy}
            </span>
          </article>
          <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-variant">Sequência atual</span>
            <span className="font-headline text-[24px] font-bold text-warning tabular-nums">
              {streak} dias
            </span>
          </article>
          <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-variant">Tempo médio</span>
            <span className="font-headline text-[24px] font-bold text-primary-light tabular-nums">
              {data.avgTime}
            </span>
          </article>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Gráfico de linha da evolução semanal */}
          <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-[16px] font-semibold text-on-surface">Evolução semanal</h2>
              <span className="text-[12px] font-semibold text-success">{data.delta}</span>
            </div>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-36 overflow-visible"
              aria-label="Gráfico de evolução semanal"
            >
              <defs>
                <linearGradient id="eduqLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#C77DFF" />
                  <stop offset="100%" stopColor="#7B1FF2" />
                </linearGradient>
              </defs>
              <line
                x1="0"
                y1={height - 26}
                x2={width}
                y2={height - 26}
                stroke="var(--eduq-outline-variant)"
                strokeWidth="1"
              />
              <line
                x1="0"
                y1={height / 2 - 4}
                x2={width}
                y2={height / 2 - 4}
                stroke="var(--eduq-outline-variant)"
                strokeWidth="1"
              />
              <polyline
                fill="none"
                stroke="url(#eduqLineGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polylinePoints}
              />
              {points.map((p, idx) => (
                <circle
                  key={`${p.label}-${idx}`}
                  cx={p.x}
                  cy={p.y}
                  r={p === last ? 5.5 : 3}
                  fill={p === last ? '#C77DFF' : 'var(--eduq-surface-container)'}
                  stroke="#C77DFF"
                  strokeWidth="2"
                />
              ))}
            </svg>
            <div className="flex justify-between text-[12px] text-on-surface-variant font-semibold px-1">
              {data.labels.map((lbl, idx) => (
                <span key={`${lbl}-${idx}`}>{lbl}</span>
              ))}
            </div>
          </section>

          {/* Barras por especialidade */}
          <section className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
            <h2 className="text-[16px] font-semibold text-on-surface">Acerto por especialidade</h2>
            {specialtyBars.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">
                Resolva questões no banco para acompanhar seu percentual real por especialidade.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {specialtyBars.map((item, idx) => {
                  const isWeak = item.accuracyPct < 60;
                  return (
                    <div key={item.specialty} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[13px] font-semibold gap-2">
                        <span className="text-on-surface truncate">
                          {item.specialty}
                          {idx === 0 && item.accuracyPct >= 75 ? ' (Ponto forte)' : ''}
                        </span>
                        <span
                          className={`font-mono tabular-nums shrink-0 ${
                            isWeak
                              ? 'text-warning'
                              : item.accuracyPct >= 75
                              ? 'text-success'
                              : 'text-primary-light'
                          }`}
                        >
                          {item.accuracyPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isWeak ? 'bg-warning' : 'bg-gradient-to-r from-primary-light to-primary'
                          }`}
                          style={{ width: `${item.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Mapa de calor de estudo */}
        <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-on-surface">Constância de estudo</h2>
            <span className="text-[12px] font-semibold text-on-surface-variant">Últimas 3 semanas</span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {heatmap.map((count, i) => {
              const cls =
                count === 0
                  ? 'bg-surface-container-highest'
                  : count <= 3
                  ? 'bg-primary/40'
                  : count <= 10
                  ? 'bg-primary/65'
                  : count <= 20
                  ? 'bg-primary'
                  : 'bg-primary-light';
              return (
                <div
                  key={i}
                  title={`Dia ${i + 1}: ${count} questões`}
                  className={`h-8 rounded-lg transition-transform hover:scale-105 ${cls}`}
                />
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
