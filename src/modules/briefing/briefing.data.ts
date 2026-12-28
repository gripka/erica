import testSummaryRaw from './test-summary.generated.json';

export type BriefingPriority = 'high' | 'medium' | 'low';
export type BriefingFront = 'edge' | 'auth' | 'appsec' | 'infra';
export type BriefingFindingStatus = 'resolved' | 'kept_as_is';
export type BriefingTestLayerKey = 'unit' | 'integrationPg' | 'e2e';

export interface BriefingLayerStats {
  passed: number;
  total: number;
  suites: number;
}

export interface BriefingTestDomain {
  id: string;
  label: string;
  summary: string;
  layer: BriefingTestLayerKey;
  passed: number;
  total: number;
  suites: number;
}

export interface BriefingTestSummary {
  generatedAt: string;
  totals: BriefingLayerStats;
  layers: {
    unit: BriefingLayerStats;
    integrationPg: BriefingLayerStats;
    e2e: BriefingLayerStats;
  };
  domains: BriefingTestDomain[];
}

export const BRIEFING_TEST_SUMMARY: BriefingTestSummary =
  testSummaryRaw as BriefingTestSummary;

export interface BriefingLayer {
  id: string;
  order: string;
  name: string;
  summary: string;
  active: string[];
  prevents: string[];
  tested: string[];
}

export interface BriefingFrontCount {
  id: BriefingFront;
  label: string;
  total: number;
  resolved: number;
  kept: number;
}

export interface BriefingCourseApp {
  course: string;
  examples: string;
}

export interface BriefingFinding {
  id: string;
  priority: BriefingPriority;
  front: BriefingFront;
  frontLabel: string;
  shortSummary: string;
  openIssue: string;
  actionTaken: string;
  validation: string;
  status: BriefingFindingStatus;
}

export interface BriefingRuleTest {
  index: string;
  scenario: string;
  result: string;
  tone: 'ok' | 'fixed';
  detail: string;
}

export interface BriefingDeferredNote {
  title: string;
  body: string;
}

export const BRIEFING_META = {
  brand: 'VernaPsi',
  title: 'Resumo técnico de segurança',
  author: 'Gabriel Ripka',
  testsPassed: BRIEFING_TEST_SUMMARY.totals.passed,
  testsTotal: BRIEFING_TEST_SUMMARY.totals.total,
  testSuites: BRIEFING_TEST_SUMMARY.totals.suites,
  runtimeAuditIssues: 0,
  ruleScenariosCount: 6,
};

