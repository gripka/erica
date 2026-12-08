import {
  CLAREA_BASE_CSS,
  CLAREA_HEAD_ASSETS,
  renderClareaFooter,
  renderClareaHeader,
} from './brand-theme';

interface TocItem {
  id: string;
  label: string;
}

interface LegalDocumentOptions {
  title: string;
  activePage: 'privacy' | 'terms';
  subtitle: string;
  updatedAt: string;
  toc: TocItem[];
  bodyHtml: string;
}

function renderLegalDocumentLayout(options: LegalDocumentOptions): string {
  const tocLinks = options.toc
    .map((item) => `<a class="toc-link" href="#${item.id}">${item.label}</a>`)
    .join('\n          ');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${options.title} — Clarea Psicologia</title>
  ${CLAREA_HEAD_ASSETS}
  <style>
    ${CLAREA_BASE_CSS}

    .doc-hero {
      padding: 48px 0 32px;
      border-bottom: 1px solid var(--rule);
    }

    .doc-breadcrumb {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.88rem;
      color: var(--ink-soft);
      margin-bottom: 14px;
    }

    .doc-breadcrumb a {
      color: var(--brand);
      text-decoration: none;
      font-weight: 500;
    }

    .doc-breadcrumb a:hover {
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .doc-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(2.1rem, 3.8vw, 3rem);
      line-height: 1.1;
      letter-spacing: -0.02em;
      margin: 0 0 12px;
      color: var(--ink);
    }

    .doc-subtitle {
      font-size: 1.02rem;
      color: var(--ink-soft);
      max-width: 64ch;
      margin: 0 0 12px;
    }

    .doc-updated {
      font-size: 0.85rem;
      color: var(--ink-soft);
    }

    .doc-layout {
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr);
      gap: 48px;
      padding: 40px 0 12px;
      align-items: start;
    }

    .doc-toc {
      position: sticky;
      top: 24px;
      border-right: 1px solid var(--rule);
      padding-right: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .doc-toc-title {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--ink);
      margin: 0 0 6px;
    }

    .toc-link {
      font-size: 0.86rem;
      line-height: 1.4;
      color: var(--ink-soft);
      text-decoration: none;
      padding: 5px 0;
      transition: color 150ms ease;
    }

    .toc-link:hover {
      color: var(--brand);
    }

    .doc-article {
      max-width: 66ch;
      min-width: 0;
    }

    .doc-section {
      scroll-margin-top: 24px;
    }

    .doc-section + .doc-section {
      margin-top: 32px;
      padding-top: 28px;
      border-top: 1px solid var(--rule);
    }

    .doc-section h2 {
      font-family: var(--font-display);
      font-size: 1.55rem;
      font-weight: 600;
      line-height: 1.22;
      margin: 0 0 12px;
      color: var(--ink);
    }

    .doc-section p {
      margin: 0 0 12px;
      font-size: 0.96rem;
      color: var(--ink);
    }

    .doc-section p:last-child {
      margin-bottom: 0;
    }

    .doc-section ul {
      margin: 8px 0 12px;
      padding-left: 20px;
    }

    .doc-section li {
      margin-bottom: 8px;
      font-size: 0.95rem;
      color: var(--ink);
    }

    .doc-section a {
      color: var(--brand);
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 3px;
      overflow-wrap: anywhere;
    }

    .doc-section code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.86em;
      background: var(--paper-subtle);
      padding: 1px 5px;
      border-radius: 4px;
    }

    .policy-call-out {
      margin: 16px 0;
      padding: 16px 20px;
      border-left: 2px solid var(--brand);
      background: var(--paper-subtle);
      font-size: 0.93rem;
      color: var(--ink);
    }

    @media (max-width: 768px) {
      .doc-hero {
        padding: 32px 0 24px;
      }
      .doc-layout {
        grid-template-columns: 1fr;
        gap: 24px;
        padding-top: 28px;
      }
      .doc-toc {
        position: static;
        border-right: none;
        border-bottom: 1px solid var(--rule);
        padding-right: 0;
        padding-bottom: 18px;
      }
      .toc-link {
        min-height: 36px;
        display: inline-flex;
        align-items: center;
      }
    }

    @media (max-width: 480px) {
      .doc-section h2 {
        font-size: 1.38rem;
      }
      .policy-call-out {
        padding: 14px 16px;
      }
    }
  </style>
