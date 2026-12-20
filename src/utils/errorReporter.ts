let installed = false;
let lastSentAt = 0;
let sentCountInWindow = 0;

export function reportClientError(message: string, stack?: string): void {
  const now = Date.now();
  if (now - lastSentAt > 60_000) {
    lastSentAt = now;
    sentCountInWindow = 0;
  }
  if (sentCountInWindow >= 10) return;
  sentCountInWindow += 1;

  const route = window.location.pathname || '/';
  fetch('/api/errors', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      route,
      message: String(message || 'Erro de interface').slice(0, 500),
      stack: stack ? String(stack).slice(0, 2500) : undefined,
    }),
  }).catch(() => {
    // Ignore network failure while reporting error
  });
}

export function installGlobalErrorCapture(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (event) => {
    const err = event.error instanceof Error ? event.error : null;
    const msg = event.message || err?.message || 'Erro não tratado no navegador';
    reportClientError(msg, err?.stack);
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
        ? reason
        : 'Promise rejeitada sem tratamento';
    const stack = reason instanceof Error ? reason.stack : undefined;
    reportClientError(msg, stack);
  });
}
