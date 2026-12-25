import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_BASE_CSS,
  VERNAPSI_HEAD_ASSETS,
  VERNAPSI_PUBLIC_CHROME_SCRIPT,
  renderSocialMetaTags,
  renderVernaPsiFooter,
  renderVernaPsiHeader,
  serializeSafeJsonLd,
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

const LEGAL_UPDATED_AT = '25 de dezembro de 2026';
const LEGAL_UPDATED_ISO = '2026-12-25';

function renderLegalDocumentLayout(options: LegalDocumentOptions): string {
  const tocLinks = options.toc
    .map((item) => `<a class="toc-link" href="#${item.id}">${item.label}</a>`)
    .join('\n          ');

  const pageUrl = `${options.site.baseUrl}${options.canonicalPath}`;
  const legalJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${options.title} | VernaPsi`,
        description: options.subtitle,
        inLanguage: 'pt-BR',
        dateModified: LEGAL_UPDATED_ISO,
        isPartOf: {
          '@id': `${options.site.baseUrl}/#website`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${pageUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Início',
            item: `${options.site.baseUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: options.title,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${options.title} | VernaPsi</title>
  <link rel="canonical" href="${pageUrl}" />${renderSocialMetaTags({
    title: `${options.title} | VernaPsi`,
    description: options.subtitle,
    path: options.canonicalPath,
    site: options.site,
    robots: 'index',
  })}
  ${VERNAPSI_HEAD_ASSETS}
  <script type="application/ld+json">${serializeSafeJsonLd(legalJsonLd)}</script>
  <style>
    ${VERNAPSI_BASE_CSS}

    .doc-hero {
      padding-block: 44px 30px;
      border-bottom: 1px solid var(--rule);
    }

    .doc-hero > .wrap,
    .doc-layout {
      max-width: 1120px;
      margin-inline: auto;
    }

    .doc-breadcrumb {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.88rem;
      color: var(--ink-soft);
      margin-bottom: 12px;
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
      font-size: 1rem;
      color: var(--ink-soft);
      max-width: 68ch;
      margin: 0 0 12px;
      line-height: 1.65;
    }

    .doc-updated {
      font-size: 0.85rem;
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }

    .doc-layout {
      display: grid;
      grid-template-columns: 250px minmax(0, 1fr);
      gap: 48px;
      padding-block: 40px 12px;
      align-items: start;
    }

    .doc-toc-mobile {
      display: none;
    }

    .doc-toc {
      position: sticky;
      top: 92px;
      border-right: 1px solid var(--rule);
      padding-right: 20px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .doc-toc-title {
      font-size: 0.82rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--brand);
      margin: 0 0 8px;
    }

    .toc-link {
      font-size: 0.85rem;
      line-height: 1.42;
      color: var(--ink-soft);
      text-decoration: none;
      padding: 4px 0;
      transition: color 150ms ease;
    }

    .doc-article {
      max-width: 820px;
      min-width: 0;
    }

    .doc-section {
      scroll-margin-top: 88px;
    }

    .doc-section + .doc-section {
      margin-top: 32px;
      padding-top: 28px;
      border-top: 1px solid var(--rule);
    }

    .doc-section h2 {
      font-family: var(--font-display);
      font-size: 1.58rem;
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
      line-height: 1.66;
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
      border-left: 3px solid var(--brand);
      border-radius: 0 10px 10px 0;
      background: var(--paper-subtle);
      font-size: 0.93rem;
      line-height: 1.68;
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
  <script>
    (function () {
      var reduceMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
      ${VERNAPSI_PUBLIC_CHROME_SCRIPT}
    })();
  </script>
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
      'Como o VernaPsi protege os dados de psicólogos, clínicas e pacientes, com transparência sobre sigilo clínico, LGPD e integração com o Google.',
    updatedAt: LEGAL_UPDATED_AT,
    toc: [
      { id: 'sec-1', label: '1. Sobre esta Política' },
      { id: 'sec-2', label: '2. Papéis na LGPD' },
      { id: 'sec-3', label: '3. Autônomo, Sala e Clínica' },
      { id: 'sec-4', label: '4. Dados Tratados e Feriados Locais' },
      { id: 'sec-5', label: '5. Segurança e Sigilo na Prática' },
      { id: 'sec-6', label: '6. Integração com o Google' },
      { id: 'sec-7', label: '7. Suboperadores e Transferência Internacional' },
      { id: 'sec-8', label: '8. Retenção, Guarda CFP e Exclusão' },
      { id: 'sec-9', label: '9. Direitos dos Titulares e Contato' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Sobre esta Política</h2>
        <p>Esta Política de Privacidade explica, de forma clara e transparente, como o <strong>VernaPsi</strong> (acessível em <strong>${site.baseUrl}</strong>) coleta, protege e trata dados pessoais de psicólogos(as) legalmente habilitados no Brasil, equipes administrativas de clínicas e pacientes que utilizam os links públicos de agendamento e anamnese disponibilizados pelo profissional responsável.</p>
        <p>Nosso compromisso segue integralmente a Lei Geral de Proteção de Dados Pessoais (<strong>LGPD, Lei nº 13.709/2018</strong>), o Marco Civil da Internet (Lei nº 12.965/2014), as normas aplicáveis do Conselho Federal de Psicologia (CFP) e a política de dados de usuário das APIs do Google.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Papéis no Tratamento de Dados (LGPD)</h2>
        <p>Para que cada responsabilidade fique bem definida conforme os arts. 5º, VI e VII, da LGPD, os papéis de tratamento funcionam da seguinte maneira:</p>
        <ul>
          <li><strong>Dados de pacientes e registros clínicos:</strong> o <strong>psicólogo(a) ou a clínica responsável pelo atendimento é o Controlador</strong> dos dados pessoais e dos dados pessoais sensíveis de saúde de seus pacientes (arts. 5º, II, e 11 da LGPD). Cabe ao Controlador definir as finalidades do atendimento, informar o paciente e decidir sobre a guarda documental. O <strong>VernaPsi atua como Operador</strong>, fornecendo a infraestrutura segura, a criptografia e os recursos técnicos conforme as instruções do profissional.</li>
          <li><strong>Dados da conta do profissional e da clínica:</strong> o <strong>VernaPsi atua como Controlador</strong> exclusivamente em relação aos dados cadastrais, de acesso, segurança e faturamento da própria assinatura na plataforma.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Modelos de Operação, Sigilo Clínico e Controle de Acesso</h2>
        <p>O VernaPsi foi construído para respeitar o sigilo profissional da Psicologia em todos os formatos de trabalho:</p>
        <ul>
          <li><strong>Consultório autônomo:</strong> toda a conta — agenda, cadastro de pacientes, prontuário, documentos e financeiro — é individual e isolada, acessível apenas pelo profissional titular.</li>
          <li><strong>Sala compartilhada:</strong> quando psicólogos dividem salas físicas, a plataforma exibe aos colegas apenas a ocupação do espaço físico (<em>&ldquo;Sala ocupada&rdquo;</em>) para evitar choques de horário presencial. Nomes de pacientes, telefones, sessões online, valores e registros clínicos nunca são compartilhados entre profissionais.</li>
          <li><strong>Clínicas com equipe e recepção:</strong> mesmo quando a clínica conta com gestores, administradores ou recepcionistas, <strong>nenhum membro administrativo ou colega tem acesso a prontuários, evoluções, anamneses, transcrições ou documentos psicológicos de outro psicólogo</strong>. Perfis de recepção e gestão acessam estritamente os dados administrativos necessários para organização da agenda, check-in e, quando autorizados, rotina financeira — em conformidade com as normas do CFP e a LGPD.</li>
        </ul>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Categorias de Dados Tratados, Bases Legais e Feriados Locais</h2>
        <p>Tratamos apenas o mínimo necessário para a rotina do consultório e o cumprimento de deveres legais:</p>
        <ul>
          <li><strong>Dados da conta do profissional e da clínica:</strong> nome profissional, e-mail, foto de perfil, registro no CRP, telefone, endereço de atendimento, horários de expediente, logo e assinatura do papel timbrado, dados de recebimento via Pix e preferências da conta. <em>Base legal:</em> execução de contrato (art. 7º, V, da LGPD) e cumprimento de obrigação legal (art. 7º, II).</li>
          <li><strong>Dados administrativos de agendamento e financeiro:</strong> nome do paciente, WhatsApp/telefone, e-mail quando informado, CPF ou dados de responsável financeiro quando cadastrados para recibo, data, horário, modalidade (online ou presencial), situação da consulta e controle de pagamentos ou pacotes. <em>Base legal:</em> execução de contrato ou procedimentos preliminares (art. 7º, V) e consentimento quando aplicável (art. 7º, I).</li>
          <li><strong>Registros clínicos sensíveis:</strong> prontuário, anamnese online, evoluções por sessão, documentos psicológicos emitidos conforme a Resolução CFP nº 06/2019 e eventuais anotações ou transcrições vinculadas pelo profissional. <em>Base legal:</em> tutela da saúde por profissional habilitado (art. 11, II, &ldquo;f&rdquo;) e/ou consentimento específico do titular (art. 11, I), sob gestão do Controlador.</li>
          <li><strong>Registros de segurança e auditoria:</strong> endereço IP, navegador, identificadores de sessão, data e hora de acesso e trilha de ações administrativas em clínicas (como alterações de agenda ou permissões). <em>Base legal:</em> obrigação legal (art. 7º, II, da LGPD e art. 15 do Marco Civil da Internet) e prevenção a fraudes e proteção da conta (art. 7º, IX).</li>
          <li><strong>Feriados nacionais, estaduais e municipais:</strong> o catálogo de feriados brasileiros utilizado para bloqueio de datas opera <strong>localmente dentro da própria plataforma</strong>, sem enviar nomes de pacientes, endereços ou quaisquer dados pessoais a serviços externos de terceiros.</li>
        </ul>
        <p><strong>O VernaPsi não vende, não aluga e nunca utiliza dados pessoais ou clínicos para publicidade ou treinamento de modelos de inteligência artificial.</strong></p>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Segurança e Sigilo na Prática</h2>
        <p>Em alinhamento ao art. 46 da LGPD e à sensibilidade dos dados de saúde, aplicamos múltiplas camadas práticas de proteção:</p>
        <ul>
          <li><strong>Criptografia forte em repouso:</strong> prontuários, evoluções clínicas, anamneses, transcrições de sessão e credenciais de integração com o Google são protegidos com criptografia de ponta em repouso antes de serem gravados.</li>
          <li><strong>Criptografia em trânsito (HTTPS/TLS):</strong> todas as informações trafegam criptografadas entre o navegador do usuário e os servidores da plataforma.</li>
          <li><strong>Isolamento estrito entre contas e papéis:</strong> cada profissional acessa apenas os próprios pacientes e registros clínicos, com bloqueio no servidor contra qualquer tentativa de acesso indevido entre contas ou por perfis administrativos.</li>
          <li><strong>Zero dados clínicos no armazenamento local do navegador:</strong> o VernaPsi não salva nomes de pacientes, evoluções, prontuários ou valores financeiros no armazenamento local do navegador nem em cache offline (reservado exclusivamente a arquivos estáticos de interface).</li>
          <li><strong>Sessões ativas, auditoria e cópias de segurança:</strong> o acesso conta com cookies protegidos, expiração automática por inatividade, painel para encerramento remoto de sessões em outros dispositivos, registro de atividades administrativas em clínicas, proteções técnicas contra acessos e scripts não autorizados e backups criptografados periódicos.</li>
        </ul>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Integração com o Google (Login, Calendar e Meet)</h2>
        <p>Quando o profissional escolhe entrar com sua conta Google e ativar a sincronização da agenda, o VernaPsi solicita apenas as permissões indispensáveis ao funcionamento desses recursos:</p>
        <ul>
          <li><strong>Google Sign-In (perfil básico):</strong> nome, e-mail e foto da conta para autenticação segura.</li>
          <li><strong>Google Calendar:</strong> listar calendários disponíveis, criar opcionalmente um calendário dedicado apenas às consultas do consultório (para não misturar atendimentos com compromissos pessoais), realizar verificação de disponibilidade em períodos ocupados e criar, atualizar ou remover eventos de consulta na agenda escolhida.</li>
          <li><strong>Google Meet e transcrições (quando ativados):</strong> gerar automaticamente o link da sala do Google Meet em atendimentos online e vincular transcrições autorizadas pelo profissional à respectiva sessão.</li>
        </ul>
        <div class="policy-call-out">
          <strong>Conformidade com a Google API Services User Data Policy (Limited Use):</strong> O uso e a transferência para qualquer outro aplicativo das informações recebidas das APIs do Google pela plataforma <strong>VernaPsi</strong> (<code>${site.host}</code>) cumprem integralmente a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, incluindo os requisitos de <strong>Limited Use</strong> (Uso Limitado). Os dados obtidos das APIs do Google <strong>não são vendidos, não são utilizados para publicidade e não são usados para treinar modelos de inteligência artificial</strong>, nem compartilhados com terceiros, exceto quando estritamente necessário para entregar a funcionalidade solicitada pelo usuário, por obrigação legal ou mediante autorização expressa.
        </div>
        <p>O profissional pode desconectar a integração a qualquer momento nas configurações da conta ou revogar as permissões diretamente em <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/permissions</a>.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Suboperadores e Transferência Internacional</h2>
        <p>Compartilhamos dados apenas com fornecedores essenciais à entrega do serviço, sempre sob obrigações de sigilo e segurança:</p>
        <ul>
          <li><strong>Google LLC:</strong> autenticação via Google, sincronização com o Google Calendar e criação de salas do Google Meet, quando conectados pelo usuário.</li>
          <li><strong>Provedor de e-mail transacional:</strong> envio de confirmações de consulta, convites de acesso e lembretes operacionais.</li>
          <li><strong>Infraestrutura de nuvem e banco de dados:</strong> servidores gerenciados com acesso restrito, monitoramento contínuo e cópias de segurança criptografadas.</li>
        </ul>
        <p>Quando algum suboperador processa informações em servidores localizados fora do Brasil, a transferência internacional observa integralmente o <strong>art. 33 da LGPD</strong>, com salvaguardas contratuais e técnicas compatíveis com a legislação brasileira.</p>
      </section>

      <section id="sec-8" class="doc-section">
        <h2>8. Retenção, Guarda Legal de Prontuários e Exclusão</h2>
        <p>Mantemos os dados pelo período em que a conta estiver ativa e enquanto forem necessários ao atendimento das finalidades descritas:</p>
        <ul>
          <li><strong>Guarda mínima pelo CFP:</strong> de acordo com a <strong>Resolução CFP nº 01/2009</strong>, a guarda dos prontuários e registros documentais pelo prazo mínimo de <strong>5 (cinco) anos</strong> é obrigação legal e ética do psicólogo(a) Controlador. O VernaPsi disponibiliza exportação estruturada dos registros a qualquer momento para que o profissional mantenha sua própria cópia de segurança.</li>
          <li><strong>Logs de acesso e auditoria:</strong> mantidos pelo prazo mínimo previsto em lei para prevenção a incidentes e cumprimento de obrigações regulatórias.</li>
          <li><strong>Encerramento da conta:</strong> ao solicitar a exclusão da conta, os dados ativos são removidos de forma definitiva em até <strong>30 (trinta) dias</strong>, ressalvadas as hipóteses de conservação exigidas ou autorizadas pelo art. 16 da LGPD.</li>
        </ul>
      </section>

      <section id="sec-9" class="doc-section">
        <h2>9. Direitos dos Titulares, Incidentes e Contato (DPO)</h2>
        <p>Nos termos do <strong>art. 18 da LGPD</strong>, titulares podem solicitar confirmação de tratamento, acesso, correção, anonimização, bloqueio, eliminação de dados desnecessários, portabilidade e informações sobre compartilhamento, observadas as normas de guarda profissional da Psicologia. Quando o pedido envolver dados de atendimento de um paciente, ele deve ser dirigido prioritariamente ao psicólogo(a) ou clínica Controlador, contando com apoio técnico imediato do VernaPsi.</p>
        <p><strong>Incidentes de segurança:</strong> caso ocorra qualquer incidente capaz de gerar risco ou dano relevante aos titulares, atuaremos imediatamente na contenção técnica, notificaremos os profissionais afetados e apoiaremos as comunicações à ANPD e aos titulares conforme o <strong>art. 48 da LGPD</strong>.</p>
        <p><strong>Encarregado pelo Tratamento de Dados (DPO):</strong> dúvidas, solicitações de privacidade ou reportes de segurança podem ser enviados para <a href="mailto:${site.privacyEmail}">${site.privacyEmail}</a>. Para suporte técnico ou dúvidas sobre o uso da conta, fale com <a href="mailto:${site.supportEmail}">${site.supportEmail}</a>. Consulte também os nossos <a href="/termos">Termos de Uso</a>.</p>
      </section>
    `,
  });
}

