import React, { useState } from 'react';
import { EduQLogo } from '../components/EduQLogo';
import { Icon } from '../components/Icon';
import { api, ServerUser } from '../services/api';

interface ForcePasswordChangeScreenProps {
  userEmail: string;
  onSuccess: (updatedUser: ServerUser) => void;
  onSignOut: () => void;
}

export const ForcePasswordChangeScreen: React.FC<ForcePasswordChangeScreenProps> = ({
  userEmail,
  onSuccess,
  onSignOut,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    if (newPassword.length < 8) {
      setErrorMessage('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('As senhas digitadas não coincidem.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage('A nova senha deve ser diferente da senha atual.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      onSuccess(res.user);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível alterar a senha.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-surface flex items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-[430px] bg-surface sm:bg-surface-container/40 sm:border sm:border-outline-variant sm:rounded-3xl flex flex-col justify-between px-5 py-7 sm:p-8 gap-6">
        <header className="flex flex-col items-center gap-2.5">
          <EduQLogo size="md" />
          <span className="px-3 py-1 rounded-full bg-warning-container text-on-warning-container text-[12px] font-semibold">
            Primeiro acesso · Troca obrigatória de senha
          </span>
          <h1 className="font-headline text-[22px] font-bold text-on-surface text-center">
            Defina uma nova senha
          </h1>
          <p className="text-[13px] text-on-surface-variant text-center">
            Conta: <span className="font-semibold text-on-surface">{userEmail}</span>
          </p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-on-surface-variant">Senha atual</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Digite a senha inicial"
              className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              Nova senha (mínimo 8 caracteres)
            </span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nova senha forte"
              className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              Confirmar nova senha
            </span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repita a nova senha"
              className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
            />
          </label>

          {errorMessage && (
            <div
              role="alert"
              aria-live="polite"
              className="px-4 py-3 rounded-2xl bg-error-container border border-error/40 text-on-error-container text-[13px] font-medium flex items-center gap-2"
            >
              <Icon name="error" size={18} className="text-error shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold inline-flex items-center justify-center shadow-lg shadow-primary/25 hover:opacity-95 transition-all disabled:opacity-60"
          >
            {submitting ? 'Salvando...' : 'Atualizar senha e continuar'}
          </button>
        </form>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors text-center"
        >
          <Icon name="logout" size={18} />
          <span>Sair desta conta</span>
        </button>
      </div>
    </main>
  );
};
