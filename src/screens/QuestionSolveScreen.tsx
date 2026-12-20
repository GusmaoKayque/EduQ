import React, { useEffect, useState } from 'react';
import type { TaxonomyBreadcrumbItem } from '../../shared/taxonomy';
import { OptionLetter, Question } from '../types';
import { Icon } from '../components/Icon';
import { TaxonomyBreadcrumb } from '../components/TaxonomyBreadcrumb';

interface QuestionSolveScreenProps {
  question: Question;
  index: number;
  total: number;
  fontSize: number;
  showTimer: boolean;
  isFlagged: boolean;
  isFavorite: boolean;
  onBack: () => void;
  onToggleFlag: () => void;
  onToggleFavorite: () => void;
  onSkip: () => void;
  onAnswer: (letter: OptionLetter, timeSpentSeconds: number) => void;
  onSelectTaxonomyNode?: (node: TaxonomyBreadcrumbItem) => void;
}

function formatMMSS(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuestionSolveScreen: React.FC<QuestionSolveScreenProps> = ({
  question,
  index,
  total,
  fontSize,
  showTimer,
  isFlagged,
  isFavorite,
  onBack,
  onToggleFlag,
  onToggleFavorite,
  onSkip,
  onAnswer,
  onSelectTaxonomyNode,
}) => {
  const [selected, setSelected] = useState<OptionLetter | null>(null);
  const [struck, setStruck] = useState<OptionLetter[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setSelected(null);
    setStruck([]);
    setSeconds(0);
    setMenuOpen(false);
  }, [question.id]);

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [question.id]);

  const toggleStrike = (letter: OptionLetter) => {
    setStruck((prev) => (prev.includes(letter) ? prev.filter((l) => l !== letter) : [...prev, letter]));
  };

  const progressPct = Math.round(((index + 1) / Math.max(1, total)) * 100);
  const diffStyle =
    question.difficulty === 'Fácil'
      ? 'bg-success-container text-on-success-container'
      : question.difficulty === 'Média'
      ? 'bg-warning-container text-on-warning-container'
      : question.difficulty === 'Difícil'
      ? 'bg-error-container text-on-error-container'
      : 'bg-surface-container-highest text-on-surface-variant';

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col pb-28">
      <div className="w-full max-w-[440px] lg:max-w-3xl mx-auto flex-1 flex flex-col">
        {/* Sticky Top Header */}
        <header className="px-5 pt-4 pb-3 flex flex-col gap-3 sticky top-0 bg-surface/95 backdrop-blur-md z-30">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Voltar"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
            >
              <Icon name="arrow_back" size={22} />
            </button>

            <span className="text-[16px] font-semibold text-on-surface tabular-nums">
              Questão {index + 1} de {total}
            </span>

            <div className="flex items-center gap-1.5 relative">
              {showTimer && (
                <div className="min-h-[38px] px-3 rounded-full bg-surface-container border border-outline-variant inline-flex items-center gap-1">
                  <Icon name="timer" size={16} className="text-primary-light" />
                  <span className="font-mono text-[13px] font-semibold text-on-surface tabular-nums">
                    {formatMMSS(seconds)}
                  </span>
                </div>
              )}
              <button
                type="button"
                aria-label="Opções da questão"
                onClick={() => setMenuOpen((v) => !v)}
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
              >
                <Icon name="more_vert" size={22} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-12 w-48 bg-surface-container border border-outline rounded-2xl p-1.5 shadow-xl z-40">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleFavorite();
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold text-on-surface hover:bg-surface-container-high"
                  >
                    <Icon
                      name="bookmark"
                      size={18}
                      filled={isFavorite}
                      className={isFavorite ? 'text-warning' : 'text-on-surface-variant'}
                    />
                    {isFavorite ? 'Remover favorita' : 'Favoritar questão'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleFlag();
                      setMenuOpen(false);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold text-on-surface hover:bg-surface-container-high"
                  >
                    <Icon
                      name="flag"
                      size={18}
                      filled={isFlagged}
                      className={isFlagged ? 'text-warning' : 'text-on-surface-variant'}
                    />
                    {isFlagged ? 'Remover marcação' : 'Marcar para revisar'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div
            className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-gradient-to-r from-primary-light to-primary rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </header>

        <main className="px-5 pt-3 flex flex-col gap-5">
          {question.breadcrumb && question.breadcrumb.length > 0 && (
            <TaxonomyBreadcrumb
              items={question.breadcrumb}
              onSelectNode={onSelectTaxonomyNode}
            />
          )}

          {/* Selos */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
                {question.specialty}
              </span>
              <span className={`text-[12px] font-semibold px-3 py-1 rounded-full ${diffStyle}`}>
                {question.difficulty || 'Sem informação'}
              </span>
            </div>
            <span className="text-[12px] font-semibold text-on-surface-variant">
              {question.board || 'Sem informação'} • {question.year ?? 'Sem informação'}
            </span>
          </div>

          {/* Enunciado */}
          <article className="flex flex-col gap-4">
            <p
              className="leading-[1.65] text-on-surface text-pretty"
              style={{ fontSize: `${fontSize}px` }}
            >
              {question.stem}
            </p>

            {question.image && (
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="relative rounded-3xl overflow-hidden border border-outline-variant bg-surface-container group text-left"
              >
                <img
                  src={question.image}
                  alt={question.imageAlt || 'Imagem clínica da questão'}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 sm:h-64 object-cover"
                />
                <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-surface/90 border border-outline text-on-surface inline-flex items-center gap-1.5">
                  <Icon name="zoom_in" size={16} className="text-primary-light" />
                  <span className="text-[12px] font-semibold">Ampliar ECG</span>
                </span>
              </button>
            )}
          </article>

          {/* Dica riscar alternativa */}
          <div className="flex items-center justify-between text-on-surface-variant gap-2">
            <span className="text-[13px] font-semibold">Selecione uma alternativa</span>
            <span className="text-[12px] font-semibold">Toque no ícone para riscar</span>
          </div>

          {/* Alternativas A a E */}
          <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Alternativas da questão">
            {question.options.map((opt) => {
              const isSelected = selected === opt.letter;
              const isStruck = struck.includes(opt.letter);
              return (
                <div
                  key={opt.letter}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => setSelected(opt.letter)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(opt.letter);
                    }
                  }}
                  className={`min-h-[58px] rounded-2xl p-3 flex items-center gap-3 cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-primary-container border-2 border-primary-light'
                      : 'bg-surface-container border border-outline-variant hover:bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-full font-mono text-[14px] font-semibold flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-high border border-outline text-on-surface'
                    }`}
                  >
                    {opt.letter}
                  </span>
                  <span
                    className={`flex-1 leading-[1.45] text-on-surface transition-opacity ${
                      isStruck ? 'line-through opacity-45' : ''
                    }`}
                    style={{ fontSize: `${Math.max(14, fontSize - 2)}px` }}
                  >
                    {opt.text}
                  </span>
                  <button
                    type="button"
                    aria-label={`Riscar alternativa ${opt.letter}`}
                    aria-pressed={isStruck}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStrike(opt.letter);
                    }}
                    className={`min-h-[42px] min-w-[42px] rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                      isStruck
                        ? 'text-warning bg-warning-container/40'
                        : isSelected
                        ? 'text-on-primary-container hover:text-on-surface'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <Icon name="strikethrough_s" size={18} />
                  </button>
                </div>
              );
            })}
          </div>
        </main>
      </div>

      {/* Fixed Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 z-40">
        <div className="max-w-[440px] lg:max-w-3xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Marcar para revisar"
            onClick={onToggleFlag}
            className={`min-h-[48px] min-w-[48px] rounded-2xl bg-surface-container border border-outline-variant inline-flex items-center justify-center shrink-0 transition-colors ${
              isFlagged ? 'text-warning border-warning/50' : 'text-on-surface-variant hover:text-warning'
            }`}
          >
            <Icon name="flag" size={22} filled={isFlagged} />
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[48px] px-5 rounded-2xl bg-surface-container border border-outline-variant text-on-surface text-[14px] font-semibold inline-flex items-center justify-center shrink-0 hover:bg-surface-container-high transition-colors"
          >
            Pular
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && onAnswer(selected, seconds)}
            className={`min-h-[48px] flex-1 px-6 rounded-2xl border text-[14px] font-semibold inline-flex items-center justify-center transition-all ${
              selected
                ? 'bg-primary border-primary-light/40 text-on-primary shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98]'
                : 'bg-surface-container-highest border-outline-variant text-on-surface-variant cursor-not-allowed'
            }`}
          >
            Responder
          </button>
        </div>
      </footer>

      {/* Modal Zoom ECG */}
      {zoomOpen && question.image && (
        <div
          className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Imagem clínica ampliada"
        >
          <div
            className="w-full max-w-3xl bg-surface-container border border-outline rounded-3xl p-4 flex flex-col gap-3 animate-eduq-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[15px] font-semibold text-on-surface">
                {question.imageCaption || 'Imagem clínica ampliada'}
              </span>
              <button
                type="button"
                aria-label="Fechar imagem"
                onClick={() => setZoomOpen(false)}
                className="min-h-[42px] min-w-[42px] rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <img
              src={question.image}
              alt={question.imageAlt || 'Exame ampliado'}
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-[75vh] object-contain rounded-2xl bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
