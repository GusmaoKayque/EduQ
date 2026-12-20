import React from 'react';
import { ScreenId, UserProfile } from '../types';
import { ASSETS } from '../data/questions';
import { EduQLogo } from './EduQLogo';
import { Icon } from './Icon';

interface AppShellProps {
  currentScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onOpenAdmin?: () => void;
  onSignOut: () => void;
  isStudentPreviewBanner?: boolean;
  onReturnToAdmin?: () => void;
  user: UserProfile;
  unreadNotifications: number;
  errorCount: number;
  children: React.ReactNode;
}

const PRIMARY_TABS: Array<{ id: ScreenId; label: string; icon: string; isCenter?: boolean }> = [
  { id: 'home', label: 'Início', icon: 'home' },
  { id: 'bank', label: 'Questões', icon: 'quiz' },
  { id: 'exam-builder', label: 'Simulados', icon: 'play_arrow', isCenter: true },
  { id: 'performance', label: 'Desempenho', icon: 'bar_chart' },
  { id: 'profile', label: 'Perfil', icon: 'person' },
];

export const AppShell: React.FC<AppShellProps> = ({
  currentScreen,
  onNavigate,
  onOpenAdmin,
  onSignOut,
  isStudentPreviewBanner = false,
  onReturnToAdmin,
  user,
  errorCount,
  children,
}) => {
  const isStaff = user.role !== 'aluno';
  const activeTab =
    currentScreen === 'errors' || currentScreen === 'favorites' || currentScreen === 'settings'
      ? 'profile'
      : currentScreen === 'exam-active' || currentScreen === 'exam-result'
      ? 'exam-builder'
      : currentScreen === 'question' || currentScreen === 'explanation'
      ? 'bank'
      : currentScreen;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-surface-container-low border-r border-outline-variant sticky top-0 h-screen px-4 py-6 justify-between">
        <div className="flex flex-col gap-7">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          >
            <EduQLogo size="md" />
          </button>

          <nav aria-label="Navegação lateral" className="flex flex-col gap-1.5">
            {PRIMARY_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-left transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'bg-primary-container border border-primary-light/40 text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
                  }`}
                >
                  <Icon
                    name={tab.icon}
                    size={21}
                    filled={isActive}
                    className={isActive ? 'text-primary-light' : ''}
                  />
                  <span className="font-label text-[14px] font-semibold">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-1.5 pt-4 border-t border-outline-variant">
            <span className="px-3.5 text-[12px] font-semibold text-on-surface-variant/80">
              Ferramentas de estudo
            </span>
            <button
              type="button"
              onClick={() => onNavigate('errors')}
              className={`min-h-[44px] px-3.5 rounded-xl flex items-center justify-between transition-colors ${
                currentScreen === 'errors'
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <span className="inline-flex items-center gap-3 whitespace-nowrap">
                <Icon name="auto_stories" size={20} className="text-error" />
                <span className="text-[14px] font-medium">Caderno de erros</span>
              </span>
              {errorCount > 0 && (
                <span className="font-mono text-[12px] font-semibold text-error tabular-nums">
                  {errorCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('favorites')}
              className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 transition-colors whitespace-nowrap ${
                currentScreen === 'favorites'
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <Icon name="bookmark" size={20} className="text-warning" />
              <span className="text-[14px] font-medium">Favoritas e anotações</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 transition-colors whitespace-nowrap ${
                currentScreen === 'settings'
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}
            >
              <Icon name="settings" size={20} />
              <span className="text-[14px] font-medium">Configurações</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {isStaff && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[44px] px-3.5 rounded-xl bg-primary-container/80 border border-primary-light/40 text-on-primary-container hover:bg-primary-container transition-colors flex items-center gap-3 text-left"
            >
              <Icon name="shield" size={20} filled className="text-primary-light shrink-0" />
              <span className="font-label text-[13px] font-semibold">Painel Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container border border-outline-variant hover:bg-surface-container-high transition-colors text-left"
          >
            <img
              src={ASSETS.avatarDoctor}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-primary-light/60 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-on-surface truncate">{user.name}</div>
              <div className="text-[12px] text-on-surface-variant truncate">{user.streak} dias seguidos</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-on-surface-variant hover:bg-error-container/70 hover:text-on-error-container transition-colors text-left"
          >
            <Icon name="logout" size={20} />
            <span className="font-label text-[14px] font-medium">Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {isStaff && isStudentPreviewBanner && onReturnToAdmin && (
          <div className="sticky top-0 z-40 bg-primary-container/95 backdrop-blur-md border-b border-primary-light/40 px-4 py-2 flex items-center justify-center gap-3 text-[13px] text-on-primary-container">
            <Icon name="visibility" size={16} className="text-primary-light shrink-0" />
            <span className="font-medium">Você está vendo como aluno</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onReturnToAdmin}
              className="font-semibold text-primary-light hover:underline inline-flex items-center gap-1"
            >
              Voltar ao painel
            </button>
          </div>
        )}
        <div className="w-full max-w-[440px] lg:max-w-5xl mx-auto flex-1 flex flex-col px-0 lg:px-8 lg:py-6">
          {children}
        </div>
      </div>

      {/* Mobile Bottom Tab Navigation (exact Stitch 5-tab bar) */}
      <nav
        aria-label="Navegação principal"
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-2 py-2 z-40"
      >
        <div className="grid grid-cols-5 items-center max-w-[440px] mx-auto">
          {PRIMARY_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            if (tab.isCenter) {
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 relative transition-colors ${
                    isActive ? 'text-primary-light' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="w-11 h-11 -mt-5 rounded-full bg-primary border border-primary-light/50 text-on-primary shadow-lg shadow-primary/35 flex items-center justify-center active:scale-95 transition-transform">
                    <Icon name={tab.icon} size={22} filled={isActive} />
                  </span>
                  <span className="font-label text-[11px] font-semibold leading-none">{tab.label}</span>
                </button>
              );
            }
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-primary-light' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Icon name={tab.icon} size={22} filled={isActive} />
                <span className="font-label text-[11px] font-semibold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