export function renderTermsOfServicePage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  return renderLegalDocumentLayout({
    title: 'Termos de Uso',
    activePage: 'terms',
    canonicalPath: '/termos',
    site,
    subtitle:
      'Condições de uso do VernaPsi para psicólogos autônomos, consultórios compartilhados e clínicas, com clareza sobre responsabilidades, propriedade dos dados e integrações.',
    updatedAt: LEGAL_UPDATED_AT,
    toc: [
      { id: 'sec-1', label: '1. Objeto e Modalidades de Uso' },
      { id: 'sec-2', label: '2. Elegibilidade, CRP e Obrigações Clínicas' },
      { id: 'sec-3', label: '3. Salas, Clínicas, Recepção e Link Público' },
      { id: 'sec-4', label: '4. Financeiro e Relatórios Auxiliares' },
      { id: 'sec-5', label: '5. Conta, Segurança e Uso Aceitável' },
      { id: 'sec-6', label: '6. Propriedade dos Dados e Portabilidade' },
      { id: 'sec-7', label: '7. Disponibilidade, Responsabilidade e Foro' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Objeto e Modalidades de Uso</h2>
        <p>Estes Termos de Uso regulam o acesso e a utilização do <strong>VernaPsi</strong> (<strong>${site.baseUrl}</strong>), plataforma de gestão clínica e administrativa que atende três formatos de operação: <strong>consultório autônomo</strong>, <strong>sala compartilhada</strong> e <strong>clínica com múltiplos profissionais e recepção</strong> — reunindo agenda online, integração com Google Calendar e Google Meet, prontuário criptografado, emissão de documentos com papel timbrado, gestão de feriados locais e controle financeiro.</p>
        <div class="policy-call-out">
          <strong>Natureza estritamente tecnológica:</strong> O VernaPsi oferece software para apoio à organização do consultório. A plataforma <strong>não presta serviços psicológicos, psiquiátricos ou médicos</strong>, <strong>não substitui o julgamento clínico do profissional</strong> e <strong>não opera como canal de urgência ou emergência</strong>.
        </div>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Elegibilidade, Registro no CRP e Obrigações Clínicas</h2>
        <p>O uso das funcionalidades clínicas é destinado a psicólogos(as) legalmente habilitados no Brasil, com inscrição regular no respectivo <strong>Conselho Regional de Psicologia (CRP)</strong>. Ao utilizar o VernaPsi, o profissional compromete-se a:</p>
        <ul>
          <li>Manter cadastro verídico, registro no CRP regular e dados de atendimento atualizados;</li>
          <li>Observar o <strong>Código de Ética Profissional do Psicólogo</strong> e as normas do <strong>Conselho Federal de Psicologia (CFP)</strong>, em especial a <strong>Resolução CFP nº 01/2009</strong> (registro documental e guarda mínima de 5 anos) e a <strong>Resolução CFP nº 06/2019</strong> (elaboração de documentos psicológicos);</li>
          <li>Atuar como Controlador dos dados dos seus pacientes na LGPD, prestando informações claras e obtendo ciência ou consentimento adequado antes de enviar anamneses online, lembretes ou registrar transcrições de atendimento;</li>
          <li>Revisar cuidadosamente atestados, declarações, laudos, evoluções, cobranças Pix e recibos emitidos sob seu nome e CRP antes de entregá-los.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Salas Compartilhadas, Clínicas, Recepção e Link Público</h2>
        <p>Quando o VernaPsi é utilizado em formato de <strong>sala compartilhada</strong> ou <strong>clínica</strong>, aplicam-se as seguintes responsabilidades:</p>
        <ul>
          <li><strong>Responsabilidade do gestor ou titular do espaço:</strong> cabe ao responsável pela clínica ou consultório convidar apenas profissionais habilitados e membros administrativos autorizados, definir corretamente as permissões da recepção (como agenda e financeiro) e revogar imediatamente o acesso de qualquer membro que deixe a equipe;</li>
          <li><strong>Preservação do sigilo clínico:</strong> nenhum gestor, colega de sala ou recepcionista deve tentar acessar ou solicitar acesso ao prontuário de pacientes atendidos por outro psicólogo; cada profissional mantém guarda individual e exclusiva sobre suas evoluções e documentos clínicos;</li>
          <li><strong>Uso responsável do link público:</strong> o profissional ou clínica é responsável pelas informações divulgadas na página pública de agendamento (nome, especialidade, endereço, política de atendimento e horários disponíveis), devendo mantê-las atualizadas e compatíveis com as normas do CFP.</li>
        </ul>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Financeiro, Recibos e Relatórios Auxiliares (Receita Saúde)</h2>
        <p>Os recursos financeiros do VernaPsi — incluindo controle de sessões pagas e a receber, pacotes, repasses de clínica, cobrança por Pix, emissão de recibos e exportações de apoio ao <strong>Receita Saúde</strong> — têm <strong>caráter estritamente auxiliar</strong> para organização interna e conferência contábil.</p>
        <p>Esses relatórios <strong>não substituem a emissão oficial de recibos ou obrigações fiscais no aplicativo Receita Saúde, no Carnê-Leão Web (e-CAC) ou junto à contabilidade do profissional ou da clínica</strong>. A veracidade fiscal e a conferência de valores recebidos são de responsabilidade exclusiva do usuário.</p>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Conta, Segurança de Acesso e Uso Aceitável</h2>
        <p>A conta de acesso ao VernaPsi é <strong>pessoal e intransferível</strong>. Cada psicólogo e cada membro da recepção deve utilizar credenciais próprias, protegendo seus dispositivos e encerrando sessões ativas sempre que necessário.</p>
        <p>Não é permitido utilizar a plataforma para finalidades ilícitas, compartilhar senhas ou acessos, tentar contornar restrições de sigilo entre contas ou papéis, explorar falhas técnicas ou realizar automações abusivas e envio de spam. O descumprimento poderá ensejar suspensão preventiva ou encerramento da conta.</p>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Propriedade dos Dados, Portabilidade e Encerramento</h2>
        <p><strong>Todos os dados cadastrais, financeiros e clínicos inseridos no VernaPsi pertencem integralmente ao profissional titular da conta</strong> (e aos respectivos titulares, nos limites da LGPD). O VernaPsi não reivindica titularidade sobre prontuários, evoluções, anamneses ou documentos produzidos pelo usuário.</p>
        <p>Você pode exportar seus registros estruturados diretamente no painel a qualquer momento — inclusive se uma licença estiver pausada ou em modo leitura — sendo recomendável manter cópias periódicas sob sua guarda para cumprir a Resolução CFP nº 01/2009. Ao solicitar o encerramento definitivo da conta, os dados ativos são excluídos em até <strong>30 (trinta) dias</strong>, ressalvadas as obrigações legais de retenção de logs e registros fiscais.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Disponibilidade, Terceiros, Limitação de Responsabilidade e Foro</h2>
        <p>Operamos em regime de melhor esforço, com monitoramento contínuo e rotinas regulares de backup criptografado. Recursos que dependem de serviços externos — como <strong>Google Calendar</strong>, <strong>Google Meet</strong>, envio de e-mail transacional e instituições bancárias para liquidação de <strong>Pix</strong> — estão sujeitos à disponibilidade e às regras desses fornecedores.</p>
        <p><strong>Limitação de Responsabilidade:</strong> nos limites da legislação brasileira, o VernaPsi não se responsabiliza por condutas clínicas ou éticas dos usuários, exatidão de lançamentos inseridos, ausência de consentimento dos pacientes, inadimplência em cobranças Pix ou indisponibilidades originadas em serviços de terceiros. Nenhuma cláusula destes Termos afasta direitos assegurados pelo <strong>Código de Defesa do Consumidor</strong> (Lei nº 8.078/1990) ou pela LGPD, quando aplicáveis.</p>
        <p>A marca, o código e o design do VernaPsi pertencem exclusivamente aos responsáveis pelo serviço. Estes Termos podem ser atualizados para refletir novos recursos ou exigências legais, com aviso prévio razoável e data de revisão sempre visível no topo desta página. Estes Termos seguem as leis do Brasil, elegendo-se o foro da comarca competente conforme a legislação vigente. Dúvidas de suporte podem ser enviadas para <a href="mailto:${site.supportEmail}">${site.supportEmail}</a> e contatos institucionais ou comerciais para <a href="mailto:${site.generalContactEmail}">${site.generalContactEmail}</a>. Para questões de privacidade e LGPD, consulte a nossa <a href="/privacidade">Política de Privacidade</a>.</p>
      </section>
    `,
  });
}
