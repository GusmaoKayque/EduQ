import React, { useEffect } from 'react';
import { EduQLogo } from '../components/EduQLogo';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onFinish();
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <main
      onClick={onFinish}
      className="min-h-screen w-full bg-surface flex flex-col items-center justify-between px-6 py-10 relative overflow-hidden cursor-pointer"
    >
      <div
        className="w-80 h-80 rounded-full bg-primary/20 blur-3xl absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />

      <div className="h-10" aria-hidden="true" />

      <div className="flex flex-col items-center gap-4 relative z-10 animate-eduq-fade-in">
        <EduQLogo size="lg" />
        <p className="text-[15px] text-on-surface-variant text-center max-w-[280px] leading-relaxed">
          Questões para médicos que querem se qualificar
        </p>
      </div>

      <div className="w-full max-w-[240px] flex flex-col items-center gap-3 relative z-10">
        <div
          className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden"
          role="progressbar"
          aria-label="Carregando plataforma"
        >
          <div className="h-full bg-gradient-to-r from-primary-light to-primary rounded-full animate-eduq-progress" />
        </div>
        <span className="text-[12px] font-semibold text-on-surface-variant">
          Carregando banco de questões...
        </span>
      </div>
    </main>
  );
};
