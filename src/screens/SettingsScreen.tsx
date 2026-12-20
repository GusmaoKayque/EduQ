import React, { useState } from 'react';
import { ThemeMode, UserProfile } from '../types';
import { TARGET_EXAM_OPTIONS } from '../utils/exams';
import { api, ServerUser } from '../services/api';
import { Icon } from '../components/Icon';

interface SettingsScreenProps {
  user: UserProfile;
  onBack: () => void;
  onUpdate: (patch: Partial<UserProfile>) => void;
  onUserRefreshed: (updatedUser: ServerUser) => void;
  onAccountDeleted: () => void;
  onOpenLegal: (docType: 'terms' | 'privacy') => void;
  onReplayOnboarding: () => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  user,
  onBack,
  onUpdate,
  onUserRefreshed,
  onAccountDeleted,
  onOpenLegal,
  onReplayOnboarding,
  onSignOut,
  onNotify,
}) => {
  const [updatingMarketing, setUpdatingMarketing] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const formattedTermsDate = user.termsAcceptedAt
    ? new Date(user.termsAcceptedAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : 'Pendente';

  const handleToggleMarketing = async (checked: boolean) => {
    if (updatingMarketing) return;
    setUpdatingMarketing(true);
    try {
      const res = await api.updateMarketingConsent(checked);
      onUserRefreshed(res.user);
      onNotify(
        checked
          ? 'Consentimento para comunicados ativado.'
          : 'Consentimento para comunicados revogado.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar consentimento.');
    } finally {
      setUpdatingMarketing(false);
    }
  };

  const handleDownloadData = async () => {
    if (exportingData) return;
    setExportingData(true);
    try {
      const data = await api.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'eduq-meus-dados.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('Download dos seus dados iniciado.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao exportar seus dados.');
    } finally {
      setExportingData(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletingAccount) return;
    setDeleteError(null);
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setDeleteError('Digite exatamente o seu e-mail para confirmar a exclusão.');
      return;
    }
    setDeletingAccount(true);
    try {
      await api.deleteMyAccount(confirmEmail.trim());
      setDeleteDialogOpen(false);
      onAccountDeleted();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Não foi possível excluir a conta.');
    } finally {
      setDeletingAccount(false);
    }
  };
  const fontLabel =
    user.fontSize <= 14
      ? `Pequeno (${user.fontSize}px)`
      : user.fontSize <= 16
      ? `Médio (${user.fontSize}px)`
      : user.fontSize <= 18
      ? `Grande (${user.fontSize}px)`
      : `Extra (${user.fontSize}px)`;

  return (
    <div className="flex flex-col pb-24 lg:pb-10">
      <header className="px-5 lg:px-0 pt-4 pb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Voltar"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] rounded-2xl bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center hover:bg-surface-container-high"
        >
          <Icon name="arrow_back" size={22} />
        </button>
        <h1 className="font-title text-[18px] lg:text-[22px] font-bold text-on-surface">
          Configurações
        </h1>
        <div className="w-11" aria-hidden="true" />
      </header>

      <main className="px-5 lg:px-0 flex flex-col gap-6 mt-2 max-w-2xl">
        {/* Aparência e Leitura */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[12px] font-semibold text-on-surface-variant px-1">
            Aparência e leitura
          </h2>
          <div className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
              <span className="text-[14px] font-medium text-on-surface">Tema do aplicativo</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-surface-container-low border border-outline-variant">
                {(
                  [
                    { id: 'dark', label: 'Escuro' },
                    { id: 'light', label: 'Claro' },
                    { id: 'auto', label: 'Automático' },
                  ] as Array<{ id: ThemeMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdate({ theme: mode.id })}
                    className={`min-h-[40px] rounded-xl text-[12px] font-semibold transition-all ${
                      user.theme === mode.id
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-[14px] font-medium text-on-surface">
                  Tamanho da fonte das questões
                </span>
                <span className="text-[12px] font-semibold text-primary-light tabular-nums">
                  {fontLabel}
                </span>
              </div>
              <input
                type="range"
                min={14}
                max={20}
                value={user.fontSize}
                onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                aria-label="Tamanho da fonte"
                className="w-full accent-primary cursor-pointer"
              />
            </div>
          </div>
        </section>

        {/* Preferências de Estudo */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[12px] font-semibold text-on-surface-variant px-1">
            Preferências de estudo
          </h2>
          <div className="bg-surface-container border border-outline-variant rounded-3xl divide-y divide-outline-variant overflow-hidden">
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-on-surface">Prova-alvo</span>
              <select
                value={user.targetExam || 'ainda-nao-sei'}
                onChange={(e) => onUpdate({ targetExam: e.target.value })}
                className="min-h-[38px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface sm:w-56"
              >
                {TARGET_EXAM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-on-surface">Data da prova</span>
              <input
                type="date"
                value={user.examDate}
                onChange={(e) => onUpdate({ examDate: e.target.value })}
                className="min-h-[38px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface sm:w-56"
              />
            </div>
            <label className="min-h-[56px] px-5 flex items-center justify-between cursor-pointer">
              <span className="text-[14px] font-medium text-on-surface">
                Notificações e lembretes ({user.reminderTime})
              </span>
              <input
                type="checkbox"
                checked={user.reminderEnabled}
                onChange={(e) => onUpdate({ reminderEnabled: e.target.checked })}
                className="w-5 h-5 rounded accent-primary cursor-pointer"
              />
            </label>
            <div className="min-h-[56px] px-5 flex items-center justify-between">
              <span className="text-[14px] font-medium text-on-surface">Meta diária</span>
              <span className="text-[13px] font-semibold text-primary-light tabular-nums">
                {user.dailyGoal} questões
              </span>
            </div>
            <label className="min-h-[56px] px-5 flex items-center justify-between cursor-pointer">
              <span className="text-[14px] font-medium text-on-surface">
                Mostrar cronômetro na questão
              </span>
              <input
                type="checkbox"
                checked={user.showTimer}
                onChange={(e) => onUpdate({ showTimer: e.target.checked })}
                className="w-5 h-5 rounded accent-primary cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  defaultCorrectionMode:
                    user.defaultCorrectionMode === 'immediate' ? 'end' : 'immediate',
                })
              }
              className="w-full min-h-[56px] px-5 flex items-center justify-between hover:bg-surface-container-high transition-colors"
            >
              <span className="text-[14px] font-medium text-on-surface">Modo de gabarito</span>
              <span className="text-[13px] font-semibold text-primary-light">
                {user.defaultCorrectionMode === 'immediate' ? 'Imediato' : 'No final'}
              </span>
            </button>
            <div className="min-h-[56px] px-5 flex items-center justify-between">
              <span className="text-[14px] font-medium text-on-surface">Idioma</span>
              <span className="text-[13px] font-semibold text-on-surface-variant">
                Português (BR)
              </span>
            </div>
          </div>
        </section>

        {/* Privacidade (LGPD) */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[12px] font-semibold text-on-surface-variant px-1">
            Privacidade
          </h2>
          <div className="bg-surface-container border border-outline-variant rounded-3xl divide-y divide-outline-variant overflow-hidden">
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="text-[14px] font-medium text-on-surface">
                  Aceite dos Termos e Privacidade
                </span>
                <span className="text-[12px] text-on-surface-variant">
                  Versão {user.termsAcceptedVersion || '—'}
                </span>
              </div>
              <span className="text-[12px] font-semibold text-primary-light tabular-nums">
                {formattedTermsDate}
              </span>
            </div>

            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-on-surface">Documentos legais</span>
              <div className="flex items-center gap-3 text-[13px] font-semibold">
                <a
                  href="/termos"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('terms');
                  }}
                  className="text-primary-light hover:underline"
                >
                  Termos de Uso
                </a>
                <span className="text-outline" aria-hidden="true">·</span>
                <a
                  href="/privacidade"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLegal('privacy');
                  }}
                  className="text-primary-light hover:underline"
                >
                  Política de Privacidade
                </a>
              </div>
            </div>

            <label className="min-h-[56px] px-5 py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex flex-col">
                <span className="text-[14px] font-medium text-on-surface">
                  Novidades e comunicados por e-mail e notificações
                </span>
                <span className="text-[12px] text-on-surface-variant">
                  Consentimento opcional, revogável a qualquer momento
                </span>
              </div>
              <input
                type="checkbox"
                disabled={updatingMarketing}
                checked={Boolean(user.marketingConsent)}
                onChange={(e) => handleToggleMarketing(e.target.checked)}
                className="w-5 h-5 rounded accent-primary cursor-pointer shrink-0 disabled:opacity-60"
              />
            </label>

            <div className="p-4 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={exportingData}
                onClick={handleDownloadData}
                className="flex-1 min-h-[44px] px-4 rounded-2xl bg-surface-container-high border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                <Icon name="download" size={18} className="text-primary-light" />
                <span>{exportingData ? 'Preparando...' : 'Baixar meus dados'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setConfirmEmail('');
                  setDeleteError(null);
                  setDeleteDialogOpen((v) => !v);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-2xl bg-error-container/70 border border-error/40 text-on-error-container text-[13px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
              >
                <Icon name="delete_forever" size={18} className="text-error" />
                <span>Excluir minha conta</span>
              </button>
            </div>

            {deleteDialogOpen && (
              <form onSubmit={handleDeleteAccount} className="p-5 bg-surface-container-low flex flex-col gap-3">
                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  Esta ação remove ou anonimiza permanentemente seus dados pessoais e encerra sua sessão. Para
                  confirmar, digite seu e-mail (<strong className="text-on-surface">{user.email}</strong>):
                </p>
                <input
                  type="email"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  placeholder={user.email}
                  aria-label="Confirme seu e-mail para excluir a conta"
                  className="min-h-[44px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[13px] text-on-surface focus:border-error focus:outline-none"
                />
                {deleteError && (
                  <p role="alert" className="text-[12px] font-medium text-error">
                    {deleteError}
                  </p>
                )}
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setDeleteDialogOpen(false)}
                    className="min-h-[40px] px-4 rounded-xl bg-surface-container border border-outline-variant text-[13px] font-semibold text-on-surface"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      deletingAccount ||
                      confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()
                    }
                    className="min-h-[40px] px-4 rounded-xl bg-error text-on-error text-[13px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {deletingAccount ? 'Excluindo...' : 'Confirmar exclusão'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Suporte e Conta */}
        <section className="flex flex-col gap-3">
          <div className="bg-surface-container border border-outline-variant rounded-3xl divide-y divide-outline-variant overflow-hidden">
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="w-full min-h-[52px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="text-[14px] font-medium">Rever apresentação (Splash & Onboarding)</span>
              <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
            </button>
            <button
              type="button"
              onClick={() => onNotify('Central de ajuda disponível pelo e-mail suporte@eduq.med.br')}
              className="w-full min-h-[52px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="text-[14px] font-medium">Ajuda e suporte</span>
              <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="w-full min-h-[52px] px-5 flex items-center justify-between text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="text-[14px] font-medium">Termos de uso e privacidade</span>
              <Icon name="chevron_right" size={20} className="text-on-surface-variant" />
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[48px] w-full rounded-2xl bg-error-container border border-error/40 text-on-error-container text-[14px] font-semibold mt-1 inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <Icon name="logout" size={18} />
            <span>Sair da conta</span>
          </button>
        </section>
      </main>
    </div>
  );
};
