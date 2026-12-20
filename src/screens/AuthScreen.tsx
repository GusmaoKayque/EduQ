import React, { useId, useState } from 'react';
import { EduQLogo } from '../components/EduQLogo';
import { Icon } from '../components/Icon';
import { api, ServerStudentState, ServerUser } from '../services/api';
import { TARGET_EXAM_OPTIONS } from '../utils/exams';

interface AuthScreenProps {
  sessionExpiredMessage?: string | null;
  onSuccess: (payload: {
    isSignup: boolean;
    user: ServerUser;
    state: ServerStudentState;
  }) => void;
  onNotify: (msg: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  sessionExpiredMessage = null,
  onSuccess,
  onNotify,
}) => {
  const termsId = useId();
  const marketingId = useId();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [targetExam, setTargetExam] = useState('ainda-nao-sei');
  const [examDate, setExamDate] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptMarketing, setAcceptMarketing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setErrorMessage(null);
    if (next === 'signup') {
      setAcceptedTerms(false);
      setAcceptMarketing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMessage('Preencha e-mail e senha.');
      return;
    }

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setErrorMessage('Informe seu nome completo.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('A senha deve ter pelo menos 8 caracteres.');
        return;
      }
      if (!acceptedTerms) {
        setErrorMessage('Você precisa aceitar os Termos de Uso e a Política de Privacidade.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await api.register({
          name: name.trim(),
          email: normalizedEmail,
          password,
          targetExam,
          examDate: examDate || undefined,
          acceptTerms: acceptedTerms,
          acceptMarketing,
        });
        onSuccess({ isSignup: true, user: res.user, state: res.state });
      } else {
        const res = await api.login({
          email: normalizedEmail,
          password,
        });
        onSuccess({ isSignup: false, user: res.user, state: res.state });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-surface flex items-center justify-center p-0 sm:p-6">
      <div className="min-h-screen sm:min-h-[640px] w-full max-w-[430px] bg-surface sm:bg-surface-container/40 sm:border sm:border-outline-variant sm:rounded-3xl flex flex-col justify-between px-5 py-7 sm:p-8 gap-6">
        <div className="flex flex-col gap-6">
          <header className="flex flex-col items-center gap-2.5 pt-2">
            <EduQLogo size="md" />
            <p className="text-[14px] text-on-surface-variant text-center">
              {mode === 'login'
                ? 'Acesse sua conta para continuar seus estudos'
                : 'Crie sua conta gratuita para estudar no EduQ'}
            </p>
          </header>

          {/* Tabs Entrar / Criar conta */}
          <div className="flex flex-col gap-5">
            <div
              role="tablist"
              aria-label="Autenticação"
              className="grid grid-cols-2 p-1 rounded-2xl bg-surface-container border border-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[44px] rounded-xl text-[14px] font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-primary border border-primary-light/40 text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`min-h-[44px] rounded-xl text-[14px] font-semibold transition-all ${
                  mode === 'signup'
                    ? 'bg-primary border border-primary-light/40 text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Criar conta
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 animate-eduq-fade-in" key={mode}>
              {mode === 'signup' && (
                <label className="flex flex-col gap-1.5 w-full">
                  <span className="text-[12px] font-semibold text-on-surface-variant">Nome completo</span>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5 w-full">
                <span className="text-[12px] font-semibold text-on-surface-variant">E-mail</span>
                <div className="relative flex items-center">
                  <Icon
                    name="mail"
                    size={20}
                    className="text-on-surface-variant absolute left-4 pointer-events-none"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.email@exemplo.com"
                    inputMode="email"
                    className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline pl-12 pr-4 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5 w-full">
                <span className="text-[12px] font-semibold text-on-surface-variant">Senha</span>
                <div className="relative flex items-center">
                  <Icon
                    name="lock"
                    size={20}
                    className="text-on-surface-variant absolute left-4 pointer-events-none"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Mínimo 8 caracteres' : 'Digite sua senha'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline pl-12 pr-12 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="min-h-[44px] min-w-[44px] absolute right-1 inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                  >
                    <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={20} />
                  </button>
                </div>
              </label>

              {mode === 'login' ? (
                <div className="flex justify-end -mt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onNotify('Solicite a redefinição de senha ao administrador da plataforma.')
                    }
                    className="min-h-[40px] inline-flex items-center text-[12px] font-semibold text-primary-light hover:underline"
                  >
                    Esqueci a senha
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="text-[12px] font-semibold text-on-surface-variant">
                      Prova-alvo
                    </span>
                    <select
                      value={targetExam}
                      onChange={(e) => setTargetExam(e.target.value)}
                      className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
                    >
                      {TARGET_EXAM_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 w-full">
                    <span className="text-[12px] font-semibold text-on-surface-variant">
                      Data da prova (opcional)
                    </span>
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="min-h-[48px] w-full rounded-2xl bg-surface-container border border-outline px-4 text-[14px] text-on-surface focus:border-primary-light focus:ring-1 focus:ring-primary-light focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {mode === 'login' && sessionExpiredMessage && !errorMessage && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="px-4 py-3 rounded-2xl bg-warning-container border border-warning/40 text-on-warning-container text-[13px] font-medium flex items-center gap-2"
                >
                  <Icon name="schedule" size={18} className="text-warning shrink-0" />
                  <span>{sessionExpiredMessage}</span>
                </div>
              )}

              {mode === 'signup' && (
                <div className="flex flex-col gap-2.5 pt-1">
                  <div className="flex items-start gap-2.5">
                    <input
                      id={termsId}
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                    />
                    <label htmlFor={termsId} className="text-[12px] text-on-surface leading-snug cursor-pointer">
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
                    </label>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <input
                      id={marketingId}
                      type="checkbox"
                      checked={acceptMarketing}
                      onChange={(e) => setAcceptMarketing(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                    />
                    <label
                      htmlFor={marketingId}
                      className="text-[12px] text-on-surface-variant leading-snug cursor-pointer"
                    >
                      Quero receber novidades e comunicados do EduQ por e-mail e notificações
                    </label>
                  </div>
                </div>
              )}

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
                disabled={submitting || (mode === 'signup' && !acceptedTerms)}
                className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[14px] font-semibold inline-flex items-center justify-center shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all mt-1 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting
                  ? 'Aguarde...'
                  : mode === 'login'
                  ? 'Entrar'
                  : 'Criar conta gratuita'}
              </button>
            </form>
          </div>
        </div>

        <footer className="text-center text-[12px] text-on-surface-variant pt-2 border-t border-outline-variant/60">
          Sessão protegida com criptografia e cookie HttpOnly
        </footer>
      </div>
    </main>
  );
};
