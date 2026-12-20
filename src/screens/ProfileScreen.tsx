import React from 'react';
import { ScreenId, UserProfile } from '../types';
import { ASSETS } from '../data/questions';
import { formatTargetExamLabel } from '../utils/exams';
import { Icon } from '../components/Icon';

interface ProfileScreenProps {
  user: UserProfile;
  onNavigate: (screen: ScreenId) => void;
  onOpenAdmin?: () => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  user,
  onNavigate,
  onOpenAdmin,
  onSignOut,
  onNotify,
}) => {
  return (
    <div className="flex flex-col pb-28 lg:pb-10">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex items-center justify-between">
        <h1 className="font-headline text-[24px] lg:text-[28px] leading-[32px] font-bold text-on-surface">
          Perfil
        </h1>
        <button
          type="button"
          aria-label="Configurações"
          onClick={() => onNavigate('settings')}
          className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high transition-colors"
        >
          <Icon name="settings" size={22} />
        </button>
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-6 mt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Identidade */}
          <section className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-3xl p-5 flex items-center gap-4">
            <img
              src={ASSETS.avatarDoctor}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-18 h-18 rounded-full object-cover border-2 border-primary-light shrink-0"
            />
            <div className="flex flex-col gap-1 min-w-0">
              <h2 className="font-title text-[19px] font-bold text-on-surface truncate">
                {user.name}
              </h2>
              <span className="text-[14px] text-on-surface-variant truncate">{user.email}</span>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-primary-container text-on-primary-container">
                  {user.plan}
                </span>
                <span className="text-[12px] font-semibold px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant text-on-surface-variant">
                  Prova: {formatTargetExamLabel(user.targetExam)}
                </span>
              </div>
            </div>
          </section>

          {/* Métricas do Perfil */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex items-center gap-3">
              <Icon name="local_fire_department" size={28} filled className="text-warning" />
              <div className="flex flex-col">
                <span className="font-title text-[18px] font-bold text-on-surface tabular-nums">
                  {user.streak} dias
                </span>
                <span className="text-[12px] font-semibold text-on-surface-variant">Ofensiva</span>
              </div>
            </article>
            <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex items-center gap-3">
              <Icon name="target" size={28} className="text-primary-light" />
              <div className="flex flex-col">
                <span className="font-title text-[18px] font-bold text-on-surface tabular-nums">
                  {user.dailyGoal} / dia
                </span>
                <span className="text-[12px] font-semibold text-on-surface-variant">Meta diária</span>
              </div>
            </article>
          </div>
        </div>

        {/* Conquistas (Medalhas) */}
        <section className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold text-on-surface">Conquistas</h2>
          <div className="grid grid-cols-3 gap-3">
            <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-full bg-warning-container text-warning flex items-center justify-center">
                <Icon name="workspace_premium" size={24} filled />
              </div>
              <span className="text-[12px] font-semibold text-on-surface">1.000 Questões</span>
            </article>
            <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-full bg-success-container text-success flex items-center justify-center">
                <Icon name="military_tech" size={24} filled />
              </div>
              <span className="text-[12px] font-semibold text-on-surface">14 Dias Foco</span>
            </article>
            <article className="bg-surface-container border border-outline-variant rounded-3xl p-4 flex flex-col items-center text-center gap-2 opacity-80">
              <div className="w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center">
                <Icon name="lock" size={24} />
              </div>
              <span className="text-[12px] font-semibold text-on-surface-variant">
                90% Simulado
              </span>
            </article>
          </div>
        </section>

        {/* Atalhos de Conta */}
        <section className="bg-surface-container border border-outline-variant rounded-3xl divide-y divide-outline-variant overflow-hidden">
          {user.role !== 'aluno' && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full min-h-[56px] px-5 flex items-center justify-between text-on-primary-container bg-primary-container/50 hover:bg-primary-container/80 transition-colors"
            >
              <span className="inline-flex items-center gap-3">
                <Icon name="shield" size={20} filled className="text-primary-light" />
                <span className="text-[14px] font-semibold">Painel Admin</span>
              </span>
              <Icon name="chevron_right" size={20} className="text-primary-light" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('errors')}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="inline-flex items-center gap-3">
              <Icon name="auto_stories" size={20} className="text-error" />
              <span className="text-[14px] font-medium">Caderno de erros</span>
            </span>
            <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('favorites')}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="inline-flex items-center gap-3">
              <Icon name="bookmark" size={20} className="text-warning" />
              <span className="text-[14px] font-medium">Favoritas e anotações</span>
            </span>
            <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('goals')}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="inline-flex items-center gap-3">
              <Icon name="flag" size={20} className="text-primary-light" />
              <span className="text-[14px] font-medium">Editar metas diárias</span>
            </span>
            <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
          </button>
          <button
            type="button"
            onClick={() => onNotify('Sua assinatura Premium Anual está ativa até dezembro de 2027.')}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="inline-flex items-center gap-3">
              <Icon name="diamond" size={20} className="text-primary-light" />
              <span className="text-[14px] font-medium">Gerenciar assinatura Premium</span>
            </span>
            <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[56px] px-5 flex items-center justify-between text-error hover:bg-error-container/40 transition-colors"
          >
            <span className="inline-flex items-center gap-3">
              <Icon name="logout" size={20} className="text-error" />
              <span className="text-[14px] font-semibold">Sair</span>
            </span>
            <Icon name="chevron_right" size={20} className="text-error/70" />
          </button>
        </section>
      </main>
    </div>
  );
};