export const DEFENSE_LAYERS: BriefingLayer[] = [
  {
    id: 'edge',
    order: '01',
    name: 'Cloudflare',
    summary: 'TLS 1.2+ · HSTS · Rate Limit · CAA',
    active: [
      'HTTPS obrigatório de ponta a ponta (Full Strict) com TLS 1.2 ou superior',
      'Cabeçalho HSTS anual cobrindo subdomínios',
      'Limite de requisições focado em login, convites e agendamento público',
      'Registros CAA definindo quais autoridades podem emitir certificado',
    ],
    prevents: [
      'Leitura ou alteração do tráfego entre o navegador e o servidor',
      'Tentativas repetidas de senha, abuso de convite e spam na agenda pública',
      'Emissão indevida de certificado TLS por terceiros',
    ],
    tested: [
      'Conexão HTTPS validada com TLS 1.2+ e certificado estrito',
      'Cabeçalho Strict-Transport-Security conferido na resposta pública',
      'Oito registros CAA conferidos diretamente no DNS do domínio',
    ],
  },
  {
    id: 'proxy',
    order: '02',
    name: 'Proxy Nginx',
    summary: 'Certificado cliente mTLS · IP real',
    active: [
      'Exige o certificado cliente da Cloudflare (mTLS) para aceitar conexão',
      'Regra aplicada só ao bloco do VernaPsi, sem mexer nos outros sites do host',
      'Aplicação sem exposição direta fora do proxy reverso',
      'IP do visitante lido apenas quando o pedido vem do proxy confiável',
    ],
    prevents: [
      'Acesso direto ao servidor pulando a proteção da Cloudflare',
      'Troca falsa do IP do cliente para driblar o limite de requisições',
      'Efeito colateral em outros serviços que dividem o mesmo servidor',
    ],
    tested: [
      'Pela Cloudflare responde HTTP 200; direto na porta 443 sem o certificado da Cloudflare, o Nginx recusa com HTTP 400',
      'Configuração testada antes do reload para não gerar indisponibilidade',
      'Limites de requisição e registros de sessão passaram a usar o IP saneado',
    ],
  },
  {
    id: 'container',
    order: '03',
    name: 'Container',
    summary: 'Usuário não-root · cap_drop ALL · loopback',
    active: [
      'Processo da aplicação roda com usuário restrito, sem privilégio de root',
      'Capabilities Linux extras removidas (cap_drop ALL) e sem escalada de privilégio',
      'Porta publicada apenas em loopback, inacessível de fora do host',
      'Teto fixo de memória e CPU definido por serviço no Compose',
    ],
    prevents: [
      'Controle total do container em caso de falha na aplicação',
      'Conexão externa direta na porta do app pulando o proxy',
      'Pico de uso travando outros serviços no mesmo servidor',
    ],
    tested: [
      'Compose revisado com cap_drop ALL, no-new-privileges e limites definidos',
      'Apenas o proxy local alcança a porta interna da aplicação',
      'Container do banco sobe sem nenhuma porta aberta para o host',
    ],
  },
  {
    id: 'app',
    order: '04',
    name: 'Aplicação',
    summary: 'Permissões por papel · CSRF · CSP · Sigilo clínico',
    active: [
      'CSP com nonce por página e form-action restrito ao próprio domínio',
      'Checagem de origem (CSRF) em todas as alterações e no login por senha',
      'Separação no servidor entre dono, gestor, recepção e psicólogo (HTTP 403)',
      'Resposta 404 genérica nas áreas internas para quem não tem acesso',
    ],
    prevents: [
      'Injeção de script ou envio de formulário para fora do site',
      'Ações disparadas de outro site usando a sessão aberta do usuário',
      'Recepção ou gestor abrindo evoluções, documentos ou assinaturas clínicas',
    ],
    tested: [
      'Bateria dedicada com 6 cenários de quebra de regra bloqueados no servidor',
      'Páginas privadas saem com no-store e sem envio de referrer',
      'Rotas antigas e de teste desativadas respondem HTTP 404 em produção',
    ],
  },
  {
    id: 'db',
    order: '05',
    name: 'Banco PostgreSQL',
    summary: 'Rede interna · AES-256-GCM · scrypt',
    active: [
      'Acesso liberado somente dentro da rede privada entre containers',
      'Dados clínicos salvos com AES-256-GCM; se a chave faltar, o app não sobe',
      'Senhas salvas com scrypt e códigos de convite guardados só em hash SHA-256',
      'Operações concorrentes feitas em transação com trava no registro',
      'Cópias de segurança lógicas periódicas do banco para recuperação em caso de falha',
    ],
    prevents: [
      'Varredura ou tentativa de login no banco vinda da internet',
      'Leitura direta de prontuários caso um arquivo ou backup vaze',
      'Duas requisições juntas usando o mesmo convite ou passando do limite',
    ],
    tested: [
      'Subida em produção recusa iniciar sem a chave de criptografia clínica',
      'Chamadas simultâneas confirmam que só 1 resgate de convite passa',
      'Logger configurado para mascarar senhas, tokens, CPFs e notas clínicas',
    ],
  },
];

