export type TaxonomyLevel = 'area' | 'specialty' | 'subspecialty' | 'subject';

export interface TaxonomyNodeRecord {
  id: string;
  parentId: string | null;
  level: TaxonomyLevel;
  slug: string;
  displayName: string;
  sortOrder: number;
  active: boolean;
  mergedIntoId: string | null;
  aliases: string[];
}

export interface TaxonomyBreadcrumbItem {
  id: string;
  level: TaxonomyLevel;
  displayName: string;
  slug: string;
}

export interface TaxonomyGapConfig {
  minQuestionsPerTopic: number;
  difficultyTargets: {
    facil: number;
    media: number;
    dificil: number;
  };
}

export interface TaxonomyNodeAdminStats {
  byDifficulty: {
    facil: number;
    media: number;
    dificil: number;
    semInfo: number;
  };
  completeAltExplanationsCount: number;
  completeAltExplanationsPct: number;
  byOrigin: {
    ia: number;
    importada: number;
    manual: number;
    other: number;
  };
  byExam: {
    revalida: number;
    enamed: number;
    geral: number;
  };
  gap: {
    status: 'red' | 'yellow' | 'green';
    target: number;
    missing: number;
    missingDifficulties: string[];
  };
}

export interface TaxonomyTreeNode {
  id: string;
  parentId: string | null;
  level: TaxonomyLevel;
  slug: string;
  displayName: string;
  sortOrder: number;
  active: boolean;
  mergedIntoId: string | null;
  aliases: string[];
  isUnclassified: boolean;
  total: number;
  directCount: number;
  solved?: number;
  correct?: number;
  accuracyPct?: number;
  adminStats?: TaxonomyNodeAdminStats;
  children: TaxonomyTreeNode[];
}

export interface TaxonomyDuplicateSuggestion {
  level: TaxonomyLevel;
  source: TaxonomyNodeRecord;
  target: TaxonomyNodeRecord;
  similarity: number;
  sourceQuestionCount: number;
  targetQuestionCount: number;
}

export interface TaxonomyGapItem {
  nodeId: string;
  level: TaxonomyLevel;
  displayName: string;
  fullPath: string;
  total: number;
  target: number;
  missing: number;
  status: 'red' | 'yellow' | 'green';
  missingDifficulties: string[];
  byDifficulty: {
    facil: number;
    media: number;
    dificil: number;
    semInfo: number;
  };
  specialtyId: string | null;
  subspecialtyId: string | null;
  subjectId: string | null;
}

export const INITIAL_AREAS: Array<{ id: string; slug: string; displayName: string; sortOrder: number }> = [
  { id: 'area-clinica-medica', slug: 'clinica-medica', displayName: 'Clínica Médica', sortOrder: 1 },
  { id: 'area-cirurgia', slug: 'cirurgia', displayName: 'Cirurgia', sortOrder: 2 },
  { id: 'area-pediatria', slug: 'pediatria', displayName: 'Pediatria', sortOrder: 3 },
  { id: 'area-ginecologia-obstetricia', slug: 'ginecologia-obstetricia', displayName: 'Ginecologia e Obstetrícia', sortOrder: 4 },
  { id: 'area-medicina-preventiva', slug: 'medicina-preventiva-saude-coletiva', displayName: 'Medicina Preventiva e Saúde Coletiva', sortOrder: 5 },
  { id: 'area-sem-area', slug: 'sem-area', displayName: 'Sem área', sortOrder: 99 },
];

export const DEFAULT_GAP_CONFIG: TaxonomyGapConfig = {
  minQuestionsPerTopic: 10,
  difficultyTargets: {
    facil: 30,
    media: 50,
    dificil: 20,
  },
};

export const DEFAULT_SPECIALTY_GOAL = 100;

export interface SpecialtySummaryRow {
  specialtyId: string;
  specialtyName: string;
  areaId: string;
  areaName: string;
  areaSortOrder: number;
  total: number;
  active: number;
  draft: number;
  review: number;
  inactive: number;
  archived: number;
  flagged: number;
  byDifficulty: {
    facil: number;
    media: number;
    dificil: number;
    semInfo: number;
  };
  completeAltExplanationsCount: number;
  completeAltExplanationsPct: number;
  byExam: {
    revalida: number;
    enamed: number;
    geral: number;
  };
  byOrigin: {
    ia: number;
    importada: number;
    manual: number;
    other: number;
  };
  goal: number;
  missing: number;
  progressPct: number;
  goalStatus: 'red' | 'yellow' | 'green';
}

export interface SpecialtySummaryAreaGroup {
  areaId: string;
  areaName: string;
  areaSortOrder: number;
  subtotal: number;
  goalSubtotal: number;
  missingSubtotal: number;
  specialties: SpecialtySummaryRow[];
}

export interface SpecialtySummaryTotals {
  total: number;
  active: number;
  draft: number;
  review: number;
  inactive: number;
  archived: number;
  flagged: number;
  byDifficulty: {
    facil: number;
    media: number;
    dificil: number;
    semInfo: number;
  };
  completeAltExplanationsCount: number;
  completeAltExplanationsPct: number;
  byExam: {
    revalida: number;
    enamed: number;
    geral: number;
  };
  byOrigin: {
    ia: number;
    importada: number;
    manual: number;
    other: number;
  };
  goalTotal: number;
  missingTotal: number;
}

export interface SpecialtySummaryResponse {
  defaultGoal: number;
  overrides: Record<string, number>;
  hasTaxonomy: boolean;
  totals: SpecialtySummaryTotals;
  areas: SpecialtySummaryAreaGroup[];
  items: SpecialtySummaryRow[];
}
