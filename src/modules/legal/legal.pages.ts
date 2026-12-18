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

const LEGAL_UPDATED_AT = '16 de dezembro de 2026';
const LEGAL_UPDATED_ISO = '2026-12-16';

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
      max-width: 68ch;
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
      'Política de Privacidade do VernaPsi: papéis na LGPD, criptografia de prontuários, regras do CFP e conformidade com a Google API Limited Use.',
    updatedAt: LEGAL_UPDATED_AT,
    toc: [
      { id: 'sec-1', label: '1. Escopo e Identificação' },
      { id: 'sec-2', label: '2. Papéis de Tratamento (LGPD)' },
      { id: 'sec-3', label: '3. Categorias de Dados e Bases Legais' },
      { id: 'sec-4', label: '4. Medidas Técnicas de Segurança' },
      { id: 'sec-5', label: '5. Google APIs e Limited Use' },
      { id: 'sec-6', label: '6. Suboperadores e Transferência Internacional' },
      { id: 'sec-7', label: '7. Retenção, Guarda CFP e Exclusão' },
      { id: 'sec-8', label: '8. Direitos dos Titulares e Incidentes' },
      { id: 'sec-9', label: '9. Encarregado (DPO) e Contato' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Escopo e Identificação da Plataforma</h2>
        <p>Esta Política de Privacidade regula o tratamento de dados pessoais realizado na plataforma <strong>VernaPsi</strong>, acessível em <strong>${site.baseUrl}</strong>, destinada a psicólogos(as) legalmente habilitados no Brasil e aos pacientes que utilizam os links públicos de agendamento e formulários de anamnese disponibilizados pelo profissional responsável.</p>
        <p>O tratamento de dados observa a Lei Geral de Proteção de Dados Pessoais (<strong>LGPD, Lei nº 13.709/2018</strong>), o Marco Civil da Internet (Lei nº 12.965/2014), as diretrizes aplicáveis do Conselho Federal de Psicologia (CFP) e a Google API Services User Data Policy.</p>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Papéis de Tratamento (Controlador e Operador)</h2>
        <p>Para plena clareza jurídica nos termos dos arts. 5º, VI e VII, da LGPD, os papéis de tratamento são divididos conforme a natureza dos dados:</p>
        <ul>
          <li><strong>Dados de pacientes e registros clínicos sensíveis:</strong> o <strong>Psicólogo(a) titular da conta é o Controlador</strong> dos dados pessoais e dos dados pessoais sensíveis de saúde de seus pacientes (arts. 5º, II, e 11 da LGPD), definindo as finalidades clínicas, a base legal, os avisos de privacidade e o tempo de guarda. O <strong>VernaPsi atua estritamente como Operador</strong>, executando a hospedagem, a cifragem e o processamento técnico segundo as configurações e instruções do profissional.</li>
          <li><strong>Dados da conta do profissional:</strong> o <strong>VernaPsi atua como Controlador</strong> exclusivamente em relação aos dados cadastrais, de autenticação, logs de acesso, segurança e eventual faturamento da conta do próprio profissional na plataforma.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Categorias de Dados Tratados e Bases Legais</h2>
        <p>Coletamos apenas os dados necessários ao funcionamento seguro do consultório e ao cumprimento de obrigações legais:</p>
        <ul>
          <li><strong>Dados da conta do profissional:</strong> nome de exibição, e-mail, identificador e foto da conta Google utilizada na autenticação, número de registro no CRP, telefone, endereço de atendimento, regras de expediente, dados para recebimento via Pix e autorização de integração com o Google Calendar. <em>Base legal:</em> execução de contrato (art. 7º, V, da LGPD) e cumprimento de obrigação legal (art. 7º, II).</li>
          <li><strong>Dados operacionais de agendamento:</strong> nome do paciente, telefone/WhatsApp, e-mail quando informado, data, horário, modalidade (online ou presencial), status da consulta, histórico de pagamentos/pacotes e registro de ciência/consentimento no agendamento público. <em>Base legal:</em> execução de contrato ou procedimentos preliminares (art. 7º, V) e consentimento quando aplicável (art. 7º, I).</li>
          <li><strong>Dados clínicos sensíveis de saúde:</strong> prontuário, anamnese online, queixa principal, evoluções por sessão, documentos psicológicos emitidos conforme a Resolução CFP nº 06/2019 e eventuais notas ou transcrições de atendimento inseridas ou vinculadas pelo profissional. <em>Base legal:</em> tutela da saúde realizada por profissional de saúde habilitado (art. 11, II, "f") e/ou consentimento específico e destacado do titular (art. 11, I), sob gestão do Controlador.</li>
          <li><strong>Logs técnicos de segurança e auditoria:</strong> endereço IP, agente de usuário, identificadores de sessão, data e hora de acesso e eventos críticos de autenticação/operação. <em>Base legal:</em> cumprimento de obrigação legal (art. 7º, II, da LGPD e art. 15 do Marco Civil da Internet) e legítimo interesse na prevenção de fraudes e segurança da informação (art. 7º, IX).</li>
        </ul>
        <p><strong>A VernaPsi não comercializa, aluga nem utiliza dados pessoais ou clínicos para publicidade comportamental, perfilamento comercial ou treinamento de modelos de inteligência artificial.</strong></p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Medidas Técnicas e Administrativas de Segurança</h2>
        <p>Em conformidade com o art. 46 da LGPD e com a natureza sensível das informações de saúde, o VernaPsi aplica camadas reais de proteção técnica:</p>
        <ul>
          <li><strong>Criptografia forte em repouso:</strong> prontuários, evoluções clínicas, anamneses, transcrições de sessão e credenciais de integração com o Google são cifrados com criptografia autenticada antes do armazenamento em banco de dados.</li>
          <li><strong>Criptografia em trânsito (HTTPS/TLS):</strong> toda comunicação entre navegador, servidor da aplicação e serviços externos trafega sob protocolo HTTPS/TLS atualizado.</li>
          <li><strong>Isolamento lógico estrito por conta profissional:</strong> consultas, fichas de pacientes, prontuários, documentos e lançamentos financeiros ficam segregados por conta autenticada, impedindo acesso cruzado entre profissionais.</li>
          <li><strong>Sessões revogáveis e expiração por inatividade:</strong> cookies de sessão protegidos e assinados, expiração automática por inatividade e gerenciamento no painel para encerramento remoto de sessões ativas.</li>
          <li><strong>Proteção contra acessos e scripts não autorizados:</strong> validação de origem em operações de escrita e proteções técnicas contra acessos e scripts não autorizados em todas as páginas da plataforma.</li>
          <li><strong>Zero dados clínicos no armazenamento local do navegador:</strong> o sistema não persiste nomes de pacientes, prontuários, evoluções ou valores clínicos no armazenamento local do navegador nem em cache offline (restrito apenas a recursos estáticos de interface).</li>
        </ul>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Integração com APIs do Google e Cláusula Limited Use</h2>
        <p>Quando o profissional opta por autenticar-se e conectar sua conta Google, o VernaPsi solicita exclusivamente os escopos necessários às funcionalidades habilitadas:</p>
        <ul>
          <li><strong>Autenticação segura da conta Google (perfil básico):</strong> nome, endereço de e-mail e foto de perfil para criação e acesso à conta do profissional.</li>
          <li><strong>Google Calendar:</strong> listar calendários da conta, criar e colorir uma agenda dedicada para o consultório quando solicitado, consultar períodos ocupados (verificação de disponibilidade) e criar, atualizar ou remover eventos de consulta na agenda selecionada.</li>
          <li><strong>Google Meet e transcrições (quando habilitados):</strong> gerar automaticamente o link da sala Google Meet para sessões online e importar ou vincular transcrições autorizadas pelo profissional ao prontuário da sessão correspondente.</li>
        </ul>
        <div class="policy-call-out">
          <strong>Google API Services User Data Policy (Limited Use):</strong> O uso e a transferência para qualquer outro aplicativo das informações recebidas das APIs do Google pela plataforma <strong>VernaPsi</strong> (<code>${site.host}</code>) cumprem integralmente a <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, incluindo os requisitos de <strong>Limited Use</strong>. Os dados obtidos via APIs do Google <strong>não são vendidos, não são usados para publicidade e não são utilizados para treinar modelos de inteligência artificial</strong>, nem compartilhados com terceiros, salvo quando estritamente indispensável à entrega da funcionalidade solicitada pelo usuário, por obrigação legal ou mediante autorização expressa.
        </div>
        <p>O profissional pode desconectar a integração no painel da conta ou revogar o acesso diretamente em sua conta Google pelo endereço <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/permissions</a>.</p>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Suboperadores, Compartilhamento e Transferência Internacional</h2>
        <p>O VernaPsi compartilha dados apenas com suboperadores técnicos estritamente necessários à operação do serviço e sob obrigações de confidencialidade e segurança:</p>
        <ul>
          <li><strong>Google LLC:</strong> autenticação da conta Google, sincronização com Google Calendar e geração de reuniões/integrações do Google Meet, quando conectados pelo profissional.</li>
          <li><strong>Provedor de e-mail transacional:</strong> envio de confirmações de agendamento, notificações operacionais e lembretes de consulta relacionados aos atendimentos.</li>
          <li><strong>Infraestrutura de hospedagem e banco de dados:</strong> servidores gerenciados com acesso restrito, cópias de segurança criptografadas e monitoramento técnico.</li>
        </ul>
        <p>Alguns desses provedores podem processar dados em servidores situados fora do Brasil. Nesses casos, a transferência internacional observa os requisitos do <strong>art. 33 da LGPD</strong>, adotando fornecedores com padrão adequado de proteção de dados e salvaguardas contratuais e técnicas equivalentes.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Retenção, Guarda Legal de Prontuários e Exclusão</h2>
        <p>Os dados permanecem armazenados enquanto a conta do profissional estiver ativa e forem necessários às finalidades informadas:</p>
        <ul>
          <li><strong>Guarda mínima de prontuários psicológicos:</strong> nos termos da <strong>Resolução CFP nº 01/2009</strong>, a guarda dos registros documentais e prontuários psicológicos pelo prazo mínimo de <strong>5 (cinco) anos</strong> é dever legal e ético do psicólogo(a) Controlador. O profissional pode exportar seus registros estruturados a qualquer momento pelo painel para manutenção de cópia própria.</li>
          <li><strong>Logs de acesso:</strong> registros de conexão e auditoria de segurança são mantidos pelo prazo mínimo previsto em lei para proteção contra fraudes e cumprimento de obrigações regulatórias.</li>
          <li><strong>Encerramento e exclusão definitiva:</strong> mediante solicitação de encerramento da conta pelo profissional, os dados ativos serão excluídos de forma definitiva no prazo de até 30 (trinta) dias, ressalvadas as hipóteses de conservação autorizadas ou exigidas pelo art. 16 da LGPD.</li>
        </ul>
      </section>

      <section id="sec-8" class="doc-section">
        <h2>8. Direitos dos Titulares (Art. 18) e Incidentes de Segurança (Art. 48)</h2>
        <p>Em conformidade com o <strong>art. 18 da LGPD</strong>, os titulares de dados pessoais podem solicitar confirmação da existência de tratamento, acesso aos dados, correção de informações incompletas ou desatualizadas, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade em formato estruturado, informação sobre compartilhamento e revogação de consentimento, observadas as normas de guarda documental da Psicologia.</p>
        <p>Quando a solicitação envolver dados clínicos ou de agendamento vinculados a um consultório, o paciente deve encaminhá-la prioritariamente ao <strong>psicólogo(a) Controlador</strong> responsável pelo atendimento; o VernaPsi prestará apoio técnico imediato ao profissional sempre que acionado.</p>
        <p><strong>Comunicação de incidentes de segurança:</strong> na hipótese de incidente de segurança que possa acarretar risco ou dano relevante aos titulares, o VernaPsi atuará imediatamente na contenção e remediação técnica, notificará os profissionais afetados e apoiará as comunicações à Autoridade Nacional de Proteção de Dados (ANPD) e aos titulares, nos termos do <strong>art. 48 da LGPD</strong>.</p>
      </section>

      <section id="sec-9" class="doc-section">
        <h2>9. Encarregado pelo Tratamento de Dados (DPO) e Contato</h2>
        <p>Para exercer direitos previstos na LGPD, esclarecer dúvidas sobre esta Política de Privacidade ou reportar questões de segurança, entre em contato com o canal de Encarregado pelo Tratamento de Dados (DPO) da VernaPsi pelo e-mail <a href="mailto:${site.contactEmail}">${site.contactEmail}</a> ou acesse <a href="${site.baseUrl}">${site.baseUrl}</a>.</p>
        <p>Consulte também os nossos <a href="/termos">Termos de Uso</a> para conhecer as regras contratuais e operacionais da plataforma.</p>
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
      'Termos de Uso do VernaPsi: elegibilidade com CRP, responsabilidades éticas e legais do psicólogo, propriedade dos dados e regras da plataforma.',
    updatedAt: LEGAL_UPDATED_AT,
    toc: [
      { id: 'sec-1', label: '1. Objeto e Escopo da Plataforma' },
      { id: 'sec-2', label: '2. Elegibilidade, CRP e Obrigações Clínicas' },
      { id: 'sec-3', label: '3. Conta, Segurança e Uso Aceitável' },
      { id: 'sec-4', label: '4. Propriedade dos Dados e Portabilidade' },
      { id: 'sec-5', label: '5. Disponibilidade, Backup e Terceiros' },
      { id: 'sec-6', label: '6. Limitação de Responsabilidade' },
      { id: 'sec-7', label: '7. Alterações, Rescisão, Foro e Contato' },
    ],
    bodyHtml: `
      <section id="sec-1" class="doc-section">
        <h2>1. Objeto e Escopo da Plataforma</h2>
        <p>Estes Termos de Uso regulam o acesso e a utilização do software <strong>VernaPsi</strong>, disponível em <strong>${site.baseUrl}</strong>, uma plataforma de apoio à gestão clínica e administrativa que oferece agendamento online, sincronização com Google Calendar e Google Meet, organização de prontuário criptografado, emissão de documentos psicológicos e controle financeiro com Pix e recibos.</p>
        <div class="policy-call-out">
          <strong>Escopo estritamente tecnológico:</strong> O VernaPsi fornece infraestrutura de software para organização do consultório. A plataforma <strong>não presta serviços psicológicos, psiquiátricos ou médicos</strong>, <strong>não substitui o julgamento clínico do profissional</strong> e <strong>não funciona como canal de atendimento a urgências ou emergências</strong>.
        </div>
      </section>

      <section id="sec-2" class="doc-section">
        <h2>2. Elegibilidade, Registro no CRP e Responsabilidade Profissional</h2>
        <p>O uso das funcionalidades clínicas do VernaPsi é restrito a profissionais legalmente habilitados ao exercício da Psicologia no Brasil, com inscrição ativa e regular no respectivo <strong>Conselho Regional de Psicologia (CRP)</strong>. Ao utilizar a plataforma, o profissional declara e compromete-se a:</p>
        <ul>
          <li>Manter cadastro verdadeiro, número de CRP regular e informações de atendimento atualizadas;</li>
          <li>Cumprir integralmente o <strong>Código de Ética Profissional do Psicólogo</strong> e as normas do <strong>Conselho Federal de Psicologia (CFP)</strong>, em especial a <strong>Resolução CFP nº 01/2009</strong> (registro documental e guarda mínima de 5 anos) e a <strong>Resolução CFP nº 06/2019</strong> (elaboração de documentos psicológicos);</li>
          <li>Atuar como Controlador dos dados pessoais e sensíveis de seus pacientes nos termos da LGPD, informando de maneira clara e obtendo ciência ou consentimento adequado antes de enviar formulários de anamnese online, ativar lembretes por e-mail ou registrar transcrições de atendimentos online;</li>
          <li>Revisar integralmente declarações, atestados, relatórios, laudos, cobranças Pix e recibos emitidos sob seu nome e registro profissional antes de entregá-los aos pacientes ou terceiros.</li>
        </ul>
      </section>

      <section id="sec-3" class="doc-section">
        <h2>3. Conta, Segurança de Acesso e Uso Aceitável</h2>
        <p>A conta de acesso ao painel do VernaPsi é <strong>pessoal e intransferível</strong>. O profissional é responsável pela guarda de suas credenciais Google, pela proteção dos dispositivos utilizados e pela gestão das sessões ativas, podendo revogar acessos remotamente a qualquer momento no painel da conta.</p>
        <p>É expressamente proibido utilizar o VernaPsi para:</p>
        <ul>
          <li>Finalidades ilícitas, fraudulentas ou incompatíveis com o exercício ético da Psicologia;</li>
          <li>Compartilhar login ou permitir o acesso de terceiros não autorizados a prontuários e dados clínicos;</li>
          <li>Tentar obter acesso não autorizado a dados de outras contas, contornar controles de segurança ou explorar vulnerabilidades do sistema;</li>
          <li>Executar automações abusivas, coleta automatizada de dados (scraping), sobrecarga proposital de requisições ou envio de mensagens não solicitadas (spam).</li>
        </ul>
        <p>O descumprimento destas regras poderá resultar na suspensão preventiva ou no encerramento da conta para proteção dos titulares e da integridade da plataforma.</p>
      </section>

      <section id="sec-4" class="doc-section">
        <h2>4. Propriedade dos Dados, Portabilidade e Encerramento</h2>
        <p><strong>Todos os dados cadastrais, financeiros e clínicos inseridos no VernaPsi pertencem integralmente ao profissional titular da conta</strong> (e aos respectivos titulares dos dados, nos limites da LGPD). O VernaPsi não reivindica titularidade sobre prontuários, evoluções, anamneses ou documentos gerados pelo usuário.</p>
        <p>O profissional tem direito à portabilidade e pode realizar a exportação estruturada dos registros diretamente no painel a qualquer momento, sendo recomendável manter cópias periódicas de segurança (backup) sob sua própria guarda para cumprimento da Resolução CFP nº 01/2009.</p>
        <p>Em caso de encerramento da conta solicitado pelo profissional, os dados ativos serão excluídos de forma definitiva no prazo de até <strong>30 (trinta) dias</strong> após a confirmação do encerramento, ressalvadas as obrigações legais de retenção aplicáveis a logs de acesso e registros fiscais.</p>
      </section>

      <section id="sec-5" class="doc-section">
        <h2>5. Disponibilidade, Manutenção e Integrações de Terceiros</h2>
        <p>O VernaPsi opera em regime de <strong>melhor esforço</strong>, com monitoramento contínuo e rotinas regulares de backup criptografado para preservar a integridade dos dados. Janelas programadas de manutenção técnica, atualizações de segurança ou falhas de conectividade externa podem causar interrupções temporárias.</p>
        <p>Recursos integrados a serviços de terceiros, incluindo <strong>Google Calendar</strong>, <strong>Google Meet</strong>, provedores de envio de e-mail transacional e instituições bancárias responsáveis pela liquidação de pagamentos via <strong>Pix</strong>, dependem da disponibilidade, das políticas e do funcionamento técnico desses respectivos fornecedores. O VernaPsi não garante a disponibilidade contínua nem se responsabiliza por falhas, alterações técnicas de integração ou indisponibilidades originadas nesses serviços externos.</p>
      </section>

      <section id="sec-6" class="doc-section">
        <h2>6. Limitação de Responsabilidade</h2>
        <p>Nos limites permitidos pela legislação brasileira, o VernaPsi não se responsabiliza por condutas profissionais, decisões clínicas ou terapêuticas, exatidão de informações inseridas pelos usuários, ausência de consentimento dos pacientes pelo Controlador, inadimplência de pacientes em cobranças Pix ou danos indiretos decorrentes de falhas de serviços externos.</p>
        <p>Nenhuma disposição destes Termos de Uso afasta ou reduz direitos indisponíveis previstos no Código de Defesa do Consumidor (Lei nº 8.078/1990) ou na LGPD (Lei nº 13.709/2018), quando aplicáveis à relação jurídica estabelecida.</p>
      </section>

      <section id="sec-7" class="doc-section">
        <h2>7. Propriedade Intelectual, Alterações, Rescisão e Foro</h2>
        <p>A marca VernaPsi, o código-fonte, a interface e os elementos visuais da plataforma são de titularidade exclusiva dos responsáveis pelo serviço, concedendo-se ao usuário licença limitada, revogável e não exclusiva de uso enquanto a conta permanecer ativa.</p>
        <p>Estes Termos de Uso podem ser atualizados para refletir evoluções técnicas ou exigências legais. Alterações relevantes serão comunicadas com aviso prévio razoável na plataforma ou por e-mail, mantendo-se sempre visível a data da última revisão no topo desta página.</p>
        <p>O profissional pode encerrar sua conta a qualquer momento. Estes Termos são regidos pelas leis da República Federativa do Brasil, elegendo-se o foro da comarca competente nos termos da legislação brasileira aplicável (inclusive observadas as regras de proteção ao consumidor, quando cabíveis). Dúvidas ou notificações podem ser enviadas para <a href="mailto:${site.contactEmail}">${site.contactEmail}</a>. Consulte também a nossa <a href="/privacidade">Política de Privacidade</a>.</p>
      </section>
    `,
  });
}
