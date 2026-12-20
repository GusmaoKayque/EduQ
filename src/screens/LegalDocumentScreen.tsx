import React, { useEffect, useState } from 'react';
import {
  DEFAULT_LEGAL_CONTACT_EMAIL,
  DEFAULT_LEGAL_CONTROLLER_NAME,
  DEFAULT_LEGAL_DOCUMENTS_VERSION,
  DEFAULT_LEGAL_HOSTING_PROVIDERS,
  DEFAULT_LEGAL_RETENTION_PERIOD,
  type LegalConfig,
} from '../../shared/legal';
import { EduQLogo } from '../components/EduQLogo';
import { Icon } from '../components/Icon';
import { api } from '../services/api';

interface LegalDocumentScreenProps {
  docType: 'terms' | 'privacy';
  onSwitchDoc: (docType: 'terms' | 'privacy') => void;
  onBack: () => void;
}

const DEFAULT_CONFIG: LegalConfig = {
  version: DEFAULT_LEGAL_DOCUMENTS_VERSION,
  contactEmail: DEFAULT_LEGAL_CONTACT_EMAIL,
  controllerName: DEFAULT_LEGAL_CONTROLLER_NAME,
  hostingProviders: DEFAULT_LEGAL_HOSTING_PROVIDERS,
  retentionPeriod: DEFAULT_LEGAL_RETENTION_PERIOD,
};

