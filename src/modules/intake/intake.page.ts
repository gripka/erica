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
    :root {
${VERNAPSI_APP_TOKENS}
    }
    *, *::before, *::after { box-sizing: border-box; }
    html { scrollbar-gutter: stable; overflow-x: clip; }
    body {
      margin: 0;
      min-height: 100vh;
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .intake-shell {
      max-width: 720px;
      margin: 0 auto;
      padding: 24px 16px 40px;
    }
    .intake-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
    }
    .intake-logo {
      display: block;
      height: 36px;
      width: auto;
      aspect-ratio: 121 / 68;
      object-fit: contain;
    }
    .intake-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 24px;
      box-shadow: var(--shadow-sm);
    }
    .intake-title {
      margin: 0 0 6px;
      font-size: 1.32rem;
      font-weight: 700;
      letter-spacing: -0.015em;
    }
    .intake-sub {
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 0.92rem;
    }
    .section-block {
      border-top: 1px solid var(--border);
      padding-top: 16px;
      margin-top: 16px;
    }
    .section-label {
      margin: 0 0 12px;
      font-size: 0.88rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--primary);
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-bottom: 10px;
    }
    .field label {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--text);
    }
    .field input, .field textarea {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 10px 12px;
      border: 1px solid var(--border-strong);
      border-radius: 9px;
      font: inherit;
      font-size: 0.94rem;
      background: #fff;
      color: var(--text);
      caret-color: var(--primary);
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }
    .field textarea {
      resize: vertical;
      min-height: 120px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    .field input[inputmode="numeric"] {
      font-variant-numeric: tabular-nums;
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
      gap: 10px;
      margin: 16px 0 18px;
      font-size: 0.86rem;
      color: var(--muted);
      cursor: pointer;
      border-radius: 8px;
    }
    .consent-row:has(:focus-visible) {
      outline: 2px solid var(--primary);
      outline-offset: 3px;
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
      min-height: 46px;
      border: 0;
      border-radius: 10px;
      background: var(--primary);
      color: #fff;
      font: inherit;
      font-size: 0.96rem;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      transition: background-color 150ms ease, transform 150ms ease;
    }
    .btn-primary:not(:disabled):active { transform: translateY(1px); }
    .btn-primary:disabled { opacity: 0.72; cursor: not-allowed; }
    .intake-btn-spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      border-top-color: #ffffff;
      border-radius: 999px;
      flex-shrink: 0;
      animation: intakeSpin 680ms linear infinite;
    }
    .intake-success-icon {
      width: 48px;
      height: 48px;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 12px;
    }
    .intake-check-path {
      stroke-dasharray: 32;
      stroke-dashoffset: 0;
    }
    .intake-state-enter {
      animation: intakeFadeSlide 260ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .intake-state-enter .intake-check-path {
      animation: intakeCheckDraw 340ms cubic-bezier(0.16, 1, 0.3, 1) 70ms both;
    }
    .alert {
      display: none;
      padding: 11px 14px;
      border-radius: 10px;
      font-size: 0.88rem;
      margin-bottom: 14px;
      border: 1px solid transparent;
    }
    .alert.show {
      display: block;
      animation: intakeFadeSlide 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes intakeFadeSlide {
      0% { opacity: 0; transform: translateY(10px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes intakeSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes intakeCheckDraw {
      0% { stroke-dashoffset: 32; }
      100% { stroke-dashoffset: 0; }
    }
    .alert-error {
      background: #fef2f2;
      border-color: #fecaca;
      color: #991b1b;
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
      transition: color 150ms ease;
    }
    @media (hover: hover) and (pointer: fine) {
      .btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
      .footer-links a:hover { color: var(--primary); text-decoration: underline; }
    }
    @media (max-width: 768px) {
      .field input, .field textarea, .field select { font-size: 16px; }
    }
    @media (max-width: 640px) {
      .intake-card { padding: 18px 16px; }
      .grid-2 { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-delay: 0ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
      .btn-primary:not(:disabled):active { transform: none !important; }
      .intake-check-path { stroke-dashoffset: 0 !important; animation: none !important; }
      .intake-btn-spinner { animation: none !important; }
    }
  </style>
</head>
<body>
  <main class="intake-shell">
    <header class="intake-header">
      <img class="intake-logo" src="/vernapsilogo2.png?v=2" alt="VernaPsi" width="121" height="68" decoding="async" />
      <span style="font-size:0.82rem;color:var(--muted);">Ambiente protegido e confidencial</span>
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
        <div class="intake-success-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline class="intake-check-path" points="20 6 9 17 4 12"/></svg>
        </div>
        <h1 class="intake-title">Pré-cadastro enviado com sucesso</h1>
        <p class="intake-sub">Seus dados e sua anamnese inicial foram salvos de forma criptografada e sigilosa na ficha clínica com <strong id="intake-success-prof">seu psicólogo</strong>. Este link já foi encerrado.</p>
      </div>

      <form id="intake-form" class="hidden" novalidate>
        <h1 class="intake-title">Pré-cadastro e Anamnese Inicial</h1>
        <p id="intake-subtitle" class="intake-sub">Preencha seus dados para agilizar seu atendimento.</p>

        <div id="intake-error" class="alert alert-error" role="alert"></div>

        <div class="section-block" style="border-top:0;padding-top:0;margin-top:0;">
          <h2 class="section-label">Identificação</h2>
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

        <div class="section-block">
          <h2 class="section-label">Endereço</h2>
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

        <div class="section-block">
          <h2 class="section-label">Contato de emergência</h2>
          <div class="grid-2">
            <div class="field">
              <label for="in-emg-name">Nome completo</label>
              <input id="in-emg-name" type="text" maxlength="120" />
            </div>
            <div class="field">
              <label for="in-emg-rel">Parentesco / Relação</label>
              <input id="in-emg-rel" type="text" maxlength="60" placeholder="Ex.: Mãe, Cônjuge, Amigo(a)" />
            </div>
            <div class="field">
              <label for="in-emg-phone">Telefone com DDD</label>
              <input id="in-emg-phone" type="tel" inputmode="numeric" maxlength="20" placeholder="(11) 99999-8888" spellcheck="false" />
            </div>
          </div>
        </div>

        <div class="section-block">
          <h2 class="section-label">Anamnese inicial</h2>
          <div class="field">
            <label for="in-anamnesis">Motivo da busca, queixa principal e informações que considere importantes</label>
            <textarea id="in-anamnesis" rows="5" maxlength="10000" lang="pt-BR" spellcheck="true" placeholder="Conte brevemente o que motivou o acompanhamento psicológico neste momento..."></textarea>
          </div>
        </div>

        <label class="consent-row">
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
          document.getElementById('intake-subtitle').textContent =
            'Olá, ' + d.patientFirstName + '. Suas informações serão enviadas diretamente para ' + d.professionalName + crpText + '.';
          document.getElementById('intake-success-prof').textContent = d.professionalName;
          revealIntakeState(document.getElementById('intake-form'));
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

    document.getElementById('intake-form').addEventListener('submit', function (e) {
      e.preventDefault();
      document.getElementById('intake-error').className = 'alert alert-error';

      var birthIso = parseBrDateToIso(document.getElementById('in-birth').value);
      if (birthIso === 'INVALID') {
        showIntakeError('Data de nascimento inválida. Use o formato dd/mm/aaaa.');
        document.getElementById('in-birth').focus();
        return;
      }
      if (!document.getElementById('in-consent').checked) {
        showIntakeError('Marque a confirmação de consentimento LGPD para continuar.');
        document.getElementById('in-consent').focus();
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
