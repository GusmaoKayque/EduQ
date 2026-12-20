export type ConsentType = 'termos_privacidade' | 'comunicados';

export const DEFAULT_LEGAL_DOCUMENTS_VERSION = '2026-12-v1';
export const DEFAULT_LEGAL_CONTACT_EMAIL = '[PREENCHER: privacidade@eduq.med.br]';
export const DEFAULT_LEGAL_CONTROLLER_NAME = '[PREENCHER: Razão Social / CNPJ / Endereço da controladora]';
export const DEFAULT_LEGAL_HOSTING_PROVIDERS = '[PREENCHER: provedores de hospedagem e envio de e-mails utilizados]';
export const DEFAULT_LEGAL_RETENTION_PERIOD = '[PREENCHER: prazo legal de retenção após exclusão da conta]';

export interface LegalConfig {
  version: string;
  contactEmail: string;
  controllerName: string;
  hostingProviders: string;
  retentionPeriod: string;
}

export interface ConsentLogEntry {
  id: string;
  userId: string;
  tipo: ConsentType;
  versao: string;
  aceito: boolean;
  createdAtUtc: string;
  createdAtMs: number;
  ipHash: string;
  userAgent: string | null;
}

export interface UserConsentSummary {
  termsAcceptedVersion: string | null;
  termsAcceptedAt: string | null;
  needsTermsAcceptance: boolean;
  marketingConsent: boolean;
  marketingConsentUpdatedAt: string | null;
}