export const LegalDocumentScreen: React.FC<LegalDocumentScreenProps> = ({
  docType,
  onSwitchDoc,
  onBack,
}) => {
  const [config, setConfig] = useState<LegalConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    let active = true;
    api
      .getLegalConfig()
      .then((res) => {
        if (active) setConfig(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isTerms = docType === 'terms';

  return (
    <main className="min-h-screen w-full bg-surface text-on-surface px-4 py-6 sm:p-8 flex justify-center">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-4 rounded-2xl bg-surface-container border border-outline-variant text-on-surface text-[13px] font-semibold inline-flex items-center gap-2 hover:bg-surface-container-high transition-colors"
          >
            <Icon name="arrow_back" size={18} />
            <span>Voltar</span>
          </button>

          <EduQLogo size="sm" />

          <div
            role="tablist"
            aria-label="Documentos legais"
            className="inline-grid grid-cols-2 p-1 rounded-2xl bg-surface-container border border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isTerms}
              onClick={() => onSwitchDoc('terms')}
              className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold transition-all ${
                isTerms
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Termos de Uso
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isTerms}
              onClick={() => onSwitchDoc('privacy')}
              className={`min-h-[36px] px-3.5 rounded-xl text-[12px] font-semibold transition-all ${
                !isTerms
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Política de Privacidade
            </button>
          </div>
        </header>

        <div
          role="note"
          className="px-4 py-3.5 rounded-2xl bg-warning-container border border-warning/40 text-on-warning-container text-[13px] flex items-start gap-2.5"
        >
          <Icon name="info" size={18} className="text-warning shrink-0 mt-0.5" />
          <div>
            <strong>Modelo de referência:</strong> este texto é um modelo inicial em conformidade com a LGPD e{' '}
            <strong>precisa de revisão jurídica especializada antes da publicação definitiva</strong>. Preencha todos os
            campos marcados com <strong>[PREENCHER]</strong>.
          </div>
        </div>

        <article className="bg-surface-container border border-outline-variant rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
            <span className="text-[12px] font-semibold text-primary-light">
              Versão vigente: {config.version}
            </span>
            <h1 className="font-headline text-[24px] sm:text-[28px] font-bold text-on-surface">
              {isTerms ? 'Termos de Uso — EduQ' : 'Política de Privacidade — EduQ'}
            </h1>
            <p className="text-[13px] text-on-surface-variant">
              Controladora: <span className="font-semibold text-on-surface">{config.controllerName}</span>
            </p>
          </div>

          {isTerms ? (
            <div className="flex flex-col gap-5 text-[14px] leading-relaxed text-on-surface-variant">
              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">1. Objeto e aceitação</h2>
                <p>
                  Estes Termos de Uso regulam o acesso e a utilização da plataforma EduQ para estudo de questões médicas,
                  simulados e acompanhamento de desempenho. Ao criar uma conta ou acessar a plataforma, você declara ter
                  lido e aceito integralmente estes Termos e a Política de Privacidade.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">2. Cadastro e segurança da conta</h2>
                <p>
                  Para utilizar o EduQ, o usuário informa nome completo, e-mail, senha e preferências de prova-alvo. A
                  conta é pessoal e intransferível, sendo responsabilidade do titular manter suas credenciais em sigilo e
                  encerrar a sessão em dispositivos compartilhados.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">3. Uso adequado da plataforma</h2>
                <p>
                  O conteúdo educacional, questões comentadas e estatísticas destinam-se exclusivamente ao estudo
                  individual do usuário cadastrado. É vedada a extração automatizada, redistribuição comercial ou
                  tentativa de violação de controles de acesso do sistema.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">4. Privacidade, dados e comunicados</h2>
                <p>
                  O tratamento dos seus dados pessoais segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD),
                  conforme detalhado na Política de Privacidade. O recebimento de novidades e comunicados por e-mail ou
                  notificações depende de consentimento opcional separado, revogável a qualquer momento em Configurações &gt;
                  Privacidade.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">5. Atualizações e contato</h2>
                <p>
                  Alterações relevantes nestes Termos gerarão uma nova versão e poderão exigir novo aceite no próximo
                  acesso. Dúvidas ou solicitações podem ser enviadas para{' '}
                  <span className="font-semibold text-on-surface">{config.contactEmail}</span>.
                </p>
              </section>
            </div>
          ) : (
            <div className="flex flex-col gap-5 text-[14px] leading-relaxed text-on-surface-variant">
              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">1. Dados pessoais coletados</h2>
                <ul className="list-disc pl-5 flex flex-col gap-1.5">
                  <li>
                    <strong className="text-on-surface">Dados cadastrais:</strong> nome completo, endereço de e-mail,
                    prova-alvo e data prevista da prova (opcional).
                  </li>
                  <li>
                    <strong className="text-on-surface">Dados de estudo e desempenho:</strong> respostas às questões,
                    tempo por questão, acertos, erros, simulados realizados, favoritas, marcações, anotações e metas.
                  </li>
                  <li>
                    <strong className="text-on-surface">Dados de uso, segurança e registros de erro:</strong> logs de
                    falhas técnicas, sessão autenticada por cookie HttpOnly, user agent e hash irreversível do endereço IP
                    para prova de consentimento.
                  </li>
                </ul>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">2. Finalidade do tratamento</h2>
                <p>
                  Utilizamos seus dados para autenticar sua conta, personalizar recomendações e metas de estudo, calcular
                  estatísticas de desempenho, manter seu caderno de erros e anotações sincronizados, garantir a segurança
                  da aplicação e diagnosticar erros do sistema. O envio de novidades e comunicados ocorre apenas se você
                  marcar o consentimento opcional específico.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">3. Bases legais (LGPD)</h2>
                <p>
                  O tratamento fundamenta-se na <strong className="text-on-surface">execução de contrato</strong> ou de
                  procedimentos preliminares relacionados ao serviço educacional (art. 7º, V da LGPD), no{' '}
                  <strong className="text-on-surface">consentimento do titular</strong> para o aceite dos documentos e
                  eventual envio de comunicados opcionais (art. 7º, I), e no cumprimento de obrigação legal/segurança do
                  sistema quando aplicável.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">4. Compartilhamento com terceiros</h2>
                <p>
                  Não vendemos nem compartilhamos seus dados pessoais com terceiros para fins publicitários. O
                  armazenamento e a entrega do serviço utilizam apenas infraestrutura de hospedagem e provedores técnicos
                  estritamente necessários à operação: <span className="font-semibold text-on-surface">{config.hostingProviders}</span>.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">5. Tempo de retenção</h2>
                <p>
                  Os dados permanecem armazenados enquanto sua conta estiver ativa. Ao solicitar a exclusão da conta em
                  Configurações &gt; Privacidade, seus dados pessoais (perfil, respostas, anotações, favoritas e sessões)
                  são apagados ou anonimizados imediatamente. Prazo adicional aplicável apenas quando exigido por lei:{' '}
                  <span className="font-semibold text-on-surface">{config.retentionPeriod}</span>.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">6. Direitos do titular (art. 18 da LGPD)</h2>
                <p>
                  Você pode exercer a qualquer momento seus direitos de{' '}
                  <strong className="text-on-surface">
                    acesso, correção, exclusão, portabilidade e revogação do consentimento
                  </strong>
                  . Diretamente em Configurações &gt; Privacidade é possível baixar uma cópia completa dos seus dados em
                  JSON, alterar ou revogar o consentimento de comunicados e excluir sua conta.
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h2 className="text-[16px] font-bold text-on-surface">7. Contato do Encarregado (DPO) e suporte</h2>
                <p>
                  Para dúvidas sobre privacidade ou solicitações referentes à LGPD, entre em contato pelo e-mail:{' '}
                  <span className="font-semibold text-on-surface">{config.contactEmail}</span>.
                </p>
              </section>
            </div>
          )}
        </article>
      </div>
    </main>
  );
};
