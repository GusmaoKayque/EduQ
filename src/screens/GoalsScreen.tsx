import React, { useState } from 'react';
import { Specialty } from '../types';
import { SPECIALTIES } from '../data/questions';
import { TARGET_EXAM_OPTIONS } from '../utils/exams';
import { Icon } from '../components/Icon';

interface GoalsScreenProps {
  initialSpecialties: Specialty[];
  initialDailyGoal: number;
  initialReminderTime: string;
  initialTargetExam?: string;
  initialExamDate?: string;
  onBack: () => void;
  onSave: (data: {
    selectedSpecialties: Specialty[];
    dailyGoal: number;
    reminderTime: string;
    targetExam: string;
    examDate: string | null;
  }) => void;
}

const GOAL_OPTIONS = [
  { value: 10, label: 'Leve' },
  { value: 20, label: 'Ideal' },
  { value: 30, label: 'Forte' },
  { value: 50, label: 'Intenso' },
];

export const GoalsScreen: React.FC<GoalsScreenProps> = ({
  initialSpecialties,
  initialDailyGoal,
  initialReminderTime,
  initialTargetExam = 'ainda-nao-sei',
  initialExamDate = '',
  onBack,
  onSave,
}) => {
  const [selected, setSelected] = useState<Specialty[]>(initialSpecialties);
  const [dailyGoal, setDailyGoal] = useState<number>(initialDailyGoal);
  const [reminderTime, setReminderTime] = useState<string>(initialReminderTime);
  const [targetExam, setTargetExam] = useState<string>(initialTargetExam || 'ainda-nao-sei');
  const [examDate, setExamDate] = useState<string>(initialExamDate || '');

  const toggleSpecialty = (spec: Specialty) => {
    setSelected((prev) =>
      prev.includes(spec) ? (prev.length > 1 ? prev.filter((s) => s !== spec) : prev) : [...prev, spec]
    );
  };

  return (
    <div className="min-h-screen w-full bg-surface flex items-center justify-center p-0 sm:p-6">
      <div className="min-h-screen sm:min-h-[680px] w-full max-w-[430px] bg-surface sm:bg-surface-container/40 sm:border sm:border-outline-variant sm:rounded-3xl flex flex-col justify-between px-5 py-6 sm:p-8 gap-6">
        <header className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Voltar"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
            >
              <Icon name="arrow_back" size={22} />
            </button>
            <span className="text-[12px] font-semibold text-on-surface-variant">Primeiro acesso</span>
          </div>
          <h1 className="font-headline text-[24px] leading-[32px] font-bold text-on-surface text-balance">
            Personalize sua meta diária
          </h1>
          <p className="text-[14px] leading-[22px] text-on-surface-variant">
            Escolha sua prova-alvo, áreas de foco e o ritmo ideal para a sua rotina de estudos.
          </p>
        </header>

        <main className="flex-1 flex flex-col gap-6">
          {/* Prova-alvo e data */}
          <section className="flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold text-on-surface">Prova-alvo</h2>
            <div className="grid grid-cols-3 gap-2">
              {TARGET_EXAM_OPTIONS.map((opt) => {
                const active = targetExam === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTargetExam(opt.value)}
                    className={`min-h-[44px] px-2 rounded-2xl text-[13px] font-semibold transition-all ${
                      active
                        ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                        : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Data prevista da prova (opcional)
              </span>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:outline-none"
              />
            </label>
          </section>

          {/* Especialidades */}
          <section className="flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold text-on-surface">Especialidades de interesse</h2>
            <div className="flex flex-wrap gap-2">
              {SPECIALTIES.map((spec) => {
                const active = selected.includes(spec);
                return (
                  <button
                    key={spec}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSpecialty(spec)}
                    className={`min-h-[44px] px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-primary-container border border-primary-light text-on-primary-container'
                        : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {active && <Icon name="check" size={16} className="text-primary-light" />}
                    <span>{spec}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Meta diária */}
          <section className="flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold text-on-surface">Meta diária de questões</h2>
            <div className="grid grid-cols-4 gap-2">
              {GOAL_OPTIONS.map((opt) => {
                const active = dailyGoal === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDailyGoal(opt.value)}
                    className={`min-h-[64px] rounded-2xl flex flex-col items-center justify-center transition-all ${
                      active
                        ? 'bg-primary-container border-2 border-primary-light text-on-primary-container'
                        : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    <span className="font-title text-[18px] font-bold tabular-nums">{opt.value}</span>
                    <span
                      className={`text-[12px] font-semibold ${
                        active ? 'text-primary-light' : 'text-on-surface-variant'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Horário do lembrete */}
          <section className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-primary-container flex items-center justify-center text-primary-light shrink-0">
                <Icon name="notifications_active" size={22} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[15px] font-semibold text-on-surface">Lembrete diário</span>
                <span className="text-[13px] text-on-surface-variant truncate">
                  Notificar para manter a ofensiva
                </span>
              </div>
            </div>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              aria-label="Horário do lembrete"
              className="min-h-[44px] rounded-xl bg-surface-container-high border border-outline px-2.5 font-mono text-[14px] font-semibold text-on-surface tabular-nums focus:border-primary-light focus:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
            />
          </section>
        </main>

        <footer>
          <button
            type="button"
            onClick={() =>
              onSave({
                selectedSpecialties: selected,
                dailyGoal,
                reminderTime,
                targetExam,
                examDate: examDate || null,
              })
            }
            className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold inline-flex items-center justify-center shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all"
          >
            Salvar metas e começar
          </button>
        </footer>
      </div>
    </div>
  );
};