export const COURSE_APPLICATIONS: BriefingCourseApp[] = [
  {
    course: 'CompTIA Network+',
    examples:
      'Banco em rede interna sem porta aberta, app preso em loopback, TLS 1.2+ de ponta a ponta e mTLS no Nginx recusando acesso direto.',
  },
  {
    course: 'CompTIA Security+',
    examples:
      'Permissões por papel no servidor (HTTP 403), AES-256-GCM com trava na subida, scrypt, CSRF/CSP com nonce e bloqueio de uso duplo em convites.',
  },
  {
    course: 'Cybersecurity Foundations',
    examples:
      'Container sem root e com cap_drop ALL, atualização de pacotes com falha conhecida, SPF/DKIM/DMARC p=reject no e-mail e limpeza de dados nos logs.',
  },
];

export const AUDIT_FINDINGS: BriefingFinding[] = [
  {
    id: 'SEC-CF-01',
    priority: 'high',
    front: 'edge',
    frontLabel: 'Rede',
    shortSummary: 'mTLS exigindo certificado da Cloudflare na porta 443',
    openIssue: 'A porta 443 aceitava conexão direta sem passar pela Cloudflare.',
    actionTaken: 'Ativado certificado cliente obrigatório (mTLS) no bloco do site no Nginx.',
    validation: 'Pela Cloudflare responde HTTP 200; direto sem certificado leva HTTP 400.',
    status: 'resolved',
  },
  {
    id: 'SEC-CF-02',
    priority: 'high',
    front: 'edge',
    frontLabel: 'Rede',
    shortSummary: 'SSL Full (Strict), TLS 1.2+, HSTS anual e CAA',
    openIssue: 'HTTPS e cabeçalho HSTS sem travamento completo na borda.',
    actionTaken: 'SSL em Full (Strict), mínimo TLS 1.2, HSTS anual e registros CAA.',
    validation: 'TLS 1.2+ conferido na conexão e 8 registros CAA publicados no DNS.',
    status: 'resolved',
  },
  {
    id: 'SEC-CF-03',
    priority: 'medium',
    front: 'edge',
    frontLabel: 'Rede',
    shortSummary: 'Rate limit focado no lugar de bloqueio global de bots',
    openIssue: 'Bloqueio global de bots pode derrubar prévia do WhatsApp e checagem do Google.',
    actionTaken: 'Mantido desligado; aplicado limite focado em login, convite e agenda pública.',
    validation: 'Prévias de link e login Google funcionando; excesso de pedidos barrado.',
    status: 'kept_as_is',
  },
  {
    id: 'SEC-CF-04',
    priority: 'low',
    front: 'edge',
    frontLabel: 'Rede',
    shortSummary: 'DNSSEC aguardando cadastro manual no Registro.br',
    openIssue: 'DNSSEC depende de cadastrar a chave manualmente no Registro.br.',
    actionTaken: 'Anotado como próximo passo manual para não arriscar tirar o domínio do ar.',
    validation: 'Registrado junto com a revisão anual das faixas de IP no proxy.',
    status: 'kept_as_is',
  },
  {
    id: 'SEC-01',
    priority: 'high',
    front: 'auth',
    frontLabel: 'Login/Permissões',
    shortSummary: 'Validação CSRF adicionada ao login por senha',
    openIssue: 'Login por senha não checava origem quando chegava sem cookie aberto.',
    actionTaken: 'Passou a validar origem permitida mesmo em pedidos sem sessão.',
    validation: 'Teste automatizado com origem externa recebe HTTP 403.',
    status: 'resolved',
  },
  {
    id: 'SEC-02',
    priority: 'high',
    front: 'appsec',
    frontLabel: 'Aplicação',
    shortSummary: 'Chave clínica AES-256-GCM obrigatória na subida',
    openIssue: 'Falta da chave clínica ainda caía em comportamento alternativo.',
    actionTaken: 'Tornada obrigatória em produção: se a chave faltar, o app não sobe.',
    validation: 'Validação de ambiente recusa subida sem chave válida de 32 bytes.',
    status: 'resolved',
  },
  {
    id: 'SEC-03',
    priority: 'high',
    front: 'infra',
    frontLabel: 'Infra',
    shortSummary: 'Atualização de sharp, zod, googleapis e node-cron',
    openIssue: 'Avisos de segurança em pacotes usados em runtime.',
    actionTaken: 'Pacotes atualizados e testes ajustados para checagem rígida de UUID.',
    validation: `npm audit zerado em runtime e ${BRIEFING_TEST_SUMMARY.totals.suites}/${BRIEFING_TEST_SUMMARY.totals.suites} suítes passando.`,
    status: 'resolved',
  },
  {
    id: 'SEC-04',
    priority: 'high',
    front: 'appsec',
    frontLabel: 'Aplicação',
    shortSummary: 'Bloqueio de redirect e cache limitado em imagens OG',
    openIssue: 'Busca de imagem para prévia seguia redirecionamentos sem teto de cache.',
    actionTaken: 'Redirect automático bloqueado e cache em memória limitado.',
    validation: 'Testes da prévia OG confirmam ETag/304 e bloqueio de redirects.',
    status: 'resolved',
  },
  {
    id: 'SEC-05',
    priority: 'medium',
    front: 'auth',
    frontLabel: 'Login/Permissões',
    shortSummary: 'Extração de IP real restrita a proxy confiável',
    openIssue: 'Leitura do IP do visitante precisava confiar só no proxy da frente.',
    actionTaken: 'Extração centralizada com trustProxy limitado a um salto.',
    validation: 'Limites de requisição e registros de acesso usam o IP saneado.',
    status: 'resolved',
  },
  {
    id: 'SEC-06',
    priority: 'medium',
    front: 'appsec',
    frontLabel: 'Aplicação',
    shortSummary: 'Diretiva form-action adicionada à política CSP',
    openIssue: 'CSP não restringia o destino de envio de formulários.',
    actionTaken: 'Incluído form-action self junto com frame-ancestors e object-src none.',
    validation: 'Cabeçalho CSP conferido nas páginas HTML com nonce dinâmico.',
    status: 'resolved',
  },
  {
    id: 'SEC-07',
    priority: 'medium',
    front: 'appsec',
    frontLabel: 'Aplicação',
    shortSummary: 'no-store explícito em todas as rotas do /admin',
    openIssue: 'Rotas do /admin precisavam de reforço contra armazenamento em cache.',
    actionTaken: 'Adicionadas à lista sensível com no-store, no-cache e Vary Cookie.',
    validation: 'Testes confirmam no-store no HTML e nas APIs do console.',
    status: 'resolved',
  },
  {
    id: 'SEC-08',
    priority: 'medium',
    front: 'auth',
    frontLabel: 'Login/Permissões',
    shortSummary: 'Travas de suspensão, plano vencido, convite e owner',
    openIssue: 'Brechas em conta suspensa, plano vencido, corrida em convite e remoção do dono.',
    actionTaken: 'Bloqueio 403 no login suspenso, travas de plano preservando leitura e proteção do dono.',
    validation: 'Bateria de 6 cenários de regra passa 100% no servidor.',
    status: 'resolved',
  },
  {
    id: 'SEC-09',
    priority: 'medium',
    front: 'infra',
    frontLabel: 'Infra',
    shortSummary: 'cap_drop ALL, no-new-privileges e limites no Compose',
    openIssue: 'Containers sem remoção explícita de permissões Linux e sem teto de recursos.',
    actionTaken: 'Definido cap_drop ALL, no-new-privileges e limites de CPU e memória.',
    validation: 'Containers ativos e saudáveis rodando sem privilégio de root.',
    status: 'resolved',
  },
  {
    id: 'SEC-10',
    priority: 'medium',
    front: 'infra',
    frontLabel: 'Infra',
    shortSummary: 'Rota antiga de agenda desligada por padrão',
    openIssue: 'Rota antiga de agenda precisava ficar desativada em produção.',
    actionTaken: 'Travada atrás de flag de ambiente falsa por padrão.',
    validation: 'Chamada direta à rota antiga retorna HTTP 404.',
    status: 'resolved',
  },
  {
    id: 'SEC-11',
    priority: 'low',
    front: 'appsec',
    frontLabel: 'Aplicação',
    shortSummary: 'Checagem de formato real e limpeza de EXIF em uploads',
    openIssue: 'Confirmar que avatares e timbres removem metadados e barram arquivos falsos.',
    actionTaken: 'Mantida checagem do formato real do arquivo e remoção completa de EXIF.',
    validation: 'Testes rejeitam SVG e arquivos adulterados antes de salvar.',
    status: 'resolved',
  },
  {
    id: 'SEC-12',
    priority: 'low',
    front: 'auth',
    frontLabel: 'Login/Permissões',
    shortSummary: 'Resposta única para erros na validação de convite',
    openIssue: 'Mensagens diferentes ao validar convite poderiam revelar códigos existentes.',
    actionTaken: 'Mesmo texto genérico para código errado, vencido, revogado ou outro e-mail.',
    validation: 'Testes comparam que todos os erros retornam mensagem idêntica.',
    status: 'resolved',
  },
  {
    id: 'SEC-13',
    priority: 'low',
    front: 'infra',
    frontLabel: 'Infra',
    shortSummary: 'SPF/DKIM/DMARC p=reject e Reply-To isolado',
    openIssue: 'E-mails enviados poderiam expor a conta Google usada no login.',
    actionTaken: 'Envio por subdomínio com SPF/DKIM/DMARC p=reject e Reply-To separado.',
    validation: 'E-mails oficiais saem e recebem resposta sem expor e-mail de login.',
    status: 'resolved',
  },
  {
    id: 'SEC-14',
    priority: 'low',
    front: 'infra',
    frontLabel: 'Infra',
    shortSummary: 'Mascara automática de segredos e notas nos logs',
    openIssue: 'Evitar que segredos ou notas clínicas acabem gravados nos logs.',
    actionTaken: 'Lista fixa de campos mascarados (tokens, senhas, CPF e textos clínicos).',
    validation: 'Configuração do logger revisada cobrindo campos pessoais e chaves.',
    status: 'resolved',
  },
];

