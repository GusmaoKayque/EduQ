import React from 'react';
import { Question, Specialty } from '../types';
import { getSpecialtyVisual } from '../utils/specialtyVisuals';
import { Icon } from '../components/Icon';

interface ErrorNotebookScreenProps {
  errorIds: string[];
  questions: Question[];
  removeOnCorrect: boolean;
  onToggleRemoveOnCorrect: () => void;
  onBack: () => void;
  onReviewAll: () => void;
  onReviewSpecialty: (specialty: Specialty) => void;
}

export const ErrorNotebookScreen: React.FC<ErrorNotebookScreenProps> = ({
  errorIds,
  questions,
  removeOnCorrect,
  onToggleRemoveOnCorrect,
  onBack,
  onReviewAll,
  onReviewSpecialty,
}) => {
  const errorQuestions = questions.filter((q) => errorIds.includes(q.id));
  const grouped = errorQuestions.reduce<Record<string, Question[]>>((acc, q) => {
    if (!acc[q.specialty]) acc[q.specialty] = [];
    acc[q.specialty].push(q);
    return acc;
  }, {});

  const entries = Object.entries(grouped) as Array<[Specialty, Question[]]>;

  return (
    <div className="flex flex-col pb-28 lg:pb-10">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Voltar"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
        >
          <Icon name="arrow_back" size={22} />
        </button>
        <h1 className="font-title text-[18px] lg:text-[22px] font-bold text-on-surface">
          Caderno de erros
        </h1>
        <div className="w-11" aria-hidden="true" />
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-5 mt-2">
        {/* Banner Revisão Espaçada */}
        <section className="bg-surface-container border border-primary-light/40 rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-primary-light">Revisão espaçada</span>
              <h2 className="font-headline text-[20px] font-bold text-on-surface tabular-nums">
                {errorQuestions.length}{' '}
                {errorQuestions.length === 1 ? 'questão para revisar' : 'questões para revisar'}
              </h2>
              <p className="text-[14px] text-on-surface-variant">
                Questões acertadas na revisão são removidas automaticamente do caderno.
              </p>
            </div>
            <Icon name="auto_stories" size={28} className="text-primary-light" />
          </div>

          <label className="flex items-center justify-between gap-4 pt-3 border-t border-outline-variant cursor-pointer">
            <span className="text-[13px] font-semibold text-on-surface">
              Remover ao acertar novamente
            </span>
            <input
              type="checkbox"
              checked={removeOnCorrect}
              onChange={onToggleRemoveOnCorrect}
              className="w-5 h-5 rounded accent-primary bg-surface-container-high border-outline cursor-pointer"
            />
          </label>

          <button
            type="button"
            disabled={errorQuestions.length === 0}
            onClick={onReviewAll}
            className={`min-h-[48px] w-full px-6 rounded-2xl border inline-flex items-center justify-center gap-2 text-[14px] font-semibold transition-all ${
              errorQuestions.length > 0
                ? 'bg-primary border-primary-light/40 text-on-primary hover:opacity-95 active:scale-[0.98]'
                : 'bg-surface-container-highest border-outline-variant text-on-surface-variant cursor-not-allowed'
            }`}
          >
            <Icon name="play_arrow" size={20} />
            <span>Revisar agora</span>
          </button>
        </section>

        {/* Agrupado por especialidade */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold text-on-surface">
            Agrupados por especialidade
          </h2>

          {entries.length === 0 ? (
            <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 flex flex-col items-center text-center gap-2">
              <Icon name="check_circle" size={34} filled className="text-success" />
              <p className="text-[15px] font-semibold text-on-surface">
                Caderno zerado!
              </p>
              <p className="text-[13px] text-on-surface-variant">
                Você não tem erros pendentes para revisar no momento.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {entries.map(([spec, list]) => {
                const meta = getSpecialtyVisual(spec);
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => onReviewSpecialty(spec)}
                    className="bg-surface-container border border-outline-variant rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-surface-container-high hover:border-primary-light/40 transition-all text-left"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-primary-container ${meta.colorClass}`}
                      >
                        <Icon name={meta.icon} size={22} />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <h3 className="text-[15px] font-semibold text-on-surface truncate">
                          {spec}
                        </h3>
                        <span className="text-[13px] text-on-surface-variant truncate">
                          {list.map((q) => q.topic).slice(0, 2).join(', ')}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-[14px] font-semibold px-3 py-1 rounded-full bg-surface-container-high text-on-surface tabular-nums shrink-0">
                      {list.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
