export const TARGET_EXAM_OPTIONS = [
  { value: 'revalida', label: 'Revalida' },
  { value: 'enamed', label: 'ENAMED' },
  { value: 'ainda-nao-sei', label: 'Ainda não sei' },
] as const;

export function formatTargetExamLabel(value: string | null | undefined): string {
  if (!value || !value.trim()) return 'Ainda não sei';
  const norm = value.trim().toLowerCase();
  if (norm === 'revalida') return 'Revalida';
  if (norm === 'enamed') return 'ENAMED';
  if (norm === 'ainda-nao-sei' || norm === 'ainda não sei') return 'Ainda não sei';
  return value.trim();
}

export function formatExamBadge(slug: string, known?: Array<{ slug: string; name: string }>): string {
  const found = known?.find((e) => e.slug === slug);
  if (found) return found.name;
  if (slug === 'revalida') return 'Revalida';
  if (slug === 'enamed') return 'ENAMED';
  return slug;
}
