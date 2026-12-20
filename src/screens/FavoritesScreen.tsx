import React, { useMemo, useState } from 'react';
import { NoteItem, Question } from '../types';
import { Icon } from '../components/Icon';

interface FavoritesScreenProps {
  favoriteIds: string[];
  questions: Question[];
  notes: NoteItem[];
  onBack: () => void;
  onOpenQuestion: (questionId: string) => void;
  onRemoveFavorite: (questionId: string) => void;
  onUpdateNote: (noteId: string, content: string) => void;
  onDeleteNote: (noteId: string) => void;
}

export const FavoritesScreen: React.FC<FavoritesScreenProps> = ({
  favoriteIds,
  questions,
  notes,
  onBack,
  onOpenQuestion,
  onRemoveFavorite,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [tab, setTab] = useState<'favorites' | 'notes'>('favorites');
  const [search, setSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const favoriteQuestions = useMemo(() => {
    const s = search.trim().toLowerCase();
    return questions
      .filter((q) => favoriteIds.includes(q.id))
      .filter(
        (q) =>
          !s ||
          `${q.specialty} ${q.topic} ${q.stem} ${q.board}`.toLowerCase().includes(s)
      );
  }, [questions, favoriteIds, search]);

  const filteredNotes = useMemo(() => {
    const s = search.trim().toLowerCase();
    return notes.filter(
      (n) => !s || `${n.title} ${n.content}`.toLowerCase().includes(s)
    );
  }, [notes, search]);

  return (
    <div className="flex flex-col pb-24 lg:pb-10">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Voltar"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
          >
            <Icon name="arrow_back" size={22} />
          </button>
          <h1 className="font-title text-[18px] lg:text-[22px] font-bold text-on-surface">
            Favoritas e anotações
          </h1>
          <div className="w-11" aria-hidden="true" />
        </div>

        {/* Busca */}
        <div className="relative flex items-center">
          <Icon
            name="search"
            size={20}
            className="text-on-surface-variant absolute left-4 pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar em favoritas ou anotações..."
            className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline pl-12 pr-4 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:outline-none"
          />
        </div>

        {/* Abas Favoritas / Anotações */}
        <div
          role="tablist"
          aria-label="Coleções salvas"
          className="grid grid-cols-2 p-1 rounded-2xl bg-surface-container border border-outline-variant"
        >
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'favorites'}
            onClick={() => setTab('favorites')}
            className={`min-h-[44px] rounded-xl text-[13px] font-semibold transition-all tabular-nums ${
              tab === 'favorites'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Favoritas ({favoriteIds.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'notes'}
            onClick={() => setTab('notes')}
            className={`min-h-[44px] rounded-xl text-[13px] font-semibold transition-all tabular-nums ${
              tab === 'notes'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Anotações ({notes.length})
          </button>
        </div>
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-3 mt-1">
        {tab === 'favorites' ? (
          favoriteQuestions.length === 0 ? (
            <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
              Nenhuma questão favorita encontrada.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {favoriteQuestions.map((q) => (
                <article
                  key={q.id}
                  onClick={() => onOpenQuestion(q.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenQuestion(q.id);
                    }
                  }}
                  className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2.5 hover:bg-surface-container-high transition-colors text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container">
                      {q.specialty} • {q.board || 'Sem informação'} · {q.year ?? 'Sem informação'}
                    </span>
                    <button
                      type="button"
                      aria-label="Remover favorita"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFavorite(q.id);
                      }}
                      className="min-h-[36px] min-w-[36px] rounded-full hover:bg-surface-container-highest inline-flex items-center justify-center text-warning"
                    >
                      <Icon name="bookmark" size={20} filled />
                    </button>
                  </div>
                  <p className="text-[14px] leading-[22px] text-on-surface line-clamp-3">
                    {q.stem}
                  </p>
                </article>
              ))}
            </div>
          )
        ) : filteredNotes.length === 0 ? (
          <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
            Nenhuma anotação encontrada.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filteredNotes.map((note) => {
              const isEditing = editingNoteId === note.id;
              return (
                <article
                  key={note.id}
                  className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenQuestion(note.questionId)}
                      className="text-[12px] font-semibold text-primary-light hover:underline"
                    >
                      {note.title}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(isEditing ? null : note.id)}
                        className="text-primary-light text-[12px] font-semibold inline-flex items-center gap-1 hover:underline"
                      >
                        <Icon name={isEditing ? 'check' : 'edit'} size={16} />
                        {isEditing ? 'Concluir' : 'Editar'}
                      </button>
                      <button
                        type="button"
                        aria-label="Excluir anotação"
                        onClick={() => onDeleteNote(note.id)}
                        className="text-on-surface-variant hover:text-error p-1"
                      >
                        <Icon name="delete" size={16} />
                      </button>
                    </div>
                  </div>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      aria-label="Texto da anotação"
                      value={note.content}
                      onChange={(e) => onUpdateNote(note.id, e.target.value)}
                      className="w-full rounded-2xl bg-surface-container-low border border-outline p-3 text-[14px] text-on-surface focus:border-primary-light focus:outline-none"
                    />
                  ) : (
                    <p className="text-[14px] leading-[22px] text-on-surface-variant whitespace-pre-wrap">
                      {note.content}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
