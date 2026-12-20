import React, { useId, useState } from 'react';
import { EduQLogo } from '../components/EduQLogo';
import { Icon } from '../components/Icon';
import { api, ServerUser } from '../services/api';

interface ConsentRequiredScreenProps {
  userEmail: string;
  currentVersion: string;
  initialMarketingConsent?: boolean;
  onSuccess: (updatedUser: ServerUser) => void;
  onSignOut: () => void;
}

export const ConsentRequiredScreen: React.FC<ConsentRequiredScreenProps> = ({
  userEmail,
  currentVersion,
  initialMarketingConsent = false,
  onSuccess,
  onSignOut,
}) => {
  const termsId = useId();
  const marketingId = useId();
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptMarketing, setAcceptMarketing] = useState(initialMarketingConsent);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !acceptedTerms) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const res = await api.acceptConsent({ acceptTerms: true, acceptMarketing });
      onSuccess(res.user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível registrar seu consentimento.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-surface flex items-center justify-center p-0 sm:p-6">
      <div className="w-full max-w-[460px] bg-surface sm:bg-surface-container/40 sm:border sm:border-outline-variant sm:rounded-3xl flex flex-col justify-between px-5 py-7 sm:p-8 gap-6">
        <header className="flex flex-col items-center gap-2.5">
          <EduQLogo size="md" />
          <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-[12px] font-semibold">
            Privacidade e Termos · Versão {currentVersion}
          </span>
          <h1 className="font-headline text-[22px] font-bold text-on-surface text-center">
            Aceite atualizado para continuar
          </h1>
          <p className="text-[13px] text-on-surface-variant text-center">
            Conta: <span className="font-semibold text-on-surface">{userEmail}</span>
          </p>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <p className="text-[13px] text-on-surface-variant leading-relaxed">
            Para continuar usando a plataforma EduQ, confirme a leitura e o aceite da versão vigente dos Termos de Uso
            e da Política de Privacidade.
          </p>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-surface-container border border-outline-variant">
            <input
              id={termsId}
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded accent-primary cursor-pointer shrink-0"
            />
            <label htmlFor={termsId} className="text-[13px] text-on-surface leading-snug cursor-pointer">
              Li e aceito os{' '}
              <a
                href="/termos"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-light font-semibold underline hover:opacity-85"
              >
                Termos de Uso
              </a>{' '}
              e a{' '}
              <a
                href="/privacidade"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-light font-semibold underline hover:opacity-85"
              >
                Política de Privacidade
              </a>
              <span className="text-error font-semibold"> *</span>
            </label>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-surface-container border border-outline-variant">
            <input
              id={marketingId}
              type="checkbox"
              checked={acceptMarketing}
              onChange={(e) => setAcceptMarketing(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded accent-primary cursor-pointer shrink-0"
            />
            <label
              htmlFor={marketingId}
              className="text-[13px] text-on-surface-variant leading-snug cursor-pointer"
            >
              Quero receber novidades e comunicados do EduQ por e-mail e notificações (opcional)
            </label>
          </div>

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
            disabled={submitting || !acceptedTerms}
            className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold inline-flex items-center justify-center shadow-lg shadow-primary/25 hover:opacity-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? 'Registrando...' : 'Aceitar e continuar'}
          </button>
        </form>

        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 text-[13px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors text-center"
        >
          <Icon name="logout" size={18} />
          <span>Sair</span>
        </button>
      </div>
    </main>
  );
};