export const FRONT_COUNTS: BriefingFrontCount[] = [
  {
    id: 'edge',
    label: 'Rede',
    total: AUDIT_FINDINGS.filter((f) => f.front === 'edge').length,
    resolved: AUDIT_FINDINGS.filter((f) => f.front === 'edge' && f.status === 'resolved').length,
    kept: AUDIT_FINDINGS.filter((f) => f.front === 'edge' && f.status === 'kept_as_is').length,
  },
  {
    id: 'auth',
    label: 'Login e Permissões',
    total: AUDIT_FINDINGS.filter((f) => f.front === 'auth').length,
    resolved: AUDIT_FINDINGS.filter((f) => f.front === 'auth' && f.status === 'resolved').length,
    kept: AUDIT_FINDINGS.filter((f) => f.front === 'auth' && f.status === 'kept_as_is').length,
  },
  {
    id: 'appsec',
    label: 'Aplicação e Uploads',
    total: AUDIT_FINDINGS.filter((f) => f.front === 'appsec').length,
    resolved: AUDIT_FINDINGS.filter((f) => f.front === 'appsec' && f.status === 'resolved').length,
    kept: AUDIT_FINDINGS.filter((f) => f.front === 'appsec' && f.status === 'kept_as_is').length,
  },
  {
    id: 'infra',
    label: 'Docker e Dependências',
    total: AUDIT_FINDINGS.filter((f) => f.front === 'infra').length,
    resolved: AUDIT_FINDINGS.filter((f) => f.front === 'infra' && f.status === 'resolved').length,
    kept: AUDIT_FINDINGS.filter((f) => f.front === 'infra' && f.status === 'kept_as_is').length,
  },
];

