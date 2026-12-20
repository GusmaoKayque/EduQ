import crypto from 'node:crypto';
import {
  DEFAULT_LEGAL_CONTACT_EMAIL,
  DEFAULT_LEGAL_CONTROLLER_NAME,
  DEFAULT_LEGAL_DOCUMENTS_VERSION,
  DEFAULT_LEGAL_HOSTING_PROVIDERS,
  DEFAULT_LEGAL_RETENTION_PERIOD,
  type LegalConfig,
} from '../../shared/legal.js';

export function getLegalConfig(): LegalConfig {
  return {
    version: process.env.LEGAL_DOCUMENTS_VERSION?.trim() || DEFAULT_LEGAL_DOCUMENTS_VERSION,
    contactEmail: process.env.LEGAL_CONTACT_EMAIL?.trim() || DEFAULT_LEGAL_CONTACT_EMAIL,
    controllerName: process.env.LEGAL_CONTROLLER_NAME?.trim() || DEFAULT_LEGAL_CONTROLLER_NAME,
    hostingProviders: process.env.LEGAL_HOSTING_PROVIDERS?.trim() || DEFAULT_LEGAL_HOSTING_PROVIDERS,
    retentionPeriod: process.env.LEGAL_RETENTION_PERIOD?.trim() || DEFAULT_LEGAL_RETENTION_PERIOD,
  };
}

export function hashConsentIp(ip: string): string {
  const salt = process.env.CONSENT_IP_SALT?.trim() || 'eduq-lgpd-consent-ip-salt';
  return crypto.createHmac('sha256', salt).update(ip || 'unknown').digest('hex');
}
