import React, { useEffect, useState } from 'react';
import { ActiveExamState, OptionLetter, Question } from '../types';
import { Icon } from '../components/Icon';

interface ExamActiveScreenProps {
  exam: ActiveExamState;
  questions: Question[];
  fontSize: number;
  onSelectAnswer: (questionId: string, letter: OptionLetter) => void;
  onToggleFlag: (questionId: string) => void;
  onJumpTo: (index: number) => void;
  onTick: () => void;
  onFinish: () => void;
}

function formatHMS(sec: number) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ExamActiveScreen: React.FC<ExamActiveScreenProps> = ({
  exam,
  questions,
  fontSize,
  onSelectAnswer,
  onToggleFlag,
  onJumpTo,
  onTick,
  onFinish,
}) => {
  const [mapOpen, setMapOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);

  const currentQuestion = questions[exam.currentIndex];
  const total = questions.length;
  const answeredCount = Object.keys(exam.answers).length;
  const unansweredCount = total - answeredCount;
  const currentAnswer = currentQuestion ? exam.answers[currentQuestion.id] : undefined;
  const isFlagged = currentQuestion ? exam.flagged.includes(currentQuestion.id) : false;

  useEffect(() => {
    const id = window.setInterval(() => {
      onTick();
    }, 1000);
    return () => window.clearInterval(id);
  }, [onTick]);

  if (!currentQuestion) return null;

  const progressPct = Math.round(((exam.currentIndex + 1) / Math.max(1, total)) * 100);
  const isImmediateReveal = exam.config.correctionMode === 'immediate' && Boolean(currentAnswer);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col pb-28">
      <div className="w-full max-w-[440px] lg:max-w-3xl mx-auto flex-1 flex flex-col">
        {/* Topo com cronômetro */}
        <header className="px-5 pt-4 pb-3 flex flex-col gap-3 sticky top-0 bg-surface/95 backdrop-blur-md z-30">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className="min-h-[44px] px-3.5 rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container-high transition-colors"
            >
              <Icon name="grid_view" size={20} className="text-primary-light" />
              <span className="text-[13px] font-semibold tabular-nums">
                {exam.currentIndex + 1}/{total}
              </span>
            </button>

            <div className="min-h-[40px] px-3.5 rounded-full bg-primary-container border border-primary-light/50 inline-flex items-center gap-1.5">
              <Icon name="timer" size={18} className="text-primary-light" />
              <span className="font-mono text-[14px] font-semibold text-on-primary-container tabular-nums">
                {exam.config.timed ? formatHMS(exam.remainingSeconds) : formatHMS(exam.elapsedSeconds)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setFinishOpen(true)}
              className="min-h-[44px] px-3.5 rounded-2xl bg-error-container border border-error/40 text-on-error-container text-[13px] font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              Finalizar
            </button>
          </div>

          <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-light to-primary rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        <main className="px-5 pt-3 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
              {currentQuestion.specialty}
            </span>
            <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
              Questão {exam.currentIndex + 1} de {total}
            </span>
          </div>

          <p
            className="leading-[1.65] text-on-surface text-pretty"
            style={{ fontSize: `${fontSize}px` }}
          >
            {currentQuestion.stem}
          </p>

          {currentQuestion.image && (
            <div className="rounded-3xl overflow-hidden border border-outline-variant bg-surface-container">
              <img
                src={currentQuestion.image}
                alt={currentQuestion.imageAlt || 'Exame clínico'}
                referrerPolicy="no-referrer"
                className="w-full h-48 sm:h-60 object-cover"
              />
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {currentQuestion.options.map((opt) => {
              const isSelected = currentAnswer === opt.letter;
              const isCorrectOpt = opt.letter === currentQuestion.correctLetter;

              let cardClass =
                'bg-surface-container border border-outline-variant hover:bg-surface-container-high';
              let badgeClass = 'bg-surface-container-high border border-outline text-on-surface';

              if (isImmediateReveal) {
                if (isCorrectOpt) {
                  cardClass = 'bg-success-container/70 border-2 border-success';
                  badgeClass = 'bg-success text-on-success';
                } else if (isSelected && !isCorrectOpt) {
                  cardClass = 'bg-error-container/70 border-2 border-error';
                  badgeClass = 'bg-error text-on-surface';
                }
              } else if (isSelected) {
                cardClass = 'bg-primary-container border-2 border-primary-light';
                badgeClass = 'bg-primary text-on-primary';
              }

              return (
                <button
                  key={opt.letter}
                  type="button"
                  onClick={() => onSelectAnswer(currentQuestion.id, opt.letter)}
                  className={`min-h-[58px] rounded-2xl p-3 flex items-center gap-3 text-left transition-all ${cardClass}`}
                >
                  <span
                    className={`w-9 h-9 rounded-full font-mono text-[14px] font-semibold flex items-center justify-center shrink-0 ${badgeClass}`}
                  >
                    {opt.letter}
                  </span>
                  <span
                    className="leading-[1.45] text-on-surface"
                    style={{ fontSize: `${Math.max(14, fontSize - 2)}px` }}
                  >
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>

          {isImmediateReveal && (
            <div className="bg-surface-container border border-outline-variant rounded-2xl p-4 text-[13px] leading-relaxed text-on-surface-variant animate-eduq-fade-in">
              <span className="font-semibold text-primary-light">Comentário: </span>
              {currentQuestion.explanation}
            </div>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="fixed bottom-0 left-0 right-0 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 z-40">
        <div className="max-w-[440px] lg:max-w-3xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Marcar questão"
            onClick={() => onToggleFlag(currentQuestion.id)}
            className={`min-h-[48px] min-w-[48px] rounded-2xl bg-surface-container border border-outline-variant inline-flex items-center justify-center shrink-0 transition-colors ${
              isFlagged ? 'text-warning border-warning/50' : 'text-on-surface-variant hover:text-warning'
            }`}
          >
            <Icon name="flag" size={22} filled={isFlagged} />
          </button>
          <button
            type="button"
            onClick={() =>
              exam.currentIndex + 1 < total ? onJumpTo(exam.currentIndex + 1) : setFinishOpen(true)
            }
            className="min-h-[48px] px-5 rounded-2xl bg-surface-container border border-outline-variant text-on-surface text-[14px] font-semibold inline-flex items-center justify-center shrink-0 hover:bg-surface-container-high"
          >
            Pular
          </button>
          <button
            type="button"
            onClick={() =>
              exam.currentIndex + 1 < total ? onJumpTo(exam.currentIndex + 1) : setFinishOpen(true)
            }
            className="min-h-[48px] flex-1 px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold inline-flex items-center justify-center shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all"
          >
            {exam.currentIndex + 1 < total ? 'Próxima' : 'Ver resultado'}
          </button>
        </div>
      </footer>

      {/* Modal Mapa de Questões */}
      {mapOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMapOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mapa de questões"
        >
          <div
            className="w-full max-w-[440px] bg-surface-container border border-outline rounded-t-3xl sm:rounded-3xl p-6 flex flex-col gap-5 animate-eduq-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[18px] font-bold text-on-surface">Mapa de questões</h2>
              <button
                type="button"
                aria-label="Fechar mapa"
                onClick={() => setMapOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <div className="flex items-center gap-4 flex-wrap text-[12px] text-on-surface-variant font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-primary" />
                Respondida
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-warning" />
                Marcada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-surface-container-highest border border-outline" />
                Aberta
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === exam.currentIndex;
                const isAns = Boolean(exam.answers[q.id]);
                const isFlg = exam.flagged.includes(q.id);
                let cls = 'bg-surface-container-highest border border-outline text-on-surface-variant';
                if (isCurrent) {
                  cls = 'bg-primary-container border-2 border-primary-light text-on-primary-container';
                } else if (isFlg) {
                  cls = 'bg-warning text-on-warning';
                } else if (isAns) {
                  cls = 'bg-primary text-on-primary';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      onJumpTo(idx);
                      setMapOpen(false);
                    }}
                    className={`h-11 rounded-xl font-mono text-[14px] font-semibold tabular-nums transition-transform active:scale-95 ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirmação Finalizar Simulado */}
      {finishOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setFinishOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Finalizar simulado"
        >
          <div
            className="w-full max-w-[360px] bg-surface-container border border-outline rounded-3xl p-6 flex flex-col gap-5 text-center animate-eduq-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-title text-[18px] font-bold text-on-surface">Finalizar simulado?</h2>
            <p className="text-[14px] leading-[22px] text-on-surface-variant">
              {unansweredCount > 0
                ? `Você ainda tem ${unansweredCount} ${unansweredCount === 1 ? 'questão não respondida' : 'questões não respondidas'}. Deseja encerrar e ver o resultado agora?`
                : 'Todas as questões foram respondidas. Deseja encerrar e ver o resultado agora?'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFinishOpen(false)}
                className="min-h-[46px] rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[14px] font-semibold"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={onFinish}
                className="min-h-[46px] rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold"
              >
                Encerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
