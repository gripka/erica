export const EVOLUTION_TEMPLATE_CATEGORIES = [
  'LIVRE',
  'SOAP',
  'TCC',
  'CUSTOM',
] as const;

export type EvolutionTemplateCategory =
  (typeof EVOLUTION_TEMPLATE_CATEGORIES)[number];

export interface DefaultEvolutionTemplateSeed {
  title: string;
  category: EvolutionTemplateCategory;
  body: string;
}

export const DEFAULT_EVOLUTION_TEMPLATES: readonly DefaultEvolutionTemplateSeed[] = [
  {
    title: 'Livre (Evolução clínica)',
    category: 'LIVRE',
    body: [
      'Demanda trazida e estado emocional:',
      '',
      'Intervenções realizadas e observações clínicas:',
      '',
      'Encaminhamentos e combinados para a próxima sessão:',
    ].join('\n'),
  },
  {
    title: 'SOAP (Subjetivo, Objetivo, Avaliação, Plano)',
    category: 'SOAP',
    body: [
      'S (Subjetivo):',
      '',
      'O (Objetivo):',
      '',
      'A (Avaliação):',
      '',
      'P (Plano):',
      '',
    ].join('\n'),
  },
  {
    title: 'TCC (Terapia Cognitivo-Comportamental)',
    category: 'TCC',
    body: [
      'Revisão da semana e humor:',
      '',
      'Tarefa de casa anterior:',
      '',
      'Situação, pensamentos automáticos e emoções:',
      '',
      'Intervenções cognitivo-comportamentais:',
      '',
      'Plano de ação para a próxima semana:',
    ].join('\n'),
  },
];
