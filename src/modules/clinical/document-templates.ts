import { DateTime } from 'luxon';

export const DOCUMENT_CATEGORIES = [
  'ATESTADO',
  'DECLARACAO_ACOMPANHAMENTO',
  'DECLARACAO_COMPARECIMENTO',
  'LAUDO',
  'RELATORIO',
  'OUTRO',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  ATESTADO: 'Atestado psicológico',
  DECLARACAO_ACOMPANHAMENTO: 'Declaração de acompanhamento',
  DECLARACAO_COMPARECIMENTO: 'Declaração de comparecimento',
  LAUDO: 'Laudo psicológico',
  RELATORIO: 'Relatório multiprofissional',
  OUTRO: 'Outro documento',
};

export interface DefaultDocumentTemplateDef {
  title: string;
  category: DocumentCategory;
  body: string;
}

export const DEFAULT_CFP_DOCUMENT_TEMPLATES: DefaultDocumentTemplateDef[] = [
  {
    title: 'Atestado psicológico',
    category: 'ATESTADO',
    body: [
      'Atesto, para os devidos fins, conforme a Resolução CFP nº 06/2019, que {{paciente_nome}}, inscrito(a) no CPF nº {{paciente_cpf}}, encontra-se em acompanhamento psicológico sob meus cuidados profissionais.',
      '',
      'Em decorrência do quadro psicológico avaliado na presente data, recomenda-se afastamento de suas atividades pelo período de [informar quantidade de dias ou período], a contar de {{data_hoje}}.',
      '',
      'Local e data: {{data_hoje}}.',
      '',
      '{{profissional_nome}}',
      'Psicólogo(a) — CRP {{profissional_crp}}',
    ].join('\n'),
  },
  {
    title: 'Declaração de acompanhamento',
    category: 'DECLARACAO_ACOMPANHAMENTO',
    body: [
      'Declaro, para fins de comprovação junto à instituição solicitante, conforme a Resolução CFP nº 06/2019, que {{paciente_nome}}, CPF nº {{paciente_cpf}}, realiza acompanhamento psicológico regular sob minha responsabilidade profissional, com frequência [informar periodicidade, ex.: semanal].',
      '',
      'Esta declaração não possui caráter de atestado de afastamento nem contém registro de sintomas, diagnósticos ou informações sigilosas.',
      '',
      'Local e data: {{data_hoje}}.',
      '',
      '{{profissional_nome}}',
      'Psicólogo(a) — CRP {{profissional_crp}}',
    ].join('\n'),
  },
  {
    title: 'Declaração de comparecimento',
    category: 'DECLARACAO_COMPARECIMENTO',
    body: [
      'Declaro, para fins de justificativa de ausência, conforme a Resolução CFP nº 06/2019, que {{paciente_nome}}, CPF nº {{paciente_cpf}}, compareceu a atendimento psicológico na data de {{data_hoje}}, no horário das [hh:mm] às [hh:mm].',
      '',
      'Local e data: {{data_hoje}}.',
      '',
      '{{profissional_nome}}',
      'Psicólogo(a) — CRP {{profissional_crp}}',
    ].join('\n'),
  },
  {
    title: 'Laudo psicológico',
    category: 'LAUDO',
    body: [
      '1. IDENTIFICAÇÃO',
      'Interessado(a) / Paciente: {{paciente_nome}} (CPF: {{paciente_cpf}}, idade: {{paciente_idade}})',
      'Autor(a): {{profissional_nome}} — CRP {{profissional_crp}}',
      'Solicitante: [informar nome do solicitante]',
      'Finalidade: [informar finalidade do laudo conforme Resolução CFP nº 06/2019]',
      '',
      '2. DESCRIÇÃO DA DEMANDA',
      '[Descrever a demanda apresentada e o contexto do pedido.]',
      '',
      '3. PROCEDIMENTO',
      '[Descrever instrumentos, entrevistas, sessões e referenciais técnicos utilizados.]',
      '',
      '4. ANÁLISE',
      '[Apresentar síntese técnica fundamentada dos achados da avaliação psicológica.]',
      '',
      '5. CONCLUSÃO',
      '[Apresentar conclusão objetiva respondendo à demanda, com indicação de encaminhamentos quando pertinente.]',
      '',
      'Local e data: {{data_hoje}}.',
      '',
      '{{profissional_nome}}',
      'Psicólogo(a) — CRP {{profissional_crp}}',
    ].join('\n'),
  },
  {
    title: 'Relatório multiprofissional',
    category: 'RELATORIO',
    body: [
      '1. IDENTIFICAÇÃO',
      'Paciente: {{paciente_nome}} (CPF: {{paciente_cpf}}, idade: {{paciente_idade}})',
      'Psicólogo(a) responsável: {{profissional_nome}} — CRP {{profissional_crp}}',
      'Equipe / Destinatário: [informar destinatário ou equipe multiprofissional]',
      'Finalidade: [informar finalidade do relatório conforme Resolução CFP nº 06/2019]',
      '',
      '2. DESCRIÇÃO DA DEMANDA',
      '[Descrever o motivo do encaminhamento ou da solicitação multiprofissional.]',
      '',
      '3. PROCEDIMENTO',
      '[Informar métodos e recursos técnicos empregados no acompanhamento psicológico.]',
      '',
      '4. ANÁLISE E EVOLUÇÃO',
      '[Descrever evolução observada, preservando o sigilo e limitando-se às informações estritamente necessárias.]',
      '',
      '5. CONCLUSÃO E ENCAMINHAMENTOS',
      '[Apresentar considerações finais e orientações compartilhadas com a equipe.]',
      '',
      'Local e data: {{data_hoje}}.',
      '',
      '{{profissional_nome}}',
      'Psicólogo(a) — CRP {{profissional_crp}}',
    ].join('\n'),
  },
];

