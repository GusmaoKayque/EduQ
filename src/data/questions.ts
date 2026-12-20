import { Question, Specialty, ExamBoard, NoteItem, AppNotification } from '../types';

export const ASSETS = {
  onboardingQuestions: '/src/assets/images/onboarding_questions_1797711105983.jpg',
  onboardingExplanations: '/src/assets/images/onboarding_explanations_1797711105244.jpg',
  onboardingAnalytics: '/src/assets/images/onboarding_analytics_1797711106458.jpg',
  ecgExam: '/src/assets/images/ecg_question_exam_1797711106914.jpg',
  avatarDoctor: '/src/assets/images/avatar_doctor_1797711106495.jpg',
};

export const SPECIALTIES: Specialty[] = [
  'Clínica Médica',
  'Pediatria',
  'Cirurgia Geral',
  'Ginecologia e Obstetrícia',
  'Medicina Preventiva',
  'Cardiologia',
];

export const BOARDS: ExamBoard[] = ['INEP Revalida', 'ENARE Residência', 'FGV', 'SUS-SP', 'USP'];

export const INITIAL_QUESTIONS: Question[] = [
  {
    id: 'q-iamcsst-2024',
    code: 'Q. 7',
    specialty: 'Cardiologia',
    topic: 'Síndrome Coronariana Aguda',
    difficulty: 'Média',
    board: 'INEP Revalida',
    year: 2024,
    stem: 'Homem de 58 anos, hipertenso e tabagista, procura o pronto-socorro por dor torácica retroesternal em aperto há 90 minutos, com irradiação para o membro superior esquerdo e sudorese fria. Ao exame: PA 140x90 mmHg, FC 96 bpm, SpO2 95% em ar ambiente. O ECG de admissão é mostrado abaixo. Qual é a conduta imediata mais indicada?',
    image: ASSETS.ecgExam,
    imageAlt: 'Eletrocardiograma de 12 derivações mostrando supradesnivelamento do segmento ST em V2 a V4',
    imageCaption: 'ECG de 12 derivações — Supra de ST de V2 a V4',
    communityAccuracy: 74,
    correctLetter: 'B',
    explanation:
      'O paciente apresenta síndrome coronariana aguda com supradesnivelamento do segmento ST (IAMCSST) em parede anterior. A terapia de reperfusão imediata — preferencialmente angioplastia primária em até 90 minutos (ou 120 min em transferência) — associada à dupla antiagregação plaquetária (AAS + inibidor P2Y12) e anticoagulação reduz significativamente a mortalidade.',
    options: [
      {
        letter: 'A',
        text: 'Alta hospitalar com analgesia oral e retorno ambulatorial em 48 horas.',
        wrongReason:
          'Alta hospitalar diante de dor anginosa típica e supra de ST coloca o paciente em risco iminente de arritmia fatal e choque cardiogênico.',
      },
      {
        letter: 'B',
        text: 'AAS, clopidogrel, anticoagulação e angioplastia primária imediata (ou fibrinólise se indisponível).',
      },
      {
        letter: 'C',
        text: 'Solicitar teste ergométrico em esteira antes de definir a conduta invasiva.',
        wrongReason:
          'O teste ergométrico é contraindicado na fase aguda do infarto por risco de ruptura miocárdica e morte súbita.',
      },
      {
        letter: 'D',
        text: 'Iniciar betabloqueador venoso em dose plena e aguardar curva de troponina em 6 horas.',
        wrongReason:
          'Com supra de ST diagnóstico, não se deve aguardar curva de troponina para iniciar a reperfusão.',
      },
      {
        letter: 'E',
        text: 'Administrar nitroprussiato de sódio em bomba de infusão contínua como monoterapia.',
        wrongReason:
          'Nitroprussiato não substitui a reperfusão coronariana e pode causar hipotensão e roubo de fluxo coronariano.',
      },
    ],
  },
  {
    id: 'q-puericultura-2023',
    code: 'Q. 8',
    specialty: 'Pediatria',
    topic: 'Aleitamento e Puericultura',
    difficulty: 'Fácil',
    board: 'ENARE Residência',
    year: 2023,
    stem: 'Lactente de 8 meses é trazido à UBS para consulta de puericultura. Mãe relata aleitamento materno exclusivo até os 6 meses e introdução alimentar adequada, sem queixas clínicas. Exame físico normal e curva de crescimento em Z-score 0. Segundo o Ministério da Saúde, qual suplementação profilática é indicada para este lactente a termo e com peso adequado ao nascer?',
    communityAccuracy: 86,
    correctLetter: 'C',
    explanation:
      'Segundo a Sociedade Brasileira de Pediatria e o Programa Nacional de Suplementação de Ferro, lactentes nascidos a termo com peso adequado devem receber suplementação profilática de ferro (1 mg/kg/dia) a partir dos 3 ou 6 meses (conforme fator de risco) até os 24 meses, além de vitamina D (400 UI/dia no 1º ano e 600 UI/dia no 2º ano).',
    options: [
      {
        letter: 'A',
        text: 'Suspender vitamina D aos 6 meses e iniciar apenas vitamina C.',
        wrongReason:
          'A vitamina D deve ser mantida durante todo o primeiro ano (400 UI/dia) e segundo ano (600 UI/dia).',
      },
      {
        letter: 'B',
        text: 'Nenhuma suplementação, pois a introdução alimentar dispensa micronutrientes.',
        wrongReason:
          'Mesmo com alimentação complementar adequada, a alta demanda de ferro nesta faixa etária exige profilaxia.',
      },
      {
        letter: 'C',
        text: 'Manter vitamina D (400 UI/dia) e garantir suplementação profilática de ferro (1 mg/kg/dia).',
      },
      {
        letter: 'D',
        text: 'Iniciar ferro terapêutico na dose de 5 mg/kg/dia até os 5 anos de idade.',
        wrongReason:
          'A dose de 3–5 mg/kg/dia é reservada para tratamento de anemia ferropriva confirmada, não profilaxia.',
      },
      {
        letter: 'E',
        text: 'Prescrever megadose mensal de vitamina B12 e ácido fólico oral.',
        wrongReason:
          'Não há indicação rotineira de suplementação de B12 ou ácido fólico em lactentes saudáveis com dieta variada.',
      },
    ],
  },
  {
    id: 'q-preeclampsia-2023',
    code: 'Q. 12',
    specialty: 'Ginecologia e Obstetrícia',
    topic: 'Pré-natal de Alto Risco',
    difficulty: 'Difícil',
    board: 'FGV',
    year: 2023,
    stem: 'Gestante primigesta, 34 semanas, apresenta pressão arterial de 160x110 mmHg em duas aferições associada a escotomas cintilantes e dor em hipocôndrio direito. FCF 142 bpm, dinâmica uterina ausente. Qual é a conduta imediata prioritária para prevenção de convulsões eclâmpticas?',
    communityAccuracy: 52,
    correctLetter: 'A',
    explanation:
      'Trata-se de pré-eclâmpsia com sinais de gravidade (PA ≥ 160/110 mmHg + sintomas de iminência de eclâmpsia: escotomas e epigastralgia/dor em hipocôndrio direito). A conduta imediata inclui sulfato de magnésio (esquema de Zuspan: ataque 4 g EV + manutenção 1–2 g/h) para neuroproteção e prevenção de convulsões, além de anti-hipertensivo EV (hidralazina ou nifedipino VO) para controle pressórico.',
    options: [
      {
        letter: 'A',
        text: 'Sulfato de magnésio endovenoso (esquema de Zuspan) e controle anti-hipertensivo imediato.',
      },
      {
        letter: 'B',
        text: 'Prescrever metildopa oral e solicitar retorno ambulatorial em 7 dias.',
        wrongReason:
          'Diante de crise hipertensiva com sintomas neurológicos, a conduta é internação imediata e terapia parenteral.',
      },
      {
        letter: 'C',
        text: 'Administrar diazepam endovenoso em dose de ataque como profilaxia de primeira escolha.',
        wrongReason:
          'O sulfato de magnésio é comprovadamente superior aos benzodiazepínicos na prevenção e tratamento da eclâmpsia.',
      },
      {
        letter: 'D',
        text: 'Realizar cesariana de emergência imediata antes de qualquer estabilização materna.',
        wrongReason:
          'Sempre se estabiliza a gestante (PA + MgSO4) antes da resolução da gestação, salvo sofrimento fetal agudo refratário.',
      },
      {
        letter: 'E',
        text: 'Iniciar diurético de alça (furosemida) e restrição hídrica severa como monoterapia.',
        wrongReason:
          'Diuréticos agravam a hipoperfusão uteroplacentária na pré-eclâmpsia e são reservados apenas ao edema agudo de pulmão.',
      },
    ],
  },
  {
    id: 'q-kawasaki-2023',
    code: 'Q. 14',
    specialty: 'Pediatria',
    topic: 'Infectologia e Reumatologia',
    difficulty: 'Média',
    board: 'INEP Revalida',
    year: 2023,
    stem: 'Menino de 4 anos é levado ao pronto atendimento por febre alta há 5 dias, hiperemia conjuntival bilateral não purulenta, lábios hiperemiados e fissurados, exantema polimorfo e linfonodomegalia cervical unilateral de 2,0 cm. Qual é o tratamento de primeira linha indicado para prevenir complicações cardiovasculares?',
    communityAccuracy: 79,
    correctLetter: 'B',
    explanation:
      'O quadro preenche critérios clássicos para Doença de Kawasaki (febre ≥ 5 dias + ≥ 4 de 5 critérios principais). O tratamento de primeira linha é imunoglobulina humana endovenosa (IGIV 2 g/kg em dose única, idealmente até o 10º dia) associada ao ácido acetilsalicílico (AAS), reduzindo drasticamente a incidência de aneurismas coronarianos.',
    options: [
      {
        letter: 'A',
        text: 'Amoxicilina com clavulanato por 10 dias.',
        wrongReason:
          'Kawasaki é uma vasculite aguda de médios vasos; antibióticos não tratam a doença nem previnem aneurismas.',
      },
      {
        letter: 'B',
        text: 'Imunoglobulina humana endovenosa em dose única associada a ácido acetilsalicílico.',
      },
      {
        letter: 'C',
        text: 'Aciclovir endovenoso e hidratação venosa de manutenção.',
        wrongReason:
          'Não se trata de infecção herpética grave; o antiviral não altera a evolução da vasculite.',
      },
      {
        letter: 'D',
        text: 'Prednisolona oral isolada por 14 dias com redução gradual.',
        wrongReason:
          'Corticoides isolados não substituem a IGIV na terapia inicial da doença de Kawasaki.',
      },
    ],
  },
  {
    id: 'q-trauma-2024',
    code: 'Q. 15',
    specialty: 'Cirurgia Geral',
    topic: 'Trauma Abdominal',
    difficulty: 'Média',
    board: 'SUS-SP',
    year: 2024,
    stem: 'Paciente masculino, 29 anos, vítima de colisão automobilística frontal, chega à sala de trauma com PA 80x50 mmHg, FC 128 bpm, pele fria e sudoreica. FAST evidencia grande quantidade de líquido livre no espaço de Morison e pelve. Não respondeu à infusão inicial de 1.000 mL de cristaloide aquecido. Qual é a conduta imediata?',
    communityAccuracy: 81,
    correctLetter: 'D',
    explanation:
      'Paciente com trauma abdominal fechado, instabilidade hemodinâmica persistente (não respondedor) e FAST positivo tem indicação absoluta de laparotomia exploradora imediata (associada à ativação do protocolo de transfusão maciça).',
    options: [
      {
        letter: 'A',
        text: 'Solicitar tomografia computadorizada de abdome com contraste trifásico.',
        wrongReason:
          'Paciente instável hemodinamicamente não deve ser levado ao tomógrafo (risco de parada cardiorrespiratória fora da sala de emergência).',
      },
      {
        letter: 'B',
        text: 'Realizar lavagem peritoneal diagnóstica para confirmar hemoperitônio.',
        wrongReason:
          'Com FAST já claramente positivo e instabilidade, a LPD apenas atrasa a intervenção cirúrgica.',
      },
      {
        letter: 'C',
        text: 'Manter tratamento não operatório com observação em leito de UTI.',
        wrongReason:
          'Tratamento não operatório exige estabilidade hemodinâmica sustentada.',
      },
      {
        letter: 'D',
        text: 'Indicar laparotomia exploradora imediata com acionamento de transfusão maciça.',
      },
      {
        letter: 'E',
        text: 'Infundir mais 3.000 mL de soro fisiológico antes de reavaliar cirurgia.',
        wrongReason:
          'Ressuscitação volêmica excessiva com cristaloide agrava a tríade letal (coagulopatia, acidose e hipotermia).',
      },
    ],
  },
  {
    id: 'q-dengue-2024',
    code: 'Q. 18',
    specialty: 'Clínica Médica',
    topic: 'Infectologia',
    difficulty: 'Fácil',
    board: 'INEP Revalida',
    year: 2024,
    stem: 'Mulher de 32 anos apresenta febre há 4 dias, mialgia intensa e hoje evoluiu com dor abdominal contínua, vômitos persistentes e lipotimia. Ao exame: PA 100x70 mmHg (deitada), PA 80x50 mmHg (em pé), hematócrito elevou de 39% para 47% e plaquetas 68.000/mm³. Em qual grupo de estadiamento da dengue ela se encontra e qual é a conduta?',
    communityAccuracy: 77,
    correctLetter: 'C',
    explanation:
      'Presença de sinais de alarme (dor abdominal intensa e contínua, vômitos persistentes, hipotensão postural e aumento do hematócrito) classifica a paciente no Grupo C. A conduta exige internação hospitalar imediata com hidratação venosa rápida (10 mL/kg de soro fisiológico na 1ª hora).',
    options: [
      {
        letter: 'A',
        text: 'Grupo A — Hidratação oral domiciliar e retorno em 48 horas.',
        wrongReason:
          'Grupo A não possui sinais de alarme nem alteração hematológica importante.',
      },
      {
        letter: 'B',
        text: 'Grupo B — Observação em unidade básica e hidratação oral supervisionada.',
        wrongReason:
          'Grupo B apresenta apenas prova do laço positiva ou sangramento de pele/comorbidade sem sinais de alarme.',
      },
      {
        letter: 'C',
        text: 'Grupo C — Internação e hidratação venosa imediata com 10 mL/kg na primeira hora.',
      },
      {
        letter: 'D',
        text: 'Grupo D — Transfusão profilática imediata de concentrado de plaquetas.',
        wrongReason:
          'Plaquetopenia isolada sem sangramento grave não indica transfusão profilática na dengue.',
      },
    ],
  },
  {
    id: 'q-preventiva-2024',
    code: 'Q. 21',
    specialty: 'Medicina Preventiva',
    topic: 'Epidemiologia e Bioestatística',
    difficulty: 'Média',
    board: 'ENARE Residência',
    year: 2024,
    stem: 'Um novo teste rápido de rastreamento para neoplasia colorretal apresentou sensibilidade de 95% e especificidade de 60%. Quando aplicado em uma população de baixa prevalência, qual propriedade do teste permanece mais útil para a tomada de decisão clínica?',
    communityAccuracy: 69,
    correctLetter: 'A',
    explanation:
      'Testes altamente sensíveis são ideais para rastreamento pois geram poucos falsos negativos. Quando o resultado é negativo em uma população de baixa prevalência, o Valor Preditivo Negativo (VPN) é extremamente elevado, permitindo descartar a doença com segurança.',
    options: [
      {
        letter: 'A',
        text: 'Alto valor preditivo negativo, sendo confiável para descartar a doença quando negativo.',
      },
      {
        letter: 'B',
        text: 'Alto valor preditivo positivo, confirmando o diagnóstico sem necessidade de colonoscopia.',
        wrongReason:
          'Baixa especificidade associada a baixa prevalência reduz drasticamente o VPP, gerando muitos falsos positivos.',
      },
      {
        letter: 'C',
        text: 'Sensibilidade se reduz automaticamente quando a prevalência é baixa.',
        wrongReason:
          'Sensibilidade e especificidade são propriedades intrínsecas do teste e não dependem da prevalência.',
      },
      {
        letter: 'D',
        text: 'Baixa taxa de falsos positivos devido à alta sensibilidade.',
        wrongReason:
          'A taxa de falsos positivos depende diretamente da especificidade (1 - especificidade = 40%).',
      },
    ],
  },
  {
    id: 'q-nefro-2023',
    code: 'Q. 24',
    specialty: 'Clínica Médica',
    topic: 'Nefrologia e Distúrbios Eletrolíticos',
    difficulty: 'Difícil',
    board: 'USP',
    year: 2023,
    stem: 'Paciente com doença renal crônica estágio 5 chega ao pronto-socorro com fraqueza muscular generalizada. Exames: K+ sérico 7,1 mEq/L. O ECG revela ondas T apiculadas simétricas, alargamento do complexo QRS e achatamento de ondas P. Qual é a primeira medicação a ser administrada imediatamente?',
    communityAccuracy: 88,
    correctLetter: 'B',
    explanation:
      'Diante de hipercalemia grave com repercussão eletrocardiográfica (risco iminente de fibrilação ventricular/assistolia), a primeira medida obrigatória é estabilizar a membrana miocárdica com gluconato de cálcio 10% endovenoso, seguido pelas medidas de shift intracelular (insulina + glicose, beta-2 agonista).',
    options: [
      {
        letter: 'A',
        text: 'Resina trocadora de potássio por via oral.',
        wrongReason:
          'Possui início de ação muito lento (horas) e não protege o miocárdio imediatamente.',
      },
      {
        letter: 'B',
        text: 'Gluconato de cálcio a 10% endovenoso em infusão lenta monitorizada.',
      },
      {
        letter: 'C',
        text: 'Solução salina 0,9% isolada em 24 horas.',
        wrongReason:
          'Não corrige a excitabilidade miocárdica e pode precipitar congestão em paciente com DRC estágio 5.',
      },
      {
        letter: 'D',
        text: 'Furosemida oral em dose única diária.',
        wrongReason:
          'Diurético de alça oral tem resposta imprevisível e lenta na DRC avançada com alteração de ECG.',
      },
    ],
  },
  {
    id: 'q-abdome-2023',
    code: 'Q. 27',
    specialty: 'Cirurgia Geral',
    topic: 'Abdome Agudo',
    difficulty: 'Média',
    board: 'FGV',
    year: 2023,
    stem: 'Homem de 46 anos refere dor epigástrica súbita e lancinante há 3 horas, irradiada para todo o abdome. Ao exame: taquicárdico, abdome em tábua com descompressão brusca difusamente dolorosa. Radiografia de tórax em ortostase evidencia pneumoperitônio subdiafragmático. Qual é o diagnóstico mais provável?',
    communityAccuracy: 91,
    correctLetter: 'A',
    explanation:
      'Dor epigástrica súbita com peritonite difusa (abdome em tábua) e pneumoperitônio em ortostase é a apresentação clássica do abdome agudo perfurativo, cuja principal causa é a úlcera péptica perfurada.',
    options: [
      {
        letter: 'A',
        text: 'Úlcera péptica perfurada (abdome agudo perfurativo).',
      },
      {
        letter: 'B',
        text: 'Pancreatite aguda biliar leve.',
        wrongReason:
          'Pancreatite aguda não cursa com pneumoperitônio.',
      },
      {
        letter: 'C',
        text: 'Colecistite aguda calculosa não complicada.',
        wrongReason:
          'Colecistite causa dor em hipocôndrio direito (sinal de Murphy), sem pneumoperitônio livre.',
      },
      {
        letter: 'D',
        text: 'Diverticulite aguda Hinchey I.',
        wrongReason:
          'Hinchey I corresponde a abscesso pericólico localizado, sem pneumoperitônio volumoso nem dor epigástrica súbita.',
      },
    ],
  },
  {
    id: 'q-dmg-2024',
    code: 'Q. 30',
    specialty: 'Ginecologia e Obstetrícia',
    topic: 'Diabetes Gestacional',
    difficulty: 'Média',
    board: 'SUS-SP',
    year: 2024,
    stem: 'Gestante de 26 semanas realiza TOTG 75g com os seguintes resultados: jejum 90 mg/dL, 1 hora 186 mg/dL e 2 horas 148 mg/dL. Segundo os critérios da IADPSG/MS, qual é a interpretação correta e conduta inicial?',
    communityAccuracy: 71,
    correctLetter: 'D',
    explanation:
      'Basta UM único valor alterado no TOTG 75g (jejum ≥ 92, 1h ≥ 180 ou 2h ≥ 153 mg/dL) para confirmar Diabetes Mellitus Gestacional (DMG). O valor de 1h (186 mg/dL) está elevado. O tratamento inicial é dieta fracionada, exercício físico e monitorização glicêmica capilar.',
    options: [
      {
        letter: 'A',
        text: 'Exame normal, pois dois valores estão dentro da faixa esperada.',
        wrongReason:
          'Um único ponto igual ou acima do corte já firma o diagnóstico de DMG.',
      },
      {
        letter: 'B',
        text: 'Repetir o exame em 32 semanas antes de qualquer orientação.',
        wrongReason:
          'Atrasar o início da terapia nutricional eleva o risco de macrossomia e complicações neonatais.',
      },
      {
        letter: 'C',
        text: 'Diabetes mellitus prévio (overt diabetes) com indicação imediata de insulina.',
        wrongReason:
          'Overt diabetes exige jejum ≥ 126 mg/dL ou HbA1c ≥ 6,5%.',
      },
      {
        letter: 'D',
        text: 'Diabetes gestacional confirmado; iniciar orientação nutricional, atividade física e controle glicêmico.',
      },
    ],
  },
  {
    id: 'q-ic-2024',
    code: 'Q. 33',
    specialty: 'Cardiologia',
    topic: 'Insuficiência Cardíaca',
    difficulty: 'Difícil',
    board: 'USP',
    year: 2024,
    stem: 'Paciente de 66 anos com insuficiência cardíaca de fração de ejeção reduzida (FEVE 32%), classe funcional NYHA II, já em uso de enalapril e carvedilol em doses otimizadas. Qual classe farmacológica adicional demonstrou redução consistente de mortalidade e hospitalizações independentemente da presença de diabetes?',
    communityAccuracy: 82,
    correctLetter: 'C',
    explanation:
      'Os inibidores de SGLT2 (dapagliflozina ou empagliflozina) integram o quarteto fantástico da ICFEr junto aos ARNI/IECA, betabloqueadores e antagonistas mineralocorticoides, reduzindo mortalidade cardiovascular e internações mesmo em pacientes não diabéticos.',
    options: [
      {
        letter: 'A',
        text: 'Digoxina oral como terapia de primeira linha.',
        wrongReason:
          'Digoxina auxilia no controle de sintomas e frequência cardíaca, mas não reduz mortalidade.',
      },
      {
        letter: 'B',
        text: 'Bloqueador de canal de cálcio não di-hidropiridínico (verapamil).',
        wrongReason:
          'Contraindicado na ICFEr por efeito inotrópico negativo.',
      },
      {
        letter: 'C',
        text: 'Inibidor de SGLT2 (dapagliflozina ou empagliflozina).',
      },
      {
        letter: 'D',
        text: 'Nitrato oral isolado para todos os pacientes NYHA II.',
        wrongReason:
          'Associação hidralazina + nitrato tem indicação específica em pacientes autodeclarados negros sintomáticos ou intolerantes a IECA/BRA/ARNI.',
      },
    ],
  },
  {
    id: 'q-sus-2023',
    code: 'Q. 36',
    specialty: 'Medicina Preventiva',
    topic: 'Políticas de Saúde e SUS',
    difficulty: 'Fácil',
    board: 'INEP Revalida',
    year: 2023,
    stem: 'Um município oferece atendimento igualitário a todos os cidadãos na atenção primária, porém direciona equipes adicionais de saúde da família e busca ativa para comunidades ribeirinhas com maior vulnerabilidade social. Esse direcionamento exemplifica qual princípio do SUS?',
    communityAccuracy: 94,
    correctLetter: 'B',
    explanation:
      'Equidade consiste em tratar de forma desigual os desiguais, direcionando mais recursos e cuidado prioritário a populações em maior vulnerabilidade para reduzir desigualdades injustas em saúde.',
    options: [
      {
        letter: 'A',
        text: 'Universalidade.',
        wrongReason:
          'Universalidade garante o direito de acesso de todos os cidadãos, independentemente de contribuição.',
      },
      {
        letter: 'B',
        text: 'Equidade.',
      },
      {
        letter: 'C',
        text: 'Regionalização.',
        wrongReason:
          'Regionalização organiza a rede de serviços por território e complexidade assistencial.',
      },
      {
        letter: 'D',
        text: 'Controle social.',
        wrongReason:
          'Controle social refere-se à participação da comunidade nos Conselhos e Conferências de Saúde.',
      },
    ],
  },
];