</head>
<body>
  ${renderClareaHeader(options.activePage)}

  <main class="main-content">
    <section class="doc-hero">
      <div class="wrap hero-reveal">
        <div class="doc-breadcrumb">
          <a href="/">Clarea</a>
          <span aria-hidden="true">/</span>
          <span>${options.title}</span>
        </div>
        <h1 class="doc-title">${options.title}</h1>
        <p class="doc-subtitle">${options.subtitle}</p>
        <div class="doc-updated">Última atualização: ${options.updatedAt}</div>
      </div>
    </section>

    <div class="wrap doc-layout">
      <aside class="doc-toc" aria-label="Sumário do documento">
        <h2 class="doc-toc-title">Neste documento</h2>
        ${tocLinks}
      </aside>

      <article class="doc-article">
        ${options.bodyHtml}
      </article>
    </div>
  </main>

  ${renderClareaFooter()}
</body>
</html>`;
}

export function renderPrivacyPolicyPage(): string {
  return renderLegalDocumentLayout({
    title: 'Política de Privacidade',
    activePage: 'privacy',
    subtitle:
      'Como a Clarea coleta, protege e trata dados pessoais e informações da integração com o Google Calendar em conformidade com a LGPD.',
    updatedAt: '08 de dezembro de 2026',
    toc: [
      { id: 'sec-1', label: '1. Identificação da Plataforma' },
      { id: 'sec-2', label: '2. Dados Pessoais Coletados' },
      { id: 'sec-3', label: '3. Finalidade do Uso dos Dados' },
      { id: 'sec-4', label: '4. Integração Google Calendar (Limited Use)' },
      { id: 'sec-5', label: '5. Segurança e Isolamento Multi-Tenant' },
      { id: 'sec-6', label: '6. Direitos dos Titulares (LGPD)' },
      { id: 'sec-7', label: '7. Revogação de Acesso e Exclusão' },
      { id: 'sec-8', label: '8. Contato em Privacidade' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Identificação da Plataforma</h2>
        <p>Esta Política de Privacidade aplica-se à plataforma de agendamento e gestão psicológica <strong>Clarea</strong> (<strong>Clarea Psicologia</strong>), acessível em <strong>https://agenda.ngtserver.com.br</strong>, destinada a psicólogos(as) devidamente habilitados e aos pacientes que agendam ou acompanham seus atendimentos por meio dos links públicos disponibilizados por cada profissional.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Dados Pessoais Coletados</h2>
        <p>Tratamos apenas os dados estritamente necessários para a prestação do serviço:</p>
        <ul>
          <li><strong>Dados de profissionais:</strong> nome de exibição, e-mail, identificador e foto de perfil da conta Google, registro profissional (CRP), telefone/WhatsApp, endereço de consultório, configurações de disponibilidade, preferências financeiras/Pix e tokens OAuth de integração com o Google Calendar (armazenados de forma criptografada).</li>
          <li><strong>Dados cadastrais e de agendamento de pacientes:</strong> nome, telefone/WhatsApp, e-mail opcional, data, horário, modalidade (online ou presencial), registro de consentimento LGPD e informações administrativas vinculadas à sessão.</li>
          <li><strong>Registros clínicos e transcrições:</strong> anamnese, histórico clínico, evoluções de sessão, documentos emitidos e eventuais transcrições ou notas de sessão anexadas pelo profissional, sob sua responsabilidade exclusiva.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Finalidade do Uso dos Dados</h2>
        <p>Os dados são utilizados exclusivamente para:</p>
        <ul>
          <li>Viabilizar a solicitação, aprovação, confirmação, reagendamento e cancelamento de consultas entre paciente e profissional;</li>
          <li>Sincronizar horários ocupados e eventos de atendimento com o Google Calendar autorizado pelo profissional, gerando links do Google Meet quando configurado;</li>
          <li>Permitir ao profissional gerenciar seu cadastro de pacientes, histórico financeiro/Pix, recibos e prontuário privativo;</li>
          <li>Enviar notificações operacionais estritamente ligadas às consultas agendadas.</li>
        </ul>
        <p><strong>A plataforma Clarea não vende, aluga, compartilha nem utiliza dados de profissionais ou pacientes para fins publicitários ou perfilamento comercial.</strong></p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Integração com Google Calendar e Google APIs (Limited Use)</h2>
        <p>Quando o profissional opta por conectar sua conta Google, solicitamos autorização OAuth apenas para as operações necessárias à agenda clínica:</p>
        <ul>
          <li>Identificar o profissional autenticado (nome, e-mail e foto de perfil);</li>
          <li>Listar os calendários disponíveis e, quando solicitado pelo profissional, criar uma agenda secundária exclusiva para atendimentos;</li>
          <li>Consultar intervalos ocupados (FreeBusy) para evitar conflitos de horário, além de criar, atualizar ou remover eventos de consulta e links do Google Meet no calendário selecionado.</li>
        </ul>
        <div class="policy-call-out">
          <strong>Conformidade com a Google API Services User Data Policy:</strong> O uso e a transferência para qualquer outro aplicativo das informações recebidas das APIs do Google pela plataforma <strong>Clarea</strong> (<code>agenda.ngtserver.com.br</code>) seguem integralmente a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, incluindo os requisitos de <strong>Limited Use</strong>. Os dados obtidos via Google APIs não são vendidos, não são usados para anúncios nem para treinamento de modelos de inteligência artificial generalistas, e não são transferidos a terceiros, salvo quando estritamente necessário para operar o serviço, mediante consentimento expresso ou por exigência legal.
        </div>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Segurança, Sigilo e Isolamento Multi-Tenant</h2>
        <p>Adotamos medidas técnicas e administrativas rigorosas para proteção dos dados:</p>
        <ul>
          <li><strong>Isolamento estrito por profissional (<code>professional_id</code>):</strong> cada profissional acessa exclusivamente seus próprios agendamentos, pacientes, prontuários, documentos e configurações.</li>
          <li><strong>Criptografia AES-256-GCM:</strong> tokens OAuth do Google Calendar e dados clínicos sensíveis (incluindo anamnese, histórico clínico, evoluções e transcrições/conteúdo de sessão) são criptografados com chave dedicada e autenticação por contexto do profissional antes da gravação em banco de dados.</li>
          <li><strong>Proteção de tráfego e registros:</strong> sessões protegidas por cookies assinados, cabeçalhos <code>Cache-Control: no-store</code> em rotas autenticadas e redação automática de campos sensíveis nos logs operacionais.</li>
        </ul>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Direitos dos Titulares sob a LGPD (Lei nº 13.709/2018)</h2>
        <p>No contexto dos atendimentos psicológicos, o profissional responsável atua como <strong>Controlador</strong> dos dados cadastrais e clínicos de seus pacientes, enquanto a plataforma atua como <strong>Operadora</strong> da infraestrutura tecnológica.</p>
        <p>Em conformidade com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018), os titulares podem exercer seus direitos de confirmação de tratamento, acesso, retificação, exportação/portabilidade em formato estruturado, revogação de consentimento e eliminação de dados desnecessários — respeitadas as obrigações legais de guarda de prontuário e normas do Conselho Federal de Psicologia (CFP).</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Revogação de Acesso e Exclusão de Dados</h2>
        <p>O profissional pode desconectar a conta Google ou alterar a agenda utilizada diretamente nas configurações do painel. A revogação integral das permissões concedidas ao aplicativo também pode ser feita a qualquer momento nas configurações da conta Google em <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/permissions</a>.</p>
        <p>Pacientes que desejarem atualizar ou solicitar a exclusão de dados vinculados a um atendimento devem entrar em contato diretamente com o profissional responsável ou utilizar o canal de privacidade abaixo.</p>
      </section>

      <section id="sec-8" class="doc-section">
        <h2>8. Canal de Contato e Suporte em Privacidade</h2>
        <p>Para dúvidas sobre esta Política de Privacidade, solicitações relacionadas à LGPD ou suporte técnico, entre em contato pelo e-mail <a href="mailto:privacidade@ngtserver.com.br">privacidade@ngtserver.com.br</a> ou pelo portal <a href="https://agenda.ngtserver.com.br">https://agenda.ngtserver.com.br</a>.</p>
      </section>
    `,
  });
}