export interface DocumentRenderContext {
  patientName: string;
  patientCpf?: string | null;
  patientBirthDate?: Date | string | null;
  professionalName: string;
  professionalCrp?: string | null;
  timezone?: string | null;
  now?: Date;
}

function formatCpfDisplay(raw?: string | null): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return 'não informado';
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function computeAgeLabel(
  birthDate?: Date | string | null,
  timezone = 'America/Sao_Paulo',
  now = new Date(),
): string {
  if (!birthDate) return 'não informada';
  const iso =
    birthDate instanceof Date
      ? birthDate.toISOString().slice(0, 10)
      : String(birthDate).slice(0, 10);
  const birthDt = DateTime.fromISO(iso, { zone: timezone });
  if (!birthDt.isValid) return 'não informada';
  const nowDt = DateTime.fromJSDate(now, { zone: timezone });
  const years = Math.floor(nowDt.diff(birthDt, 'years').years);
  if (!Number.isFinite(years) || years < 0 || years > 130) {
    return 'não informada';
  }
  return years === 1 ? '1 ano' : `${years} anos`;
}

/**
 * Replaces CFP 06/2019 template variables with formatted patient, professional, and date values.
 */
export function renderDocumentVariables(
  body: string,
  ctx: DocumentRenderContext,
): string {
  const zone = ctx.timezone || 'America/Sao_Paulo';
  const now = ctx.now ?? new Date();
  const todayBr = DateTime.fromJSDate(now, { zone }).toFormat('dd/MM/yyyy');

  const vars: Record<string, string> = {
    paciente_nome: ctx.patientName.trim() || 'Paciente',
    paciente_cpf: formatCpfDisplay(ctx.patientCpf),
    paciente_idade: computeAgeLabel(ctx.patientBirthDate, zone, now),
    profissional_nome: ctx.professionalName.trim() || 'Profissional',
    profissional_crp: ctx.professionalCrp?.trim() || 'não informado',
    data_hoje: todayBr,
  };

  return body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (match, key: string) => {
    const normalizedKey = key.toLowerCase();
    return Object.prototype.hasOwnProperty.call(vars, normalizedKey)
      ? vars[normalizedKey]!
      : match;
  });
}
