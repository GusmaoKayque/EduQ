import React, { useEffect, useState } from 'react';
import { CorrectionMode, ExamConfig, ExamType, QuestionSummary } from '../types';
import { api } from '../services/api';
import { Icon } from '../components/Icon';

interface ExamBuilderScreenProps {
  summary: QuestionSummary | null;
  defaultCorrectionMode: CorrectionMode;
  onStartExam: (config: ExamConfig) => void;
}

const EXAM_TYPES: Array<{ id: ExamType; label: string; icon: string }> = [
  { id: 'misto', label: 'Misto geral', icon: 'shuffle' },
  { id: 'especialidade', label: 'Por especialidade', icon: 'medical_services' },
  { id: 'banca', label: 'Banca e ano', icon: 'history_edu' },
  { id: 'personalizado', label: 'Personalizado', icon: 'tune' },
];

const COUNTS = [10, 20, 40, 60];

function toggleInList<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export const ExamBuilderScreen: React.FC<ExamBuilderScreenProps> = ({
  summary,
  defaultCorrectionMode,
  onStartExam,
}) => {
  const availableExams = summary?.exams || [];
  const unclassifiedCount = summary?.unclassifiedExamCount ?? 0;
  const availableSpecialties = summary?.specialties || [];
  const availableBoards = summary?.boards || [];

  const [type, setType] = useState<ExamType>('misto');
  const [selectedExams, setSelectedExams] = useState<string[]>([]);
  const [includeGeneral, setIncludeGeneral] = useState(false);
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [count, setCount] = useState<number>(20);
  const [timed, setTimed] = useState<boolean>(true);
  const [correctionMode, setCorrectionMode] = useState<CorrectionMode>(defaultCorrectionMode);
  const [availableCount, setAvailableCount] = useState<number | null>(summary?.total ?? null);

  useEffect(() => {
    let active = true;
    api
      .buildExamPool({
        type,
        specialties:
          type === 'especialidade' || type === 'personalizado'
            ? selectedSpecialties
            : undefined,
        boards: type === 'banca' || type === 'personalizado' ? selectedBoards : undefined,
        exams: selectedExams.length > 0 ? selectedExams : undefined,
        includeGeneral: selectedExams.length > 0 ? includeGeneral : false,
        count,
        dryRun: true,
      })
      .then((res) => {
        if (active) setAvailableCount(res.availableCount);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [type, selectedSpecialties, selectedBoards, selectedExams, includeGeneral, count]);

  const handleStart = () => {
    onStartExam({
      type,
      specialties:
        type === 'especialidade' || type === 'personalizado' ? selectedSpecialties : undefined,
      boards: type === 'banca' || type === 'personalizado' ? selectedBoards : undefined,
      exams: selectedExams.length > 0 ? selectedExams : undefined,
      includeGeneral: selectedExams.length > 0 ? includeGeneral : false,
      count,
      timed,
      correctionMode,
    });
  };

  const countWarning =
    availableCount !== null && availableCount < count
      ? availableCount === 0
        ? 'Nenhuma questão encontrada com os filtros atuais.'
        : `Existem apenas ${availableCount} questões disponíveis com estes filtros.`
      : null;

  return (
    <div className="flex flex-col pb-44 lg:pb-12">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex flex-col gap-1">
        <h1 className="font-headline text-[24px] lg:text-[28px] leading-[32px] font-bold text-on-surface">
          Montar simulado
        </h1>
        <p className="text-[14px] leading-[22px] text-on-surface-variant">
          Configure seu treino com filtros por prova, especialidade, banca e tempo.
        </p>
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-6 mt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Filtro por Prova */}
            <section className="flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Prova</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExams([]);
                    setIncludeGeneral(false);
                  }}
                  className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold transition-colors ${
                    selectedExams.length === 0
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  Todas as provas
                </button>
                {availableExams.map((ex) => {
                  const active = selectedExams.includes(ex.slug);
                  return (
                    <button
                      key={ex.slug}
                      type="button"
                      onClick={() => setSelectedExams((prev) => toggleInList(prev, ex.slug))}
                      className={`min-h-[40px] px-4 rounded-full text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                      }`}
                    >
                      {ex.name} ({ex.count})
                    </button>
                  );
                })}
              </div>

              {selectedExams.length > 0 && unclassifiedCount > 0 && (
                <div className="bg-surface-container border border-outline-variant rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-on-surface-variant tabular-nums">
                    {unclassifiedCount.toLocaleString('pt-BR')} questões ainda não classificadas por prova
                  </span>
                  <label className="inline-flex items-center gap-2 font-semibold text-primary-light cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeGeneral}
                      onChange={(e) => setIncludeGeneral(e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                    <span>Incluir questões gerais</span>
                  </label>
                </div>
              )}
            </section>

            {/* Tipo de simulado */}
            <section className="flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Tipo de simulado</h2>
              <div className="grid grid-cols-2 gap-2.5">
                {EXAM_TYPES.map((item) => {
                  const active = type === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setType(item.id)}
                      className={`min-h-[82px] p-4 rounded-3xl flex flex-col items-start justify-between text-left transition-all ${
                        active
                          ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                          : 'bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high'
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        size={22}
                        className={active ? 'text-primary-light' : 'text-on-surface-variant'}
                      />
                      <span className="text-[14px] font-semibold">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {(type === 'especialidade' || type === 'personalizado') && (
                <div className="flex flex-col gap-2 pt-1 animate-eduq-fade-in">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    Especialidades (selecione uma ou mais)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {availableSpecialties.slice(0, 14).map((s) => {
                      const active = selectedSpecialties.includes(s.specialtyName);
                      return (
                        <button
                          key={s.specialtyId}
                          type="button"
                          onClick={() =>
                            setSelectedSpecialties((prev) => toggleInList(prev, s.specialtyName))
                          }
                          className={`min-h-[40px] px-3.5 rounded-full text-[12px] font-semibold transition-colors ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                          }`}
                        >
                          {s.specialtyName} ({s.count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(type === 'banca' || type === 'personalizado') && (
                <div className="flex flex-col gap-2 pt-1 animate-eduq-fade-in">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    Bancas (selecione uma ou mais)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {availableBoards.map((b) => {
                      const active = selectedBoards.includes(b.board);
                      return (
                        <button
                          key={b.board}
                          type="button"
                          onClick={() => setSelectedBoards((prev) => toggleInList(prev, b.board))}
                          className={`min-h-[40px] px-3.5 rounded-full text-[12px] font-semibold transition-colors ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container border border-outline-variant text-on-surface-variant'
                          }`}
                        >
                          {b.board} ({b.count})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Número de questões */}
            <section className="flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Número de questões</h2>
              <div className="grid grid-cols-4 gap-2">
                {COUNTS.map((c) => {
                  const active = count === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCount(c)}
                      className={`min-h-[50px] rounded-2xl font-mono text-[15px] font-semibold tabular-nums transition-all ${
                        active
                          ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                          : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>

              {countWarning && (
                <div className="rounded-2xl bg-warning-container border border-warning/40 px-4 py-2.5 text-[12px] font-semibold text-on-warning-container flex items-center gap-2">
                  <Icon name="warning" size={16} className="text-warning shrink-0" />
                  <span>{countWarning}</span>
                </div>
              )}
            </section>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* Tempo */}
            <section className="flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Controle de tempo</h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTimed(true)}
                  className={`min-h-[52px] px-3 rounded-2xl flex items-center justify-center gap-2 text-[14px] font-semibold transition-all ${
                    timed
                      ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  <Icon name="timer" size={20} className={timed ? 'text-primary-light' : ''} />
                  <span>Cronometrado</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTimed(false)}
                  className={`min-h-[52px] px-3 rounded-2xl flex items-center justify-center gap-2 text-[14px] font-semibold transition-all ${
                    !timed
                      ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  <Icon name="all_inclusive" size={20} className={!timed ? 'text-primary-light' : ''} />
                  <span>Tempo livre</span>
                </button>
              </div>
            </section>

            {/* Modo de gabarito */}
            <section className="flex flex-col gap-3">
              <h2 className="text-[16px] font-semibold text-on-surface">Modo de correção</h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCorrectionMode('immediate')}
                  className={`min-h-[52px] px-3 rounded-2xl flex items-center justify-center text-[13px] font-semibold transition-all ${
                    correctionMode === 'immediate'
                      ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  Gabarito imediato
                </button>
                <button
                  type="button"
                  onClick={() => setCorrectionMode('end')}
                  className={`min-h-[52px] px-3 rounded-2xl flex items-center justify-center text-[13px] font-semibold transition-all ${
                    correctionMode === 'end'
                      ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                      : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  Apenas no final
                </button>
              </div>
            </section>

            {/* Resumo Desktop + CTA */}
            <div className="hidden lg:flex flex-col gap-4 bg-surface-container border border-outline-variant rounded-3xl p-5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-on-surface-variant">Questões disponíveis</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {availableCount !== null ? availableCount.toLocaleString('pt-BR') : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-on-surface-variant">Tempo estimado</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {timed ? `${Math.min(count, availableCount ?? count) * 3} min` : 'Livre'}
                </span>
              </div>
              <button
                type="button"
                disabled={availableCount === 0}
                onClick={handleStart}
                className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                <Icon name="play_arrow" size={20} />
                <span className="text-[14px] font-semibold">Iniciar simulado</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky CTA */}
      <div className="lg:hidden fixed bottom-20 left-0 right-0 px-5 z-30">
        <div className="max-w-[440px] mx-auto">
          <button
            type="button"
            disabled={availableCount === 0}
            onClick={handleStart}
            className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-2 shadow-xl shadow-black/40 active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            <Icon name="play_arrow" size={20} />
            <span className="text-[14px] font-semibold">Iniciar simulado</span>
          </button>
        </div>
      </div>
    </div>
  );
};
