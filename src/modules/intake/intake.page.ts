import { PublicSiteConfig } from '../../config/public-url';
import { VERNAPSI_APP_HEAD_ASSETS, VERNAPSI_APP_TOKENS } from '../legal/brand-theme';

export function renderIntakePage(options: {
  token: string;
  site: PublicSiteConfig;
}): string {
  const serializedToken = JSON.stringify(options.token).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Pré-cadastro e Anamnese · VernaPsi</title>
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    @view-transition {
      navigation: auto;
    }
    ::view-transition-old(root),
    ::view-transition-new(root) {
      animation-duration: 200ms;
      animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }
    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
      --ease-exit: cubic-bezier(0.4, 0, 1, 1);
      --hairline: rgba(19, 74, 49, 0.09);
      --danger: #991b1b;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }
    html { scrollbar-gutter: stable; overflow-x: clip; }
    ::selection {
      background: #dcebe3;
      color: var(--primary-hover);
    }
    body {
      margin: 0;
      min-height: 100vh;
      background:
        radial-gradient(680px 320px at 50% 0%, rgba(19, 74, 49, 0.042), transparent 72%),
        var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    .intake-shell {
      max-width: 680px;
      margin: 0 auto;
      padding: 28px 16px 48px;
    }
    .intake-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
    }
    .intake-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      text-decoration: none;
    }
    .intake-brand-icon {
      display: block;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      object-fit: contain;
    }
    .intake-brand-wordmark {
      font-size: 1.24rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1;
      color: var(--primary);
    }
    .intake-shield-note {
      font-size: 0.82rem;
      color: var(--muted);
      font-weight: 500;
    }
    .intake-card {
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      padding: 28px;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: intakeCardEnter 320ms var(--ease-out-expo) both;
    }
    .intake-title {
      margin: 0 0 6px;
      font-size: 1.38rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.28;
      text-wrap: balance;
    }
    .intake-sub {
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 0.94rem;
      line-height: 1.65;
      text-wrap: pretty;
    }
    .intake-progress-wrap {
      position: sticky;
      top: 10px;
      z-index: 6;
      margin: 0 0 18px;
      padding: 11px 14px;
      border-radius: 13px;
      border: 1px solid var(--hairline);
      background: rgba(248, 247, 243, 0.92);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 6px 18px -12px rgba(18, 35, 27, 0.16);
    }
    .intake-progress-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .intake-progress-count {
      font-weight: 650;
      color: var(--primary);
      font-variant-numeric: tabular-nums;
    }
    .intake-progress-track {
      width: 100%;
      height: 5px;
      border-radius: 999px;
      background: rgba(19, 74, 49, 0.11);
      overflow: hidden;
    }
    .intake-progress-bar {
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: var(--primary);
      transform-origin: left center;
      transform: scaleX(0);
      transition: transform 280ms var(--ease-out-expo);
    }
    .section-block {
      border: 1px solid var(--hairline);
      border-radius: 14px;
      padding: 18px 18px 10px;
      margin-top: 14px;
      background: #fcfcf9;
      transition:
        border-color 180ms var(--ease-out-expo),
        background-color 180ms var(--ease-out-expo),
        box-shadow 180ms var(--ease-out-expo);
    }
    .section-block:first-of-type {
      margin-top: 0;
    }
    .section-block:focus-within {
      border-color: var(--primary-border);
      background: var(--surface);
      box-shadow:
        0 10px 24px -16px rgba(19, 74, 49, 0.2),
        0 1px 3px rgba(18, 35, 27, 0.04);
    }
    .intake-prof-strip {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 14px;
      margin: 0 0 18px;
      border-radius: 14px;
      border: 1px solid rgba(19, 74, 49, 0.12);
      background: var(--surface-muted);
    }
    .intake-prof-avatar {
      width: 48px;
      height: 48px;
      border-radius: 999px;
      object-fit: cover;
      border: 1px solid rgba(19, 74, 49, 0.16);
      background: #e6efe9;
      flex-shrink: 0;
    }
    .intake-prof-initials {
      width: 48px;
      height: 48px;
      border-radius: 999px;
      background: #e6efe9;
      color: #134a31;
      border: 1px solid rgba(19, 74, 49, 0.18);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.96rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      flex-shrink: 0;
      user-select: none;
    }
    .intake-prof-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .intake-prof-name {
      font-size: 0.96rem;
      font-weight: 700;
      color: var(--text);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .intake-prof-sub {
      font-size: 0.82rem;
      color: var(--muted);
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
    .section-label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 0 0 12px;
      font-size: 0.96rem;
      font-weight: 650;
      letter-spacing: -0.012em;
      color: var(--primary);
    }
    .section-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--primary);
      opacity: 0;
      transform: scale(0.5);
      transition:
        opacity 180ms var(--ease-out-expo),
        transform 240ms var(--ease-spring);
      flex-shrink: 0;
    }
    .section-block.is-filled .section-dot {
      opacity: 1;
      transform: scale(1);
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 10px;
    }
    .field label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text);
      line-height: 1.4;
    }
    .field input, .field textarea {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      min-height: 44px;
      box-sizing: border-box;
      padding: 10px 13px;
      border: 1px solid var(--border-strong);
      border-radius: 10px;
      font: inherit;
      font-size: 0.95rem;
      background: var(--surface);
      color: var(--text);
      caret-color: var(--primary);
      transition:
        border-color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        background-color 160ms var(--ease-out-expo);
    }
    .field textarea {
      resize: vertical;
      min-height: 152px;
      padding: 12px 14px;
      line-height: 1.65;
      overflow-wrap: anywhere;
    }
    .field input[inputmode="numeric"] {
      font-variant-numeric: tabular-nums;
    }
    .field input.is-invalid,
    .field textarea.is-invalid,
    .consent-row.is-invalid {
      border-color: var(--danger-border);
      background: #fffafa;
      box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.12);
    }
    .intake-field-shake {
      animation: intakeFieldShake 240ms var(--ease-out-expo) both;
    }
    :focus:not(:focus-visible) {
      outline: none;
    }
    :focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    .field input:focus, .field textarea:focus {
      border-color: var(--primary);
      box-shadow: var(--ring-focus);
    }
    .field input:focus-visible, .field textarea:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 1px;
      border-color: var(--primary);
      box-shadow: var(--ring-focus);
    }
    .consent-row {
      display: flex;
      align-items: flex-start;
      gap: 11px;
      margin: 16px 0 20px;
      padding: 14px 15px;
      border: 1px solid var(--hairline);
      border-radius: 14px;
      background: #fcfcf9;
      font-size: 0.87rem;
      line-height: 1.55;
      color: var(--muted);
      cursor: pointer;
      transition:
        border-color 180ms var(--ease-out-expo),
        background-color 180ms var(--ease-out-expo),
        box-shadow 180ms var(--ease-out-expo);
    }
    .consent-row:focus-within {
      border-color: var(--primary-border);
      background: var(--surface);
      box-shadow: 0 8px 20px -14px rgba(19, 74, 49, 0.18);
    }
    .consent-row:has(:focus-visible) {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }
    .consent-row input {
      margin-top: 3px;
      width: 18px;
      height: 18px;
      accent-color: var(--primary);
      flex-shrink: 0;
    }
    .btn-primary {
      width: 100%;
      min-height: 48px;
      border: 0;
      border-radius: 12px;
      background: var(--primary);
      color: #fff;
      font: inherit;
      font-size: 0.96rem;
      font-weight: 650;
      letter-spacing: -0.01em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(12, 51, 33, 0.18);
      transition:
        background-color 160ms var(--ease-out-expo),
        box-shadow 160ms var(--ease-out-expo),
        transform 110ms var(--ease-out-expo);
    }
    .btn-primary:not(:disabled):active { transform: scale(0.98); }
    .btn-primary:disabled { opacity: 0.74; cursor: not-allowed; }
    .intake-btn-spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 999px;
      flex-shrink: 0;
      animation: intakeSpin 680ms linear infinite;
    }
    .intake-success-wrap {
      text-align: center;
      padding: 12px 6px 4px;
    }
    .intake-success-icon {
      width: 58px;
      height: 58px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      border: 1px solid var(--primary-border);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    .intake-check-path {
      stroke-dasharray: 32;
      stroke-dashoffset: 0;
    }
    .intake-state-enter {
      animation: intakeFadeSlide 280ms var(--ease-out-expo) both;
    }
    .intake-state-enter .intake-success-icon {
      animation: intakeSuccessPop 340ms var(--ease-spring) both;
    }
    .intake-state-enter .intake-check-path {
      animation: intakeCheckDraw 400ms var(--ease-out-expo) 110ms both;
    }
    .alert {
      display: none;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 0.88rem;
      line-height: 1.5;
      margin-bottom: 14px;
      border: 1px solid transparent;
    }
    .alert.show {
      display: block;
      animation: intakeFieldShake 240ms var(--ease-out-expo) both;
    }
    @keyframes intakeCardEnter {
      0% { opacity: 0; transform: translateY(14px) scale(0.99); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes intakeFadeSlide {
      0% { opacity: 0; transform: translateY(10px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes intakeFieldShake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-5px); }
      45% { transform: translateX(4px); }
      70% { transform: translateX(-3px); }
      88% { transform: translateX(2px); }
    }
    @keyframes intakeSuccessPop {
      0% { opacity: 0; transform: scale(0.82); }
      100% { opacity: 1; transform: scale(1); }
    }
    @keyframes intakeSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes intakeCheckDraw {
      0% { stroke-dashoffset: 32; }
      100% { stroke-dashoffset: 0; }
    }
    .alert-error {
      background: var(--danger-bg);
      border-color: var(--danger-border);
      color: var(--danger);
    }
    .alert-info {
      background: var(--primary-soft);
      border-color: var(--primary-border);
      color: var(--primary);
    }
    .hidden { display: none !important; }
    .intake-footer {
      margin-top: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .footer-brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .footer-icon {
      width: 20px;
      height: 20px;
      object-fit: contain;
    }
    .footer-links {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
    }
    .footer-links a {
      color: var(--muted);
      text-decoration: none;
      transition: color 150ms var(--ease-out-expo);
    }
    @media (hover: hover) and (pointer: fine) {
      .btn-primary:hover:not(:disabled) {
        background: var(--primary-hover);
        box-shadow: 0 6px 16px -6px rgba(12, 51, 33, 0.28);
      }
      .footer-links a:hover { color: var(--primary); text-decoration: underline; }
    }
    @media (max-width: 768px) {
      .field input, .field textarea, .field select { font-size: 16px; }
      .footer-links a {
        min-height: 44px;
        display: inline-flex;
        align-items: center;
      }
    }
    @media (max-width: 640px) {
      .intake-shell { padding: 20px 14px 36px; }
      .intake-card { padding: 20px 16px; border-radius: 18px; }
      .section-block { padding: 15px 14px 8px; }
      .grid-2 { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      @view-transition {
        navigation: none;
      }
      ::view-transition-old(root),
      ::view-transition-new(root) {
        animation: none !important;
      }
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-delay: 0ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
      .btn-primary:not(:disabled):active { transform: none !important; }
      .intake-check-path { stroke-dashoffset: 0 !important; animation: none !important; }
      .intake-btn-spinner,
      .intake-field-shake,
      .alert.show,
      .intake-state-enter .intake-success-icon { animation: none !important; }
    }
  </style>
</head>
<body>
  <main class="intake-shell">
    <header class="intake-header">
      <div class="intake-brand">
        <img class="intake-brand-icon" src="/vernapsiicon.png?v=2" alt="" aria-hidden="true" width="32" height="32" decoding="async" />
        <span class="intake-brand-wordmark">VernaPsi</span>
      </div>
      <span class="intake-shield-note">Ambiente protegido e confidencial</span>
    </header>

    <section class="intake-card">
      <div id="intake-loading">
        <h1 class="intake-title">Carregando formulário...</h1>
        <p class="intake-sub">Verificando a validade do seu link seguro de pré-cadastro.</p>
      </div>

      <div id="intake-invalid" class="hidden">
        <h1 class="intake-title">Link indisponível</h1>
        <p id="intake-invalid-msg" class="intake-sub">Este link não está mais disponível.</p>
      </div>

      <div id="intake-success" class="hidden">
        <div class="intake-success-wrap">
          <div class="intake-success-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline class="intake-check-path" points="20 6 9 17 4 12"/></svg>
          </div>
          <h1 class="intake-title">Pré-cadastro enviado com sucesso</h1>
          <p class="intake-sub">Seus dados e sua anamnese inicial foram salvos de forma criptografada e sigilosa na ficha clínica com <strong id="intake-success-prof">seu psicólogo</strong>. Este link já foi encerrado.</p>
        </div>
      </div>

      <form id="intake-form" class="hidden" novalidate>
        <div id="intake-prof-strip" class="intake-prof-strip hidden">
          <img id="intake-prof-avatar" class="intake-prof-avatar hidden" src="" width="48" height="48" decoding="async" referrerpolicy="no-referrer" alt="Foto do profissional" />
          <span id="intake-prof-initials" class="intake-prof-initials" aria-hidden="true">VP</span>
          <div class="intake-prof-meta">
            <span id="intake-prof-name" class="intake-prof-name"></span>
            <span id="intake-prof-sub" class="intake-prof-sub"></span>
          </div>
        </div>
        <h1 class="intake-title">Pré-cadastro e Anamnese Inicial</h1>
        <p id="intake-subtitle" class="intake-sub">Preencha seus dados para agilizar seu atendimento.</p>

        <div id="intake-progress-wrap" class="intake-progress-wrap" role="progressbar" aria-label="Progresso do formulário" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0">
          <div class="intake-progress-head">
            <span>Progresso do preenchimento</span>
            <span id="intake-progress-text" class="intake-progress-count">0 de 5 blocos</span>
          </div>
          <div class="intake-progress-track">
            <div id="intake-progress-bar" class="intake-progress-bar"></div>
          </div>
        </div>

        <div id="intake-error" class="alert alert-error" role="alert"></div>

        <div id="sec-identification" class="section-block">
          <h2 class="section-label"><span>Identificação</span><span class="section-dot" aria-hidden="true"></span></h2>
          <div class="grid-2">
            <div class="field">
              <label for="in-cpf">CPF</label>
              <input id="in-cpf" type="text" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" autocomplete="off" spellcheck="false" />
            </div>
            <div class="field">
              <label for="in-birth">Data de nascimento</label>
              <input id="in-birth" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa" autocomplete="bday" spellcheck="false" />
            </div>
          </div>
        </div>

        <div id="sec-address" class="section-block">
          <h2 class="section-label"><span>Endereço</span><span class="section-dot" aria-hidden="true"></span></h2>
          <div class="grid-2">
            <div class="field">
              <label for="in-zip">CEP</label>
              <input id="in-zip" type="text" inputmode="numeric" maxlength="9" placeholder="00000-000" spellcheck="false" />
            </div>
            <div class="field">
              <label for="in-street">Rua / Logradouro</label>
              <input id="in-street" type="text" maxlength="160" lang="pt-BR" spellcheck="true" />
            </div>
            <div class="field">
              <label for="in-number">Número</label>
              <input id="in-number" type="text" maxlength="30" spellcheck="false" />
            </div>
            <div class="field">
              <label for="in-complement">Complemento</label>
              <input id="in-complement" type="text" maxlength="100" lang="pt-BR" spellcheck="true" />
            </div>
            <div class="field">
              <label for="in-neighborhood">Bairro</label>
              <input id="in-neighborhood" type="text" maxlength="100" lang="pt-BR" spellcheck="true" />
            </div>
            <div class="field">
              <label for="in-city">Cidade</label>
              <input id="in-city" type="text" maxlength="100" lang="pt-BR" spellcheck="true" />
            </div>
            <div class="field">
              <label for="in-state">UF</label>
              <input id="in-state" type="text" maxlength="2" placeholder="SP" style="text-transform:uppercase;" spellcheck="false" />
            </div>
          </div>
        </div>

        <div id="sec-emergency" class="section-block">
          <h2 class="section-label"><span>Contato de emergência</span><span class="section-dot" aria-hidden="true"></span></h2>
          <div class="grid-2">
            <div class="field">
              <label for="in-emg-name">Nome completo</label>
              <input id="in-emg-name" type="text" maxlength="120" lang="pt-BR" spellcheck="true" />
            </div>
            <div class="field">
              <label for="in-emg-rel">Parentesco / Relação</label>
              <input id="in-emg-rel" type="text" maxlength="60" lang="pt-BR" spellcheck="true" placeholder="Ex.: Mãe, Cônjuge, Amigo(a)" />
            </div>
            <div class="field">
              <label for="in-emg-phone">Telefone com DDD</label>
              <input id="in-emg-phone" type="tel" inputmode="numeric" maxlength="20" placeholder="(11) 99999-8888" spellcheck="false" />
            </div>
          </div>
        </div>

        <div id="sec-anamnesis" class="section-block">
          <h2 class="section-label"><span>Anamnese inicial</span><span class="section-dot" aria-hidden="true"></span></h2>
          <div class="field">
            <label for="in-anamnesis">Motivo da busca, queixa principal e informações que considere importantes</label>
            <textarea id="in-anamnesis" rows="6" maxlength="10000" lang="pt-BR" spellcheck="true" placeholder="Conte brevemente o que motivou o acompanhamento psicológico neste momento..."></textarea>
          </div>
        </div>

        <label id="sec-consent" class="consent-row">
          <input id="in-consent" type="checkbox" required />
          <span>Concordo com o envio destes dados para uso exclusivo no meu acompanhamento psicológico, protegido por sigilo profissional e pela LGPD.</span>
        </label>

        <button id="in-submit-btn" class="btn-primary" type="submit">Enviar informações com segurança</button>
      </form>
    </section>

    <footer class="intake-footer">
      <div class="footer-brand">
        <img class="footer-icon" src="/vernapsiicon.png?v=2" alt="" width="20" height="20" decoding="async" />
        <span>VernaPsi · ${options.site.host}</span>
      </div>
      <nav class="footer-links" aria-label="Links legais">
        <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>
        <a href="/termos" target="_blank" rel="noopener noreferrer">Termos de Serviço</a>
      </nav>
    </footer>
  </main>

  <script>
    var INTAKE_TOKEN = ${serializedToken};

    function prefersReducedMotion() {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    function maskDigits(el, fn) {
      if (!el) return;
      el.addEventListener('input', function () {
        el.value = fn(el.value);
      });
    }

    function formatCpfMask(v) {
      var d = String(v || '').replace(/\\D/g, '').slice(0, 11);
      if (d.length <= 3) return d;
      if (d.length <= 6) return d.slice(0, 3) + '.' + d.slice(3);
      if (d.length <= 9) return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6);
      return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9);
    }

    function formatDateMask(v) {
      var d = String(v || '').replace(/\\D/g, '').slice(0, 8);
      if (d.length <= 2) return d;
      if (d.length <= 4) return d.slice(0, 2) + '/' + d.slice(2);
      return d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4);
    }

    function formatZipMask(v) {
      var d = String(v || '').replace(/\\D/g, '').slice(0, 8);
      if (d.length <= 5) return d;
      return d.slice(0, 5) + '-' + d.slice(5);
    }

    function parseBrDateToIso(br) {
      var clean = String(br || '').trim();
      if (!clean) return null;
      var m = clean.match(/^(\\d{2})\\/(\\d{2})\\/(\\d{4})$/);
      if (!m) return 'INVALID';
      return m[3] + '-' + m[2] + '-' + m[1];
    }

    function hasAnyValue(ids) {
      for (var i = 0; i < ids.length; i += 1) {
        var node = document.getElementById(ids[i]);
        if (node && String(node.value || '').trim().length > 0) return true;
      }
      return false;
    }

    function updateIntakeProgress() {
      var sections = [
        { id: 'sec-identification', done: hasAnyValue(['in-cpf', 'in-birth']) },
        { id: 'sec-address', done: hasAnyValue(['in-zip', 'in-street', 'in-number', 'in-complement', 'in-neighborhood', 'in-city', 'in-state']) },
        { id: 'sec-emergency', done: hasAnyValue(['in-emg-name', 'in-emg-rel', 'in-emg-phone']) },
        { id: 'sec-anamnesis', done: hasAnyValue(['in-anamnesis']) },
        { id: 'sec-consent', done: Boolean(document.getElementById('in-consent') && document.getElementById('in-consent').checked) }
      ];
      var completed = 0;
      for (var i = 0; i < sections.length; i += 1) {
        var secEl = document.getElementById(sections[i].id);
        if (secEl) secEl.classList.toggle('is-filled', sections[i].done);
        if (sections[i].done) completed += 1;
      }
      var wrap = document.getElementById('intake-progress-wrap');
      var bar = document.getElementById('intake-progress-bar');
      var text = document.getElementById('intake-progress-text');
      if (wrap) wrap.setAttribute('aria-valuenow', String(completed));
      if (bar) bar.style.transform = 'scaleX(' + (completed / sections.length) + ')';
      if (text) text.textContent = completed + ' de ' + sections.length + ' blocos';
    }

    function focusInvalidIntakeField(target, container) {
      if (!target) return;
      var box = container || target;
      if (box && box.classList) {
        box.classList.add('is-invalid');
        if (!prefersReducedMotion()) {
          box.classList.remove('intake-field-shake');
          void box.offsetWidth;
          box.classList.add('intake-field-shake');
          setTimeout(function () { box.classList.remove('intake-field-shake'); }, 280);
        }
      }
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'center'
        });
      }
      if (typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    }

    function revealIntakeState(el) {
      if (!el) return;
      el.className = 'intake-state-enter';
    }

    function setSubmitLoading(btn, loading) {
      if (!btn) return;
      if (loading) {
        var rect = btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
        if (rect && rect.height > 0) {
          btn.style.minHeight = Math.ceil(rect.height) + 'px';
        }
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        btn.textContent = '';
        var spinner = document.createElement('span');
        spinner.className = 'intake-btn-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        var label = document.createElement('span');
        label.textContent = 'Enviando com segurança...';
        btn.appendChild(spinner);
        btn.appendChild(label);
      } else {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.style.minHeight = '';
        btn.textContent = 'Enviar informações com segurança';
      }
    }

    function showIntakeError(msg) {
      var box = document.getElementById('intake-error');
      box.textContent = msg;
      box.className = 'alert alert-error';
      void box.offsetWidth;
      box.className = 'alert alert-error show';
    }

    function loadIntake() {
      fetch('/api/public/intake/' + encodeURIComponent(INTAKE_TOKEN))
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          document.getElementById('intake-loading').className = 'hidden';
          if (!result.ok) {
            document.getElementById('intake-invalid-msg').textContent =
              (result.data && result.data.error) || 'Este link não está mais disponível.';
            revealIntakeState(document.getElementById('intake-invalid'));
            return;
          }
          var d = result.data;
          var crpText = d.professionalCrp ? ' (CRP ' + d.professionalCrp + ')' : '';
          var profStrip = document.getElementById('intake-prof-strip');
          var profAvatarEl = document.getElementById('intake-prof-avatar');
          var profInitialsEl = document.getElementById('intake-prof-initials');
          var profNameEl = document.getElementById('intake-prof-name');
          var profSubEl = document.getElementById('intake-prof-sub');
          if (profStrip && profNameEl) {
            profNameEl.textContent = d.professionalName || 'Profissional';
            var subParts = [];
            if (d.professionalHeadline) subParts.push(d.professionalHeadline);
            if (d.professionalCrp) subParts.push('CRP ' + d.professionalCrp);
            if (profSubEl) {
              profSubEl.textContent = subParts.join(' • ');
              profSubEl.className = subParts.length ? 'intake-prof-sub' : 'intake-prof-sub hidden';
            }
            if (profInitialsEl) {
              profInitialsEl.textContent = (d.professionalInitials || (d.professionalName || 'VP').slice(0, 2)).toUpperCase();
            }
            if (profAvatarEl && d.professionalAvatarUrl) {
              profAvatarEl.onerror = function () {
                profAvatarEl.onerror = null;
                profAvatarEl.className = 'intake-prof-avatar hidden';
                if (profInitialsEl) profInitialsEl.className = 'intake-prof-initials';
              };
              profAvatarEl.src = d.professionalAvatarUrl;
              profAvatarEl.alt = 'Foto de ' + (d.professionalName || 'Profissional');
              profAvatarEl.className = 'intake-prof-avatar';
              if (profInitialsEl) profInitialsEl.className = 'intake-prof-initials hidden';
            } else {
              if (profAvatarEl) profAvatarEl.className = 'intake-prof-avatar hidden';
              if (profInitialsEl) profInitialsEl.className = 'intake-prof-initials';
            }
            profStrip.className = 'intake-prof-strip';
          }
          document.getElementById('intake-subtitle').textContent =
            'Olá, ' + d.patientFirstName + '. Suas informações serão enviadas diretamente para ' + d.professionalName + crpText + '.';
          document.getElementById('intake-success-prof').textContent = d.professionalName;
          revealIntakeState(document.getElementById('intake-form'));
          updateIntakeProgress();
        })
        .catch(function () {
          document.getElementById('intake-loading').className = 'hidden';
          document.getElementById('intake-invalid-msg').textContent =
            'Não foi possível validar o link agora. Tente recarregar a página.';
          revealIntakeState(document.getElementById('intake-invalid'));
        });
    }

    maskDigits(document.getElementById('in-cpf'), formatCpfMask);
    maskDigits(document.getElementById('in-birth'), formatDateMask);
    maskDigits(document.getElementById('in-zip'), formatZipMask);

    var intakeFormEl = document.getElementById('intake-form');
    if (intakeFormEl) {
      intakeFormEl.addEventListener('input', function (ev) {
        if (ev.target && ev.target.classList) ev.target.classList.remove('is-invalid');
        updateIntakeProgress();
      });
      intakeFormEl.addEventListener('change', function (ev) {
        if (ev.target && ev.target.id === 'in-consent') {
          var consentRow = document.getElementById('sec-consent');
          if (consentRow) consentRow.classList.remove('is-invalid');
        }
        updateIntakeProgress();
      });
    }

    document.getElementById('intake-form').addEventListener('submit', function (e) {
      e.preventDefault();
      document.getElementById('intake-error').className = 'alert alert-error';

      var birthInput = document.getElementById('in-birth');
      var birthIso = parseBrDateToIso(birthInput.value);
      if (birthIso === 'INVALID') {
        showIntakeError('Data de nascimento inválida. Use o formato dd/mm/aaaa.');
        focusInvalidIntakeField(birthInput);
        return;
      }
      var consentInput = document.getElementById('in-consent');
      if (!consentInput.checked) {
        showIntakeError('Marque a confirmação de consentimento LGPD para continuar.');
        focusInvalidIntakeField(consentInput, document.getElementById('sec-consent'));
        return;
      }

      var btn = document.getElementById('in-submit-btn');
      setSubmitLoading(btn, true);

      var payload = {
        cpf: document.getElementById('in-cpf').value || null,
        birthDate: birthIso,
        zipCode: document.getElementById('in-zip').value || null,
        street: document.getElementById('in-street').value || null,
        addressNumber: document.getElementById('in-number').value || null,
        addressComplement: document.getElementById('in-complement').value || null,
        neighborhood: document.getElementById('in-neighborhood').value || null,
        city: document.getElementById('in-city').value || null,
        state: document.getElementById('in-state').value || null,
        emergencyContactName: document.getElementById('in-emg-name').value || null,
        emergencyContactRelationship: document.getElementById('in-emg-rel').value || null,
        emergencyContactPhone: document.getElementById('in-emg-phone').value || null,
        initialAnamnesis: document.getElementById('in-anamnesis').value || null,
        lgpdConsent: true
      };

      fetch('/api/public/intake/' + encodeURIComponent(INTAKE_TOKEN), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (!result.ok) {
            setSubmitLoading(btn, false);
            showIntakeError((result.data && result.data.error) || 'Não foi possível enviar o pré-cadastro.');
            return;
          }
          document.getElementById('intake-form').className = 'hidden';
          revealIntakeState(document.getElementById('intake-success'));
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        })
        .catch(function () {
          setSubmitLoading(btn, false);
          showIntakeError('Erro de conexão ao enviar. Tente novamente.');
        });
    });

    loadIntake();
  </script>
</body>
</html>`;
}
