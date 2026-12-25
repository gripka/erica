export interface AnamnesisFieldDef {
  key: string;
  label: string;
  placeholder: string;
  kind: 'textarea' | 'text' | 'select';
  options?: string[];
}

export type AnamnesisCategory = 'adult' | 'child' | 'couple' | 'custom';

export interface DefaultAnamnesisTemplateDef {
  title: string;
  category: Exclude<AnamnesisCategory, 'custom'>;
  fieldsJson: AnamnesisFieldDef[];
}

export const DEFAULT_ANAMNESIS_TEMPLATES: DefaultAnamnesisTemplateDef[] = [
  {
    title: 'Anamnese Adulto',
    category: 'adult',
    fieldsJson: [
      {
        key: 'queixa_principal',
        label: 'Queixa principal e motivo da busca',
        placeholder: 'O que trouxe a pessoa para a psicoterapia neste momento...',
        kind: 'textarea',
      },
      {
        key: 'historia_queixa',
        label: 'História da queixa e contexto atual',
        placeholder: 'Início, evolução, gatilhos percebidos e impacto no dia a dia...',
        kind: 'textarea',
      },
      {
        key: 'rotina_sono_saude',
        label: 'Rotina, sono e saúde geral',
        placeholder: 'Qualidade do sono, alimentação, atividade física e acompanhamentos médicos...',
        kind: 'textarea',
      },
      {
        key: 'rede_apoio',
        label: 'Família, relacionamentos e rede de apoio',
        placeholder: 'Pessoas próximas, dinâmica familiar e espaços de acolhimento...',
        kind: 'textarea',
      },
      {
        key: 'historico_clinico',
        label: 'Acompanhamentos anteriores e medicações em uso',
        placeholder: 'Terapias prévias, internações, medicações ou observações relevantes...',
        kind: 'textarea',
      },
      {
        key: 'objetivos',
        label: 'Expectativas e objetivos terapêuticos',
        placeholder: 'O que a pessoa espera cuidar e construir ao longo do processo...',
        kind: 'textarea',
      },
    ],
  },
  {
    title: 'Anamnese Infantil',
    category: 'child',
    fieldsJson: [
      {
        key: 'queixa_responsaveis',
        label: 'Motivo da busca relatado pelos responsáveis',
        placeholder: 'Dificuldades percebidas, frequência e contextos em que ocorrem...',
        kind: 'textarea',
      },
      {
        key: 'gestacao_desenvolvimento',
        label: 'Gestação, parto e marcos do desenvolvimento',
        placeholder: 'Primeiros anos, fala, caminhar, autonomia e saúde geral...',
        kind: 'textarea',
      },
      {
        key: 'rotina_escola',
        label: 'Rotina diária, sono e vida escolar',
        placeholder: 'Adaptação à escola, vínculo com colegas, aprendizagem e rotina em casa...',
        kind: 'textarea',
      },
      {
        key: 'dinamica_familiar',
        label: 'Dinâmica familiar e convivência',
        placeholder: 'Quem convive com a criança, combinados, mudanças recentes e rede de apoio...',
        kind: 'textarea',
      },
      {
        key: 'interesses_recursos',
        label: 'Interesses, brincadeiras e potencialidades',
        placeholder: 'Atividades favoritas, habilidades e formas de expressão da criança...',
        kind: 'textarea',
      },
      {
        key: 'acompanhamentos',
        label: 'Acompanhamentos prévios ou paralelos',
        placeholder: 'Pediatra, fonoaudiologia, escola, psicopedagogia ou medicações...',
        kind: 'textarea',
      },
    ],
  },
  {
    title: 'Anamnese de Casal',
    category: 'couple',
    fieldsJson: [
      {
        key: 'motivo_busca',
        label: 'Motivo da busca pela terapia de casal',
        placeholder: 'Principais temas, impasses ou desejos trazidos por ambos...',
        kind: 'textarea',
      },
      {
        key: 'historia_vinculo',
        label: 'História da relação e marcos importantes',
        placeholder: 'Como se conheceram, tempo de união, fases marcantes e mudanças recentes...',
        kind: 'textarea',
      },
      {
        key: 'comunicacao_conflitos',
        label: 'Padrões de comunicação e manejo de conflitos',
        placeholder: 'Como costumam conversar, discordar e retomar o diálogo...',
        kind: 'textarea',
      },
      {
        key: 'familia_rotina',
        label: 'Rotina compartilhada, filhos e famílias de origem',
        placeholder: 'Divisão de tarefas, projetos de vida, finanças e rede familiar...',
        kind: 'textarea',
      },
      {
        key: 'recursos_vinculo',
        label: 'Pontos fortes e momentos de conexão do casal',
        placeholder: 'Valores compartilhados, afetos e recursos que sustentam a parceria...',
        kind: 'textarea',
      },
      {
        key: 'objetivos_casal',
        label: 'Acordos e objetivos terapêuticos conjuntos',
        placeholder: 'Expectativas de cada pessoa para o acompanhamento...',
        kind: 'textarea',
      },
    ],
  },
];

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Extracts ONLY structural topic headings from a prior evolution without copying clinical prose.
 */
export function extractEvolutionStructure(rawContent: string | null | undefined): string {
  if (!rawContent || !rawContent.trim()) {
    return '';
  }

  const normalized = decodeBasicHtmlEntities(
    rawContent
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<(h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _tag, inner: string) => {
        const cleanHeading = inner.replace(/<[^>]+>/g, '').trim();
        return cleanHeading ? `\n${cleanHeading.replace(/:$/, '')}:\n` : '\n';
      })
      .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>\s*:/gi, (_m, _tag, inner: string) => {
        const cleanLabel = inner.replace(/<[^>]+>/g, '').trim();
        return cleanLabel ? `\n${cleanLabel.replace(/:$/, '')}:\n` : '\n';
      })
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  );

  const headings: string[] = [];
  const seen = new Set<string>();

  for (const rawLine of normalized.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    // Match explicit "Topic:" or "Topic: some content" (short clinical heading)
    const colonMatch = /^([A-Za-zÀ-ÿ0-9\s/()\-]{2,48}):(?:\s|$)/.exec(line);
    if (colonMatch) {
      const label = colonMatch[1]!.replace(/\s+/g, ' ').trim();
      const key = label.toLowerCase();
      if (label.length >= 1 && label.split(' ').length <= 7 && !seen.has(key)) {
        seen.add(key);
        headings.push(`${label}:`);
      }
      continue;
    }

    // Match single-letter SOAP lines like "S - ..." or "S)"
    const soapMatch = /^([SOAP])\s*[-–.)]\s*/.exec(line);
    if (soapMatch) {
      const label = soapMatch[1]!;
      const key = label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        headings.push(`${label}:`);
      }
    }
  }

  if (headings.length === 0) {
    return '';
  }

  return headings.map((h) => `${h}\n`).join('\n').trimEnd();
}
