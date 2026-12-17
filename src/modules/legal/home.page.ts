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
      'Sim. Ao conectar sua conta Google, o VernaPsi cruza seus compromissos automaticamente antes de mostrar horários livres no seu link de agendamento. Consultas confirmadas entram na agenda do consultório e sessões online já nascem com link do Google Meet.',
  },
  {
    question: 'Como funciona o agendamento online para os meus pacientes?',
    answer:
      'Você recebe um link exclusivo do seu consultório para colocar na bio ou enviar por mensagem. O paciente escolhe dia, horário e modalidade dentro do expediente que você definir, sem troca interminável de mensagens.',
  },
  {
    question: 'O prontuário segue as normas do CFP para registros e documentos?',
    answer:
      'Sim. A ficha reúne anamnese, histórico clínico, evoluções por sessão e documentos psicológicos alinhados à Resolução CFP nº 06/2019. Os registros ficam criptografados e podem ser exportados a qualquer momento para cumprir o prazo legal de guarda da Resolução CFP nº 01/2009.',
  },
  {
    question: 'Posso atender online e presencial no mesmo consultório?',
    answer:
      'Sim. Você escolhe se oferece atendimento online, presencial ou ambos. Nas sessões online o link do Google Meet é gerado automaticamente; nas presenciais o endereço do consultório aparece no resumo da consulta.',
  },
  {
    question: 'Consigo acompanhar agenda e pacientes pelo celular?',
    answer:
      'Sim. O painel foi desenhado para funcionar com a mesma clareza no computador e no celular, permitindo consultar o mês ou o dia, aprovar pedidos, abrir fichas e adicionar o atalho direto na tela inicial do aparelho.',
  },
  {
    question: 'Os dados clínicos dos meus pacientes continuam sendo meus?',
    answer:
      'Integralmente seus. Na relação com seus pacientes, você é o Controlador dos dados pela LGPD e o VernaPsi atua apenas como operador técnico. Você pode exportar seus registros, revogar o acesso Google em segundos e solicitar a exclusão definitiva da conta quando quiser.',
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
  const pageTitle = 'VernaPsi: Agenda, prontuário e financeiro para psicólogos';
  const pageDescription =
    'Organize sua agenda com Google Calendar e Meet, prontuário criptografado no padrão do CFP e cobranças por Pix no seu consultório de psicologia.';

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
        email: site.contactEmail,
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

    /* Security & LGPD band */
    .security-band {
      background: var(--paper-subtle);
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

    /* Closing CTA box */
    .cta-section {
      padding-block: 12px clamp(20px, 4vw, 44px);
    }

    .cta-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 28px 40px;
      padding: clamp(32px, 5vw, 52px);
      border-radius: 22px;
      background: linear-gradient(135deg, var(--brand) 0%, var(--brand-deep) 100%);
      color: #ffffff;
      box-shadow: 0 22px 48px rgba(19, 74, 49, 0.22);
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
    }

    @media (max-width: 768px) {
      .security-grid {
        grid-template-columns: 1fr;
      }
      .security-card {
        padding: 22px;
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
      .security-card,
      .faq-panel,
      .faq-chevron,
      .faq-chevron::after,
      .lightbox-backdrop,
      .lightbox-dialog {
        transition: none !important;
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
      <div class="container hero-grid">
        <div class="hero-copy reveal-stagger">
          <div class="hero-eyebrow">
            <span class="hero-eyebrow-dot" aria-hidden="true"></span>
            <span>Gestão clínica para psicólogos no Brasil</span>
          </div>
          <h1 class="hero-title">Agenda, prontuário e financeiro pensados para o consultório de psicologia.</h1>
          <p class="hero-lead">Seu paciente agenda pelo link do consultório, a sessão entra no Google Calendar com sala do Meet e você registra evoluções no padrão do CFP e acompanha recebimentos por Pix no mesmo fluxo.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/painel">Acessar painel</a>
            <a class="btn btn-secondary btn-lg" href="#fluxo">Ver como funciona</a>
          </div>
          <ul class="hero-highlights">
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Google Calendar e Google Meet integrados</span>
            </li>
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Prontuário CFP criptografado</span>
            </li>
            <li>
              <svg class="hero-check" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
              <span>Cobranças Pix e recibos</span>
            </li>
          </ul>
        </div>

        <div class="hero-media reveal-stagger">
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

    <section id="fluxo" class="landing-section" aria-labelledby="fluxo-heading">
      <div class="container">
        <div class="section-head scroll-reveal">
          <span class="section-kicker">Rotina do consultório</span>
          <h2 id="fluxo-heading" class="section-title">Da marcação ao recibo, tudo conectado no mesmo lugar.</h2>
          <p class="section-sub">Veja telas reais do sistema funcionando no dia a dia, no computador e no celular.</p>
        </div>

        <div class="showcase-stack">
          <article class="showcase-row scroll-reveal">
            <div class="showcase-copy">
              <span class="showcase-step">01 · Agenda e celular</span>
              <h3 class="showcase-title">Agenda que acompanha o seu ritmo, sem choque de horários.</h3>
              <p class="showcase-desc">Envie seu link próprio de agendamento para o paciente escolher o melhor horário. No painel, você remarca arrastando para outro dia ou hora e acompanha seus compromissos no computador ou no celular.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Cruzamento automático com o Google Calendar para evitar choques de horário</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Link do Google Meet criado automaticamente para atendimentos online</span>
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Remarcação rápida arrastando na grade e uso fluido no celular</span>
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
              <span class="showcase-step">02 · Prontuário e pacientes</span>
              <h3 class="showcase-title">Prontuário protegido e organizado no padrão do CFP.</h3>
              <p class="showcase-desc">Reúna ficha cadastral, anamnese online, evoluções por sessão e documentos psicológicos em um histórico limpo, alinhado à Resolução CFP nº 06/2019.</p>
              <ul class="showcase-points">
                <li>
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-7.5"/></svg>
                  <span>Dados clínicos criptografados com acesso exclusivo da sua conta</span>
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
              <span class="showcase-step">03 · Financeiro e Pix</span>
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
      <div class="container">
        <div class="section-head scroll-reveal">
          <span class="section-kicker">Segurança e sigilo</span>
          <h2 id="seguranca-heading" class="section-title">Sigilo clínico tratado com seriedade na prática.</h2>
          <p class="section-sub">Seus registros pertencem a você e ficam protegidos por camadas de segurança pensadas para dados sensíveis de saúde.</p>
        </div>

        <div class="security-grid">
          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Dados clínicos criptografados</h3>
            <p class="security-card-text">Prontuários, anamneses e evoluções são armazenados de forma criptografada e separados por conta profissional, impedindo acesso cruzado entre consultórios.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Modo Privacidade em um clique</h3>
            <p class="security-card-text">Oculte nomes de pacientes e valores financeiros na tela sempre que precisar mostrar o calendário ou compartilhar o espaço de trabalho.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Controle de dispositivos conectados</h3>
            <p class="security-card-text">Acompanhe onde sua conta está aberta e encerre acessos à distância sempre que trocar de computador ou celular.</p>
          </div>

          <div class="security-card scroll-reveal">
            <h3 class="security-card-title">Seus dados sempre sob seu controle</h3>
            <p class="security-card-text">Você é o Controlador dos dados dos seus pacientes pela LGPD, pode exportar os registros da ficha quando quiser e desconectar sua conta Google em segundos, seguindo a política Google Limited Use.</p>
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
      <div class="container">
        <div class="cta-box scroll-reveal">
          <div>
            <h2 class="cta-title">Organize seu consultório com mais calma no dia a dia.</h2>
            <p class="cta-sub">Entre com sua conta Google, conecte sua agenda e comece a receber agendamentos pelo seu link profissional.</p>
          </div>
          <a class="btn btn-lg cta-btn-light" href="/painel">Acessar painel</a>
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

  <script>
    (function () {
      ${VERNAPSI_PUBLIC_CHROME_SCRIPT}

      var reducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );

      // Failsafe one-shot scroll reveal (never leaves any section stuck at opacity: 0)
      var revealNodes = Array.prototype.slice.call(document.querySelectorAll('.scroll-reveal'));
      if (revealNodes.length > 0) {
        if (reducedMotion || typeof window.IntersectionObserver !== 'function') {
          revealNodes.forEach(function (node) {
            node.classList.add('is-visible');
          });
        } else {
          var revealVisibleInViewport = function () {
            var vh = window.innerHeight || document.documentElement.clientHeight || 800;
            revealNodes.forEach(function (node) {
              if (node.classList.contains('is-visible')) return;
              var rect = node.getBoundingClientRect();
              if (rect.top < vh * 0.98) {
                node.classList.add('is-visible');
              }
            });
          };

          revealVisibleInViewport();
          document.documentElement.classList.add('has-scroll-reveal');

          var observer = new IntersectionObserver(
            function (entries) {
              entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                  entry.target.classList.add('is-visible');
                  observer.unobserve(entry.target);
                }
              });
            },
            { threshold: 0.02, rootMargin: '0px 0px -12px 0px' }
          );

          revealNodes.forEach(function (node) {
            if (!node.classList.contains('is-visible')) {
              observer.observe(node);
            }
          });

          window.addEventListener('scroll', revealVisibleInViewport, { passive: true });
          window.addEventListener('resize', revealVisibleInViewport, { passive: true });
          setTimeout(revealVisibleInViewport, 450);
        }
      }

      // Interactive Normal x Privacy Mode curtain comparator (mouse, touch, keyboard, pills, one-shot demo)
      var compareCards = Array.prototype.slice.call(document.querySelectorAll('.compare-card'));
      compareCards.forEach(function (card) {
        var stage = card.querySelector('.compare-stage');
        var handle = card.querySelector('.compare-handle');
        var pillButtons = Array.prototype.slice.call(card.querySelectorAll('.compare-pill-btn[data-compare-preset]'));
        if (!stage || !handle) return;

        var splitValue = 50;
        var userInteracted = false;
        var demoTimers = [];
        var animTimer = null;

        function clearDemo() {
          userInteracted = true;
          while (demoTimers.length > 0) {
            clearTimeout(demoTimers.pop());
          }
        }

        function syncPills(val) {
          var presetTarget = val >= 96 ? '100' : (val <= 4 ? '0' : '50');
          pillButtons.forEach(function (btn) {
            var isMatch = btn.getAttribute('data-compare-preset') === presetTarget;
            btn.classList.toggle('is-active', isMatch);
            btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
          });
        }

        function setSplit(nextVal, animate) {
          var clamped = Math.max(0, Math.min(100, Number(nextVal)));
          if (isNaN(clamped)) clamped = 50;
          splitValue = Math.round(clamped * 10) / 10;

          if (animTimer) {
            clearTimeout(animTimer);
            animTimer = null;
          }
          if (animate && !reducedMotion) {
            card.classList.add('is-animating');
            animTimer = setTimeout(function () {
              card.classList.remove('is-animating');
              animTimer = null;
            }, 410);
          } else {
            card.classList.remove('is-animating');
          }

          card.style.setProperty('--split', splitValue + '%');
          handle.setAttribute('aria-valuenow', String(Math.round(splitValue)));
          card.classList.toggle('hide-left-badge', splitValue < 16);
          card.classList.toggle('hide-right-badge', splitValue > 84);
          card.setAttribute('data-compare-split', String(Math.round(splitValue)));
          syncPills(splitValue);
        }

        function updateFromClientX(clientX) {
          var rect = stage.getBoundingClientRect();
          if (!rect.width) return;
          var ratio = ((clientX - rect.left) / rect.width) * 100;
          setSplit(ratio, false);
        }

        var activePointerId = null;
        stage.addEventListener('pointerdown', function (ev) {
          if (ev.pointerType === 'mouse' && ev.button !== 0) return;
          clearDemo();
          activePointerId = ev.pointerId;
          card.classList.add('is-dragging');
          if (typeof stage.setPointerCapture === 'function') {
            try {
              stage.setPointerCapture(ev.pointerId);
            } catch (_e) {}
          }
          updateFromClientX(ev.clientX);
        });

        stage.addEventListener('pointermove', function (ev) {
          if (activePointerId === null || ev.pointerId !== activePointerId) return;
          updateFromClientX(ev.clientX);
        });

        function finishPointer(ev) {
          if (activePointerId === null || ev.pointerId !== activePointerId) return;
          activePointerId = null;
          card.classList.remove('is-dragging');
          if (typeof stage.releasePointerCapture === 'function') {
            try {
              stage.releasePointerCapture(ev.pointerId);
            } catch (_e) {}
          }
        }

        stage.addEventListener('pointerup', finishPointer);
        stage.addEventListener('pointercancel', finishPointer);

        handle.addEventListener('keydown', function (ev) {
          var step = ev.shiftKey ? 15 : 5;
          if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            clearDemo();
            setSplit(splitValue - step, true);
          } else if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            clearDemo();
            setSplit(splitValue + step, true);
          } else if (ev.key === 'Home') {
            ev.preventDefault();
            clearDemo();
            setSplit(0, true);
          } else if (ev.key === 'End') {
            ev.preventDefault();
            clearDemo();
            setSplit(100, true);
          }
        });

        pillButtons.forEach(function (btn) {
          btn.addEventListener('click', function () {
            clearDemo();
            var target = Number(btn.getAttribute('data-compare-preset'));
            setSplit(target, true);
          });
        });

        setSplit(50, false);

        // One-shot subtle demo sweep when comparator enters viewport
        if (!reducedMotion && typeof window.IntersectionObserver === 'function') {
          var demoObserver = new IntersectionObserver(
            function (entries) {
              entries.forEach(function (entry) {
                if (!entry.isIntersecting || userInteracted) return;
                demoObserver.unobserve(card);
                demoTimers.push(setTimeout(function () {
                  if (!userInteracted) setSplit(62, true);
                }, 260));
                demoTimers.push(setTimeout(function () {
                  if (!userInteracted) setSplit(38, true);
                }, 760));
                demoTimers.push(setTimeout(function () {
                  if (!userInteracted) setSplit(50, true);
                }, 1260));
              });
            },
            { threshold: 0.45 }
          );
          demoObserver.observe(card);
        }
      });

      // Fluid FAQ accordion (grid-template-rows 0fr -> 1fr)
      document.querySelectorAll('.faq-trigger').forEach(function (trigger) {
        trigger.addEventListener('click', function () {
          var item = trigger.closest('.faq-item');
          if (!item) return;
          var willOpen = !item.classList.contains('is-open');
          item.classList.toggle('is-open', willOpen);
          trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      });

      // Zero-scroll accessible screenshot lightbox (Esc, backdrop close & Privacy Mode toggle)
      var lightbox = document.getElementById('landing-lightbox');
      var lightboxImg = document.getElementById('lightbox-img');
      var lightboxCaption = document.getElementById('lightbox-caption');
      var lightboxPrivacyBtn = document.getElementById('lightbox-privacy-btn');
      var lightboxPrivacyLabel = document.getElementById('lightbox-privacy-label');
      var lightboxCloseBtn = document.getElementById('lightbox-close-btn');
      var lastTriggerEl = null;
      var lightboxCloseTimer = null;
      var lightboxState = {
        normalSrc: '',
        normalAlt: '',
        privacySrc: '',
        privacyAlt: '',
        privacyActive: false
      };

      function syncLightboxVisual() {
        if (!lightboxImg) return;
        var hasPair = Boolean(lightboxState.privacySrc);
        var usePrivacy = hasPair && lightboxState.privacyActive;
        lightboxImg.src = usePrivacy ? lightboxState.privacySrc : lightboxState.normalSrc;
        lightboxImg.alt = usePrivacy ? (lightboxState.privacyAlt || lightboxState.normalAlt) : lightboxState.normalAlt;
        if (lightboxCaption) {
          lightboxCaption.textContent = lightboxImg.alt || '';
        }
        if (lightboxPrivacyBtn) {
          lightboxPrivacyBtn.hidden = !hasPair;
          lightboxPrivacyBtn.setAttribute('aria-pressed', usePrivacy ? 'true' : 'false');
          if (lightboxPrivacyLabel) {
            lightboxPrivacyLabel.textContent = usePrivacy ? 'Privacidade ativa' : 'Modo Privacidade';
          }
        }
      }

      function openLightbox(opts, triggerEl) {
        if (!lightbox || !lightboxImg || !opts || !opts.src) return;
        if (lightboxCloseTimer) {
          clearTimeout(lightboxCloseTimer);
          lightboxCloseTimer = null;
        }
        lastTriggerEl = triggerEl || null;
        lightboxState.normalSrc = opts.src;
        lightboxState.normalAlt = opts.alt || '';
        lightboxState.privacySrc = opts.privacySrc || '';
        lightboxState.privacyAlt = opts.privacyAlt || '';
        lightboxState.privacyActive = Boolean(opts.startInPrivacy && opts.privacySrc);
        syncLightboxVisual();

        lightbox.hidden = false;
        document.body.style.overflow = 'hidden';
        if (reducedMotion) {
          lightbox.classList.add('is-open');
        } else {
          window.requestAnimationFrame(function () {
            lightbox.classList.add('is-open');
          });
        }
        if (lightboxCloseBtn) {
          lightboxCloseBtn.focus();
        }
      }

      function closeLightbox() {
        if (!lightbox || lightbox.hidden) return;
        lightbox.classList.remove('is-open');
        document.body.style.overflow = '';
        var finish = function () {
          lightbox.hidden = true;
          if (lightboxImg) {
            lightboxImg.src = '';
            lightboxImg.alt = '';
          }
          if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
            lastTriggerEl.focus();
          }
          lastTriggerEl = null;
          lightboxCloseTimer = null;
        };
        if (reducedMotion) {
          finish();
        } else {
          lightboxCloseTimer = setTimeout(finish, 210);
        }
      }

      document.querySelectorAll('[data-lightbox-src]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var src = btn.getAttribute('data-lightbox-src') || '';
          var altText = btn.getAttribute('data-lightbox-alt') || '';
          var privacySrc = btn.getAttribute('data-lightbox-privacy-src') || '';
          var privacyAlt = btn.getAttribute('data-lightbox-privacy-alt') || '';
          var parentCompare = btn.closest ? btn.closest('.compare-card') : null;
          var startInPrivacy = false;
          if (parentCompare && privacySrc) {
            var currentSplit = Number(parentCompare.getAttribute('data-compare-split'));
            if (!isNaN(currentSplit) && currentSplit <= 25) {
              startInPrivacy = true;
            }
          }
          if (src) {
            openLightbox(
              {
                src: src,
                alt: altText,
                privacySrc: privacySrc,
                privacyAlt: privacyAlt,
                startInPrivacy: startInPrivacy
              },
              btn
            );
          }
        });
      });

      if (lightboxPrivacyBtn) {
        lightboxPrivacyBtn.addEventListener('click', function () {
          if (!lightboxState.privacySrc) return;
          lightboxState.privacyActive = !lightboxState.privacyActive;
          syncLightboxVisual();
        });
      }

      if (lightboxCloseBtn) {
        lightboxCloseBtn.addEventListener('click', closeLightbox);
      }
      if (lightbox) {
        lightbox.addEventListener('click', function (ev) {
          if (ev.target === lightbox) {
            closeLightbox();
          }
        });
      }
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && lightbox && !lightbox.hidden) {
          closeLightbox();
        }
      });
    })();
  </script>
</body>
</html>`;
}
