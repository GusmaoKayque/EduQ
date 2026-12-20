export interface SpecialtyVisual {
  icon: string;
  colorClass: string;
}

const VISUAL_MAP: Record<string, SpecialtyVisual> = {
  Cardiologia: { icon: 'favorite', colorClass: 'text-error' },
  Pediatria: { icon: 'child_care', colorClass: 'text-warning' },
  'Cirurgia Geral': { icon: 'surgical', colorClass: 'text-primary-light' },
  'Ginecologia e Obstetrícia': { icon: 'pregnant_woman', colorClass: 'text-secondary' },
  'Clínica Médica': { icon: 'stethoscope', colorClass: 'text-success' },
  'Medicina Preventiva': { icon: 'health_and_safety', colorClass: 'text-primary-light' },
  Endocrinologia: { icon: 'biotech', colorClass: 'text-warning' },
  Pneumologia: { icon: 'pulmonology', colorClass: 'text-primary-light' },
  'Medicina de Emergência': { icon: 'emergency', colorClass: 'text-error' },
  Infectologia: { icon: 'coronavirus', colorClass: 'text-success' },
  Anatomia: { icon: 'skeleton', colorClass: 'text-on-surface-variant' },
  'Medicina de Família e Comunidade': { icon: 'family_restroom', colorClass: 'text-success' },
  Neurologia: { icon: 'neurology', colorClass: 'text-primary-light' },
  Psiquiatria: { icon: 'psychology', colorClass: 'text-secondary' },
  Nefrologia: { icon: 'water_drop', colorClass: 'text-primary-light' },
  Gastroenterologia: { icon: 'gastroenterology', colorClass: 'text-warning' },
};

export function getSpecialtyVisual(specialtyName: string): SpecialtyVisual {
  return VISUAL_MAP[specialtyName] || { icon: 'medical_services', colorClass: 'text-primary-light' };
}