export const RULE_BREAK_SCENARIOS: BriefingRuleTest[] = [
  {
    index: '01',
    scenario: 'Tentar mudar próprio plano ou virar admin via requisição',
    result: 'Bloqueado',
    tone: 'ok',
    detail: 'Envia campos proibidos (role, plan, accountStatus, trialEndsAt) em alterações de perfil e resgate de convite. A validação descarta ou rejeita qualquer campo fora do permitido antes de chegar ao banco.',
  },
  {
    index: '02',
    scenario: 'Conta suspensa ou período de teste vencido tentando criar dados ou receber agendamento',
    result: '3 brechas fechadas',
    tone: 'fixed',
    detail: 'A checagem fechou três pontos: login de conta suspensa passou a retornar 403 sem abrir sessão, o link público de agendamento fecha automaticamente e as escritas operacionais ficam bloqueadas, mantendo leitura e exportação liberadas.',
  },
  {
    index: '03',
    scenario: 'Trocar papel na clínica ultrapassando limite do plano',
    result: 'Travado em transação',
    tone: 'fixed',
    detail: 'Ao tentar alterar o papel de membros (como adicionar recepção ou novos profissionais) acima do teto do plano, a operação roda em transação com trava no registro da clínica e recusa a mudança.',
  },
  {
    index: '04',
    scenario: 'Usar o mesmo convite duas vezes ao mesmo tempo ou gerar convite de dono',
    result: 'Travado no banco',
    tone: 'fixed',
    detail: 'Dispara duas aceitações simultâneas para o mesmo convite de uso único; a atualização atômica no banco garante que só a primeira conclui. Também barra com 403 qualquer tentativa de emitir convite com papel de dono.',
  },
  {
    index: '05',
    scenario: 'Admin da clínica tentando remover o dono ou acessar dados de outro profissional',
    result: 'Bloqueado (403)',
    tone: 'fixed',
    detail: 'Valida que um admin não consegue desativar o dono da clínica (403), que consultas e edições filtram sempre pelo profissional dono do dado e que rotas de /admin devolvem 404 para usuários comuns.',
  },
  {
    index: '06',
    scenario: 'Banco exposto ou rotas antigas/de teste ativas em produção',
    result: 'Isolado / 404',
    tone: 'ok',
    detail: 'Confere que o PostgreSQL roda isolado na rede interna sem porta publicada no host e que rotas antigas de gestão ou de desenvolvimento permanecem desligadas, retornando 404.',
  },
];