export const INITIAL_NOTES: NoteItem[] = [
  {
    id: 'note-1',
    questionId: 'q-preeclampsia-2023',
    title: 'Ginecologia • Q. 12',
    content:
      'Sulfato de magnésio na pré-eclâmpsia grave: esquema de Zuspan (ataque 4g EV + manutenção 1-2g/h). Vigiar reflexo patelar, diurese e FR.',
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'note-2',
    questionId: 'q-iamcsst-2024',
    title: 'Cardiologia • Q. 7',
    content:
      'Tempo porta-balão ≤ 90 min (120 min se transferência). Se indisponível, trombólise em até 30 min (porta-agulha).',
    updatedAt: Date.now() - 86400000,
  },
  {
    id: 'note-3',
    questionId: 'q-kawasaki-2023',
    title: 'Pediatria • Q. 14',
    content:
      'Mnemônico Kawasaki: Febre ≥ 5 dias + 4 de 5 (Conjuntivite não purulenta, Adenopatia ≥1,5 cm, Rash polimorfo, Extremidades, Boca/língua em framboesa).',
    updatedAt: Date.now() - 86400000 * 4,
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Meta diária quase completa',
    description: 'Faltam apenas 8 questões para manter sua ofensiva de 14 dias.',
    time: 'Agora',
    read: false,
  },
  {
    id: 'notif-2',
    title: 'Revisão espaçada disponível',
    description: 'Você tem questões de Pré-natal de Alto Risco prontas para revisão.',
    time: 'Há 2h',
    read: false,
  },
  {
    id: 'notif-3',
    title: 'Novo simulado ENARE 2025',
    description: 'Adicionamos questões comentadas recentes à banca ENARE Residência.',
    time: 'Ontem',
    read: true,
  },
];