export function renderTermsOfServicePage(): string {
  return renderLegalDocumentLayout({
    title: 'Termos de Serviço',
    activePage: 'terms',
    subtitle:
      'Condições de uso da plataforma de agendamento e gestão psicológica Clarea.',
    updatedAt: '08 de dezembro de 2026',
    toc: [
      { id: 'sec-1', label: '1. Objeto do Serviço' },
      { id: 'sec-2', label: '2. Responsabilidades do Profissional' },
      { id: 'sec-3', label: '3. Uso Adequado da Plataforma' },
      { id: 'sec-4', label: '4. Integrações com Terceiros' },
      { id: 'sec-5', label: '5. Disponibilidade e Backups' },
      { id: 'sec-6', label: '6. Limitações de Responsabilidade' },
      { id: 'sec-7', label: '7. Alterações e Contato' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Objeto do Serviço</h2>
        <p>A plataforma <strong>Clarea</strong> (<strong>Clarea Psicologia</strong>), disponível em <strong>https://agenda.ngtserver.com.br</strong>, oferece aos profissionais de psicologia ferramentas digitais para publicação de agenda online, recebimento de pedidos de agendamento, sincronização com Google Calendar e Google Meet, organização financeira e registro clínico criptografado.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Responsabilidades do Profissional</h2>
        <p>Ao utilizar o sistema, o profissional declara e compromete-se a:</p>
        <ul>
          <li>Manter informações cadastrais verdadeiras e atualizadas, bem como proteger o acesso à conta Google vinculada ao painel;</li>
          <li>Exercer suas atividades em estrita observância ao Código de Ética Profissional do Psicólogo e às resoluções vigentes do <strong>Conselho Federal de Psicologia (CFP)</strong>, incluindo a Resolução CFP nº 06/2019 na elaboração e guarda de registros e documentos psicológicos;</li>
          <li>Obter o devido consentimento informado de cada paciente antes de coletar dados para agendamento, enviar comunicações ou gravar e anexar transcrições ou notas de sessão na plataforma;</li>
          <li>Revisar o conteúdo de quaisquer evoluções, declarações, recibos ou cobranças emitidos sob sua autoria.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Uso Adequado da Plataforma</h2>
        <p>É proibido utilizar o serviço para finalidades ilícitas, envio de mensagens não solicitadas (spam), tentativa de acesso não autorizado a dados de outros profissionais ou interferência na disponibilidade técnica do ambiente. Contas em violação destes Termos poderão ser suspensas para preservação da segurança dos usuários.</p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Integrações com Serviços de Terceiros</h2>
        <p>Recursos opcionais como sincronização de calendário, criação de agenda dedicada, geração de links do Google Meet e notificações dependem de serviços externos (como as APIs do Google), sujeitos aos respectivos termos e disponibilidade técnica. O profissional pode conectar, reconectar ou revogar o vínculo com o Google Calendar a qualquer momento.</p>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Disponibilidade, Manutenção e Backups</h2>
        <p>Empregamos esforços contínuos para manter o serviço estável, seguro e acessível, com rotinas periódicas de cópia de segurança (backup) e isolamento lógico dos dados por profissional. Ainda assim, manutenções programadas ou eventos de força maior podem gerar indisponibilidades temporárias, sendo recomendável que o profissional mantenha cópias exportadas de seus registros essenciais usando a função de exportação disponível na ficha do paciente.</p>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Limitações de Responsabilidade</h2>
        <p>A plataforma atua exclusivamente como ferramenta tecnológica de suporte administrativo e organização clínica, não substituindo o julgamento técnico do profissional de psicologia, não prestando atendimento clínico direto e não assumindo responsabilidade por decisões terapêuticas, conteúdo inserido pelos usuários ou falhas decorrentes de conectividade de terceiros.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Alterações dos Termos e Contato</h2>
        <p>Estes Termos de Serviço podem ser atualizados periodicamente para refletir melhorias funcionais ou exigências legais, mantendo-se sempre a data da última revisão no topo desta página. Em caso de dúvidas, entre em contato pelo e-mail <a href="mailto:privacidade@ngtserver.com.br">privacidade@ngtserver.com.br</a>.</p>
      </section>
    `,
  });
}
