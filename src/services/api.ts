import type { ConsentLogEntry, LegalConfig, UserConsentSummary } from '../../shared/legal';
import type {
  SpecialtySummaryResponse,
  TaxonomyBreadcrumbItem,
  TaxonomyDuplicateSuggestion,
  TaxonomyGapConfig,
  TaxonomyGapItem,
  TaxonomyLevel,
  TaxonomyNodeRecord,
  TaxonomyTreeNode,
} from '../../shared/taxonomy';
import {
  ExamResultSummary,
  NoteItem,
  OptionLetter,
  Question,
  QuestionSummary,
  Specialty,
  StudentPerformanceData,
  UserAnswerRecord,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';

export interface ServerUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  mustChangePassword: boolean;
  termsAcceptedVersion?: string | null;
  termsAcceptedAt?: string | null;
  needsTermsAcceptance?: boolean;
  marketingConsent?: boolean;
  marketingConsentUpdatedAt?: string | null;
  status: UserStatus;
  plan: string;
  targetExam: string;
  examDate: string | null;
  dailyGoal: number;
  reminderEnabled: boolean;
  reminderTime: string;
  showTimer: boolean;
  fontSize: number;
  theme: 'dark' | 'light' | 'auto';
  defaultCorrectionMode: 'immediate' | 'end';
  removeErrorOnCorrect: boolean;
  selectedSpecialties: string[];
  hasCompletedOnboarding: boolean;
  lastActiveAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ServerStudentState {
  answers: Record<string, UserAnswerRecord>;
  favorites: string[];
  flagged: string[];
  errorIds: string[];
  notes: NoteItem[];
  lastExamResult: ExamResultSummary | null;
}

export interface AdminDashboardData {
  totalUsers: number;
  activeUsersToday: number;
  totalQuestions: number;
  activeQuestions: number;
  draftQuestions: number;
  answeredToday: number;
  reviewQueueCount: number;
  recentActivity: Array<{
    id: string;
    actorEmail: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    details: Record<string, unknown>;
    createdAt: number;
  }>;
}

export interface AdminQuestionItem {
  id: string;
  code: string;
  specialtyId: string;
  specialtyName: string;
  subspecialtyId: string | null;
  subjectId: string | null;
  topic: string;
  difficulty: 'Fácil' | 'Média' | 'Difícil' | null;
  board: string | null;
  year: number | null;
  stem: string;
  imageUrl: string | null;
  imageAlt: string | null;
  imageCaption: string | null;
  options: Array<{ id: string; letter: string; text: string }>;
  correctOptionId: string;
  explanation: string;
  alternativeExplanations: Record<string, string>;
  status: 'active' | 'draft' | 'inactive' | 'review' | 'archived';
  origin: string;
  exams: string[];
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface VerifyCommandResult {
  name: string;
  command: string;
  ok: boolean;
  durationMs: number;
  summary: string;
}

export interface VerifyReport {
  runAt: string;
  passed: boolean;
  durationMs: number;
  commands: VerifyCommandResult[];
  failures: string[];
}

export interface SystemHealthData {
  latestVerify: VerifyReport | null;
  verifyHistory: VerifyReport[];
  integrity: {
    checkedAt: number;
    totalQuestions: number;
    activeQuestions: number;
    questionsWithoutSpecialty: number;
    invalidCorrectOptionCount: number;
    duplicateIdsCount: number;
    duplicateOptionsCount: number;
    emptyStemCount: number;
    usersWithoutRoleCount: number;
    incompleteAltExplanationsCount: number;
    healthy: boolean;
  };
  errors: Array<{
    groupKey: string;
    source: 'frontend' | 'server';
    message: string;
    count: number;
    unresolvedCount: number;
    firstSeenAt: number;
    lastSeenAt: number;
    sampleRoute: string;
    sampleStack: string | null;
    sampleUserAgent: string | null;
    sampleUserId: string | null;
  }>;
}

export interface AdminUserItem extends ServerUser {
  stats: {
    answeredCount: number;
    correctCount: number;
    accuracyPct: number;
    favoritesCount: number;
    errorsCount: number;
    notesCount: number;
  };
}

export function computeDaysUntilExam(examDate: string | null): number {
  if (!examDate) return 0;
  const target = new Date(`${examDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function computeStreak(answers: Record<string, UserAnswerRecord>): number {
  const days = new Set<string>();
  for (const ans of Object.values(answers)) {
    const d = new Date(ans.answeredAt);
    days.add(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
  }
  if (days.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const key = (dt: Date) => `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;

  if (!days.has(key(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days.has(key(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function mapServerUserToProfile(
  u: ServerUser,
  answers: Record<string, UserAnswerRecord> = {}
): UserProfile {
  const validSpecialties = u.selectedSpecialties as Specialty[];
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    mustChangePassword: u.mustChangePassword,
    termsAcceptedVersion: u.termsAcceptedVersion ?? null,
    termsAcceptedAt: u.termsAcceptedAt ?? null,
    needsTermsAcceptance: Boolean(u.needsTermsAcceptance),
    marketingConsent: Boolean(u.marketingConsent),
    marketingConsentUpdatedAt: u.marketingConsentUpdatedAt ?? null,
    status: u.status,
    plan: u.plan,
    targetExam: u.targetExam || 'ainda-nao-sei',
    examDate: u.examDate || '',
    daysUntilExam: computeDaysUntilExam(u.examDate),
    streak: computeStreak(answers),
    dailyGoal: u.dailyGoal,
    dailySolvedBase: 0,
    reminderEnabled: u.reminderEnabled,
    reminderTime: u.reminderTime,
    showTimer: u.showTimer,
    fontSize: u.fontSize,
    theme: u.theme,
    defaultCorrectionMode: u.defaultCorrectionMode,
    removeErrorOnCorrect: u.removeErrorOnCorrect,
    selectedSpecialties:
      validSpecialties.length > 0
        ? validSpecialties
        : ['Clínica Médica', 'Pediatria', 'Ginecologia e Obstetrícia'],
  };
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

const AUTH_EXEMPT_401_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/logout',
  '/api/auth/me',
]);

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !AUTH_EXEMPT_401_PATHS.has(url.split('?')[0])) {
    unauthorizedHandler?.();
  }
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Erro na requisição.');
  }
  return data as T;
}

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const api = {
  getMe: () =>
    request<{ authenticated: boolean; user: ServerUser | null; state: ServerStudentState | null }>(
      '/api/auth/me'
    ),

  login: (payload: { email: string; password: string }) =>
    request<{ user: ServerUser; state: ServerStudentState }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    examDate?: string;
    targetExam?: string;
    acceptTerms: boolean;
    acceptMarketing?: boolean;
  }) =>
    request<{ user: ServerUser; state: ServerStudentState }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ user: ServerUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getLegalConfig: () => request<LegalConfig>('/api/legal/config'),

  acceptConsent: (payload: { acceptTerms: boolean; acceptMarketing?: boolean }) =>
    request<{ user: ServerUser }>('/api/auth/consent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPrivacyInfo: () =>
    request<{ summary: UserConsentSummary; consents: ConsentLogEntry[]; legal: LegalConfig }>(
      '/api/me/privacy'
    ),

  updateMarketingConsent: (acceptMarketing: boolean) =>
    request<{ user: ServerUser; consents: ConsentLogEntry[] }>('/api/me/privacy/marketing', {
      method: 'PUT',
      body: JSON.stringify({ acceptMarketing }),
    }),

  exportMyData: () => request<Record<string, unknown>>('/api/me/privacy/export'),

  deleteMyAccount: (confirmEmail: string) =>
    request<{ ok: boolean }>('/api/me/account', {
      method: 'DELETE',
      body: JSON.stringify({ confirmEmail }),
    }),

  updatePreferences: (patch: Record<string, unknown>) =>
    request<{ user: ServerUser }>('/api/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  getPerformance: (exam?: string) =>
    request<StudentPerformanceData>(`/api/me/performance${toQuery({ exam })}`),

  saveAnswer: (payload: {
    questionId: string;
    selectedLetter: OptionLetter;
    isCorrect: boolean;
    timeSpentSeconds: number;
  }) =>
    request<{ ok: boolean }>('/api/me/answers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleFavorite: (questionId: string) =>
    request<{ active: boolean }>(`/api/me/favorites/${encodeURIComponent(questionId)}`, {
      method: 'POST',
    }),

  toggleFlagged: (questionId: string) =>
    request<{ active: boolean }>(`/api/me/flagged/${encodeURIComponent(questionId)}`, {
      method: 'POST',
    }),

  addError: (questionId: string) =>
    request<{ ok: boolean }>(`/api/me/errors/${encodeURIComponent(questionId)}`, {
      method: 'POST',
    }),

  removeError: (questionId: string) =>
    request<{ ok: boolean }>(`/api/me/errors/${encodeURIComponent(questionId)}`, {
      method: 'DELETE',
    }),

  upsertNote: (payload: { questionId: string; title: string; content: string }) =>
    request<{ note: NoteItem }>('/api/me/notes', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteNote: (noteId: string) =>
    request<{ ok: boolean }>(`/api/me/notes/${encodeURIComponent(noteId)}`, {
      method: 'DELETE',
    }),

  saveExamResult: (result: ExamResultSummary) =>
    request<{ ok: boolean }>('/api/me/exams', {
      method: 'POST',
      body: JSON.stringify(result),
    }),

  // Student Question Bank
  getQuestionSummary: () => request<QuestionSummary>('/api/questions/summary'),

  listQuestions: (params: {
    search?: string;
    specialty?: string;
    specialties?: string;
    taxonomyNodeId?: string;
    difficulty?: string;
    difficulties?: string;
    board?: string;
    boards?: string;
    year?: number | string;
    exams?: string;
    includeGeneral?: boolean;
    onlyUnanswered?: boolean;
    limit?: number;
    offset?: number;
  }) => request<{ items: Question[]; total: number }>(`/api/questions${toQuery(params)}`),

  getQuestionQueue: (params: {
    search?: string;
    specialty?: string;
    specialties?: string;
    taxonomyNodeId?: string;
    difficulty?: string;
    difficulties?: string;
    board?: string;
    boards?: string;
    year?: number | string;
    exams?: string;
    includeGeneral?: boolean;
    onlyUnanswered?: boolean;
  }) => request<{ ids: string[] }>(`/api/questions/queue${toQuery(params)}`),

  getRandomQuestion: () => request<{ question: Question }>('/api/questions/random'),

  getQuestionsByIds: (ids: string[]) =>
    request<{ items: Question[] }>('/api/questions/by-ids', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  buildExamPool: (payload: {
    type: string;
    specialty?: string;
    specialties?: string[];
    taxonomyNodeId?: string;
    board?: string;
    boards?: string[];
    exams?: string[];
    includeGeneral?: boolean;
    difficulties?: string[];
    year?: number;
    count: number;
    dryRun?: boolean;
  }) =>
    request<{ availableCount: number; items: Question[] }>('/api/questions/exam-pool', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reportQuestion: (questionId: string, reason?: string) =>
    request<{ ok: boolean }>(`/api/questions/${encodeURIComponent(questionId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Admin APIs
  getAdminDashboard: () => request<AdminDashboardData>('/api/admin/dashboard'),

  getAdminFilters: () =>
    request<{
      exams: Array<{ slug: string; name: string; count: number }>;
      unclassifiedExamCount: number;
      specialties: QuestionSummary['specialties'];
      boards: Array<{ board: string; count: number }>;
      years: Array<{ year: number; count: number }>;
      difficulties: Array<{ difficulty: string; count: number }>;
      knownSpecialtyLabels: Record<string, string>;
    }>('/api/admin/questions/filters'),

  listAdminQuestions: (params: {
    search?: string;
    specialty?: string;
    specialties?: string;
    subspecialty?: string;
    subject?: string;
    taxonomyNodeId?: string;
    difficulty?: string;
    board?: string;
    exam?: string;
    year?: string;
    status?: string;
    origin?: string;
    page?: number;
    limit?: number;
  }) =>
    request<{
      items: AdminQuestionItem[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/api/admin/questions${toQuery(params)}`),

  createAdminQuestion: (payload: Record<string, unknown>) =>
    request<{ item: AdminQuestionItem }>('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminQuestion: (id: string, payload: Record<string, unknown>) =>
    request<{ item: AdminQuestionItem }>(`/api/admin/questions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  bulkAdminQuestions: (payload: {
    ids: string[];
    action: 'activate' | 'deactivate' | 'set_specialty' | 'set_difficulty' | 'add_exam' | 'remove_exam' | 'delete';
    specialtyId?: string;
    difficulty?: string;
    examSlug?: string;
  }) =>
    request<{ ok: boolean; affected: number }>('/api/admin/questions/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  validateImportQuestions: (items: unknown[]) =>
    request<{
      total: number;
      validCount: number;
      warningCount: number;
      errorCount: number;
      duplicateCount: number;
      errors: Array<{ index: number; id?: string; error: string }>;
      preview: Array<{
        index: number;
        id: string;
        specialty: string;
        difficulty: string;
        duplicate: boolean;
        warnings: string[];
      }>;
    }>('/api/admin/questions/import/validate', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  importQuestionsBatch: (payload: {
    items: unknown[];
    duplicateMode: 'skip' | 'update';
    isFinalBatch?: boolean;
  }) =>
    request<{ inserted: number; updated: number; skipped: number; errors: number }>(
      '/api/admin/questions/import/batch',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getAdminExportUrl: (params: {
    format: 'json' | 'csv';
    search?: string;
    specialty?: string;
    difficulty?: string;
    board?: string;
    exam?: string;
    status?: string;
  }) => `/api/admin/questions/export${toQuery(params)}`,

  listAdminUsers: (params: { search?: string; role?: string }) =>
    request<{ users: AdminUserItem[]; total: number }>(`/api/admin/users${toQuery(params)}`),

  getAdminUserDetail: (id: string) =>
    request<{
      user: ServerUser;
      stats: AdminUserItem['stats'];
      performance: StudentPerformanceData;
      consents: ConsentLogEntry[];
    }>(`/api/admin/users/${encodeURIComponent(id)}`),

  updateAdminUser: (id: string, patch: { role?: UserRole; status?: UserStatus; plan?: string }) =>
    request<{ user: ServerUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  resetAdminUserPassword: (id: string, tempPassword: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ tempPassword }),
    }),

  getSystemHealth: (includeResolved = false) =>
    request<SystemHealthData>(`/api/admin/system-health${includeResolved ? '?includeResolved=true' : ''}`),

  runSystemIntegrityChecks: () =>
    request<{ integrity: SystemHealthData['integrity'] }>('/api/admin/system-health/run-checks', {
      method: 'POST',
    }),

  resolveSystemError: (source: 'frontend' | 'server', message: string) =>
    request<{ ok: boolean; updated: number }>('/api/admin/system-health/errors/resolve', {
      method: 'POST',
      body: JSON.stringify({ source, message }),
    }),

  // Taxonomy Tree & Gaps
  getTaxonomyTree: (params?: {
    exams?: string;
    includeGeneral?: boolean;
    boards?: string;
    difficulties?: string;
    status?: string;
    origin?: string;
    includeAdminStats?: boolean;
    includeInactive?: boolean;
  }) =>
    request<{
      tree: TaxonomyTreeNode[];
      totalQuestions: number;
      gapConfig?: TaxonomyGapConfig;
    }>(`/api/taxonomy/tree${toQuery(params || {})}`),

  getTaxonomyNodeQuestions: (
    nodeId: string,
    params?: {
      exams?: string;
      includeGeneral?: boolean;
      boards?: string;
      difficulties?: string;
      status?: string;
      onlyUnanswered?: boolean;
      search?: string;
      limit?: number;
      offset?: number;
    }
  ) =>
    request<{
      nodeId: string;
      breadcrumb: TaxonomyBreadcrumbItem[];
      items: Question[];
      total: number;
    }>(`/api/taxonomy/nodes/${encodeURIComponent(nodeId)}/questions${toQuery(params || {})}`),

  getAdminTaxonomySettings: () =>
    request<TaxonomyGapConfig>('/api/admin/taxonomy/settings'),

  updateAdminTaxonomySettings: (config: TaxonomyGapConfig) =>
    request<TaxonomyGapConfig>('/api/admin/taxonomy/settings', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  getAdminTaxonomyUnmapped: () =>
    request<{ items: TaxonomyNodeRecord[] }>('/api/admin/taxonomy/unmapped'),

  getAdminTaxonomyDuplicates: (minSimilarity = 0.8) =>
    request<{ items: TaxonomyDuplicateSuggestion[] }>(
      `/api/admin/taxonomy/duplicates${toQuery({ minSimilarity })}`
    ),

  getAdminTaxonomyGaps: (params?: {
    exams?: string;
    includeGeneral?: boolean;
    boards?: string;
    difficulties?: string;
    status?: string;
  }) =>
    request<{ items: TaxonomyGapItem[]; gapConfig: TaxonomyGapConfig }>(
      `/api/admin/taxonomy/gaps${toQuery(params || {})}`
    ),

  getAdminTaxonomyGapsExportUrl: (params: {
    format: 'csv' | 'json';
    exams?: string;
    includeGeneral?: boolean;
    boards?: string;
    difficulties?: string;
    status?: string;
  }) => `/api/admin/taxonomy/gaps/export${toQuery(params)}`,

  createAdminTaxonomyNode: (payload: {
    parentId: string | null;
    level: TaxonomyLevel;
    displayName: string;
    slug?: string;
    sortOrder?: number;
  }) =>
    request<{ node: TaxonomyNodeRecord }>('/api/admin/taxonomy/nodes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminTaxonomyNode: (
    id: string,
    patch: { displayName?: string; sortOrder?: number; active?: boolean; parentId?: string | null }
  ) =>
    request<{ node: TaxonomyNodeRecord }>(`/api/admin/taxonomy/nodes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  mapSpecialtyToArea: (specialtyNodeId: string, areaNodeId: string) =>
    request<{ node: TaxonomyNodeRecord }>('/api/admin/taxonomy/specialty-area', {
      method: 'PUT',
      body: JSON.stringify({ specialtyNodeId, areaNodeId }),
    }),

  previewMergeTaxonomyNodes: (sourceId: string, targetId: string) =>
    request<{
      ok: boolean;
      sourceQuestionsCount: number;
      targetQuestionsCount: number;
      sourceChildrenCount: number;
    }>(`/api/admin/taxonomy/nodes/${encodeURIComponent(sourceId)}/merge-preview${toQuery({ targetId })}`),

  mergeTaxonomyNodes: (sourceId: string, targetId: string) =>
    request<{ ok: boolean; movedQuestions: number; movedChildren: number }>(
      '/api/admin/taxonomy/nodes/merge',
      {
        method: 'POST',
        body: JSON.stringify({ sourceId, targetId }),
      }
    ),

  // Specialty Summary & Goals
  getAdminSpecialtySummary: (params?: {
    search?: string;
    specialty?: string;
    specialties?: string;
    subspecialty?: string;
    subject?: string;
    taxonomyNodeId?: string;
    difficulty?: string;
    board?: string;
    exam?: string;
    year?: string;
    status?: string;
    origin?: string;
  }) =>
    request<SpecialtySummaryResponse>(
      `/api/admin/questions/summary-by-specialty${toQuery(params || {})}`
    ),

  getAdminSpecialtySummaryExportUrl: (params: {
    format: 'csv' | 'json';
    search?: string;
    specialty?: string;
    specialties?: string;
    subspecialty?: string;
    subject?: string;
    taxonomyNodeId?: string;
    difficulty?: string;
    board?: string;
    exam?: string;
    year?: string;
    status?: string;
    origin?: string;
  }) => `/api/admin/questions/summary-by-specialty/export${toQuery(params)}`,

  updateAdminSpecialtyGoals: (payload: {
    defaultGoal?: number;
    specialtyId?: string;
    goal?: number | null;
  }) =>
    request<{ defaultGoal: number; overrides: Record<string, number> }>(
      '/api/admin/questions/specialty-goals',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
};