export const SPECIALTY_META: Record<
  Specialty,
  { icon: string; accuracy: number; totalCount: number; colorClass: string; badgeBg: string; errorCount: number; topics: string[] }
> = {
  Cardiologia: {
    icon: 'cardiology',
    accuracy: 82,
    totalCount: 1240,
    colorClass: 'text-success',
    badgeBg: 'bg-success-container text-success',
    errorCount: 4,
    topics: ['SCA, Arritmias, Insuficiência cardíaca'],
  },
  Pediatria: {
    icon: 'child_care',
    accuracy: 74,
    totalCount: 980,
    colorClass: 'text-primary-light',
    badgeBg: 'bg-primary-container text-primary-light',
    errorCount: 6,
    topics: ['Puericultura, Exantemas, Vacinação'],
  },
  'Cirurgia Geral': {
    icon: 'surgical',
    accuracy: 61,
    totalCount: 860,
    colorClass: 'text-warning',
    badgeBg: 'bg-warning-container text-warning',
    errorCount: 10,
    topics: ['Trauma abdominal, Abdome agudo'],
  },
  'Ginecologia e Obstetrícia': {
    icon: 'pregnant_woman',
    accuracy: 58,
    totalCount: 910,
    colorClass: 'text-error',
    badgeBg: 'bg-error-container text-error',
    errorCount: 14,
    topics: ['Pré-eclâmpsia, Diabetes gestacional'],
  },
  'Clínica Médica': {
    icon: 'stethoscope',
    accuracy: 76,
    totalCount: 1620,
    colorClass: 'text-primary-light',
    badgeBg: 'bg-primary-container text-primary-light',
    errorCount: 8,
    topics: ['Nefrologia, Endocrinologia, Infectologia'],
  },
  'Medicina Preventiva': {
    icon: 'health_and_safety',
    accuracy: 79,
    totalCount: 640,
    colorClass: 'text-primary-light',
    badgeBg: 'bg-primary-container text-primary-light',
    errorCount: 3,
    topics: ['Epidemiologia, Bioestatística, SUS'],
  },
};

export const WEEKLY_EVOLUTION = {
  '7d': {
    delta: '+6% vs. semana passada',
    labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
    values: [64, 69, 67, 74, 77, 81, 84],
    solved: '148',
    accuracy: '78%',
    streak: '14 dias',
    avgTime: '01:28',
  },
  '30d': {
    delta: '+11% vs. mês passado',
    labels: ['S1', 'S2', 'S3', 'S4'],
    values: [61, 68, 73, 78],
    solved: '612',
    accuracy: '75%',
    streak: '14 dias',
    avgTime: '01:34',
  },
  all: {
    delta: '+18% desde o início',
    labels: ['Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
    values: [54, 60, 65, 70, 74, 76],
    solved: '1.428',
    accuracy: '76%',
    streak: '14 dias',
    avgTime: '01:28',
  },
};
