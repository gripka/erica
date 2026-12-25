import {
  PublicSiteConfig,
  resolvePublicSiteConfig,
} from '../../config/public-url';
import {
  OG_IMAGE_PATH,
  VERNAPSI_HEAD_ASSETS,
  VERNAPSI_PUBLIC_CHROME_SCRIPT,
  VERNAPSI_BASE_CSS,
  renderSocialMetaTags,
  renderVernaPsiFooter,
  renderVernaPsiHeader,
  serializeSafeJsonLd,
} from './brand-theme';

interface HomeFaqItem {
  question: string;
  answer: string;
}

const HOME_FAQ_ITEMS: HomeFaqItem[] = [
  {
    question: 'A agenda evita choques com meus compromissos pessoais no Google Calendar?',
    answer:
      'Sim. Ao conectar sua conta Google, o VernaPsi cria ou usa um calendário separado para o consultório e verifica seus compromissos antes de abrir horários no link público. Assim você não mistura sua vida pessoal com as consultas, e sessões online já nascem com link do Google Meet.',
  },
  {
    question: 'Como funciona o agendamento online para os meus pacientes?',
    answer:
      'Você recebe um link próprio do consultório para colocar na bio ou enviar por mensagem. O paciente escolhe dia, horário e modalidade dentro do expediente que você definir — com feriados nacionais, estaduais e municipais bloqueados automaticamente, sem idas e vindas no WhatsApp.',
  },
  {
    question: 'O prontuário segue as normas do CFP para registros e documentos?',
    answer:
      'Sim. A ficha reúne anamnese, histórico clínico, evoluções por sessão e documentos psicológicos alinhados à Resolução CFP nº 06/2019. Os registros ficam protegidos por criptografia, isolados até quando há recepção na clínica, e podem ser exportados quando você precisar cumprir a guarda da Resolução CFP nº 01/2009.',
  },
  {
    question: 'Posso atender online e presencial no mesmo consultório?',
    answer:
      'Sim. Você escolhe se oferece atendimento online, presencial ou ambos. Nas sessões online o link do Google Meet é criado automaticamente; nas presenciais o endereço do consultório aparece no resumo da consulta e, em salas compartilhadas, o horário da sala é reservado sem conflito.',
  },
  {
    question: 'Como funciona o papel timbrado nos atestados, declarações e recibos?',
    answer:
      'Você envia a logo do seu consultório e, se quiser, uma assinatura digitalizada. Depois escolhe entre três modelos de folha A4 (Clássico, Editorial ou Minimalista) e três cores discretas. Atestados, declarações, evoluções e recibos já saem prontos em PDF com margens limpas, sem precisar montar nada no Word.',
  },
  {
    question: 'Consigo acompanhar agenda e pacientes pelo celular?',
    answer:
      'Sim. O painel foi pensado para funcionar com a mesma clareza no computador e no celular, permitindo consultar o mês ou o dia, aprovar pedidos, abrir fichas e manter o atalho direto na tela inicial do aparelho.',
  },
  {
    question: 'Os dados clínicos dos meus pacientes continuam sendo meus?',
    answer:
      'Integralmente seus. Seu prontuário fica sob a sua guarda exclusiva, nunca é compartilhado com outros profissionais nem usado para anúncios ou treinamento de inteligência artificial. Você pode exportar seus registros, desconectar sua conta Google em segundos ou encerrar a conta quando quiser.',
  },
];

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderHomePage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  const pageTitle = 'VernaPsi: Agenda, prontuário, documentos e financeiro para psicólogos';
  const pageDescription =
    'Organize agenda com Google Calendar e Meet, prontuário reservado no padrão do CFP, documentos em PDF com papel timbrado e financeiro com Pix no seu consultório de psicologia.';

  const socialMetaTags = renderSocialMetaTags({
    title: pageTitle,
    description: pageDescription,
    path: '/',
    site,
    robots: 'index',
    imageAlt:
      'VernaPsi: agenda clínica sincronizada ao Google Calendar, prontuário CFP criptografado e financeiro com Pix para psicólogos',
  });

  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${site.baseUrl}/#organization`,
        name: 'VernaPsi',
        url: `${site.baseUrl}/`,
        logo: `${site.baseUrl}/vernapsiicon.png?v=2`,
        email: site.generalContactEmail,
      },
      {
        '@type': 'WebSite',
        '@id': `${site.baseUrl}/#website`,
        name: 'VernaPsi',
        url: `${site.baseUrl}/`,
        inLanguage: 'pt-BR',
        publisher: {
          '@id': `${site.baseUrl}/#organization`,
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${site.baseUrl}/#software`,
        name: 'VernaPsi',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'pt-BR',
        url: `${site.baseUrl}/`,
        image: `${site.baseUrl}${OG_IMAGE_PATH}`,
        description: pageDescription,
        publisher: {
          '@id': `${site.baseUrl}/#organization`,
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${site.baseUrl}/#faq`,
        inLanguage: 'pt-BR',
        mainEntity: HOME_FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };

  const faqHtml = HOME_FAQ_ITEMS.map(
    (item, idx) => `
          <div class="faq-item scroll-reveal">
            <button class="faq-trigger" type="button" aria-expanded="false" aria-controls="faq-panel-${idx + 1}" id="faq-btn-${idx + 1}">
              <span>${escapeHtmlText(item.question)}</span>
              <span class="faq-chevron" aria-hidden="true"></span>
            </button>
            <div class="faq-panel" id="faq-panel-${idx + 1}" role="region" aria-labelledby="faq-btn-${idx + 1}">
              <div class="faq-panel-inner">
                <p class="faq-answer">${escapeHtmlText(item.answer)}</p>
              </div>
            </div>
          </div>`,
  ).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${pageTitle}</title>
  <link rel="canonical" href="${site.baseUrl}/" />${socialMetaTags}
  ${VERNAPSI_HEAD_ASSETS}
  <script>
    (function () {
      try {
        var isStandalone =
          (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
          window.navigator.standalone === true;
        if (isStandalone) {
          window.location.replace('/painel');
        }
      } catch (_err) {}
    })();
  </script>
  <script type="application/ld+json">${serializeSafeJsonLd(jsonLdGraph)}</script>
  <style>
    ${VERNAPSI_BASE_CSS}

    main.main-content {
      overflow-x: clip;
    }

    /* Editorial width rhythm on large monitors (QuadHD / 4K): reading rails stay ~1180px while showcases expand up to 1480px */
    .container-wide {
      width: 100%;
      max-width: 1480px;
      margin-inline: auto;
      padding-inline: clamp(20px, 3.2vw, 52px);
      box-sizing: border-box;
    }

    .site-footer {
      margin-top: 0;
    }

    /* Buttons (explicitly styled CTAs, zero raw underlined links) */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 11px 20px;
      min-height: 44px;
      border-radius: 10px;
      font-family: var(--font-sans);
      font-size: 0.94rem;
      font-weight: 600;
      line-height: 1.2;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid transparent;
      white-space: nowrap;
      user-select: none;
      -webkit-user-select: none;
      transition:
        background-color 160ms ease,
        border-color 160ms ease,
        color 160ms ease,
        box-shadow 180ms ease,
        transform 110ms ease;
    }

    .btn-lg {
      min-height: 48px;
      padding: 13px 24px;
      font-size: 0.96rem;
    }

    .btn-primary {
      background: var(--brand);
      color: #ffffff;
      border-color: var(--brand);
      box-shadow: 0 2px 10px rgba(19, 74, 49, 0.18);
    }

    .btn-secondary {
      background: var(--surface);
      color: var(--brand);
      border-color: var(--brand-border);
      box-shadow: 0 1px 2px rgba(18, 35, 27, 0.04);
    }

    .cta-btn-light {
      background: #ffffff;
      color: var(--brand);
      border-color: #ffffff;
      font-weight: 700;
      box-shadow: 0 8px 22px rgba(12, 51, 33, 0.24);
      flex-shrink: 0;
    }

    .btn:active {
      transform: scale(0.98);
    }

    /* Hero section */
    .hero {
      padding-block: clamp(44px, 6vw, 84px) clamp(56px, 7vw, 96px);
      border-bottom: 1px solid var(--rule);
      background:
        radial-gradient(circle at 82% 18%, rgba(19, 74, 49, 0.055), transparent 44%),
        var(--paper);
    }

    .hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.18fr);
      gap: clamp(32px, 4.5vw, 56px);
      align-items: center;
    }

    .hero-copy {
      max-width: 540px;
    }

    .hero-eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 6px 13px;
      border-radius: 999px;
      background: var(--brand-soft);
      border: 1px solid var(--brand-border);
      color: var(--brand);
      font-size: 0.81rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      margin-bottom: 20px;
    }

    .hero-eyebrow-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--brand);
      flex-shrink: 0;
    }

    .hero-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(2.35rem, 4.3vw, 3.65rem);
      line-height: 1.05;
      letter-spacing: -0.025em;
      color: var(--ink);
      margin: 0 0 20px;
    }

    .hero-lead {
      font-size: clamp(1rem, 1.2vw, 1.08rem);
      line-height: 1.65;
      color: var(--ink-soft);
      margin: 0 0 28px;
      max-width: 50ch;
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-bottom: 26px;
    }

    .hero-highlights {
      list-style: none;
      margin: 0;
      padding: 20px 0 0;
      border-top: 1px solid var(--rule);
      display: grid;
      grid-template-columns: 1fr;
      gap: 10px;
    }

    .hero-highlights li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.91rem;
      font-weight: 500;
      color: var(--ink);
    }

    .hero-check {
      width: 18px;
      height: 18px;
      color: var(--brand);
      flex-shrink: 0;
    }

    /* Hero media & screenshot frames */
    .hero-media {
      position: relative;
      padding-bottom: 26px;
      padding-right: 14px;
    }

    .shot-trigger {
      display: block;
      width: 100%;
      padding: 0;
      margin: 0;
      border: 1px solid var(--rule-strong);
      border-radius: 16px;
      background: var(--surface);
      overflow: hidden;
      cursor: zoom-in;
      text-align: left;
      box-shadow: 0 20px 48px rgba(18, 35, 27, 0.09), 0 4px 12px rgba(18, 35, 27, 0.04);
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 180ms ease;
    }

    .shot-window-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      background: var(--paper-subtle);
      border-bottom: 1px solid var(--rule);
    }

    .shot-dots {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .shot-dots span {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(18, 35, 27, 0.18);
    }

    .shot-bar-label {
      font-size: 0.77rem;
      font-weight: 600;
      color: var(--ink-soft);
      letter-spacing: 0.01em;
    }

    .shot-img {
      display: block;
      width: 100%;
      height: auto;
    }

    .hero-mobile-overlay {
      position: absolute;
      right: 0;
      bottom: 0;
      width: clamp(132px, 14.5vw, 172px);
      border-radius: 22px;
      padding: 6px;
      background: var(--surface);
      border: 1px solid var(--rule-strong);
      box-shadow: 0 22px 44px rgba(18, 35, 27, 0.18), 0 4px 12px rgba(18, 35, 27, 0.08);
    }

    .hero-mobile-overlay .shot-img {
      width: 100%;
      aspect-ratio: 9 / 17.5;
      object-fit: cover;
      object-position: top;
      border-radius: 16px;
    }

    /* Interactive Normal x Privacy Mode curtain comparator */
    .compare-card {
      --split: 50%;
      border: 1px solid var(--rule-strong);
      border-radius: 16px;
      background: var(--surface);
      overflow: hidden;
      box-shadow: 0 20px 48px rgba(18, 35, 27, 0.09), 0 4px 12px rgba(18, 35, 27, 0.04);
      transition: box-shadow 220ms ease, border-color 180ms ease;
    }

    .compare-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 12px;
      padding: 9px 12px;
      background: var(--paper-subtle);
      border-bottom: 1px solid var(--rule);
    }

    .compare-bar-left {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .compare-bar-controls {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-left: auto;
    }

    .compare-pills {
      display: inline-flex;
      align-items: center;
      padding: 2px;
      border-radius: 999px;
      background: var(--paper);
      border: 1px solid var(--rule);
      gap: 2px;
    }

    .compare-pill-btn {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--ink-soft);
      font-family: var(--font-sans);
      font-size: 0.74rem;
      font-weight: 600;
      padding: 5px 10px;
      min-height: 28px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 160ms ease, color 160ms ease, box-shadow 160ms ease;
    }

    .compare-pill-btn.is-active {
      background: var(--brand);
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(19, 74, 49, 0.22);
    }

    .compare-expand-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      min-height: 30px;
      border-radius: 8px;
      border: 1px solid var(--rule-strong);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
    }

    .compare-stage {
      position: relative;
      overflow: hidden;
      background: var(--surface);
      cursor: ew-resize;
      touch-action: pan-y;
      user-select: none;
      -webkit-user-select: none;
    }

    .compare-img-base {
      display: block;
      width: 100%;
      height: auto;
      pointer-events: none;
    }

    .compare-img-privacy {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      pointer-events: none;
      clip-path: inset(0 0 0 var(--split, 50%));
      -webkit-clip-path: inset(0 0 0 var(--split, 50%));
    }

    .compare-divider {
      position: absolute;
      top: 0;
      bottom: 0;
      left: var(--split, 50%);
      width: 2px;
      margin-left: -1px;
      background: var(--brand);
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.65), 0 0 12px rgba(18, 35, 27, 0.22);
      pointer-events: none;
      z-index: 3;
    }

    .compare-card.is-animating .compare-img-privacy {
      transition: clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1), -webkit-clip-path 380ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .compare-card.is-animating .compare-divider {
      transition: left 380ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .compare-card.is-dragging .compare-img-privacy,
    .compare-card.is-dragging .compare-divider {
      transition: none !important;
    }

    .compare-handle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--surface);
      border: 2px solid var(--brand);
      color: var(--brand);
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      cursor: ew-resize;
      box-shadow: 0 8px 20px rgba(18, 35, 27, 0.22);
      transition: transform 140ms ease, background-color 140ms ease, color 140ms ease;
    }

    .compare-card.is-dragging .compare-handle {
      transform: translate(-50%, -50%) scale(1.06);
      background: var(--brand);
      color: #ffffff;
    }

    .compare-badge {
      position: absolute;
      top: 10px;
      z-index: 2;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      pointer-events: none;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      transition: opacity 180ms ease;
    }

    .compare-badge--left {
      left: 10px;
      background: rgba(248, 247, 243, 0.9);
      color: var(--ink);
      border: 1px solid rgba(18, 35, 27, 0.14);
    }

    .compare-badge--right {
      right: 10px;
      background: rgba(19, 74, 49, 0.9);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.18);
    }

    .compare-card.hide-left-badge .compare-badge--left,
    .compare-card.hide-right-badge .compare-badge--right {
      opacity: 0;
    }

    /* Section framing */
    .landing-section {
      padding-block: clamp(60px, 7.5vw, 100px);
    }

    .section-head {
      max-width: 680px;
      margin-bottom: clamp(36px, 4.5vw, 56px);
    }

    .section-kicker {
      display: inline-block;
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.09em;
      color: var(--brand);
      margin-bottom: 12px;
    }

    .section-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(1.95rem, 3.3vw, 2.85rem);
      line-height: 1.09;
      letter-spacing: -0.02em;
      color: var(--ink);
      margin: 0 0 14px;
    }

    .section-sub {
      font-size: 1.02rem;
      line-height: 1.65;
      color: var(--ink-soft);
      margin: 0;
      max-width: 58ch;
    }

    /* Workflow showcase */
    .showcase-stack {
      display: flex;
      flex-direction: column;
      gap: clamp(56px, 7vw, 92px);
    }

    .showcase-row {
      display: grid;
      grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
      gap: clamp(28px, 4.5vw, 56px);
      align-items: center;
    }

    .showcase-row.is-reversed {
      grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
    }

    .showcase-row.is-reversed .showcase-copy {
      order: 2;
    }

    .showcase-row.is-reversed .showcase-visual {
      order: 1;
    }

    .showcase-step {
      display: inline-flex;
      align-items: center;
      padding: 5px 11px;
      border-radius: 999px;
      background: var(--brand-soft);
      border: 1px solid var(--brand-border);
      color: var(--brand);
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      margin-bottom: 14px;
    }

    .showcase-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(1.65rem, 2.5vw, 2.2rem);
      line-height: 1.14;
      letter-spacing: -0.018em;
      color: var(--ink);
      margin: 0 0 14px;
    }

    .showcase-desc {
      font-size: 0.98rem;
      line-height: 1.68;
      color: var(--ink-soft);
      margin: 0 0 20px;
    }

    .showcase-points {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }

    .showcase-points li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 0.93rem;
      line-height: 1.52;
      color: var(--ink);
    }

    .showcase-points svg {
      width: 18px;
      height: 18px;
      margin-top: 2px;
      color: var(--brand);
      flex-shrink: 0;
    }

    .showcase-visual {
      min-width: 0;
    }

    .showcase-caption {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px 16px;
      margin: 12px 4px 0;
      font-size: 0.82rem;
      color: var(--ink-soft);
    }

    /* Compact, proportional mobile frames pair */
    .mobile-pair-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 240px));
      justify-content: center;
      align-items: start;
      gap: 18px;
    }

    .phone-frame {
      width: 100%;
      max-width: 240px;
      padding: 7px;
      border-radius: 26px;
      background: var(--surface);
      border: 1px solid var(--rule-strong);
      box-shadow: 0 18px 40px rgba(18, 35, 27, 0.10), 0 3px 10px rgba(18, 35, 27, 0.05);
    }

    .phone-frame--offset {
      margin-top: 20px;
    }

    .phone-frame .shot-img {
      width: 100%;
      max-height: 480px;
      object-fit: cover;
      object-position: top;
      border-radius: 19px;
      display: block;
    }

    /* Security & privacy band (full-bleed white alternating surface) */
    .security-band {
      width: 100%;
      background: var(--surface);
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }

    .security-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }

    .security-card {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: 16px;
      padding: 26px 28px;
      box-shadow: var(--shadow-card);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, border-color 180ms ease;
    }

    .security-card-title {
      font-family: var(--font-sans);
      font-size: 1.05rem;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--ink);
      margin: 0 0 10px;
    }

    .security-card-text {
      font-size: 0.94rem;
      line-height: 1.65;
      color: var(--ink-soft);
      margin: 0;
    }

    .security-links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 24px;
      margin-top: 28px;
    }

    .inline-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      font-size: 0.94rem;
      font-weight: 600;
      color: var(--brand);
      text-decoration: underline;
      text-underline-offset: 4px;
      text-decoration-color: rgba(19, 74, 49, 0.35);
      transition: color 150ms ease, text-decoration-color 150ms ease;
    }

    /* FAQ accordion */
    .faq-list {
      max-width: 820px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .faq-item {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: 14px;
      overflow: hidden;
      transition: border-color 180ms ease, box-shadow 180ms ease;
    }

    .faq-item.is-open {
      border-color: var(--brand-border);
      box-shadow: 0 8px 22px rgba(18, 35, 27, 0.05);
    }

    .faq-trigger {
      width: 100%;
      appearance: none;
      background: transparent;
      border: 0;
      padding: 20px 22px;
      min-height: 58px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      text-align: left;
      font-family: var(--font-sans);
      font-size: 0.99rem;
      font-weight: 600;
      line-height: 1.4;
      color: var(--ink);
      cursor: pointer;
      transition: color 150ms ease, background-color 150ms ease;
    }

    .faq-chevron {
      position: relative;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--paper-subtle);
      flex-shrink: 0;
      transition: background-color 180ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .faq-chevron::before,
    .faq-chevron::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 10px;
      height: 1.8px;
      border-radius: 2px;
      background: var(--brand);
      transform: translate(-50%, -50%);
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
    }

    .faq-chevron::after {
      transform: translate(-50%, -50%) rotate(90deg);
    }

    .faq-item.is-open .faq-chevron {
      background: var(--brand-soft);
    }

    .faq-item.is-open .faq-chevron::after {
      transform: translate(-50%, -50%) rotate(0deg);
      opacity: 0;
    }

    .faq-panel {
      display: grid;
      grid-template-rows: 0fr;
      transition: grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .faq-item.is-open .faq-panel {
      grid-template-rows: 1fr;
    }

    .faq-panel-inner {
      overflow: hidden;
    }

    .faq-answer {
      margin: 0;
      padding: 0 22px 20px;
      font-size: 0.95rem;
      line-height: 1.68;
      color: var(--ink-soft);
    }

    /* Full-bleed closing emerald CTA band */
    .cta-section {
      width: 100%;
      padding-block: clamp(56px, 6.5vw, 88px);
      background: linear-gradient(135deg, var(--brand) 0%, var(--brand-deep) 100%);
      color: #ffffff;
    }

    .cta-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 28px 48px;
      padding: 0;
      border-radius: 0;
      background: transparent;
      color: #ffffff;
      box-shadow: none;
    }

    .cta-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }

    .cta-btn-ghost {
      background: transparent;
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.38);
      text-decoration: none;
    }

    .cta-note {
      font-size: 0.84rem;
      color: rgba(255, 255, 255, 0.78);
      margin: 12px 0 0;
    }

    .formats-band {
      width: 100%;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
      background: var(--surface);
    }

    .formats-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 28px 32px;
      margin-top: 12px;
    }

    .format-item {
      padding-top: 18px;
      border-top: 1px solid var(--rule-strong);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .format-item.is-highlight {
      border-top-color: var(--brand);
    }

    .format-title {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 650;
      letter-spacing: -0.015em;
      color: var(--ink);
    }

    .format-lead {
      margin: 0;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--brand);
    }

    .format-desc {
      margin: 0;
      font-size: 0.94rem;
      line-height: 1.62;
      color: var(--ink-soft);
    }

    .formats-foot {
      margin-top: 28px;
    }

    .format-compare-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.95rem;
      font-weight: 600;
      color: var(--brand);
      text-decoration: none;
      padding: 6px 0;
      transition: gap 160ms ease, color 150ms ease;
    }

    .cta-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(1.85rem, 3vw, 2.55rem);
      line-height: 1.1;
      letter-spacing: -0.02em;
      color: #ffffff;
      margin: 0 0 12px;
      max-width: 24ch;
    }

    .cta-sub {
      font-size: 0.98rem;
      line-height: 1.62;
      color: rgba(255, 255, 255, 0.88);
      margin: 0;
      max-width: 52ch;
    }

    /* Zero-scroll, zero-crop accessible screenshot Lightbox */
    .lightbox-backdrop[hidden] {
      display: none !important;
    }

    .lightbox-backdrop {
      position: fixed;
      inset: 0;
      z-index: 120;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: clamp(12px, 2.5vw, 28px);
      overflow: hidden;
      background: rgba(18, 35, 27, 0.78);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      opacity: 0;
      transition: opacity 200ms ease;
    }

    .lightbox-backdrop.is-open {
      opacity: 1;
    }

    .lightbox-dialog {
      display: flex;
      flex-direction: column;
      width: fit-content;
      max-width: min(1280px, 100%);
      max-height: 100%;
      overflow: hidden;
      background: var(--paper);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 18px;
      box-shadow: 0 28px 70px rgba(0, 0, 0, 0.35);
      transform: translateY(10px) scale(0.985);
      transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .lightbox-backdrop.is-open .lightbox-dialog {
      transform: translateY(0) scale(1);
    }

    .lightbox-top {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      padding: 12px 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--rule);
    }

    .lightbox-caption {
      margin: 0;
      font-size: 0.86rem;
      font-weight: 500;
      color: var(--ink-soft);
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .lightbox-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }

    .lightbox-privacy-btn[hidden] {
      display: none !important;
    }

    .lightbox-privacy-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 38px;
      padding: 7px 13px;
      border-radius: 9px;
      border: 1px solid var(--brand-border);
      background: var(--surface);
      color: var(--brand);
      font-family: var(--font-sans);
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
    }

    .lightbox-privacy-btn[aria-pressed="true"] {
      background: var(--brand);
      border-color: var(--brand);
      color: #ffffff;
    }

    .lightbox-close {
      appearance: none;
      min-height: 38px;
      padding: 7px 14px;
      border-radius: 9px;
      border: 1px solid var(--rule-strong);
      background: var(--paper);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 150ms ease, border-color 150ms ease;
    }

    .lightbox-stage {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      padding: 12px;
      background: var(--paper-subtle);
    }

    .lightbox-img {
      display: block;
      width: auto;
      height: auto;
      max-width: 100%;
      max-height: calc(100dvh - 120px);
      object-fit: contain;
      border-radius: 10px;
      box-shadow: 0 12px 32px rgba(18, 35, 27, 0.14);
    }

    /* Tactile & mobile-ready interactive Papel Timbrado A4 showcase */
    .lh-demo-card {
      border: 1px solid var(--rule-strong);
      border-radius: 16px;
      background: var(--surface);
      overflow: hidden;
      box-shadow: 0 20px 48px rgba(18, 35, 27, 0.08), 0 4px 12px rgba(18, 35, 27, 0.04);
    }

    .lh-demo-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 12px;
      padding: 10px 12px;
      background: var(--paper-subtle);
      border-bottom: 1px solid var(--rule);
    }

    .lh-demo-pills {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 3px;
      padding: 3px;
      border-radius: 999px;
      background: var(--paper);
      border: 1px solid var(--rule);
    }

    .lh-demo-pill {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--ink-soft);
      font-family: var(--font-sans);
      font-size: 0.78rem;
      font-weight: 600;
      padding: 6px 12px;
      min-height: 32px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
    }

    .lh-demo-pill.is-active {
      background: var(--brand);
      color: #ffffff;
      box-shadow: 0 2px 6px rgba(19, 74, 49, 0.22);
    }

    .lh-demo-swatches {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .lh-demo-swatch {
      appearance: none;
      width: 28px;
      height: 28px;
      border-radius: 999px;
      border: 2px solid transparent;
      background: var(--paper);
      padding: 3px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: border-color 180ms ease, transform 160ms ease;
    }

    .lh-demo-swatch::before {
      content: '';
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: #134a31;
    }

    .lh-demo-swatch[data-lh-color="graphite"]::before {
      background: #27272a;
    }

    .lh-demo-swatch[data-lh-color="navy"]::before {
      background: #1e3a5f;
    }

    .lh-demo-swatch.is-active {
      border-color: var(--ink);
    }

    .lh-demo-stage {
      background: #eceae3;
      padding: clamp(16px, 3vw, 28px);
      display: flex;
      justify-content: center;
    }

    .lh-demo-sheet {
      --lh-accent: #134a31;
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border: 1px solid rgba(18, 35, 27, 0.09);
      border-radius: 6px;
      padding: clamp(20px, 3vw, 28px) clamp(20px, 3.2vw, 30px);
      box-shadow: 0 12px 28px rgba(18, 35, 27, 0.11);
      color: #1f2937;
      font-size: 0.82rem;
      line-height: 1.58;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .lh-demo-sheet[data-accent="graphite"] {
      --lh-accent: #27272a;
    }

    .lh-demo-sheet[data-accent="navy"] {
      --lh-accent: #1e3a5f;
    }

    .lh-sheet-head {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 4px;
      padding-bottom: 12px;
      border-bottom: 1.5px solid var(--lh-accent);
      transition: border-color 220ms ease;
    }

    .lh-sheet-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1.5px solid var(--lh-accent);
      color: var(--lh-accent);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-family: var(--font-display);
      font-weight: 600;
      font-size: 0.92rem;
      letter-spacing: 0.02em;
      margin-bottom: 3px;
      flex-shrink: 0;
    }

    .lh-sheet-id {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .lh-sheet-name {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: 1.18rem;
      line-height: 1.15;
      color: var(--lh-accent);
    }

    .lh-sheet-crp {
      font-family: var(--font-sans);
      font-size: 0.72rem;
      font-weight: 600;
      color: #4b5563;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
    }

    .lh-sheet-contact {
      font-size: 0.68rem;
      color: #6b7280;
    }

    .lh-demo-sheet[data-layout="editorial"] .lh-sheet-head {
      flex-direction: row;
      justify-content: space-between;
      align-items: center;
      text-align: right;
      border-bottom-width: 1px;
    }

    .lh-demo-sheet[data-layout="editorial"] .lh-sheet-mark {
      width: 34px;
      height: 34px;
      margin-bottom: 0;
      font-size: 1.05rem;
    }

    .lh-demo-sheet[data-layout="minimal"] .lh-sheet-head {
      align-items: flex-start;
      text-align: left;
      border-bottom-width: 1px;
      border-bottom-color: rgba(18, 35, 27, 0.14);
    }

    .lh-demo-sheet[data-layout="minimal"] .lh-sheet-mark {
      display: none;
    }

    .lh-sheet-doc-title {
      font-size: 0.88rem;
      font-weight: 700;
      color: #111827;
      margin: 0 0 6px;
      letter-spacing: -0.01em;
    }

    .lh-sheet-body p {
      margin: 0 0 8px;
      font-size: 0.78rem;
      line-height: 1.6;
      color: #374151;
    }

    .lh-sheet-body p:last-child {
      margin-bottom: 0;
    }

    .lh-sheet-sign {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding-top: 8px;
      gap: 2px;
    }

    .lh-sheet-sig-svg {
      width: 112px;
      height: 28px;
      color: var(--lh-accent);
      opacity: 0.85;
    }

    .lh-sheet-sig-line {
      width: 148px;
      height: 1px;
      background: rgba(18, 35, 27, 0.24);
      margin-bottom: 3px;
    }

    .lh-sheet-sig-name {
      font-size: 0.72rem;
      font-weight: 700;
      color: #1f2937;
    }

    .lh-sheet-sig-crp {
      font-size: 0.67rem;
      color: #6b7280;
      font-variant-numeric: tabular-nums;
    }

    .lh-sheet-footer {
      border-top: 1px solid rgba(18, 35, 27, 0.1);
      padding-top: 8px;
      text-align: center;
      font-size: 0.65rem;
      color: #6b7280;
    }

    /* Interactive anonymous operational insights showcase (light surface, zero robot aesthetic) */
    .insight-demo-card {
      border-radius: 16px;
      background: linear-gradient(135deg, #f3f8f5 0%, #fafcfa 55%, #ffffff 100%);
      border: 1px solid rgba(19, 74, 49, 0.15);
      box-shadow:
        0 1px 2px rgba(19, 74, 49, 0.04),
        0 16px 36px -18px rgba(19, 74, 49, 0.16);
      padding: clamp(16px, 2.8vw, 22px);
      display: flex;
      flex-direction: column;
      gap: 14px;
      font-variant-numeric: tabular-nums;
    }

    .insight-demo-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 12px;
    }

    .insight-demo-brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--brand);
    }

    .insight-pulse-svg {
      display: block;
      width: 16px;
      height: 16px;
      overflow: visible;
      flex-shrink: 0;
    }

    @keyframes homePulseRing {
      0% { transform: scale(0.55); opacity: 0.72; }
      70% { transform: scale(2.05); opacity: 0; }
      100% { transform: scale(2.05); opacity: 0; }
    }

    .insight-pulse-ring {
      transform-box: fill-box;
      transform-origin: center;
      opacity: 0;
      animation: homePulseRing 2.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }

    .insight-pulse-ring-2 {
      animation-delay: 1.4s;
    }

    .insight-demo-tabs {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 3px;
      border-radius: 999px;
      background: rgba(19, 74, 49, 0.06);
      border: 1px solid rgba(19, 74, 49, 0.1);
    }

    .insight-demo-pill {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--ink-soft);
      font-family: var(--font-sans);
      font-size: 0.77rem;
      font-weight: 600;
      padding: 6px 12px;
      min-height: 32px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
    }

    .insight-demo-pill.is-active {
      background: #ffffff;
      color: var(--brand);
      box-shadow: 0 1px 4px rgba(18, 35, 27, 0.1);
    }

    .insight-demo-panel[hidden] {
      display: none !important;
    }

    .insight-demo-headline {
      margin: 0 0 12px;
      font-size: 1rem;
      font-weight: 600;
      line-height: 1.48;
      letter-spacing: -0.015em;
      color: #112a1f;
    }

    .insight-demo-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }

    .insight-demo-box {
      background: #ffffff;
      border: 1px solid rgba(19, 74, 49, 0.09);
      border-radius: 10px;
      padding: 11px 13px;
      font-size: 0.83rem;
      line-height: 1.48;
      color: #223b2f;
    }

    .insight-demo-occ {
      background: #ffffff;
      border: 1px solid rgba(19, 74, 49, 0.09);
      border-radius: 10px;
      padding: 11px 13px;
      margin-bottom: 12px;
    }

    .insight-demo-occ-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }

    .insight-demo-occ-pct {
      font-size: 1.05rem;
      font-weight: 700;
      color: var(--brand);
    }

    .insight-demo-occ-meta {
      font-size: 0.78rem;
      color: var(--ink-soft);
    }

    .insight-demo-occ-track {
      width: 100%;
      height: 6px;
      border-radius: 999px;
      background: rgba(19, 74, 49, 0.1);
      overflow: hidden;
    }

    .insight-demo-occ-fill {
      width: 64%;
      height: 100%;
      border-radius: 999px;
      background: var(--brand);
    }

    .insight-demo-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 11px;
      border-top: 1px solid rgba(19, 74, 49, 0.09);
    }

    .insight-demo-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 30px;
      padding: 4px 12px;
      border-radius: 999px;
      border: 1px solid rgba(19, 74, 49, 0.14);
      background: rgba(19, 74, 49, 0.065);
      color: var(--brand);
      font-size: 0.77rem;
      font-weight: 600;
    }

    .insight-demo-privacy {
      margin: 2px 0 0;
      padding-top: 10px;
      border-top: 1px dashed rgba(19, 74, 49, 0.14);
      font-size: 0.77rem;
      color: var(--ink-soft);
      display: flex;
      align-items: center;
      gap: 7px;
    }

    /* Progressive scroll reveal (failsafe: only hides below-fold nodes when JS activates) */
    .has-scroll-reveal .scroll-reveal {
      opacity: 0;
      transform: translateY(14px);
      transition: opacity 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .has-scroll-reveal .scroll-reveal.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    /* Pointer-device hover polish */
    @media (hover: hover) and (pointer: fine) {
      .btn-primary:hover {
        background: var(--brand-deep);
        border-color: var(--brand-deep);
        transform: translateY(-1px);
        box-shadow: 0 8px 20px rgba(12, 51, 33, 0.24);
      }
      .btn-secondary:hover {
        background: var(--brand-soft);
        border-color: var(--brand);
        transform: translateY(-1px);
      }
      .cta-btn-light:hover {
        background: var(--paper);
        transform: translateY(-1px);
        box-shadow: 0 12px 26px rgba(12, 51, 33, 0.30);
      }
      .cta-btn-ghost:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.65);
      }
      .format-compare-link:hover {
        color: var(--brand-deep);
        gap: 12px;
        text-decoration: underline;
        text-underline-offset: 4px;
      }
      .shot-trigger:hover {
        transform: translateY(-3px);
        border-color: var(--brand-border);
        box-shadow: 0 24px 54px rgba(18, 35, 27, 0.13), 0 6px 16px rgba(18, 35, 27, 0.06);
      }
      .compare-card:hover {
        border-color: var(--brand-border);
        box-shadow: 0 24px 54px rgba(18, 35, 27, 0.12), 0 6px 16px rgba(18, 35, 27, 0.05);
      }
      .compare-pill-btn:not(.is-active):hover {
        color: var(--ink);
        background: var(--paper-subtle);
      }
      .compare-expand-btn:hover {
        background: var(--brand-soft);
        border-color: var(--brand-border);
        color: var(--brand);
      }
      .compare-handle:hover {
        background: var(--brand);
        color: #ffffff;
      }
      .security-card:hover {
        transform: translateY(-2px);
        border-color: var(--brand-border);
        box-shadow: var(--shadow-card-hover);
      }
      .lh-demo-pill:not(.is-active):hover,
      .insight-demo-pill:not(.is-active):hover {
        color: var(--ink);
        background: rgba(19, 74, 49, 0.06);
      }
      .lh-demo-swatch:hover {
        transform: scale(1.08);
      }
      .faq-trigger:hover {
        color: var(--brand);
      }
      .inline-link:hover {
        color: var(--brand-deep);
        text-decoration-color: var(--brand-deep);
      }
      .lightbox-privacy-btn:not([aria-pressed="true"]):hover {
        background: var(--brand-soft);
        border-color: var(--brand);
      }
      .lightbox-close:hover {
        background: var(--paper-subtle);
        border-color: var(--ink);
      }
    }

    /* Responsive layout */
    @media (max-width: 960px) {
      .hero-grid {
        grid-template-columns: 1fr;
        gap: 32px;
      }
      .hero-copy {
        max-width: 640px;
      }
      .hero-media {
        padding-bottom: 0;
        padding-right: 0;
      }
      .hero-mobile-overlay {
        display: none;
      }
      .showcase-row,
      .showcase-row.is-reversed {
        grid-template-columns: 1fr;
        gap: 28px;
      }
      .showcase-row.is-reversed .showcase-copy,
      .showcase-row.is-reversed .showcase-visual {
        order: initial;
      }
      .cta-box {
        flex-direction: column;
        align-items: flex-start;
      }
      .formats-grid {
        grid-template-columns: 1fr;
        gap: 22px;
      }
    }

    @media (max-width: 768px) {
      .security-grid,
      .insight-demo-grid {
        grid-template-columns: 1fr;
      }
      .security-card {
        padding: 22px;
      }
      .compare-pill-btn,
      .compare-expand-btn,
      .lh-demo-pill,
      .insight-demo-pill {
        min-height: 44px;
        padding-inline: 14px;
        font-size: 0.82rem;
      }
      .lh-demo-swatch {
        width: 40px;
        height: 40px;
        padding: 7px;
      }
    }

    @media (max-width: 640px) {
      .hero-actions {
        flex-direction: column;
        align-items: stretch;
      }
      .hero-actions .btn,
      .cta-box .btn {
        width: 100%;
      }
      .mobile-pair-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .phone-frame {
        max-width: none;
        border-radius: 18px;
        padding: 5px;
      }
      .phone-frame--offset {
        margin-top: 0;
      }
      .phone-frame .shot-img {
        max-height: 360px;
        border-radius: 13px;
      }
      .compare-bar {
        padding: 8px 10px;
      }
      .compare-bar-left .shot-dots {
        display: none;
      }
      .compare-bar-controls {
        width: 100%;
        justify-content: space-between;
      }
      .compare-handle {
        width: 36px;
        height: 36px;
      }
      .compare-badge {
        font-size: 0.68rem;
        padding: 3px 8px;
      }
      .faq-trigger {
        padding: 18px;
        font-size: 0.95rem;
      }
      .faq-answer {
        padding: 0 18px 18px;
      }
      .lightbox-top {
        padding: 10px 12px;
        flex-wrap: wrap;
      }
      .lightbox-caption {
        flex: 1 1 100%;
        font-size: 0.8rem;
      }
      .lightbox-actions {
        width: 100%;
        justify-content: flex-end;
      }
      .lightbox-stage {
        padding: 8px;
      }
      .lightbox-img {
        max-height: calc(100dvh - 156px);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .has-scroll-reveal .scroll-reveal {
        opacity: 1 !important;
        transform: none !important;
        transition: none !important;
      }
      .btn,
      .shot-trigger,
      .compare-card,
      .compare-img-privacy,
      .compare-divider,
      .compare-handle,
      .compare-badge,
      .lh-demo-pill,
      .lh-demo-swatch,
      .insight-demo-pill,
      .security-card,
      .faq-panel,
      .faq-chevron,
      .faq-chevron::after,
      .lightbox-backdrop,
      .lightbox-dialog {
        transition: none !important;
      }
      .insight-pulse-ring {
        animation: none !important;
        opacity: 0 !important;
      }
      .btn:hover,
      .btn:active,
      .shot-trigger:hover,
      .security-card:hover {
        transform: none !important;
      }
    }
  </style>
</head>
<body>
  ${renderVernaPsiHeader('home')}

  <main class="main-content">
    <section class="hero">
      <div class="container-wide hero-grid">
        <div class="hero-copy reveal-stagger">
          <div class="hero-eyebrow hero-anim">
            <span class="hero-eyebrow-dot" aria-hidden="true"></span>
            <span>Para psicólogos e clínicas no Brasil</span>
          </div>
          <h1 class="hero-title hero-anim">Agenda, prontuário, documentos e financeiro pensados para a calma do seu consultório.</h1>
          <p class="hero-lead hero-anim">Seu paciente escolhe o horário sem idas e vindas no WhatsApp, a consulta entra em um calendário separado no Google Calendar com sala do Meet e você acompanha evoluções sigilosas, PDFs com a sua logo e recebimentos sem planilha.</p>
          <div class="hero-actions hero-anim">
            <a class="btn btn-primary btn-lg" href="/painel">Acessar painel</a>
            <a class="btn btn-secondary btn-lg" href="#fluxo">Ver como funciona</a>
          </div>
          <ul class="hero-highlights hero-anim">
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Google Calendar separado para consultas, Google Meet e feriados locais</span>
            </li>
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Prontuário CFP criptografado e isolado até em clínicas com recepção</span>
            </li>
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Documentos em PDF com papel timbrado do seu consultório</span>
            </li>
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Financeiro claro com Pix, recibo, repasses e apoio ao Receita Saúde</span>
            </li>
          </ul>
        </div>

        <div class="hero-media reveal-stagger hero-anim">
          <button
            class="shot-trigger"
            type="button"
            data-lightbox-src="/images/landing/desktop-agenda.webp?v=3"
            data-lightbox-alt="Agenda semanal do VernaPsi no computador com mini calendário lateral, camadas de visualização e modo privacidade ativo"
            aria-label="Ampliar imagem da agenda semanal do VernaPsi no computador"
          >
            <div class="shot-window-bar" aria-hidden="true">
              <span class="shot-dots"><span></span><span></span><span></span></span>
              <span class="shot-bar-label">Agenda do consultório</span>
            </div>
            <img
              class="shot-img"
              src="/images/landing/desktop-agenda.webp?v=3"
              width="1400"
              height="875"
              fetchpriority="high"
              decoding="async"
              alt="Agenda semanal do VernaPsi no computador com mini calendário lateral, camadas de visualização e modo privacidade ativo"
            />
          </button>

          <button
            class="shot-trigger hero-mobile-overlay"
            type="button"
            data-lightbox-src="/images/landing/mobile-agenda-mes.webp?v=3"
            data-lightbox-alt="Visão mensal da agenda do VernaPsi no celular com marcações de sessões e feriados"
            aria-label="Ampliar imagem da agenda mensal do VernaPsi no celular"
          >
            <img
              class="shot-img"
              src="/images/landing/mobile-agenda-mes.webp?v=3"
              width="780"
              height="1688"
              decoding="async"
              alt="Visão mensal da agenda do VernaPsi no celular com marcações de sessões e feriados"
            />
          </button>
        </div>
      </div>
    </section>

    <section id="formatos" class="landing-section formats-band" aria-labelledby="formatos-heading">
      <div class="container-wide">
        <div class="section-head scroll-reveal">
          <h2 id="formatos-heading" class="section-title">Para o jeito que você trabalha.</h2>
          <p class="section-sub">O VernaPsi acompanha a fase do seu consultório sem encher a tela de menus que você não usa.</p>
        </div>
        <div class="formats-grid scroll-reveal">
          <article class="format-item">
            <h3 class="format-title">Atendimento autônomo</h3>
            <p class="format-lead">Para quem atende sozinho</p>
            <p class="format-desc">Agenda ligada a um calendário separado no Google Calendar e Meet, link próprio para o paciente escolher horário, prontuário reservado, documentos em PDF com seu papel timbrado e financeiro com Pix e recibo.</p>
          </article>
          <article class="format-item is-highlight">
            <h3 class="format-title">Sala compartilhada</h3>
            <p class="format-lead">Para quem divide consultório</p>
            <p class="format-desc">Quando um colega marca atendimento presencial, o horário aparece simplesmente como &ldquo;Sala ocupada&rdquo; para você, sem nunca misturar pacientes, prontuários ou financeiro. Horários online seguem livres.</p>
          </article>
          <article class="format-item">
            <h3 class="format-title">Clínica completa</h3>
            <p class="format-lead">Para equipes, salas e recepção</p>
            <p class="format-desc">Várias salas, visão por sala na agenda, acesso separado para a recepção organizar horários e pagamentos sem nunca abrir prontuários, página da clínica e fechamento de repasses.</p>
          </article>
        </div>
        <div class="formats-foot scroll-reveal">
          <a class="format-compare-link" href="/planos">
            <span>Comparar planos em detalhes</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </a>
        </div>
      </div>
    </section>

    <section id="fluxo" class="landing-section" aria-labelledby="fluxo-heading">
      <div class="container-wide">
        <div class="section-head scroll-reveal">
          <span class="section-kicker">Rotina do consultório</span>
          <h2 id="fluxo-heading" class="section-title">Da marcação ao recibo, com menos ruído entre uma sessão e outra.</h2>
          <p class="section-sub">Telas reais e prévias interativas de como o VernaPsi apoia o seu dia no computador e no celular.</p>
        </div>

        <div class="showcase-stack">
          <article class="showcase-row scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">01 · Agenda, feriados e celular</span>
              <h3 class="showcase-title">Agenda que acompanha o seu ritmo, sem choque de horários.</h3>
              <p class="showcase-desc">Envie seu link próprio de agendamento sem idas e vindas no WhatsApp, com opção de aprovar pedidos antes de confirmar. No painel, você remarca arrastando na grade e configura feriados nacionais, estaduais e municipais com bloqueio automático no link público.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Calendário separado no Google Calendar para não misturar consultas e compromissos pessoais</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Link do Google Meet criado automaticamente para atendimentos online</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Feriados nacionais, estaduais e municipais configuráveis com bloqueio automático</span>
                </li>
              </ul>
            </div>

            <div class="showcase-visual">
              <div class="mobile-pair-grid">
                <button
                  class="shot-trigger phone-frame"
                  type="button"
                  data-lightbox-src="/images/landing/mobile-agenda-mes.webp?v=3"
                  data-lightbox-alt="Calendário mensal da agenda do VernaPsi no celular com resumo do dia e feriados sinalizados"
                  aria-label="Ampliar calendário mensal no celular"
                >
                  <img
                    class="shot-img"
                    src="/images/landing/mobile-agenda-mes.webp?v=3"
                    width="780"
                    height="1688"
                    loading="lazy"
                    decoding="async"
                    alt="Calendário mensal da agenda do VernaPsi no celular com resumo do dia e feriados sinalizados"
                  />
                </button>
                <button
                  class="shot-trigger phone-frame phone-frame--offset"
                  type="button"
                  data-lightbox-src="/images/landing/mobile-agenda-dia.webp?v=3"
                  data-lightbox-alt="Grade diária da agenda do VernaPsi no celular mostrando sessão online agendada"
                  aria-label="Ampliar grade diária no celular"
                >
                  <img
                    class="shot-img"
                    src="/images/landing/mobile-agenda-dia.webp?v=3"
                    width="780"
                    height="1688"
                    loading="lazy"
                    decoding="async"
                    alt="Grade diária da agenda do VernaPsi no celular mostrando sessão online agendada"
                  />
                </button>
              </div>
              <p class="showcase-caption">
                <span>Visão mensal e diária da agenda no celular.</span>
                <span>Clique na imagem para ampliar</span>
              </p>
            </div>
          </article>

          <article class="showcase-row is-reversed scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">02 · Papel timbrado</span>
              <h3 class="showcase-title">Documentos prontos em PDF com a cara do seu consultório.</h3>
              <p class="showcase-desc">Atestados, declarações, evoluções e recibos já saem com a sua logo, CRP, assinatura digitalizada e margens A4 limpas — sem perder tempo ajustando cabeçalho no Word.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Três modelos de página: Clássico, Editorial e Minimalista</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Logo do consultório, cor discreta, rodapé e assinatura opcional</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Prévia em folha A4 antes de imprimir ou salvar em PDF</span>
                </li>
              </ul>
            </div>

            <div class="showcase-visual">
              <div class="lh-demo-card" data-lh-demo>
                <div class="lh-demo-bar">
                  <div class="lh-demo-pills" role="group" aria-label="Escolher modelo de papel timbrado">
                    <button class="lh-demo-pill is-active" type="button" data-lh-layout="classic" aria-pressed="true">Clássico</button>
                    <button class="lh-demo-pill" type="button" data-lh-layout="editorial" aria-pressed="false">Editorial</button>
                    <button class="lh-demo-pill" type="button" data-lh-layout="minimal" aria-pressed="false">Minimalista</button>
                  </div>
                  <div class="lh-demo-swatches" role="group" aria-label="Escolher cor de destaque da folha">
                    <button class="lh-demo-swatch is-active" type="button" data-lh-color="green" aria-pressed="true" aria-label="Cor verde"></button>
                    <button class="lh-demo-swatch" type="button" data-lh-color="graphite" aria-pressed="false" aria-label="Cor grafite"></button>
                    <button class="lh-demo-swatch" type="button" data-lh-color="navy" aria-pressed="false" aria-label="Cor azul marinho"></button>
                  </div>
                </div>
                <div class="lh-demo-stage">
                  <div class="lh-demo-sheet" data-layout="classic" data-accent="green">
                    <div class="lh-sheet-head">
                      <span class="lh-sheet-mark" aria-hidden="true">HD</span>
                      <div class="lh-sheet-id">
                        <span class="lh-sheet-name">Dra. Helena Duarte</span>
                        <span class="lh-sheet-crp">Psicóloga Clínica &middot; CRP 06/148920</span>
                        <span class="lh-sheet-contact">contato@consultorioexemplo.com.br &middot; (11) 99000-1234</span>
                      </div>
                    </div>
                    <div class="lh-sheet-body">
                      <h4 class="lh-sheet-doc-title">Atestado psicológico</h4>
                      <p>Atesto, para os devidos fins, que o(a) paciente compareceu ao atendimento psicológico realizado nesta data, no período das 14h00 às 14h50.</p>
                      <p>São Paulo, 22 de dezembro de 2026.</p>
                    </div>
                    <div class="lh-sheet-sign">
                      <svg class="lh-sheet-sig-svg" viewBox="0 0 140 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M8 24c8-16 14-18 16-4s6 4 12-6c4-7 6-2 9 2 4 6 11 4 18-5 4-5 8-3 10 2 3 5 11 2 18-3 6-4 14-2 24 0 5 1 11-2 17-3"/>
                      </svg>
                      <span class="lh-sheet-sig-line" aria-hidden="true"></span>
                      <span class="lh-sheet-sig-name">Dra. Helena Duarte</span>
                      <span class="lh-sheet-sig-crp">CRP 06/148920</span>
                    </div>
                    <div class="lh-sheet-footer">Atendimento presencial e online &middot; Documento ilustrativo</div>
                  </div>
                </div>
              </div>
              <p class="showcase-caption">
                <span>Alterne os modelos e as cores para ver como sua folha A4 fica na prática.</span>
                <span>Exemplo ilustrativo</span>
              </p>
            </div>
          </article>

          <article class="showcase-row scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">03 · Visão clara do dia</span>
              <h3 class="showcase-title">Um resumo discreto que avisa o que precisa de atenção.</h3>
              <p class="showcase-desc">Logo ao abrir o painel, você vê o ritmo da semana, consultas sem valor ou sem confirmação e os turnos com mais folga — um apoio silencioso para decidir rápido antes de atender.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Mostra pendências de confirmação, pedidos e evoluções sem abrir várias telas</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Filtra direto as sessões sem valor ou em atraso na lista do financeiro</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Resumo claro do dia sem expor nomes ou histórias de nenhum paciente</span>
                </li>
              </ul>
            </div>

            <div class="showcase-visual">
              <div class="insight-demo-card" data-insight-demo>
                <div class="insight-demo-top">
                  <span class="insight-demo-brand">
                    <svg class="insight-pulse-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle class="insight-pulse-ring insight-pulse-ring-1" cx="12" cy="12" r="4" stroke="#134a31" stroke-width="1.6"/>
                      <circle class="insight-pulse-ring insight-pulse-ring-2" cx="12" cy="12" r="4" stroke="#1f7a52" stroke-width="1.4"/>
                      <circle cx="12" cy="12" r="3.2" fill="#134a31"/>
                    </svg>
                    <span>Leitura operacional</span>
                  </span>
                  <div class="insight-demo-tabs" role="tablist" aria-label="Alternar exemplos de leitura operacional">
                    <button class="insight-demo-pill is-active" type="button" role="tab" aria-selected="true" aria-pressed="true" data-insight-tab="today">Resumo do dia</button>
                    <button class="insight-demo-pill" type="button" role="tab" aria-selected="false" aria-pressed="false" data-insight-tab="finance">Análise do caixa</button>
                    <button class="insight-demo-pill" type="button" role="tab" aria-selected="false" aria-pressed="false" data-insight-tab="occupancy">Ocupação da grade</button>
                  </div>
                </div>

                <div class="insight-demo-panel" role="tabpanel" data-insight-panel="today">
                  <p class="insight-demo-headline">Quatro sessões previstas hoje à tarde; duas ainda aguardam confirmação de presença.</p>
                  <div class="insight-demo-grid">
                    <div class="insight-demo-box">Há 1 pedido de agendamento aguardando sua aprovação na fila.</div>
                    <div class="insight-demo-box">2 evoluções dos últimos 7 dias ainda estão pendentes de registro.</div>
                  </div>
                  <div class="insight-demo-chips">
                    <span class="insight-demo-chip">2 sem confirmação</span>
                    <span class="insight-demo-chip">1 pedido aguardando</span>
                    <span class="insight-demo-chip">2 evoluções pendentes</span>
                  </div>
                </div>

                <div class="insight-demo-panel" role="tabpanel" data-insight-panel="finance" hidden>
                  <p class="insight-demo-headline">Três sessões do mês ainda estão sem valor informado (1 já paga, 1 em atraso e 1 futura).</p>
                  <div class="insight-demo-grid">
                    <div class="insight-demo-box">Definir o valor padrão preenche automaticamente as próximas consultas.</div>
                    <div class="insight-demo-box">Ajuste as linhas destacadas para manter projeção e fechamento sempre exatos.</div>
                  </div>
                  <div class="insight-demo-chips">
                    <span class="insight-demo-chip">Filtrar sem valor</span>
                    <span class="insight-demo-chip">Definir valor padrão</span>
                    <span class="insight-demo-chip">Ver em atraso</span>
                  </div>
                </div>

                <div class="insight-demo-panel" role="tabpanel" data-insight-panel="occupancy" hidden>
                  <p class="insight-demo-headline">Grade com boa margem nos próximos 7 dias: 9h livres de 25h configuradas.</p>
                  <div class="insight-demo-occ">
                    <div class="insight-demo-occ-top">
                      <span class="insight-demo-occ-pct">64% ocupada</span>
                      <span class="insight-demo-occ-meta">16h agendadas de 25h &middot; Mais ocioso: sexta-feira</span>
                    </div>
                    <div class="insight-demo-occ-track" aria-hidden="true"><div class="insight-demo-occ-fill"></div></div>
                  </div>
                  <div class="insight-demo-grid">
                    <div class="insight-demo-box">Nos últimos 30 dias, 1 de 18 sessões teve falta ou cancelamento no período da manhã.</div>
                    <div class="insight-demo-box">Sexta concentra a maior folga da semana para encaixes ou revisão de turno.</div>
                  </div>
                  <div class="insight-demo-chips">
                    <span class="insight-demo-chip">Revisar sexta-feira</span>
                    <span class="insight-demo-chip">Revisar feriados</span>
                  </div>
                </div>

                <p class="insight-demo-privacy">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <span>Calculado apenas com contagens e horários — nenhum nome ou dado clínico é exposto.</span>
                </p>
              </div>
              <p class="showcase-caption">
                <span>Toque nas abas para ver exemplos de apoio silencioso no dia a dia.</span>
                <span>Números fictícios</span>
              </p>
            </div>
          </article>

          <article class="showcase-row is-reversed scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">04 · Prontuário e privacidade</span>
              <h3 class="showcase-title">Prontuário reservado, editor limpo e sigilo em 1 clique.</h3>
              <p class="showcase-desc">Reúna ficha cadastral, anamnese online, evoluções por sessão com formatação confortável e documentos psicológicos alinhados à Resolução CFP nº 06/2019.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Seus prontuários protegidos por criptografia e isolados até quando há recepção na clínica</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Modo Privacidade oculta nomes e registros clínicos na tela em um clique</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Link de anamnese online e exportação dos registros sempre disponíveis</span>
                </li>
              </ul>
            </div>

            <div class="showcase-visual">
              <div class="compare-card" data-compare-id="pacientes">
                <div class="compare-bar">
                  <div class="compare-bar-left">
                    <span class="shot-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                    <span class="shot-bar-label">Prontuário do paciente</span>
                  </div>
                  <div class="compare-bar-controls">
                    <div class="compare-pills" role="group" aria-label="Alternar visualização do prontuário entre normal e modo privacidade">
                      <button class="compare-pill-btn" type="button" data-compare-preset="100" aria-pressed="false">Normal</button>
                      <button class="compare-pill-btn is-active" type="button" data-compare-preset="50" aria-pressed="true">Dividir</button>
                      <button class="compare-pill-btn" type="button" data-compare-preset="0" aria-pressed="false">Privacidade</button>
                    </div>
                    <button
                      class="compare-expand-btn"
                      type="button"
                      data-lightbox-src="/images/landing/desktop-pacientes.webp?v=3"
                      data-lightbox-alt="Ficha do paciente e prontuário clínico do VernaPsi com editor formatado de anamnese e histórico relevante"
                      data-lightbox-privacy-src="/images/landing/desktop-pacientes-privacidade.webp?v=3"
                      data-lightbox-privacy-alt="Ficha do paciente e prontuário clínico do VernaPsi com Modo Privacidade ativo protegendo nome e registros clínicos"
                      aria-label="Ampliar imagem do prontuário clínico no VernaPsi"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
                      <span>Ampliar</span>
                    </button>
                  </div>
                </div>
                <div class="compare-stage">
                  <img
                    class="compare-img-base"
                    src="/images/landing/desktop-pacientes.webp?v=3"
                    width="1400"
                    height="875"
                    loading="lazy"
                    decoding="async"
                    alt="Ficha do paciente e prontuário clínico do VernaPsi com editor formatado de anamnese e histórico relevante"
                  />
                  <img
                    class="compare-img-privacy"
                    src="/images/landing/desktop-pacientes-privacidade.webp?v=3"
                    width="1400"
                    height="875"
                    loading="lazy"
                    decoding="async"
                    alt="Ficha do paciente e prontuário clínico do VernaPsi com Modo Privacidade ativo protegendo nome e registros clínicos"
                  />
                  <span class="compare-badge compare-badge--left" aria-hidden="true">Tela normal</span>
                  <span class="compare-badge compare-badge--right" aria-hidden="true">Modo Privacidade</span>
                  <div class="compare-divider">
                    <div
                      class="compare-handle"
                      role="slider"
                      tabindex="0"
                      aria-label="Arrastar para comparar prontuário em tela normal e no Modo Privacidade"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow="50"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 7 4 12 9 17"/><polyline points="15 7 20 12 15 17"/></svg>
                    </div>
                  </div>
                </div>
              </div>
              <p class="showcase-caption">
                <span>Arraste a divisória ou alterne no topo para testar o Modo Privacidade no prontuário.</span>
                <span>Use Ampliar para tela cheia</span>
              </p>
            </div>
          </article>

          <article class="showcase-row scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">05 · Financeiro e Pix</span>
              <h3 class="showcase-title">Recebimentos claros, cobrança por Pix e fechamento mensal.</h3>
              <p class="showcase-desc">Veja o que já entrou no mês, o que está pendente e o que venceu sem montar planilhas paralelas. Cobre por Pix, emita recibos e exporte o resumo para conferir seus lançamentos no Receita Saúde.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Cobrança via Pix e baixa de pagamento direto na linha da consulta</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Emissão de recibos e controle de pacotes de sessões</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Relatórios mensais em PDF e CSV para apoiar o Receita Saúde</span>
                </li>
              </ul>
            </div>

            <div class="showcase-visual">
              <div class="compare-card" data-compare-id="financeiro">
                <div class="compare-bar">
                  <div class="compare-bar-left">
                    <span class="shot-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                    <span class="shot-bar-label">Financeiro do consultório</span>
                  </div>
                  <div class="compare-bar-controls">
                    <div class="compare-pills" role="group" aria-label="Alternar visualização do financeiro entre normal e modo privacidade">
                      <button class="compare-pill-btn" type="button" data-compare-preset="100" aria-pressed="false">Normal</button>
                      <button class="compare-pill-btn is-active" type="button" data-compare-preset="50" aria-pressed="true">Dividir</button>
                      <button class="compare-pill-btn" type="button" data-compare-preset="0" aria-pressed="false">Privacidade</button>
                    </div>
                    <button
                      class="compare-expand-btn"
                      type="button"
                      data-lightbox-src="/images/landing/desktop-financeiro.webp?v=3"
                      data-lightbox-alt="Painel financeiro do VernaPsi com resumo mensal, filtros de pagamento, cobrança via Pix, recibo e exportação para Receita Saúde"
                      data-lightbox-privacy-src="/images/landing/desktop-financeiro-privacidade.webp?v=3"
                      data-lightbox-privacy-alt="Painel financeiro do VernaPsi com Modo Privacidade ativo ocultando nomes de pacientes e valores"
                      aria-label="Ampliar imagem do painel financeiro do VernaPsi"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
                      <span>Ampliar</span>
                    </button>
                  </div>
                </div>
                <div class="compare-stage">
                  <img
                    class="compare-img-base"
                    src="/images/landing/desktop-financeiro.webp?v=3"
                    width="1400"
                    height="875"
                    loading="lazy"
                    decoding="async"
                    alt="Painel financeiro do VernaPsi com resumo mensal, filtros de pagamento, cobrança via Pix, recibo e exportação para Receita Saúde"
                  />
                  <img
                    class="compare-img-privacy"
                    src="/images/landing/desktop-financeiro-privacidade.webp?v=3"
                    width="1400"
                    height="875"
                    loading="lazy"
                    decoding="async"
                    alt="Painel financeiro do VernaPsi com Modo Privacidade ativo ocultando nomes de pacientes e valores"
                  />
                  <span class="compare-badge compare-badge--left" aria-hidden="true">Tela normal</span>
                  <span class="compare-badge compare-badge--right" aria-hidden="true">Modo Privacidade</span>
                  <div class="compare-divider">
                    <div
                      class="compare-handle"
                      role="slider"
                      tabindex="0"
                      aria-label="Arrastar para comparar financeiro em tela normal e no Modo Privacidade"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow="50"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 7 4 12 9 17"/><polyline points="15 7 20 12 15 17"/></svg>
                    </div>
                  </div>
                </div>
              </div>
              <p class="showcase-caption">
                <span>Arraste a divisória para ver nomes e valores protegidos instantaneamente.</span>
                <span>Use Ampliar para tela cheia</span>
              </p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section id="seguranca" class="landing-section security-band" aria-labelledby="seguranca-heading">
      <div class="container-wide">
        <div class="section-head scroll-reveal">
          <span class="section-kicker">Segurança e sigilo</span>
          <h2 id="seguranca-heading" class="section-title">Sigilo clínico tratado com seriedade na prática.</h2>
          <p class="section-sub">Os registros dos seus pacientes ficam sob a sua guarda, protegidos por criptografia e separados até quando você trabalha em equipe.</p>
        </div>

        <div class="security-grid">
          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Prontuário criptografado e individual</h3>
            <p class="security-card-text">Anamneses, evoluções e documentos clínicos são protegidos por criptografia e ficam restritos ao psicólogo responsável — nem colegas de sala nem a recepção conseguem abri-los.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Modo Privacidade em um clique</h3>
            <p class="security-card-text">Oculte nomes de pacientes e valores financeiros na tela sempre que precisar mostrar o calendário ou atender em um espaço compartilhado.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Controle de dispositivos conectados</h3>
            <p class="security-card-text">Acompanhe onde sua conta está aberta e encerre acessos à distância sempre que trocar de computador ou celular.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Seus dados sempre sob seu controle</h3>
            <p class="security-card-text">Você pode exportar suas fichas e evoluções quando quiser, desconectar o Google Calendar em segundos e manter total autonomia sobre o histórico do seu consultório.</p>
          </div>
        </div>

        <div class="security-links scroll-reveal">
          <a class="inline-link" href="/privacidade">Ler Política de Privacidade</a>
          <a class="inline-link" href="/termos">Ler Termos de Uso</a>
        </div>
      </div>
    </section>

    <section id="faq" class="landing-section" aria-labelledby="faq-heading">
      <div class="container">
        <div class="section-head scroll-reveal">
          <span class="section-kicker">Perguntas frequentes</span>
          <h2 id="faq-heading" class="section-title">Dúvidas comuns antes de começar.</h2>
          <p class="section-sub">Respostas diretas sobre Google Calendar, prontuário no padrão do CFP, uso no celular e propriedade dos seus registros.</p>
        </div>

        <div class="faq-list">${faqHtml}
        </div>
      </div>
    </section>

    <section class="cta-section">
      <div class="container-wide">
        <div class="cta-box scroll-reveal">
          <div>
            <h2 class="cta-title">Organize seu consultório com mais calma no dia a dia.</h2>
            <p class="cta-sub">Estamos liberando novos acessos aos poucos por convite. Se você já tem um código, pode entrar agora e escolher o formato do seu consultório.</p>
            <p class="cta-note">Já usa o VernaPsi? Entre normalmente pelo botão Acessar painel no topo da página.</p>
          </div>
          <div class="cta-actions">
            <a class="btn btn-lg cta-btn-light" href="/acesso">Entrar com código de convite</a>
            <a class="btn btn-lg cta-btn-ghost" href="/planos">Ver planos</a>
          </div>
        </div>
      </div>
    </section>
  </main>

  <div id="landing-lightbox" class="lightbox-backdrop" role="dialog" aria-modal="true" aria-labelledby="lightbox-caption" hidden>
    <div class="lightbox-dialog">
      <div class="lightbox-top">
        <p id="lightbox-caption" class="lightbox-caption"></p>
        <div class="lightbox-actions">
          <button id="lightbox-privacy-btn" class="lightbox-privacy-btn" type="button" aria-pressed="false" hidden>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
            <span id="lightbox-privacy-label">Modo Privacidade</span>
          </button>
          <button id="lightbox-close-btn" class="lightbox-close" type="button" aria-label="Fechar visualização ampliada">Fechar</button>
        </div>
      </div>
      <div class="lightbox-stage">
        <img id="lightbox-img" class="lightbox-img" src="" alt="" />
      </div>
    </div>
  </div>

  ${renderVernaPsiFooter(site)}

  <script src="/vendor/gsap.min.js?v=1"></script>
  <script src="/vendor/gsap-scrolltrigger.min.js?v=1"></script>
  <script src="/landing-home.js?v=4"></script>
  <script>
    (function () {
      ${VERNAPSI_PUBLIC_CHROME_SCRIPT}
    })();
  </script>
</body>
</html>`;
}
