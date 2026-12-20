import React from 'react';
import { QuestionSummary, ScreenId, Specialty, StudentPerformanceData, UserProfile } from '../types';
import { getSpecialtyVisual } from '../utils/specialtyVisuals';
import { formatTargetExamLabel } from '../utils/exams';
import { EduQLogo } from '../components/EduQLogo';
import { Icon } from '../components/Icon';

interface HomeScreenProps {
  user: UserProfile;
  dailySolved: number;
  summary: QuestionSummary | null;
  performance: StudentPerformanceData | null;
  perfExamFilter: string;
  onChangePerfExamFilter: (examSlug: string) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onNavigate: (screen: ScreenId) => void;
  onContinueStudy: () => void;
  onRandomQuestion: () => void;
  onQuickExam: () => void;
  onSelectSpecialty: (specialty: Specialty) => void;
  onReviewWeakTopic: (questionIds: string[]) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  user,
  dailySolved,
  summary,
  performance,
  perfExamFilter,
  onChangePerfExamFilter,
  unreadNotifications,
  onOpenNotifications,
  onNavigate,
  onContinueStudy,
  onRandomQuestion,
  onQuickExam,
  onSelectSpecialty,
  onReviewWeakTopic,
}) => {
  const firstName = user.name.replace(/^(Dra?\.\s*)/i, (m) => m).split(' ').slice(0, 2).join(' ');
  const pct = Math.min(100, Math.round((dailySolved / Math.max(1, user.dailyGoal)) * 100));
  const remaining = Math.max(0, user.dailyGoal - dailySolved);
  const circumference = 2 * Math.PI * 26;
  const strokeDashoffset = circumference * (1 - pct / 100);

  const featuredSpecialties = (summary?.specialties || []).slice(0, 6);
  const accuracyBySpec = new Map(
    (performance?.bySpecialty || []).map((item) => [item.specialty, item.accuracyPct])
  );

  const targetExamLabel = formatTargetExamLabel(user.targetExam);
  const hasSpecificTarget = Boolean(user.targetExam && user.targetExam !== 'ainda-nao-sei');

  const countdownText = user.examDate ? (
    <>
      Faltam <span className="font-semibold text-on-surface tabular-nums">{user.daysUntilExam}</span>{' '}
      dias para a sua prova{hasSpecificTarget ? ` (${targetExamLabel})` : ''}. Mantenha o foco!
    </>
  ) : (
    <>
      {hasSpecificTarget ? (
        <>
          Prova-alvo: <span className="font-semibold text-on-surface">{targetExamLabel}</span> ·{' '}
        </>
      ) : null}
      <button
        type="button"
        onClick={() => onNavigate('settings')}
        className="text-primary-light font-semibold hover:underline"
      >
        Defina sua prova-alvo e data da prova
      </button>
    </>
  );

  const totalQuestionsCount = summary?.total || 0;
  const weakest = performance?.weakestTopic || null;
  const examsList = summary?.exams || [];

  return (
    <div className="flex flex-col pb-28 lg:pb-8">
      {/* Top Header com Logo EduQ (mobile) / Compact utilities (desktop) */}
      <header className="px-5 lg:px-0 pt-4 pb-3 flex items-center justify-between gap-3">
        <div className="lg:hidden">
          <EduQLogo size="sm" />
        </div>
        <div className="hidden lg:flex flex-col gap-0.5">
          <h1 className="font-headline text-[28px] leading-[34px] font-bold text-on-surface">
            Olá, {firstName}
          </h1>
          <p className="text-[14px] text-on-surface-variant">{countdownText}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="min-h-[38px] px-3 rounded-full bg-surface-container border border-outline-variant inline-flex items-center gap-1.5"
            title="Ofensiva de dias seguidos"
          >
            <Icon name="local_fire_department" size={18} filled className="text-warning" />
            <span className="font-mono text-[14px] font-semibold text-on-surface tabular-nums">
              {user.streak}
            </span>
          </div>
          <button
            type="button"
            aria-label="Notificações"
            onClick={onOpenNotifications}
            className="relative min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
          >
            <Icon name="notifications" size={20} />
            {unreadNotifications > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-error" />
            )}
          </button>
        </div>
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-6 mt-1 lg:mt-4">
        {/* Saudação Mobile */}
        <section className="lg:hidden flex flex-col gap-1">
          <h1 className="font-headline text-[24px] leading-[32px] font-bold text-on-surface">
            Olá, {firstName}
          </h1>
          <p className="text-[14px] leading-[22px] text-on-surface-variant">{countdownText}</p>
        </section>

        {/* Hero Row (2-col on desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
          {/* Card Continuar estudo */}
          <article className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col justify-between gap-4 shadow-lg shadow-black/15">
            <header className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-primary-light">
                  Banco oficial de questões
                </span>
                <h2 className="font-title text-[19px] font-bold text-on-surface">
                  {hasSpecificTarget ? targetExamLabel : 'Qualificação Médica'} •{' '}
                  {user.selectedSpecialties[0] || 'Todas as áreas'}
                </h2>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-primary-container flex items-center justify-center text-primary-light shrink-0">
                <Icon name="stethoscope" size={24} />
              </div>
            </header>

            <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary-light to-primary rounded-full transition-all duration-300"
                style={{ width: `${Math.max(6, pct)}%` }}
              />
            </div>

            <footer className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-semibold text-on-surface-variant tabular-nums">
                {totalQuestionsCount.toLocaleString('pt-BR')} questões disponíveis
              </span>
              <button
                type="button"
                onClick={onContinueStudy}
                className="min-h-[44px] px-5 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <span className="text-[14px] font-semibold">Estudar agora</span>
                <Icon name="arrow_forward" size={18} />
              </button>
            </footer>
          </article>

          {/* Meta diária com anel de progresso */}
          <section className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-3xl p-5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1.5 min-w-0">
              <h2 className="text-[16px] font-semibold text-on-surface">Meta diária</h2>
              <p className="text-[14px] text-on-surface-variant tabular-nums">
                {dailySolved} de {user.dailyGoal} questões resolvidas hoje
              </p>
              <span className="text-[12px] font-semibold text-success">
                {remaining === 0
                  ? 'Meta batida! Excelente ritmo.'
                  : `Faltam ${remaining} para manter sua ofensiva`}
              </span>
            </div>
            <div className="relative w-18 h-18 shrink-0 flex items-center justify-center">
              <svg className="w-18 h-18 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  stroke="currentColor"
                  strokeWidth="6"
                  fill="none"
                  className="text-surface-container-highest"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  stroke="url(#gradMetaHome)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300"
                />
                <defs>
                  <linearGradient id="gradMetaHome" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#C77DFF" />
                    <stop offset="100%" stopColor="#7B1FF2" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="font-mono text-[14px] font-semibold text-on-surface absolute tabular-nums">
                {pct}%
              </span>
            </div>
          </section>
        </div>

        {/* Atalhos rápidos */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold text-on-surface">Acesso rápido</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={onRandomQuestion}
              className="min-h-[68px] bg-surface-container border border-outline-variant rounded-2xl p-3.5 flex items-center gap-3 hover:bg-surface-container-high active:scale-[0.99] transition-all text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-primary-container text-primary-light flex items-center justify-center shrink-0">
                <Icon name="shuffle" size={20} />
              </div>
              <span className="text-[14px] font-semibold text-on-surface leading-tight">
                Questão aleatória
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('errors')}
              className="min-h-[68px] bg-surface-container border border-outline-variant rounded-2xl p-3.5 flex items-center gap-3 hover:bg-surface-container-high active:scale-[0.99] transition-all text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                <Icon name="edit_note" size={20} />
              </div>
              <span className="text-[14px] font-semibold text-on-surface leading-tight">
                Meus erros
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('favorites')}
              className="min-h-[68px] bg-surface-container border border-outline-variant rounded-2xl p-3.5 flex items-center gap-3 hover:bg-surface-container-high active:scale-[0.99] transition-all text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-warning-container text-warning flex items-center justify-center shrink-0">
                <Icon name="bookmark" size={20} />
              </div>
              <span className="text-[14px] font-semibold text-on-surface leading-tight">
                Favoritas
              </span>
            </button>
            <button
              type="button"
              onClick={onQuickExam}
              className="min-h-[68px] bg-surface-container border border-outline-variant rounded-2xl p-3.5 flex items-center gap-3 hover:bg-surface-container-high active:scale-[0.99] transition-all text-left"
            >
              <div className="w-10 h-10 rounded-xl bg-success-container text-success flex items-center justify-center shrink-0">
                <Icon name="bolt" size={20} />
              </div>
              <span className="text-[14px] font-semibold text-on-surface leading-tight">
                Simulado rápido
              </span>
            </button>
          </div>
        </section>

        {/* Especialidades em destaque (contagens reais do banco) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-on-surface">Especialidades em destaque</h2>
            <button
              type="button"
              onClick={() => onNavigate('bank')}
              className="text-primary-light text-[13px] font-semibold hover:underline"
            >
              Ver todas
            </button>
          </div>
          <div className="flex lg:grid lg:grid-cols-3 gap-3 overflow-x-auto lg:overflow-visible pb-1 -mx-5 px-5 lg:mx-0 lg:px-0 no-scrollbar">
            {featuredSpecialties.map((spec) => {
              const visual = getSpecialtyVisual(spec.specialtyName);
              const userAcc = accuracyBySpec.get(spec.specialtyName);
              return (
                <button
                  key={spec.specialtyId}
                  type="button"
                  onClick={() => onSelectSpecialty(spec.specialtyName)}
                  className="min-w-[172px] lg:min-w-0 bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col gap-3.5 shrink-0 hover:bg-surface-container-high hover:border-primary-light/50 transition-all text-left"
                >
                  <div className="flex items-center justify-between w-full">
                    <Icon name={visual.icon} size={24} className={visual.colorClass} />
                    <span className="font-mono text-[13px] font-semibold tabular-nums text-on-surface-variant">
                      {userAcc !== undefined ? `${userAcc}%` : '—'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-[15px] font-semibold text-on-surface truncate">
                      {spec.specialtyName}
                    </h3>
                    <span className="text-[12px] font-semibold text-on-surface-variant tabular-nums">
                      {spec.count.toLocaleString('pt-BR')} questões
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Seu ponto fraco */}
        <article className="bg-surface-container border border-warning/40 rounded-3xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-warning">
              <Icon name="trending_down" size={18} />
              <span className="text-[12px] font-semibold">Ponto fraco da semana</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangePerfExamFilter('all')}
                className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold transition-colors ${
                  perfExamFilter === 'all'
                    ? 'bg-primary-container text-on-primary-container border border-primary-light/50'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                Todas
              </button>
              {examsList.map((ex) => (
                <button
                  key={ex.slug}
                  type="button"
                  onClick={() => onChangePerfExamFilter(ex.slug)}
                  className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold transition-colors ${
                    perfExamFilter === ex.slug
                      ? 'bg-primary-container text-on-primary-container border border-primary-light/50'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {ex.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              {weakest ? (
                <>
                  <h3 className="text-[17px] font-bold text-on-surface">{weakest.topic}</h3>
                  <p className="text-[14px] text-on-surface-variant tabular-nums">
                    {weakest.accuracyPct}% de acerto · {weakest.specialty}
                  </p>
                </>
              ) : (
                <>
                  <h3 className="text-[17px] font-bold text-on-surface">
                    Comece a responder questões
                  </h3>
                  <p className="text-[14px] text-on-surface-variant">
                    Seu diagnóstico por especialidade aparecerá aqui conforme você resolver o banco.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                weakest ? onReviewWeakTopic(weakest.questionIds) : onContinueStudy()
              }
              className="min-h-[44px] px-5 rounded-2xl bg-warning-container border border-warning/40 text-on-warning-container text-[13px] font-semibold inline-flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
            >
              {weakest ? 'Revisar tema' : 'Ir para questões'}
            </button>
          </div>
        </article>
      </main>
    </div>
  );
};
