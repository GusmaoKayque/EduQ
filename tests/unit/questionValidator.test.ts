import { describe, expect, it } from 'vitest';
import { validateQuestionPayload } from '../../server/utils/questionMapper.js';

describe('validateQuestionPayload', () => {
  it('aceita questão válida com 4 ou 5 alternativas sem repetição', () => {
    const res4 = validateQuestionPayload({
      stem: 'Enunciado clínico completo da questão.',
      options: [
        { id: 'a', text: 'Primeira opção' },
        { id: 'b', text: 'Segunda opção' },
        { id: 'c', text: 'Terceira opção' },
        { id: 'd', text: 'Quarta opção' },
      ],
      correctOptionId: 'c',
    });
    expect(res4.ok).toBe(true);

    const res5 = validateQuestionPayload({
      stem: 'Enunciado clínico completo com cinco opções.',
      options: [
        { id: 'a', text: 'Opção 1' },
        { id: 'b', text: 'Opção 2' },
        { id: 'c', text: 'Opção 3' },
        { id: 'd', text: 'Opção 4' },
        { id: 'e', text: 'Opção 5' },
      ],
      correctOptionId: 'e',
    });
    expect(res5.ok).toBe(true);
  });

  it('rejeita menos de 4 ou mais de 5 alternativas', () => {
    const res3 = validateQuestionPayload({
      stem: 'Enunciado válido.',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
      correctOptionId: 'a',
    });
    expect(res3.ok).toBe(false);

    const res6 = validateQuestionPayload({
      stem: 'Enunciado válido.',
      options: [
        { id: 'a', text: '1' },
        { id: 'b', text: '2' },
        { id: 'c', text: '3' },
        { id: 'd', text: '4' },
        { id: 'e', text: '5' },
        { id: 'f', text: '6' },
      ],
      correctOptionId: 'a',
    });
    expect(res6.ok).toBe(false);
  });

  it('rejeita gabarito fora das opções e alternativas repetidas', () => {
    const badCorrect = validateQuestionPayload({
      stem: 'Enunciado válido.',
      options: [
        { id: 'a', text: 'Opção A' },
        { id: 'b', text: 'Opção B' },
        { id: 'c', text: 'Opção C' },
        { id: 'd', text: 'Opção D' },
      ],
      correctOptionId: 'e',
    });
    expect(badCorrect.ok).toBe(false);

    const dupText = validateQuestionPayload({
      stem: 'Enunciado válido.',
      options: [
        { id: 'a', text: 'Conduta expectante' },
        { id: 'b', text: 'conduta expectante' },
        { id: 'c', text: 'Cirurgia imediata' },
        { id: 'd', text: 'Antibiótico oral' },
      ],
      correctOptionId: 'a',
    });
    expect(dupText.ok).toBe(false);
  });
});
