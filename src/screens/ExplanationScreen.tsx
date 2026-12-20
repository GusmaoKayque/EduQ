import React, { useState } from 'react';
import type { TaxonomyBreadcrumbItem } from '../../shared/taxonomy';
import { OptionLetter, Question } from '../types';
import { Icon } from '../components/Icon';
import { TaxonomyBreadcrumb } from '../components/TaxonomyBreadcrumb';

interface ExplanationScreenProps {
  question: Question;
  selectedLetter: OptionLetter;
  index: number;
  total: number;
  isFavorite: boolean;
  existingNote: string;
  onBack: () => void;
  onToggleFavorite: () => void;
  onSaveNote: (text: string) => void;
  onAddToErrors: () => void;
  onReport: () => void;
  onNext: () => void;
  onSelectTaxonomyNode?: (node: TaxonomyBreadcrumbItem) => void;
}

export const ExplanationScreen: React.FC<ExplanationScreenProps> = ({
  question,
  selectedLetter,
  index,
  total,
  isFavorite,
  existingNote,
  onBack,
  onToggleFavorite,
  onSaveNote,
  onAddToErrors,
  onReport,
  onNext,
  onSelectTaxonomyNode,
}) => {
  const isCorrect = selectedLetter === question.correctLetter;
  const correctOption =
    question.options.find((o) => o.letter === question.correctLetter) || question.options[0];
  const wrongOptions = question.options.filter((o) => o.letter !== question.correctLetter);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState(existingNote);

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col pb-28">
      <div className="w-full max-w-[440px] lg:max-w-3xl mx-auto flex-1 flex flex-col">
        <header className="px-5 pt-4 pb-3 flex items-center justify-between">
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
          <button
            type="button"
            aria-label="Favoritar questão"
            onClick={onToggleFavorite}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-warning inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
          >
            <Icon name="bookmark" size={22} filled={isFavorite} />
          </button>
        </header>

        <main className="px-5 flex flex-col gap-5 animate-eduq-fade-in">
          {question.breadcrumb && question.breadcrumb.length > 0 && (
            <TaxonomyBreadcrumb
              items={question.breadcrumb}
              onSelectNode={onSelectTaxonomyNode}
            />
          )}

          {/* Banner de Acerto / Erro */}
          <section
            className={`rounded-3xl p-4 sm:p-5 border flex items-center gap-3.5 ${
              isCorrect
                ? 'bg-success-container border-success/50'
                : 'bg-error-container border-error/50'
            }`}
          >
            <Icon
              name={isCorrect ? 'check_circle' : 'cancel'}
              size={34}
              filled
              className={isCorrect ? 'text-success' : 'text-error'}
            />
            <div className="flex flex-col">
              <h1
                className={`font-headline text-[20px] font-bold ${
                  isCorrect ? 'text-on-success-container' : 'text-on-error-container'
                }`}
              >
                {isCorrect ? 'Você acertou!' : `Você marcou ${selectedLetter} — Incorreta`}
              </h1>
              <span
                className={`text-[14px] tabular-nums ${
                  isCorrect ? 'text-on-success-container/90' : 'text-on-error-container/90'
                }`}
              >
                {question.communityAccuracy !== null
                  ? `${question.communityAccuracy}% da comunidade acertou esta questão`
                  : `${question.specialty} • ${question.board || 'Sem informação'}`}
              </span>
            </div>
          </section>

          {/* Alternativa correta destacada */}
          <div className="rounded-2xl bg-success-container/60 border-2 border-success p-4 flex items-center gap-3.5">
            <span className="w-9 h-9 rounded-full bg-success text-on-success font-mono text-[14px] font-semibold flex items-center justify-center shrink-0">
              {correctOption.letter}
            </span>
            <span className="text-[14px] leading-[22px] text-on-surface flex-1">
              {correctOption.text}
            </span>
          </div>

          {/* Ações rápidas da questão */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={onToggleFavorite}
              className="min-h-[60px] rounded-2xl bg-surface-container border border-outline-variant flex flex-col items-center justify-center gap-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <Icon name="bookmark" size={20} filled={isFavorite} className="text-warning" />
              <span className="text-[12px] font-semibold">{isFavorite ? 'Salva' : 'Favoritar'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNoteDraft(existingNote);
                setNoteModalOpen(true);
              }}
              className="min-h-[60px] rounded-2xl bg-surface-container border border-outline-variant flex flex-col items-center justify-center gap-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <Icon name="edit_note" size={20} className="text-primary-light" />
              <span className="text-[12px] font-semibold">Anotar</span>
            </button>
            <button
              type="button"
              onClick={onAddToErrors}
              className="min-h-[60px] rounded-2xl bg-surface-container border border-outline-variant flex flex-col items-center justify-center gap-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <Icon name="auto_stories" size={20} className="text-error" />
              <span className="text-[12px] font-semibold">Caderno</span>
            </button>
            <button
              type="button"
              onClick={onReport}
              className="min-h-[60px] rounded-2xl bg-surface-container border border-outline-variant flex flex-col items-center justify-center gap-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <Icon name="report" size={20} />
              <span className="text-[12px] font-semibold">Reportar</span>
            </button>
          </div>

          {/* Explicação principal */}
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-primary-light">
              <Icon name="clinical_notes" size={20} />
              <h2 className="text-[16px] font-semibold text-on-surface">Explicação</h2>
            </div>
            <p className="text-[14px] leading-[24px] text-on-surface-variant text-pretty">
              {question.explanation}
            </p>
          </section>

          {/* Por que as outras estão incorretas */}
          <section className="flex flex-col gap-2.5">
            <h2 className="text-[16px] font-semibold text-on-surface">
              Por que as outras estão incorretas
            </h2>
            {wrongOptions.map((opt, idx) => (
              <details
                key={opt.letter}
                className="bg-surface-container border border-outline-variant rounded-2xl p-4 group"
                open={idx === 0}
              >
                <summary className="flex items-center justify-between cursor-pointer list-none min-h-[34px]">
                  <span className="text-[14px] font-semibold text-error">
                    Alternativa {opt.letter} — Incorreta
                  </span>
                  <Icon
                    name="expand_more"
                    size={20}
                    className="text-on-surface-variant transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="text-[14px] leading-[22px] text-on-surface-variant mt-2.5">
                  {opt.wrongReason || 'Comentário específico desta alternativa ainda não disponível.'}
                </p>
              </details>
            ))}
          </section>
        </main>
      </div>

      <footer className="fixed bottom-0 left-0 right-0 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 z-40">
        <div className="max-w-[440px] lg:max-w-3xl mx-auto">
          <button
            type="button"
            onClick={onNext}
            className="min-h-[50px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <span className="text-[14px] font-semibold">
              {index + 1 < total ? 'Próxima questão' : 'Concluir sessão'}
            </span>
            <Icon name="arrow_forward" size={20} />
          </button>
        </div>
      </footer>

      {/* Modal de Anotação */}
      {noteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setNoteModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Adicionar anotação"
        >
          <div
            className="w-full max-w-[440px] bg-surface-container border border-outline rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-4 animate-eduq-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-[17px] font-bold text-on-surface">
                Anotação — {question.specialty} ({question.code})
              </h3>
              <button
                type="button"
                aria-label="Fechar anotação"
                onClick={() => setNoteModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <textarea
              rows={4}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Escreva um resumo, mnemônico ou ponto de atenção para revisar depois..."
              className="w-full rounded-2xl bg-surface-container-low border border-outline p-3.5 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onSaveNote(noteDraft);
                setNoteModalOpen(false);
              }}
              className="min-h-[48px] w-full rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold"
            >
              Salvar anotação
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
