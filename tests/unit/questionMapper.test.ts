import { describe, expect, it } from 'vitest';
import {
  formatSlugToLabel,
  mapDifficulty,
  mapSpecialtyName,
  normalizeExamsField,
  normalizeRawQuestion,
} from '../../server/utils/questionMapper.js';

describe('questionMapper', () => {
  it('mapeia slugs de especialidades para nomes de exibição', () => {
    expect(mapSpecialtyName('ginecologia-obstetricia')).toBe('Ginecologia e Obstetrícia');
    expect(mapSpecialtyName('clinica-medica')).toBe('Clínica Médica');
    expect(mapSpecialtyName('medicina-preventiva-social')).toBe('Medicina Preventiva');
    expect(mapSpecialtyName('cardiologia')).toBe('Cardiologia');
    expect(mapSpecialtyName(null)).toBe('Clínica Médica');
    expect(formatSlugToLabel('insuficiencia-cardiaca')).toBe('Insuficiência Cardíaca');
  });

  it('mapeia dificuldade corretamente e preserva null', () => {
    expect(mapDifficulty('facil')).toBe('Fácil');
    expect(mapDifficulty('Fácil')).toBe('Fácil');
    expect(mapDifficulty('media')).toBe('Média');
    expect(mapDifficulty('dificil')).toBe('Difícil');
    expect(mapDifficulty(null)).toBeNull();
    expect(mapDifficulty(undefined)).toBeNull();
  });

  it('ignora provas desconhecidas com aviso e mantém válidas', () => {
    const validSlugs = new Set(['revalida', 'enamed']);
    const { exams, unknownSlugs } = normalizeExamsField(['revalida', 'DESCONHECIDA', 'enamed'], validSlugs);
    expect(exams).toEqual(['revalida', 'enamed']);
    expect(unknownSlugs).toEqual(['desconhecida']);

    const normalized = normalizeRawQuestion(
      {
        id: 'q-test-1',
        specialty_id: 'cardiologia',
        difficulty: null,
        source: null,
        year: null,
        enunciado: 'Paciente com dor torácica aguda na emergência.',
        options: [
          { id: 'a', text: 'Conduta A' },
          { id: 'b', text: 'Conduta B' },
          { id: 'c', text: 'Conduta C' },
          { id: 'd', text: 'Conduta D' },
        ],
        correct_option_id: 'a',
        exams: ['revalida', 'prova_inexistente'],
      },
      1,
      validSlugs
    );

    expect(normalized.ok).toBe(true);
    if (normalized.ok) {
      expect(normalized.value.difficulty).toBeNull();
      expect(normalized.value.board).toBeNull();
      expect(normalized.value.year).toBeNull();
      expect(normalized.value.exams).toEqual(['revalida']);
      expect(normalized.warnings.some((w) => w.includes('prova_inexistente'))).toBe(true);
    }
  });
});
