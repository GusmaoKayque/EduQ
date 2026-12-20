import React, { useState } from 'react';
import { ASSETS } from '../data/questions';
import { Icon } from '../components/Icon';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const STEPS = [
  {
    image: ASSETS.onboardingQuestions,
    alt: 'Banco de questões organizado por especialidade',
    title: 'Milhares de questões médicas',
    description:
      'Questões para médicos que querem se qualificar, organizadas por especialidade, prova, banca e ano.',
  },
  {
    image: ASSETS.onboardingExplanations,
    alt: 'Gabarito comentado em cada alternativa',
    title: 'Gabarito comentado em cada alternativa',
    description:
      'Entenda o raciocínio clínico da resposta correta e por que as outras alternativas estão erradas.',
  },
  {
    image: ASSETS.onboardingAnalytics,
    alt: 'Acompanhe sua evolução nas provas médicas',
    title: 'Acompanhe sua evolução',
    description:
      'Visualize estatísticas por área, identifique pontos fracos e revise seus erros com precisão.',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  const handleNext = () => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface flex items-center justify-center p-0 sm:p-6">
      <div className="min-h-screen sm:min-h-[680px] w-full max-w-[430px] bg-surface sm:bg-surface-container/40 sm:border sm:border-outline-variant sm:rounded-3xl flex flex-col justify-between px-5 py-6 sm:p-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Etapas do onboarding">
            {STEPS.map((item, idx) => {
              const active = idx === step;
              return (
                <button
                  key={item.title}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Ir para etapa ${idx + 1}`}
                  onClick={() => setStep(idx)}
                  className={`h-2 rounded-full transition-all duration-200 ${
                    active
                      ? 'w-8 bg-gradient-to-r from-primary-light to-primary'
                      : 'w-2 bg-surface-container-highest hover:bg-outline'
                  }`}
                />
              );
            })}
          </div>
          <button
            type="button"
            onClick={onComplete}
            className="min-h-[44px] px-3 rounded-xl text-on-surface-variant hover:text-on-surface text-[14px] font-semibold inline-flex items-center justify-center transition-colors"
          >
            Pular
          </button>
        </header>

        <main
          key={step}
          className="flex-1 flex flex-col items-center justify-center gap-7 py-6 animate-eduq-fade-in"
        >
          <div className="w-64 h-64 rounded-3xl bg-surface-container border border-outline-variant p-3 flex items-center justify-center overflow-hidden shadow-xl shadow-black/20">
            <img
              src={current.image}
              alt={current.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-2xl"
            />
          </div>
          <div className="flex flex-col gap-2.5 text-center px-2">
            <h1 className="font-headline text-[24px] leading-[32px] font-bold text-on-surface text-balance">
              {current.title}
            </h1>
            <p className="text-[16px] leading-[26px] text-on-surface-variant text-pretty">
              {current.description}
            </p>
          </div>
        </main>

        <footer className="flex flex-col gap-3">
          <button
            type="button"
            onClick={handleNext}
            className="min-h-[52px] w-full px-6 rounded-2xl bg-primary border border-primary-light/40 text-on-primary inline-flex items-center justify-center gap-2 shadow-lg shadow-primary/25 hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <span className="text-[14px] font-semibold">
              {step === STEPS.length - 1 ? 'Começar agora' : 'Próximo'}
            </span>
            <Icon name="arrow_forward" size={20} />
          </button>
        </footer>
      </div>
    </div>
  );
};
