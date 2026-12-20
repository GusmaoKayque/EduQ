import type { TaxonomyBreadcrumbItem } from '../shared/taxonomy';

export type UserRole = 'admin' | 'editor' | 'moderador' | 'aluno';
export type UserStatus = 'active' | 'suspended';

export type ScreenId =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'change-password'
  | 'consent-required'
  | 'terms'
  | 'privacy'
  | 'goals'
  | 'home'
  | 'bank'
  | 'question'
  | 'explanation'
  | 'exam-builder'
  | 'exam-active'
  | 'exam-result'
  | 'performance'
  | 'errors'
  | 'favorites'
  | 'profile'
  | 'settings'
  | 'admin';

export type Specialty = string;

export type Difficulty = 'Fácil' | 'Média' | 'Difícil';

export type ExamBoard = string;

export type OptionLetter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface QuestionOption {
  letter: OptionLetter;
  text: string;
  wrongReason?: string;
}

export interface Question {
  id: string;
  code: string;
  specialtyId?: string;
  specialty: Specialty;
  subspecialtyId?: string | null;
  subjectId?: string | null;
  taxonomyNodeId?: string | null;
  breadcrumb?: TaxonomyBreadcrumbItem[];
  topic: string;
  difficulty: Difficulty | null;
  board: ExamBoard | null;
  year: number | null;
  stem: string;
  image?: string;
  imageAlt?: string;
  imageCaption?: string;
  options: QuestionOption[];
  correctLetter: OptionLetter;
  communityAccuracy: number | null;
  explanation: string;
  alternativeExplanations?: Record<string, string>;
  status?: 'active' | 'draft' | 'inactive' | 'review' | 'archived';
  origin?: string;
  exams?: string[];
  metadata?: Record<string, unknown>;
}

export interface QuestionSummary {
  total: number;
  unclassifiedExamCount: number;
  exams: Array<{ slug: string; name: string; count: number }>;
  specialties: Array<{
    specialtyId: string;
    specialtyName: string;
    count: number;
    subspecialties: Array<{ id: string; count: number }>;
    subjects: Array<{ id: string; count: number }>;
  }>;
  boards: Array<{ board: string; count: number }>;
  years: Array<{ year: number; count: number }>;
  difficulties: Array<{ difficulty: string; count: number }>;
}

export interface StudentPerformanceData {
  totalAnswered: number;
  totalCorrect: number;
  accuracyPct: number;
  avgTimeSeconds: number;
  weeklyEvolution: {
    '7d': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
    '30d': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
    'all': { labels: string[]; values: number[]; solved: number; accuracy: string; avgTime: string; delta: string };
  };
  bySpecialty: Array<{
    specialty: string;
    total: number;
    correct: number;
    accuracyPct: number;
  }>;
  heatmap21d: number[];
  weakestTopic: {
    topic: string;
    specialty: string;
    accuracyPct: number;
    questionIds: string[];
  } | null;
}

export interface UserAnswerRecord {
  questionId: string;
  selectedLetter: OptionLetter;
  isCorrect: boolean;
  answeredAt: number;
  timeSpentSeconds: number;
}

export interface NoteItem {
  id: string;
  questionId: string;
  title: string;
  content: string;
  updatedAt: number;
}

export type ThemeMode = 'dark' | 'light' | 'auto';
export type CorrectionMode = 'immediate' | 'end';
export type ExamType = 'misto' | 'especialidade' | 'banca' | 'personalizado';

export interface ExamConfig {
  type: ExamType;
  specialty?: Specialty;
  specialties?: Specialty[];
  taxonomyNodeId?: string;
  board?: ExamBoard;
  boards?: ExamBoard[];
  exams?: string[];
  includeGeneral?: boolean;
  year?: number;
  count: number;
  timed: boolean;
  correctionMode: CorrectionMode;
}

export interface ActiveExamState {
  id: string;
  config: ExamConfig;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, OptionLetter>;
  flagged: string[];
  remainingSeconds: number;
  elapsedSeconds: number;
  startedAt: number;
}

export interface ExamResultSummary {
  id: string;
  config: ExamConfig;
  questionIds: string[];
  answers: Record<string, OptionLetter>;
  elapsedSeconds: number;
  finishedAt: number;
}

export interface UserProfile {
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  mustChangePassword?: boolean;
  termsAcceptedVersion?: string | null;
  termsAcceptedAt?: string | null;
  needsTermsAcceptance?: boolean;
  marketingConsent?: boolean;
  marketingConsentUpdatedAt?: string | null;
  status?: UserStatus;
  plan: string;
  targetExam: string;
  examDate: string;
  daysUntilExam: number;
  streak: number;
  dailyGoal: number;
  dailySolvedBase: number;
  reminderEnabled: boolean;
  reminderTime: string;
  showTimer: boolean;
  fontSize: number;
  theme: ThemeMode;
  defaultCorrectionMode: CorrectionMode;
  removeErrorOnCorrect: boolean;
  selectedSpecialties: Specialty[];
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  time: string;
  read: boolean;
}
