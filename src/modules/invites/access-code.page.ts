import { PublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_APP_HEAD_ASSETS,
  VERNAPSI_APP_TOKENS,
  renderSocialMetaTags,
} from '../legal/brand-theme';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderAccessCodePage(options: {
  initialCode?: string | null;
  authenticatedUser?: {
    name: string;
    email: string | null;
    accountStatus: string;
  } | null;
  site?: PublicSiteConfig;
}): string {
  const initialCode = (options.initialCode ?? '').trim().slice(0, 40);
  const authUser = options.authenticatedUser ?? null;
  const metaTags = renderSocialMetaTags({
    title: 'Acesso por convite · VernaPsi',
    description:
      'Use seu código de convite para ativar o acesso antecipado ao VernaPsi.',
    path: '/acesso',
    site: options.site,
    robots: 'noindex',
  });

  const bootJson = safeJsonForScript({
    initialCode,
    isAuthenticated: Boolean(authUser),
    authStatus: authUser?.accountStatus ?? null,
  });

  const authBoxHtml = authUser
    ? `<div class="acc-user-box">
        <span class="acc-user-label">Conectado como</span>
        <strong>${escapeHtml(authUser.name)}</strong>
        ${authUser.email ? `<span class="acc-user-email">${escapeHtml(authUser.email)}</span>` : ''}
      </div>
      <button id="acc-redeem-auth-btn" class="acc-btn acc-btn-primary" type="button">Ativar convite na minha conta</button>`
    : `<form id="acc-reg-form" class="acc-form" novalidate>
        <div class="acc-field">
          <label for="acc-name">Nome completo</label>
          <input id="acc-name" name="name" type="text" maxlength="120" autocomplete="name" lang="pt-BR" placeholder="Ex.: Dra. Ana Martins" required />
        </div>
        <div class="acc-field">
          <label for="acc-email">E-mail profissional</label>
          <input id="acc-email" name="email" type="email" maxlength="160" autocomplete="email" spellcheck="false" placeholder="voce@consultorio.com.br" required />
        </div>
        <div class="acc-field">
          <label for="acc-password">Crie uma senha</label>
          <input id="acc-password" name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="Mínimo 8 caracteres, com letras e números" required />
        </div>
        <div class="acc-field">
          <label for="acc-crp">CRP <span class="acc-opt">(opcional)</span></label>
          <input id="acc-crp" name="crp" type="text" maxlength="40" spellcheck="false" placeholder="Ex.: 08/12345" />
        </div>
        <button id="acc-redeem-reg-btn" class="acc-btn acc-btn-primary" type="submit">Criar conta e ativar acesso</button>
      </form>
      <a id="acc-google-link" class="acc-btn acc-btn-secondary" href="/auth/google">Já tenho conta — entrar com Google</a>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Acesso por convite · VernaPsi</title>${metaTags}
  ${VERNAPSI_APP_HEAD_ASSETS}
  <style>
    :root {
${VERNAPSI_APP_TOKENS}
      --ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1);
      --hairline: rgba(19, 74, 49, 0.11);
      --danger: #991b1b;
      --danger-bg: #fef2f2;
      --danger-border: #f3c6c6;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
    }

    body {
      margin: 0;
      min-height: 100svh;
      min-height: 100vh;
      font-family: var(--font-sans);
      font-variant-numeric: tabular-nums;
      background:
        radial-gradient(640px 320px at 50% 0%, rgba(19, 74, 49, 0.045), transparent 72%),
        var(--bg);
      color: var(--text);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px 18px;
    }

    .hidden { display: none !important; }

    @keyframes accEnter {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .acc-card {
      width: 100%;
      max-width: 456px;
      background: var(--surface);
      border: 1px solid var(--hairline);
      border-radius: 20px;
      padding: 38px 32px 28px;
      box-shadow:
        0 20px 44px -16px rgba(18, 35, 27, 0.08),
        0 2px 6px rgba(18, 35, 27, 0.04);
      animation: accEnter 300ms var(--ease-out-expo) both;
    }

    .acc-brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      margin-bottom: 18px;
    }

    .acc-brand img {
      display: block;
      width: 34px;
      height: 34px;
      border-radius: 9px;
      object-fit: contain;
    }

    .acc-brand span {
      font-size: 1.32rem;
      font-weight: 700;
      letter-spacing: -0.03em;
      color: var(--primary);
    }

    h1 {
      margin: 0 0 8px;
      font-size: 1.38rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.25;
      color: var(--text);
    }

    .acc-sub {
      margin: 0 0 22px;
      color: var(--muted);
      font-size: 0.92rem;
      line-height: 1.55;
    }

    .acc-alert {
      padding: 11px 14px;
      border-radius: 12px;
      font-size: 0.86rem;
      line-height: 1.45;
      margin-bottom: 14px;
    }

    .acc-alert-error {
      background: var(--danger-bg);
      border: 1px solid var(--danger-border);
      color: var(--danger);
    }

    .acc-alert-ok {
      background: #eef7f2;
      border: 1px solid rgba(19, 74, 49, 0.22);
      color: #134a31;
    }

    .acc-plan-banner {
      padding: 12px 14px;
      border-radius: 12px;
      background: #f3f8f5;
      border: 1px solid rgba(19, 74, 49, 0.16);
      margin-bottom: 16px;
      font-size: 0.88rem;
      color: #112a1f;
    }

    .acc-plan-banner strong {
      color: var(--primary);
    }

    .acc-plan-hint {
      display: block;
      margin-top: 3px;
      font-size: 0.8rem;
      color: #4b6357;
    }

    .acc-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .acc-field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .acc-field label {
      font-size: 0.83rem;
      font-weight: 600;
      color: var(--text);
    }

    .acc-opt {
      font-weight: 400;
      color: var(--muted);
    }

    .acc-field input {
      width: 100%;
      min-height: 44px;
      padding: 10px 13px;
      border-radius: 10px;
      border: 1px solid var(--border-strong);
      background: #ffffff;
      color: var(--text);
      font-family: inherit;
      font-size: 16px;
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }

    .acc-field input:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 0 3px rgba(19, 74, 49, 0.12);
    }

    .acc-code-input {
      font-weight: 650;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      text-align: center;
      font-size: 16px !important;
    }

    .acc-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 46px;
      padding: 10px 18px;
      border-radius: 12px;
      font-family: inherit;
      font-size: 0.94rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: background-color 150ms ease, border-color 150ms ease, transform 100ms ease, opacity 150ms ease;
    }

    .acc-btn:active { transform: scale(0.985); }
    .acc-btn:disabled { opacity: 0.65; cursor: wait; }

    .acc-btn-primary {
      background: var(--primary);
      color: #ffffff;
      border: 1px solid var(--primary);
    }

    .acc-btn-primary:hover:not(:disabled) {
      background: var(--primary-hover);
    }

    .acc-btn-secondary {
      background: transparent;
      color: var(--primary);
      border: 1px solid var(--hairline);
      margin-top: 10px;
    }

    .acc-btn-secondary:hover:not(:disabled) {
      background: rgba(19, 74, 49, 0.04);
    }

    .acc-link-reset {
      align-self: center;
      margin-top: 10px;
      background: transparent;
      border: 0;
      padding: 4px 8px;
      color: var(--muted);
      font-family: inherit;
      font-size: 0.82rem;
      font-weight: 550;
      cursor: pointer;
    }

    .acc-link-reset:hover {
      color: var(--primary);
      text-decoration: underline;
    }

    .acc-user-box {
      padding: 12px 14px;
      border-radius: 12px;
      background: #fafaf6;
      border: 1px solid var(--hairline);
      margin-bottom: 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.88rem;
    }

    .acc-user-label {
      font-size: 0.75rem;
      color: var(--muted);
      font-weight: 600;
    }

    .acc-user-email {
      font-size: 0.82rem;
      color: var(--muted);
    }

    .acc-waitlist {
      margin-top: 18px;
      border-top: 1px solid var(--hairline);
      padding-top: 14px;
    }

    .acc-waitlist summary {
      cursor: pointer;
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--primary);
      text-align: center;
      list-style: none;
      padding: 4px 0;
    }

    .acc-waitlist summary::-webkit-details-marker {
      display: none;
    }

    .acc-waitlist-form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 12px;
    }

    .acc-footer {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid var(--hairline);
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px 14px;
      font-size: 0.82rem;
    }

    .acc-footer a {
      color: var(--muted);
      text-decoration: none;
      font-weight: 550;
    }

    .acc-footer a:hover {
      color: var(--primary);
      text-decoration: underline;
    }

    @media (max-width: 520px) {
      .acc-card {
        padding: 30px 20px 24px;
        border-radius: 18px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .acc-card { animation: none; }
      .acc-btn, .acc-field input { transition: none; }
    }
  </style>
</head>
<body>
  <main class="acc-card">
    <a class="acc-brand" href="/">
      <img src="/vernapsiicon.png?v=2" width="34" height="34" decoding="async" alt="VernaPsi" />
      <span>VernaPsi</span>
    </a>
    <h1>Acesso por convite</h1>
    <p class="acc-sub">Informe seu código de acesso antecipado para liberar seu consultório no VernaPsi.</p>

    <div id="acc-error" class="acc-alert acc-alert-error hidden" role="alert"></div>
    <div id="acc-ok" class="acc-alert acc-alert-ok hidden" role="status"></div>

    <div id="acc-step-validate">
      <form id="acc-validate-form" class="acc-form" novalidate>
        <div class="acc-field">
          <label for="acc-code-input">Código de convite</label>
          <input
            id="acc-code-input"
            class="acc-code-input"
            type="text"
            maxlength="32"
            spellcheck="false"
            autocomplete="off"
            placeholder="VPSI-XXXX-XXXX-XXXX-XXXX"
            value="${escapeHtml(initialCode)}"
            required
          />
        </div>
        <button id="acc-validate-btn" class="acc-btn acc-btn-primary" type="submit">Validar convite</button>
      </form>
    </div>

    <div id="acc-step-redeem" class="hidden">
      <div id="acc-plan-banner" class="acc-plan-banner"></div>
      ${authBoxHtml}
      <button id="acc-change-code-btn" class="acc-link-reset" type="button">Usar outro código</button>
    </div>

    <details id="pedir-acesso" class="acc-waitlist">
      <summary>Ainda não tem um convite? Peça acesso antecipado</summary>
      <form id="acc-waitlist-form" class="acc-waitlist-form" novalidate>
        <div class="acc-field">
          <label for="acc-wl-name">Nome</label>
          <input id="acc-wl-name" type="text" maxlength="120" lang="pt-BR" placeholder="Seu nome" required />
        </div>
        <div class="acc-field">
          <label for="acc-wl-email">E-mail</label>
          <input id="acc-wl-email" type="email" maxlength="160" spellcheck="false" placeholder="voce@consultorio.com.br" required />
        </div>
        <div class="acc-field">
          <label for="acc-wl-plan">Plano desejado</label>
          <select id="acc-wl-plan" style="min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--hairline);background:#ffffff;font:inherit;font-size:16px;">
            <option value="solo">Autônomo</option>
            <option value="shared_room">Sala compartilhada</option>
            <option value="clinic">Clínica</option>
          </select>
        </div>
        <button id="acc-wl-btn" class="acc-btn acc-btn-secondary" type="submit" style="margin-top:0;">Solicitar convite</button>
      </form>
    </details>

    <footer class="acc-footer">
      <a href="/login">Ir para o login</a>
      <a href="/termos">Termos de Uso</a>
      <a href="/privacidade">Privacidade</a>
    </footer>
  </main>

  <script type="application/json" id="access-code-boot">${bootJson}</script>
  <script>
    (function () {
      var bootEl = document.getElementById('access-code-boot');
      var boot = bootEl ? JSON.parse(bootEl.textContent || '{}') : {};
      var codeInput = document.getElementById('acc-code-input');
      var validateForm = document.getElementById('acc-validate-form');
      var validateBtn = document.getElementById('acc-validate-btn');
      var stepValidate = document.getElementById('acc-step-validate');
      var stepRedeem = document.getElementById('acc-step-redeem');
      var planBanner = document.getElementById('acc-plan-banner');
      var changeCodeBtn = document.getElementById('acc-change-code-btn');
      var regForm = document.getElementById('acc-reg-form');
      var redeemRegBtn = document.getElementById('acc-redeem-reg-btn');
      var redeemAuthBtn = document.getElementById('acc-redeem-auth-btn');
      var googleLink = document.getElementById('acc-google-link');
      var errEl = document.getElementById('acc-error');
      var okEl = document.getElementById('acc-ok');
      var validatedCode = '';

      function showError(msg) {
        if (!errEl) return;
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
        if (okEl) okEl.classList.add('hidden');
      }

      function showOk(msg) {
        if (!okEl) return;
        okEl.textContent = msg;
        okEl.classList.remove('hidden');
        if (errEl) errEl.classList.add('hidden');
      }

      function clearAlerts() {
        if (errEl) errEl.classList.add('hidden');
        if (okEl) okEl.classList.add('hidden');
      }

      function formatInviteInput(raw) {
        var cleaned = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!cleaned) return '';
        var groups = [];
        for (var i = 0; i < cleaned.length && i < 20; i += 4) {
          groups.push(cleaned.slice(i, i + 4));
        }
        return groups.join('-');
      }

      if (codeInput) {
        codeInput.addEventListener('input', function () {
          codeInput.value = formatInviteInput(codeInput.value);
        });
      }

      function enterRedeemStep(code, data) {
        validatedCode = code;
        if (planBanner) {
          planBanner.textContent = '';
          var mainLine = document.createElement('span');
          mainLine.appendChild(document.createTextNode('Convite válido para o plano '));
          var strong = document.createElement('strong');
          strong.textContent = data.planLabel || data.planTier || 'Autônomo';
          mainLine.appendChild(strong);
          planBanner.appendChild(mainLine);
          if (data.requiresSpecificEmail) {
            var hint = document.createElement('span');
            hint.className = 'acc-plan-hint';
            hint.textContent = 'Este convite está vinculado a um e-mail específico.';
            planBanner.appendChild(hint);
          }
        }
        if (googleLink) {
          var nextTarget = '/acesso?codigo=' + encodeURIComponent(code);
          googleLink.setAttribute('href', '/auth/google?next=' + encodeURIComponent(nextTarget));
        }
        if (stepValidate) stepValidate.classList.add('hidden');
        if (stepRedeem) stepRedeem.classList.remove('hidden');
      }

      async function runValidate(rawCode) {
        clearAlerts();
        var code = String(rawCode || '').trim();
        if (!code) {
          showError('Informe o código de convite.');
          return;
        }
        if (validateBtn) {
          validateBtn.disabled = true;
          validateBtn.textContent = 'Validando...';
        }
        try {
          var res = await fetch('/api/access-codes/validate', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok) {
            throw new Error(data.error || 'Código de convite inválido, expirado ou já utilizado.');
          }
          enterRedeemStep(code, data);
        } catch (err) {
          showError((err && err.message) || 'Código de convite inválido, expirado ou já utilizado.');
        } finally {
          if (validateBtn) {
            validateBtn.disabled = false;
            validateBtn.textContent = 'Validar convite';
          }
        }
      }

      if (validateForm) {
        validateForm.addEventListener('submit', function (ev) {
          ev.preventDefault();
          runValidate(codeInput ? codeInput.value : '');
        });
      }

      if (changeCodeBtn) {
        changeCodeBtn.addEventListener('click', function () {
          clearAlerts();
          validatedCode = '';
          if (stepRedeem) stepRedeem.classList.add('hidden');
          if (stepValidate) stepValidate.classList.remove('hidden');
          if (codeInput) codeInput.focus();
        });
      }

      if (redeemAuthBtn) {
        redeemAuthBtn.addEventListener('click', async function () {
          clearAlerts();
          redeemAuthBtn.disabled = true;
          redeemAuthBtn.textContent = 'Ativando acesso...';
          try {
            var res = await fetch('/api/access-codes/redeem', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: validatedCode })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              throw new Error(data.error || 'Não foi possível ativar o convite.');
            }
            showOk('Convite ativado com sucesso. Redirecionando para o painel...');
            redeemAuthBtn.textContent = 'Acesso ativado';
            setTimeout(function () {
              window.location.href = '/painel';
            }, 800);
          } catch (err) {
            showError((err && err.message) || 'Não foi possível ativar o convite.');
            redeemAuthBtn.disabled = false;
            redeemAuthBtn.textContent = 'Ativar convite na minha conta';
          }
        });
      }

      if (regForm) {
        regForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          clearAlerts();
          var nameEl = document.getElementById('acc-name');
          var emailEl = document.getElementById('acc-email');
          var pwdEl = document.getElementById('acc-password');
          var crpEl = document.getElementById('acc-crp');
          var payload = {
            code: validatedCode,
            name: nameEl ? nameEl.value.trim() : '',
            email: emailEl ? emailEl.value.trim() : '',
            password: pwdEl ? pwdEl.value : '',
            crp: crpEl ? crpEl.value.trim() : ''
          };
          if (!payload.name || !payload.email || !payload.password) {
            showError('Preencha nome, e-mail e senha para concluir.');
            return;
          }
          if (redeemRegBtn) {
            redeemRegBtn.disabled = true;
            redeemRegBtn.textContent = 'Criando conta...';
          }
          try {
            var res = await fetch('/api/access-codes/redeem', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              throw new Error(data.error || 'Não foi possível concluir o cadastro.');
            }
            showOk('Conta criada e acesso liberado. Redirecionando para o painel...');
            if (redeemRegBtn) redeemRegBtn.textContent = 'Acesso liberado';
            setTimeout(function () {
              window.location.href = '/painel';
            }, 800);
          } catch (err) {
            showError((err && err.message) || 'Não foi possível concluir o cadastro.');
            if (redeemRegBtn) {
              redeemRegBtn.disabled = false;
              redeemRegBtn.textContent = 'Criar conta e ativar acesso';
            }
          }
        });
      }

      if (boot.initialCode && codeInput) {
        codeInput.value = formatInviteInput(boot.initialCode);
        runValidate(codeInput.value);
      }

      var wlDetails = document.getElementById('pedir-acesso');
      if (wlDetails && window.location.hash === '#pedir-acesso') {
        wlDetails.open = true;
      }
      var wlForm = document.getElementById('acc-waitlist-form');
      var wlBtn = document.getElementById('acc-wl-btn');
      if (wlForm && wlBtn) {
        wlForm.addEventListener('submit', async function (ev) {
          ev.preventDefault();
          clearAlerts();
          var nameEl = document.getElementById('acc-wl-name');
          var emailEl = document.getElementById('acc-wl-email');
          var planEl = document.getElementById('acc-wl-plan');
          wlBtn.disabled = true;
          wlBtn.textContent = 'Enviando...';
          try {
            var res = await fetch('/api/access-requests', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: nameEl ? nameEl.value.trim() : '',
                email: emailEl ? emailEl.value.trim() : '',
                desiredPlanTier: planEl ? planEl.value : 'solo'
              })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) {
              throw new Error(data.error || 'Não foi possível enviar seu pedido.');
            }
            wlForm.reset();
            showOk('Pedido recebido. Avisaremos por e-mail quando liberarmos sua vaga.');
          } catch (err) {
            showError((err && err.message) || 'Não foi possível enviar seu pedido.');
          } finally {
            wlBtn.disabled = false;
            wlBtn.textContent = 'Solicitar convite';
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}
