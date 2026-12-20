import React, { useMemo, useState } from 'react';
import { ExamResultSummary, Question, Specialty } from '../types';
import { Icon } from '../components/Icon';

interface ExamResultScreenProps {
  result: ExamResultSummary;
  questions: Question[];
  onBack: () => void;
  onRedo: () => void;
  onReviewErrors: (errorIds: string[]) => void;
  onOpenQuestionReview: (questionId: string) => void;
}

function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ExamResultScreen: React.FC<ExamResultScreenProps> = ({
  result,
  questions,
  onBack,
  onRedo,
  onReviewErrors,
  onOpenQuestionReview,
}) => {
  const [filter, setFilter] = useState<'all' | 'wrong' | 'blank'>('all');

  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const wrongIds: string[] = [];
    const bySpecialty: Record<string, { total: number; correct: number }> = {};

    questions.forEach((q) => {
      const ans = result.answers[q.id];
      if (!bySpecialty[q.specialty]) bySpecialty[q.specialty] = { total: 0, correct: 0 };
      bySpecialty[q.specialty].total += 1;

      if (!ans) {
        blank += 1;
      } else if (ans === q.correctLetter) {
        correct += 1;
        bySpecialty[q.specialty].correct += 1;
      } else {
        wrong += 1;
        wrongIds.push(q.id);
      }
    });

    const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const specialties = Object.entries(bySpecialty).map(([name, s]) => ({
      name: name as Specialty,
      pct: Math.round((s.correct / s.total) * 100),
    }));

    return { correct, wrong, blank, pct, wrongIds, specialties };
  }, [questions, result]);

  const filteredList = useMemo(() => {
    return questions.filter((q) => {
      const ans = result.answers[q.id];
      if (filter === 'wrong') return Boolean(ans) && ans !== q.correctLetter;
      if (filter === 'blank') return !ans;
      return true;
    });
  }, [questions, result, filter]);

  const circumference = 2 * Math.PI * 52;
  const strokeDashoffset = circumference * (1 - stats.pct / 100);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col pb-28">
      <div className="w-full max-w-[440px] lg:max-w-4xl mx-auto flex-1 flex flex-col">
        <header className="px-5 pt-4 pb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Voltar"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
          >
            <Icon name="arrow_back" size={22} />
          </button>
          <h1 className="font-title text-[18px] font-bold text-on-surface">Resultado do simulado</h1>
          <div className="w-11" aria-hidden="true" />
        </header>

        <main className="px-5 flex flex-col gap-6 mt-2 animate-eduq-fade-in">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Nota geral em círculo grande */}
            <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-3xl p-6 flex flex-col items-center justify-center gap-6">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="none"
                    className="text-surface-container-highest"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    stroke="url(#gradResultScore)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                  <defs>
                    <linearGradient id="gradResultScore" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#C77DFF" />
                      <stop offset="100%" stopColor="#7B1FF2" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="font-display text-[30px] leading-none font-bold text-on-surface tabular-nums">
                    {stats.pct}%
                  </span>
                  <span
                    className={`text-[12px] font-semibold mt-1 ${
                      stats.pct >= 70 ? 'text-success' : stats.pct >= 50 ? 'text-warning' : 'text-error'
                    }`}
                  >
                    {stats.pct >= 70 ? 'Acima da média' : stats.pct >= 50 ? 'Na média' : 'Reforçar base'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 w-full text-center">
                <div className="bg-surface-container-low rounded-2xl p-2.5 flex flex-col">
                  <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums">
                    {formatDuration(result.elapsedSeconds)}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-variant">Tempo</span>
                </div>
                <div className="bg-success-container/50 rounded-2xl p-2.5 flex flex-col">
                  <span className="font-mono text-[14px] font-semibold text-success tabular-nums">
                    {stats.correct}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-variant">Acertos</span>
                </div>
                <div className="bg-error-container/50 rounded-2xl p-2.5 flex flex-col">
                  <span className="font-mono text-[14px] font-semibold text-error tabular-nums">
                    {stats.wrong}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-variant">Erros</span>
                </div>
                <div className="bg-surface-container-low rounded-2xl p-2.5 flex flex-col">
                  <span className="font-mono text-[14px] font-semibold text-on-surface-variant tabular-nums">
                    {stats.blank}
                  </span>
                  <span className="text-[11px] font-semibold text-on-surface-variant">Branco</span>
                </div>
              </div>
            </section>

            {/* Desempenho por especialidade */}
            <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
              <h2 className="text-[16px] font-semibold text-on-surface">
                Desempenho por especialidade
              </h2>
              <div className="flex flex-col gap-4">
                {stats.specialties.map((sp) => (
                  <div key={sp.name} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-[13px] font-semibold">
                      <span className="text-on-surface">{sp.name}</span>
                      <span
                        className={`font-mono tabular-nums ${
                          sp.pct >= 80
                            ? 'text-success'
                            : sp.pct >= 60
                            ? 'text-primary-light'
                            : 'text-warning'
                        }`}
                      >
                        {sp.pct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          sp.pct >= 60
                            ? 'bg-gradient-to-r from-primary-light to-primary'
                            : 'bg-warning'
                        }`}
                        style={{ width: `${sp.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Lista de questões com filtro */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-[16px] font-semibold text-on-surface">Questões do simulado</h2>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'wrong', label: 'Erradas' },
                    { id: 'blank', label: 'Branco' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-colors ${
                      filter === tab.id
                        ? 'bg-primary-container border border-primary-light/50 text-on-primary-container'
                        : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredList.length === 0 ? (
              <div className="bg-surface-container border border-outline-variant rounded-2xl p-6 text-center text-[14px] text-on-surface-variant">
                Nenhuma questão nesta categoria.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {filteredList.map((q) => {
                  const ans = result.answers[q.id];
                  const isCorrect = ans === q.correctLetter;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onOpenQuestionReview(q.id)}
                      className="bg-surface-container border border-outline-variant rounded-2xl p-4 flex items-center justify-between text-left hover:bg-surface-container-high transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          name={!ans ? 'radio_button_unchecked' : isCorrect ? 'check_circle' : 'cancel'}
                          size={22}
                          filled={Boolean(ans)}
                          className={!ans ? 'text-on-surface-variant' : isCorrect ? 'text-success' : 'text-error'}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[14px] font-semibold text-on-surface truncate">
                            {q.code} • {q.specialty}
                          </span>
                          <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
                            Marcada: {ans || '—'} • Correta: {q.correctLetter}
                          </span>
                        </div>
                      </div>
                      <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      <footer className="fixed bottom-0 left-0 right-0 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 z-40">
        <div className="max-w-[440px] lg:max-w-4xl mx-auto grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onRedo}
            className="min-h-[48px] rounded-2xl bg-surface-container border border-outline text-on-surface text-[14px] font-semibold hover:bg-surface-container-high transition-colors"
          >
            Refazer simulado
          </button>
          <button
            type="button"
            onClick={() => onReviewErrors(stats.wrongIds)}
            className="min-h-[48px] rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold hover:opacity-95 transition-opacity"
          >
            Revisar erros
          </button>
        </div>
      </footer>
    </div>
  );
};