export const DEFERRED_DECISIONS: BriefingDeferredNote[] = [
  {
    title: 'Rate limit focado em vez de bloqueio global de bots',
    body: 'Bloqueio agressivo de bots no plano gratuito pode derrubar prévia de link no WhatsApp e a verificação do Google; preferi limitar direto as rotas de login, convite e agendamento público.',
  },
  {
    title: 'Leitura de prontuário preservada mesmo com plano vencido',
    body: 'Por regra do CFP e da LGPD, quando uma conta expira ela não pode mais criar novos registros, mas o psicólogo continua conseguindo consultar e exportar os dados dos pacientes. No /admin, aparecem só números gerais, sem nome nem dado de paciente.',
  },
  {
    title: 'DNSSEC pendente para fazer depois',
    body: 'Exige cadastrar a chave manualmente no Registro.br; deixei registrado como próximo passo planejado junto com a revisão anual das faixas de IP no proxy.',
  },
];

export const BRIEFING_COUNTS = {
  total: AUDIT_FINDINGS.length,
  resolved: AUDIT_FINDINGS.filter((f) => f.status === 'resolved').length,
  kept: AUDIT_FINDINGS.filter((f) => f.status === 'kept_as_is').length,
  high: AUDIT_FINDINGS.filter((f) => f.priority === 'high').length,
  highResolved: AUDIT_FINDINGS.filter((f) => f.priority === 'high' && f.status === 'resolved').length,
  medium: AUDIT_FINDINGS.filter((f) => f.priority === 'medium').length,
  low: AUDIT_FINDINGS.filter((f) => f.priority === 'low').length,
};
