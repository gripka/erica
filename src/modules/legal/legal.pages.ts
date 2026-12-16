import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_BASE_CSS,
  VERNAPSI_HEAD_ASSETS,
  renderSocialMetaTags,
  renderVernaPsiFooter,
  renderVernaPsiHeader,
} from './brand-theme';

interface TocItem {
  id: string;
  label: string;
}

interface LegalDocumentOptions {
  title: string;
  activePage: 'privacy' | 'terms';
  canonicalPath: string;
  subtitle: string;
  updatedAt: string;
  toc: TocItem[];
  bodyHtml: string;
  site: PublicSiteConfig;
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
  <title>${options.title} — VernaPsi</title>
  <link rel="canonical" href="${options.site.baseUrl}${options.canonicalPath}" />${renderSocialMetaTags({
    title: `${options.title} — VernaPsi`,
    description: options.subtitle,
    path: options.canonicalPath,
    site: options.site,
  })}
  ${VERNAPSI_HEAD_ASSETS}
  <style>
    ${VERNAPSI_BASE_CSS}

    .doc-hero {
      padding-block: 48px 32px;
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

    @media (hover: hover) and (pointer: fine) {
      .doc-breadcrumb a:hover {
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .toc-link:hover {
        color: var(--brand);
      }
    }

    .doc-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(2.1rem, 3.8vw, 3rem);
      line-height: 1.1;
      letter-spacing: -0.02em;
      margin: 0 0 12px;
      color: var(--ink);
      overflow-wrap: anywhere;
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
      padding-block: 40px 12px;
      align-items: start;
    }

    .doc-toc-mobile {
      display: none;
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
      margin: 0 0 14px;
      font-size: 0.96rem;
      line-height: 1.72;
      color: var(--ink);
    }

    .doc-section p:last-child {
      margin-bottom: 0;
    }

    .doc-section ul {
      margin: 8px 0 14px;
      padding-left: 20px;
    }

    .doc-section li {
      margin-bottom: 9px;
      font-size: 0.95rem;
      line-height: 1.65;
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
      overflow-wrap: anywhere;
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
        padding-block: 28px 22px;
      }
      .doc-layout {
        grid-template-columns: 1fr;
        gap: 20px;
        padding-block: 22px 12px;
      }
      .doc-toc {
        display: none;
      }
      .doc-toc-mobile {
        display: block;
        background: var(--surface);
        border: 1px solid var(--rule);
        border-radius: 10px;
        overflow: hidden;
      }
      .doc-toc-summary {
        list-style: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 13px 16px;
        font-size: 0.92rem;
        font-weight: 600;
        color: var(--ink);
        cursor: pointer;
        user-select: none;
        min-height: 46px;
      }
      .doc-toc-summary::-webkit-details-marker {
        display: none;
      }
      .doc-toc-chevron {
        flex-shrink: 0;
        color: var(--ink-soft);
        transition: transform 160ms ease;
      }
      .doc-toc-mobile[open] .doc-toc-chevron {
        transform: rotate(180deg);
      }
      .doc-toc-mobile-list {
        display: flex;
        flex-direction: column;
        padding: 6px 16px 12px;
        border-top: 1px solid var(--rule);
      }
      .doc-toc-mobile[open] .doc-toc-mobile-list {
        animation: editorialReveal 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .toc-link {
        min-height: 44px;
        display: flex;
        align-items: center;
        border-bottom: 1px solid rgba(18, 35, 27, 0.06);
      }
      .toc-link:last-child {
        border-bottom: none;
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
  ${renderVernaPsiHeader(options.activePage)}

  <main class="main-content">
    <section class="doc-hero">
      <div class="wrap hero-reveal">
        <div class="doc-breadcrumb">
          <a href="/">VernaPsi</a>
          <span aria-hidden="true">/</span>
          <span>${options.title}</span>
        </div>
        <h1 class="doc-title">${options.title}</h1>
        <p class="doc-subtitle">${options.subtitle}</p>
        <div class="doc-updated">Última atualização: ${options.updatedAt}</div>
      </div>
    </section>

    <div class="wrap doc-layout">
      <details class="doc-toc-mobile reveal-stagger reveal-delay-1">
        <summary class="doc-toc-summary">
          <span>Neste documento</span>
          <svg class="doc-toc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </summary>
        <nav class="doc-toc-mobile-list" aria-label="Sumário do documento">
          ${tocLinks}
        </nav>
      </details>

      <aside class="doc-toc reveal-stagger reveal-delay-1" aria-label="Sumário do documento">
        <h2 class="doc-toc-title">Neste documento</h2>
        ${tocLinks}
      </aside>

      <article class="doc-article reveal-stagger reveal-delay-2">
        ${options.bodyHtml}
      </article>
    </div>
  </main>

  ${renderVernaPsiFooter(options.site)}
</body>
</html>`;
}

export function renderPrivacyPolicyPage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  return renderLegalDocumentLayout({
    title: 'Política de Privacidade',
    activePage: 'privacy',
    canonicalPath: '/privacidade',
    site,
    subtitle:
      'Como a VernaPsi coleta, protege e trata dados pessoais e informações da integração com o Google Calendar em conformidade com a LGPD.',
    updatedAt: '08 de dezembro de 2026',
    toc: [
      { id: 'sec-1', label: '1. Identificação da Plataforma' },
      { id: 'sec-2', label: '2. Dados Tratados' },
      { id: 'sec-3', label: '3. Finalidade do Tratamento' },
      { id: 'sec-4', label: '4. Integração com Google Calendar (Limited Use)' },
      { id: 'sec-5', label: '5. Segurança e Segregação de Dados' },
      { id: 'sec-6', label: '6. Direitos dos Titulares (LGPD)' },
      { id: 'sec-7', label: '7. Revogação de Acesso e Exclusão' },
      { id: 'sec-8', label: '8. Contato em Privacidade' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Identificação da Plataforma</h2>
        <p>Esta Política de Privacidade aplica-se à plataforma de agendamento e gestão psicológica <strong>VernaPsi</strong>, disponível em <strong>${site.baseUrl}</strong>, destinada a psicólogos(as) devidamente inscritos no Conselho Regional de Psicologia e aos pacientes que agendam ou acompanham seus atendimentos por meio dos links públicos disponibilizados por cada profissional.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Dados Tratados</h2>
        <p>A VernaPsi coleta apenas as informações necessárias para viabilizar o agendamento e a gestão do consultório:</p>
        <ul>
          <li><strong>Dados cadastrais do profissional:</strong> nome de exibição, e-mail, identificador e foto da conta Google utilizada no acesso, número de registro profissional (CRP), telefone/WhatsApp, endereço de atendimento, configurações de agenda, dados para cobrança por Pix e autorizações OAuth do Google Calendar.</li>
          <li><strong>Dados de agendamento do paciente:</strong> nome, telefone/WhatsApp, e-mail opcional, data, horário, modalidade da sessão (online ou presencial), registro de consentimento LGPD e informações administrativas da consulta.</li>
          <li><strong>Registros clínicos:</strong> anamnese, histórico, evoluções de sessão, documentos emitidos e eventuais transcrições ou anotações vinculadas ao atendimento pelo profissional, sob sua responsabilidade exclusiva.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Finalidade do Tratamento</h2>
        <p>Os dados são tratados exclusivamente para:</p>
        <ul>
          <li>Permitir o agendamento, aprovação, confirmação, reagendamento e cancelamento de sessões entre paciente e profissional;</li>
          <li>Sincronizar horários ocupados e eventos de consulta com o Google Calendar autorizado pelo profissional, inclusive com geração de link do Google Meet quando habilitado;</li>
          <li>Viabilizar ao profissional a gestão de seus pacientes, cobranças por Pix, recibos e prontuário privativo;</li>
          <li>Enviar comunicações operacionais relacionadas às consultas agendadas.</li>
        </ul>
        <p><strong>A VernaPsi não vende, aluga, compartilha nem utiliza dados de profissionais ou pacientes para fins publicitários ou perfilamento comercial.</strong></p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Integração com Google Calendar e Google APIs (Limited Use)</h2>
        <p>Quando o profissional conecta sua conta Google, a plataforma solicita autorização estritamente para as ações necessárias à rotina da agenda:</p>
        <ul>
          <li>Identificar a conta autenticada (nome, e-mail e foto de perfil);</li>
          <li>Listar os calendários da conta e, quando solicitado pelo profissional, criar uma agenda dedicada para atendimentos;</li>
          <li>Consultar disponibilidade de horários (FreeBusy) e criar, atualizar ou remover eventos de consulta e links do Google Meet na agenda escolhida.</li>
        </ul>
        <div class="policy-call-out">
          <strong>Conformidade com a Google API Services User Data Policy:</strong> O uso e a transferência para qualquer outro aplicativo das informações recebidas das APIs do Google pela plataforma <strong>VernaPsi</strong> (<code>${site.host}</code>) seguem integralmente a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, incluindo os requisitos de <strong>Limited Use</strong>. Os dados obtidos via Google APIs não são vendidos, não são utilizados para publicidade nem para treinamento de modelos de inteligência artificial, e não são compartilhados com terceiros, salvo quando indispensável à operação do serviço, mediante consentimento ou por obrigação legal.
        </div>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Segurança, Sigilo e Segregação de Dados</h2>
        <p>A VernaPsi adota controles técnicos e administrativos compatíveis com a sensibilidade dos dados de saúde:</p>
        <ul>
          <li><strong>Isolamento por conta profissional:</strong> cada profissional acessa exclusivamente seus próprios agendamentos, pacientes, prontuários, documentos e configurações, sem acesso cruzado entre contas.</li>
          <li><strong>Criptografia forte em repouso e em trânsito:</strong> credenciais de acesso às APIs do Google, prontuários, evoluções clínicas, transcrições de sessão e demais registros clínicos sensíveis são armazenados com criptografia autenticada e trafegam sob proteção TLS/HTTPS.</li>
          <li><strong>Controles de acesso e sigilo operacional:</strong> sessões autenticadas utilizam cookies assinados com expiração, restrição de cache em páginas restritas e proteção contra exposição indevida em registros de sistema.</li>
        </ul>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Direitos dos Titulares sob a LGPD (Lei nº 13.709/2018)</h2>
        <p>Nos atendimentos psicológicos, o profissional responsável atua como <strong>Controlador</strong> dos dados cadastrais e clínicos de seus pacientes, cabendo à plataforma o papel de <strong>Operadora</strong> da infraestrutura tecnológica.</p>
        <p>Nos termos da Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018), os titulares podem exercer seus direitos de confirmação de tratamento, acesso, retificação, portabilidade em formato estruturado, revogação de consentimento e eliminação de dados desnecessários, observadas as obrigações legais e normativas de guarda documental aplicáveis à Psicologia.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Revogação de Acesso e Exclusão de Dados</h2>
        <p>O profissional pode desconectar sua conta Google ou alterar a agenda vinculada nas configurações do painel, bem como revogar todas as permissões concedidas ao aplicativo a qualquer momento em <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/permissions</a>.</p>
        <p>Pacientes que desejarem corrigir ou solicitar a exclusão de seus dados podem procurar diretamente o profissional responsável pelo atendimento ou escrever para o canal abaixo.</p>
      </section>

      <section id="sec-8" class="doc-section">
        <h2>8. Canal de Contato e Suporte em Privacidade</h2>
        <p>Para solicitações relacionadas à LGPD, dúvidas sobre esta Política de Privacidade ou suporte técnico, escreva para <a href="mailto:${site.contactEmail}">${site.contactEmail}</a> ou acesse <a href="${site.baseUrl}">${site.baseUrl}</a>.</p>
      </section>
    `,
  });
}

export function renderTermsOfServicePage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  return renderLegalDocumentLayout({
    title: 'Termos de Serviço',
    activePage: 'terms',
    canonicalPath: '/termos',
    site,
    subtitle:
      'Condições de uso da plataforma de agendamento e gestão psicológica VernaPsi.',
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
        <p>A plataforma <strong>VernaPsi</strong>, disponível em <strong>${site.baseUrl}</strong>, disponibiliza a profissionais de psicologia ferramentas para publicação de agenda online, recebimento de pedidos de consulta, sincronização com Google Calendar e Google Meet, controle financeiro e registro clínico protegido.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Responsabilidades do Profissional</h2>
        <p>Ao utilizar a VernaPsi, o profissional compromete-se a:</p>
        <ul>
          <li>Manter seus dados cadastrais e de registro atualizados e zelar pela segurança da conta Google conectada ao painel;</li>
          <li>Atuar em conformidade com o Código de Ética Profissional do Psicólogo e com as resoluções do <strong>Conselho Federal de Psicologia (CFP)</strong>, inclusive a Resolução CFP nº 06/2019 na elaboração e guarda de documentos e prontuários psicológicos;</li>
          <li>Obter o consentimento adequado do paciente antes de coletar dados de atendimento ou incluir transcrições e notas de sessão no sistema;</li>
          <li>Revisar quaisquer documentos, declarações, recibos ou cobranças emitidos em seu nome.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Uso Adequado da Plataforma</h2>
        <p>Não é permitido utilizar a plataforma para finalidades ilícitas, envio de mensagens não solicitadas, tentativa de acesso indevido a contas de terceiros ou qualquer prática que comprometa a estabilidade do serviço. Contas em descumprimento poderão ser suspensas para proteção dos usuários.</p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Integrações com Serviços de Terceiros</h2>
        <p>A sincronização com o Google Calendar, criação de agenda dedicada e geração automática de reuniões no Google Meet dependem de serviços prestados por terceiros e de sua disponibilidade técnica. O vínculo com a conta Google pode ser desconectado ou alterado pelo profissional a qualquer momento.</p>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Disponibilidade, Manutenção e Backups</h2>
        <p>Mantemos rotinas regulares de manutenção e cópia de segurança (backup) para preservar a integridade dos dados. Eventuais janelas de manutenção ou falhas de rede externas podem ocasionar indisponibilidades temporárias, recomendando-se que o profissional também exporte periodicamente seus registros pela opção disponível na ficha do paciente.</p>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Limitações de Responsabilidade</h2>
        <p>A VernaPsi fornece suporte administrativo e organizacional ao consultório, não presta atendimento psicológico direto, não substitui o julgamento clínico do profissional e não se responsabiliza por decisões terapêuticas, conteúdo inserido pelos usuários ou instabilidades decorrentes de serviços externos.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Alterações dos Termos e Contato</h2>
        <p>Estes Termos de Serviço podem ser atualizados para acompanhar melhorias da plataforma ou exigências legais, mantendo-se a data da revisão vigente no início da página. Dúvidas podem ser encaminhadas para <a href="mailto:${site.contactEmail}">${site.contactEmail}</a>.</p>
      </section>
    `,
  });
}
