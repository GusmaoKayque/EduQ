import React from 'react';
import { reportClientError } from '../utils/errorReporter';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    reportClientError(error.message || 'Erro de renderização React', `${error.stack || ''}\n${info.componentStack || ''}`);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-container border border-outline-variant rounded-3xl p-6 flex flex-col gap-4 text-center">
            <h1 className="font-headline text-[20px] font-bold">Algo deu errado</h1>
            <p className="text-[14px] text-on-surface-variant">
              Ocorreu um erro inesperado na tela. O incidente foi registrado para análise.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[46px] px-5 rounded-2xl bg-primary text-on-primary text-[14px] font-semibold"
            >
              Recarregar aplicativo
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
