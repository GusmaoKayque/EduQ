import React, { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { AdminQuestionItem, api } from '../../services/api';
import { OptionLetter, Question } from '../../types';
import { QuestionSolveScreen } from '../QuestionSolveScreen';

interface AdminQuestionEditorViewProps {
  initialQuestion: AdminQuestionItem | null;
  initialTaxonomyPrefill?: {
    specialtyId: string;
    subspecialtyId?: string | null;
    subjectId?: string | null;
    topic?: string;
  } | null;
  knownSpecialtyLabels: Record<string, string>;
  availableExams: Array<{ slug: string; name: string; count: number }>;
  onSaved: () => void;
  onCancel: () => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_OPTIONS = [
  { id: 'a', text: '' },
  { id: 'b', text: '' },
  { id: 'c', text: '' },
  { id: 'd', text: '' },
  { id: 'e', text: '' },
];

export const AdminQuestionEditorView: React.FC<AdminQuestionEditorViewProps> = ({
  initialQuestion,
  initialTaxonomyPrefill = null,
  knownSpecialtyLabels,
  availableExams,
  onSaved,
  onCancel,
  onNotify,
}) => {
  const [stem, setStem] = useState(initialQuestion?.stem || '');
  const [selectedExams, setSelectedExams] = useState<string[]>(initialQuestion?.exams || []);
  const [imageUrl, setImageUrl] = useState(initialQuestion?.imageUrl || '');
  const [imageAlt, setImageAlt] = useState(initialQuestion?.imageAlt || '');
  const [options, setOptions] = useState<Array<{ id: string; text: string }>>(
    initialQuestion?.options?.length
      ? initialQuestion.options.map((o) => ({ id: o.id.toLowerCase(), text: o.text }))
      : DEFAULT_OPTIONS
  );
  const [correctOptionId, setCorrectOptionId] = useState(
    initialQuestion?.correctOptionId?.toLowerCase() || 'a'
  );
  const [explanation, setExplanation] = useState(initialQuestion?.explanation || '');
  const [altExplanations, setAltExplanations] = useState<Record<string, string>>(
    initialQuestion?.alternativeExplanations || {}
  );
  const [specialtyId, setSpecialtyId] = useState(
    initialQuestion?.specialtyId || initialTaxonomyPrefill?.specialtyId || 'clinica-medica'
  );
  const [subspecialtyId, setSubspecialtyId] = useState(
    initialQuestion?.subspecialtyId || initialTaxonomyPrefill?.subspecialtyId || ''
  );
  const [subjectId, setSubjectId] = useState(
    initialQuestion?.subjectId || initialTaxonomyPrefill?.subjectId || ''
  );
  const [topic, setTopic] = useState(
    initialQuestion?.topic || initialTaxonomyPrefill?.topic || ''
  );
  const [difficulty, setDifficulty] = useState<string>(initialQuestion?.difficulty || '');
  const [board, setBoard] = useState(initialQuestion?.board || '');
  const [year, setYear] = useState(initialQuestion?.year ? String(initialQuestion.year) : '');
  const [tagsText, setTagsText] = useState(
    Array.isArray(initialQuestion?.metadata?.tags)
      ? (initialQuestion.metadata.tags as string[]).join(', ')
      : ''
  );
  const [status, setStatus] = useState(initialQuestion?.status || 'draft');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const checklist = useMemo(
    () => [
      { label: 'Enunciado com ao menos 10 caracteres', ok: stem.trim().length >= 10 },
      {
        label: '4 ou 5 alternativas preenchidas',
        ok: options.length >= 4 && options.length <= 5 && options.every((o) => o.text.trim().length > 0),
      },
      {
        label: 'Gabarito selecionado entre as alternativas',
        ok: options.some((o) => o.id === correctOptionId),
      },
      { label: 'Explicação geral preenchida', ok: explanation.trim().length > 0 },
      {
        label: 'Explicação por alternativa (recomendado)',
        ok: options.every((o) => Boolean(altExplanations[o.id]?.trim())),
        optional: true,
      },
    ],
    [stem, options, correctOptionId, explanation, altExplanations]
  );

  const canPublish = checklist.filter((c) => !c.optional).every((c) => c.ok);

  const toggleFifthOption = () => {
    if (options.length === 5) {
      const next = options.slice(0, 4);
      setOptions(next);
      if (correctOptionId === 'e') setCorrectOptionId('a');
    } else {
      setOptions([...options, { id: 'e', text: '' }]);
    }
  };

  const handleSave = async (targetStatus: 'draft' | 'active') => {
    if (saving) return;
    if (targetStatus === 'active' && !canPublish) {
      onNotify('Complete os itens obrigatórios do checklist antes de publicar.');
      return;
    }
    if (stem.trim().length < 10) {
      onNotify('Preencha o enunciado com pelo menos 10 caracteres.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        stem: stem.trim(),
        imageUrl: imageUrl.trim() || null,
        imageAlt: imageAlt.trim() || null,
        options,
        correctOptionId,
        explanation: explanation.trim(),
        alternativeExplanations: altExplanations,
        specialtyId,
        specialtyName: knownSpecialtyLabels[specialtyId] || specialtyId,
        subspecialtyId: subspecialtyId.trim() || null,
        subjectId: subjectId.trim() || null,
        topic: topic.trim() || undefined,
        difficulty: difficulty || null,
        board: board.trim() || null,
        year: year.trim() ? Number(year) : null,
        exams: selectedExams,
        status: targetStatus,
        metadata: {
          ...(initialQuestion?.metadata || {}),
          tags: tagsText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        },
      };

      if (initialQuestion) {
        await api.updateAdminQuestion(initialQuestion.id, payload);
        onNotify(targetStatus === 'active' ? 'Questão publicada!' : 'Rascunho atualizado!');
      } else {
        await api.createAdminQuestion(payload);
        onNotify(targetStatus === 'active' ? 'Questão criada e publicada!' : 'Rascunho salvo!');
      }
      onSaved();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar questão.');
    } finally {
      setSaving(false);
    }
  };

  const previewQuestion: Question = {
    id: initialQuestion?.id || 'preview',
    code: initialQuestion?.code || 'PRÉVIA',
    specialty: knownSpecialtyLabels[specialtyId] || specialtyId,
    topic: topic || 'Pré-visualização',
    difficulty: (difficulty as Question['difficulty']) || null,
    board: board || null,
    year: year ? Number(year) : null,
    stem: stem || 'Enunciado da questão...',
    image: imageUrl || undefined,
    imageAlt: imageAlt || undefined,
    options: options.map((o) => ({
      letter: o.id.toUpperCase() as OptionLetter,
      text: o.text || `Texto da alternativa ${o.id.toUpperCase()}`,
      wrongReason: altExplanations[o.id],
    })),
    correctLetter: correctOptionId.toUpperCase() as OptionLetter,
    communityAccuracy: null,
    explanation: explanation || 'Explicação geral...',
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-surface-container border border-outline-variant inline-flex items-center justify-center text-on-surface"
          >
            <Icon name="arrow_back" size={20} />
          </button>
          <div>
            <h1 className="font-headline text-[22px] font-bold text-on-surface">
              {initialQuestion ? 'Editar questão' : 'Nova questão'}
            </h1>
            <p className="text-[12px] text-on-surface-variant">
              Status atual: <span className="font-semibold text-on-surface">{status}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="min-h-[42px] px-4 rounded-2xl bg-surface-container border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            <Icon name="visibility" size={18} className="text-primary-light" />
            Pré-visualizar como aluno
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="min-h-[42px] px-4 rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[13px] font-semibold"
          >
            Salvar rascunho
          </button>
          <button
            type="button"
            disabled={saving || !canPublish}
            onClick={() => handleSave('active')}
            className="min-h-[42px] px-5 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold disabled:opacity-50"
          >
            Publicar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Formulário Principal */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
            <h2 className="text-[16px] font-semibold text-on-surface">Enunciado e mídia</h2>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface-variant">Enunciado</span>
              <textarea
                rows={5}
                value={stem}
                onChange={(e) => setStem(e.target.value)}
                placeholder="Descreva o caso clínico e a pergunta..."
                className="w-full rounded-2xl bg-surface-container-low border border-outline p-3.5 text-[14px] text-on-surface focus:border-primary-light focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  URL da imagem (opcional)
                </span>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... ou /src/assets/..."
                  className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Descrição/legenda da imagem
                </span>
                <input
                  type="text"
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                  placeholder="Ex.: ECG mostrando supra de ST"
                  className="min-h-[42px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                />
              </label>
            </div>
          </section>

          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-on-surface">
                Alternativas ({options.length}) e Gabarito
              </h2>
              <button
                type="button"
                onClick={toggleFifthOption}
                className="text-[12px] font-semibold text-primary-light hover:underline"
              >
                {options.length === 5 ? 'Usar 4 alternativas (A–D)' : 'Adicionar 5ª alternativa (E)'}
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {options.map((opt, idx) => {
                const isCorrect = correctOptionId === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-2xl p-3.5 border flex flex-col gap-2.5 ${
                      isCorrect
                        ? 'bg-success-container/25 border-success/60'
                        : 'bg-surface-container-low border-outline-variant'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setCorrectOptionId(opt.id)}
                        className={`min-h-[34px] px-3 rounded-xl font-mono text-[12px] font-semibold shrink-0 ${
                          isCorrect
                            ? 'bg-success text-on-success'
                            : 'bg-surface-container-high border border-outline text-on-surface-variant'
                        }`}
                      >
                        {opt.id.toUpperCase()} {isCorrect ? '· Correta' : ''}
                      </button>
                      <input
                        type="text"
                        value={opt.text}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOptions((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, text: val } : p))
                          );
                        }}
                        placeholder={`Texto da alternativa ${opt.id.toUpperCase()}`}
                        className="flex-1 min-h-[38px] rounded-xl bg-surface-container border border-outline px-3 text-[13px] text-on-surface"
                      />
                    </div>
                    <input
                      type="text"
                      value={altExplanations[opt.id] || ''}
                      onChange={(e) =>
                        setAltExplanations((prev) => ({ ...prev, [opt.id]: e.target.value }))
                      }
                      placeholder={`Explicação da alternativa ${opt.id.toUpperCase()} (opcional)`}
                      className="min-h-[36px] rounded-xl bg-surface-container border border-outline-variant px-3 text-[12px] text-on-surface-variant"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold text-on-surface">Explicação geral</h2>
            <textarea
              rows={4}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Comentário médico fundamentando o gabarito..."
              className="w-full rounded-2xl bg-surface-container-low border border-outline p-3.5 text-[14px] text-on-surface focus:border-primary-light focus:outline-none"
            />
          </section>
        </div>

        {/* Metadados + Checklist */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-3.5">
            <h2 className="text-[15px] font-semibold text-on-surface">Checklist de validação</h2>
            <div className="flex flex-col gap-2">
              {checklist.map((item) => (
                <div key={item.label} className="flex items-start gap-2 text-[13px]">
                  <Icon
                    name={item.ok ? 'check_circle' : item.optional ? 'info' : 'error'}
                    size={18}
                    filled={item.ok}
                    className={
                      item.ok ? 'text-success shrink-0' : item.optional ? 'text-warning shrink-0' : 'text-error shrink-0'
                    }
                  />
                  <span className="text-on-surface-variant">{item.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold text-on-surface">Metadados</h2>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Provas (vazio = Geral)
              </span>
              <div className="flex flex-wrap gap-2">
                {(availableExams.length > 0
                  ? availableExams
                  : [
                      { slug: 'revalida', name: 'Revalida', count: 0 },
                      { slug: 'enamed', name: 'ENAMED', count: 0 },
                    ]
                ).map((ex) => {
                  const active = selectedExams.includes(ex.slug);
                  return (
                    <button
                      key={ex.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedExams((prev) =>
                          prev.includes(ex.slug)
                            ? prev.filter((x) => x !== ex.slug)
                            : [...prev, ex.slug]
                        )
                      }
                      className={`min-h-[36px] px-3 rounded-xl text-[12px] font-semibold border transition-colors ${
                        active
                          ? 'bg-primary-container border-primary-light text-on-primary-container'
                          : 'bg-surface-container-low border-outline text-on-surface-variant'
                      }`}
                    >
                      {active ? `✓ ${ex.name}` : ex.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">Especialidade</span>
              <select
                value={specialtyId}
                onChange={(e) => setSpecialtyId(e.target.value)}
                className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              >
                {Object.entries(knownSpecialtyLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">Subespecialidade (slug)</span>
              <input
                type="text"
                value={subspecialtyId}
                onChange={(e) => setSubspecialtyId(e.target.value)}
                placeholder="ex.: cardiologia"
                className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">Assunto / Tema</span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="ex.: Insuficiência Cardíaca"
                className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-variant">Dificuldade</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                >
                  <option value="">Sem informação</option>
                  <option value="Fácil">Fácil</option>
                  <option value="Média">Média</option>
                  <option value="Difícil">Difícil</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-variant">Ano</span>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="2024"
                  className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">Banca</span>
              <input
                type="text"
                value={board}
                onChange={(e) => setBoard(e.target.value)}
                placeholder="INEP, FGV ou vazio"
                className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-variant">Tags (separadas por vírgula)</span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Cardiologia, IC Aguda"
                className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
              />
            </label>
          </section>
        </aside>
      </div>

      {/* Modal Pré-visualização como Aluno */}
      {previewOpen && (
        <div
          className="fixed inset-0 bg-black/80 z-50 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pré-visualização como aluno"
        >
          <div className="sticky top-0 z-50 bg-primary-container border-b border-primary-light/40 px-4 py-2.5 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-on-primary-container">
              Pré-visualização como aluno
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="min-h-[34px] px-3 rounded-xl bg-surface-container text-on-surface text-[12px] font-semibold"
            >
              Fechar prévia
            </button>
          </div>
          <QuestionSolveScreen
            question={previewQuestion}
            index={0}
            total={1}
            fontSize={16}
            showTimer={false}
            isFlagged={false}
            isFavorite={false}
            onBack={() => setPreviewOpen(false)}
            onToggleFlag={() => {}}
            onToggleFavorite={() => {}}
            onSkip={() => setPreviewOpen(false)}
            onAnswer={() => setPreviewOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
