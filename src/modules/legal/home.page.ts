import { PublicSiteConfig, resolvePublicSiteConfig } from '../../config/public-url';
import {
  VERNAPSI_BASE_CSS,
  VERNAPSI_HEAD_ASSETS,
  renderSocialMetaTags,
  renderVernaPsiFooter,
  renderVernaPsiHeader,
} from './brand-theme';

export function renderHomePage(
  site: PublicSiteConfig = resolvePublicSiteConfig(),
): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <script>(function(){try{if((window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true){window.location.replace('/painel');}}catch(e){}})();</script>
  <title>VernaPsi — Agendamento, Gestão Clínica e Prontuário</title>
  <link rel="canonical" href="${site.baseUrl}/" />${renderSocialMetaTags({
    title: 'VernaPsi — Agendamento, Gestão Clínica e Prontuário',
    description:
      'VernaPsi: plataforma de agendamento online, gestão de consultório e prontuário protegido para profissionais de psicologia.',
    path: '/',
    site,
  })}
  ${VERNAPSI_HEAD_ASSETS}
  <style>
    ${VERNAPSI_BASE_CSS}

    .hero-band {
      padding-block: 68px 60px;
      border-bottom: 1px solid var(--rule);
    }

    .hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr);
      gap: 48px;
      align-items: start;
    }

    .hero-context {
      font-size: 0.94rem;
      font-weight: 600;
      color: var(--brand);
      margin: 0 0 14px;
    }

    .hero-title {
      font-family: var(--font-display);
      font-weight: 600;
      font-size: clamp(2.05rem, 6.2vw, 3.6rem);
      line-height: 1.08;
      letter-spacing: -0.02em;
      margin: 0 0 22px;
      color: var(--ink);
      max-width: 18ch;
    }

    .hero-lead {
      font-size: clamp(0.96rem, 2.5vw, 1.06rem);
      line-height: 1.7;
      color: var(--ink-soft);
      max-width: 54ch;
      margin: 0 0 30px;
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px 20px;
    }

    .hero-secondary-link {
      font-size: 0.92rem;
      font-weight: 600;
      color: var(--brand);
      text-decoration: underline;
      text-underline-offset: 4px;
      min-height: 44px;
      display: inline-flex;
      align-items: center;
    }

    @media (hover: hover) and (pointer: fine) {
      .hero-secondary-link:hover {
        color: var(--brand-deep);
      }
    }

    .hero-aside {
      border-left: 1px solid var(--rule);
      padding-left: 28px;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .aside-heading {
      font-family: var(--font-display);
      font-size: 1.35rem;
      font-weight: 600;
      margin: 0;
      color: var(--ink);
    }

    .aside-item {
      padding-top: 16px;
      border-top: 1px solid var(--rule);
    }

    .aside-item-title {
      font-size: 0.93rem;
      font-weight: 600;
      color: var(--ink);
      margin: 0 0 4px;
    }

    .aside-item-desc {
      font-size: 0.88rem;
      color: var(--ink-soft);
      margin: 0;
      line-height: 1.55;
    }

    .pillars-section {
      padding-block: 64px 16px;
    }

    .section-intro {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 24px;
      align-items: end;
      margin-bottom: 36px;
    }

    .section-title {
      font-family: var(--font-display);
      font-size: clamp(1.65rem, 4.8vw, 2.5rem);
      font-weight: 600;
      line-height: 1.15;
      margin: 0;
      color: var(--ink);
    }

    .section-sub {
      font-size: 0.96rem;
      color: var(--ink-soft);
      margin: 0;
      max-width: 50ch;
    }

    .pillars-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
    }

    .pillar-cell {
      padding: 32px 28px 32px 0;
    }

    .pillar-cell:nth-child(even) {
      padding-left: 32px;
      padding-right: 0;
      border-left: 1px solid var(--rule);
    }

    .pillar-cell:nth-child(n + 3) {
      border-top: 1px solid var(--rule);
    }

    .pillar-title {
      font-family: var(--font-display);
      font-size: 1.48rem;
      font-weight: 600;
      line-height: 1.25;
      margin: 0 0 10px;
      color: var(--brand);
    }

    .pillar-text {
      font-size: 0.94rem;
      line-height: 1.68;
      color: var(--ink-soft);
      margin: 0;
      max-width: 48ch;
    }

    .closing-band {
      padding-block: 56px 8px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }

    .closing-copy h2 {
      font-family: var(--font-display);
      font-size: clamp(1.45rem, 3vw, 1.9rem);
      font-weight: 600;
      line-height: 1.2;
      margin: 0 0 6px;
      color: var(--ink);
    }

    .closing-copy p {
      margin: 0;
      font-size: 0.95rem;
      color: var(--ink-soft);
    }

    @media (max-width: 768px) {
      .hero-band {
        padding-block: 36px 32px;
      }
      .hero-grid {
        grid-template-columns: 1fr;
        gap: 28px;
      }
      .hero-title {
        max-width: none;
      }
      .hero-aside {
        border-left: none;
        border-top: 1px solid var(--rule);
        padding-left: 0;
        padding-top: 24px;
      }
      .pillars-section {
        padding-block: 36px 8px;
      }
      .section-intro {
        grid-template-columns: 1fr;
        gap: 12px;
        margin-bottom: 24px;
      }
      .pillars-grid {
        grid-template-columns: 1fr;
        gap: 14px;
        border-top: none;
        border-bottom: none;
      }
      .pillar-cell,
      .pillar-cell:nth-child(even),
      .pillar-cell:nth-child(n + 3) {
        padding: 20px;
        border: 1px solid var(--rule);
        border-radius: 10px;
        background: var(--surface);
      }
      .closing-band {
        padding-block: 32px 4px;
      }
    }

    @media (max-width: 480px) {
      .hero-band {
        padding-block: 26px 24px;
      }
      .pillars-section {
        padding-block: 26px 8px;
      }
      .pillar-cell,
      .pillar-cell:nth-child(even),
      .pillar-cell:nth-child(n + 3) {
        padding: 18px;
      }
      .closing-band {
        padding-block: 26px 4px;
      }
      .hero-actions {
        gap: 8px 18px;
      }
      .hero-actions .btn-panel,
      .closing-band .btn-panel {
        width: 100%;
      }
    }
  </style>
</head>
<body>
  ${renderVernaPsiHeader('home')}

  <main class="main-content">
  <section class="hero-band">
      <div class="wrap hero-grid">
        <div class="reveal-stagger">
          <p class="hero-context">VernaPsi — ${site.host}</p>
          <h1 class="hero-title">Agenda, prontuário e financeiro no ritmo do seu consultório.</h1>
          <p class="hero-lead">Receba agendamentos online sem trocas intermináveis de mensagens, mantenha suas sessões sincronizadas com o Google Calendar e o Google Meet e registre prontuários, documentos CFP e pagamentos por Pix em um só lugar.</p>
          <div class="hero-actions">
            <a class="btn-panel" href="/painel">Acessar painel do profissional</a>
            <a class="hero-secondary-link" href="/privacidade">Política de Privacidade</a>
          </div>
        </div>

        <aside class="hero-aside reveal-stagger reveal-delay-1" aria-label="Compromissos da plataforma">
          <h2 class="aside-heading">Feita para a prática clínica</h2>

          <div class="aside-item">
            <h3 class="aside-item-title">Sua agenda sob seu controle</h3>
            <p class="aside-item-desc">Defina horários, duração, intervalo entre sessões, atendimentos presenciais ou online e aprove ou recuse pedidos quando preferir.</p>
          </div>

          <div class="aside-item">
            <h3 class="aside-item-title">Sigilo pensado para o dia a dia</h3>
            <p class="aside-item-desc">Prontuários protegidos com criptografia, acesso exclusivo do profissional responsável e Modo Privacidade para ocultar nomes e valores na tela.</p>
          </div>

          <div class="aside-item">
            <h3 class="aside-item-title">Conformidade com LGPD e CFP 06/2019</h3>
            <p class="aside-item-desc">Consentimento claro para o paciente ao agendar, exportação completa dos registros da ficha e documentos alinhados às resoluções do CFP.</p>
          </div>
        </aside>
      </div>
    </section>

    <section class="pillars-section" aria-labelledby="pillars-heading">
      <div class="wrap">
        <div class="section-intro scroll-reveal">
          <h2 id="pillars-heading" class="section-title">O essencial do consultório em ordem</h2>
          <p class="section-sub">Menos retrabalho administrativo entre as sessões, com clareza para você e para quem agenda.</p>
        </div>

        <div class="pillars-grid">
          <article class="pillar-cell scroll-reveal" style="--reveal-delay:0ms;">
            <h3 class="pillar-title">Agendamento online, Google Calendar e Meet</h3>
            <p class="pillar-text">Compartilhe seu link próprio para o paciente escolher data, horário e modalidade com autonomia. Os compromissos sincronizam com sua agenda Google, com opção de criar um calendário exclusivo para atendimentos e gerar links do Google Meet automaticamente.</p>
          </article>

          <article class="pillar-cell scroll-reveal" style="--reveal-delay:55ms;">
            <h3 class="pillar-title">Prontuário protegido e documentos CFP 06/2019</h3>
            <p class="pillar-text">Registre anamnese, histórico clínico, evoluções por sessão e anotações ou transcrições de atendimento em área privativa. Emita declarações, atestados, relatórios e laudos seguindo a Resolução CFP 06/2019, prontos para impressão.</p>
          </article>

          <article class="pillar-cell scroll-reveal" style="--reveal-delay:110ms;">
            <h3 class="pillar-title">Financeiro simples com Pix e recibos</h3>
            <p class="pillar-text">Acompanhe valores recebidos, pendentes e em atraso mês a mês, personalize o valor da sessão por paciente, gere cobranças Pix com QR Code e emita recibos prontos para enviar ou imprimir.</p>
          </article>

          <article class="pillar-cell scroll-reveal" style="--reveal-delay:165ms;">
            <h3 class="pillar-title">Privacidade de consultório e respeito aos dados</h3>
            <p class="pillar-text">Ative o Modo Privacidade em um clique para desfocar nomes, telefones e valores quando estiver em atendimento ou com tela compartilhada. As permissões do Google são usadas apenas para gerenciar sua agenda, sem venda de dados ou publicidade.</p>
          </article>
        </div>

        <div class="closing-band scroll-reveal">
          <div class="closing-copy">
            <h2>Entre no seu painel</h2>
            <p>Acesse com sua conta Google conectada para acompanhar seus horários, pacientes e prontuários.</p>
          </div>
          <a class="btn-panel" href="/painel">Acessar painel</a>
        </div>
      </div>
    </section>
  </main>

  ${renderVernaPsiFooter(site)}
  <script>
    (function () {
      var reduceMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );

      // 1. One-shot IntersectionObserver scroll reveal (disabled on prefers-reduced-motion)
      var revealNodes = Array.prototype.slice.call(document.querySelectorAll('.scroll-reveal'));
      if (!reduceMotion && 'IntersectionObserver' in window && revealNodes.length > 0) {
        document.documentElement.classList.add('js-scroll-reveal');
        var io = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            });
          },
          { threshold: 0.12, rootMargin: '0px 0px -28px 0px' }
        );
        revealNodes.forEach(function (node) {
          io.observe(node);
        });
      }

      // 2. Smooth mobile navigation toggle
      var menuBtn = document.getElementById('site-mobile-menu-btn');
      var subnav = document.getElementById('site-mobile-subnav');
      if (menuBtn && subnav) {
        document.documentElement.classList.add('has-mobile-menu-toggle');
        subnav.classList.add('is-collapsible', 'is-hidden');
        var closeTimer = null;

        function setMenuOpen(open) {
          if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
          }
          menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
          menuBtn.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
          if (open) {
            subnav.classList.remove('is-hidden');
            if (reduceMotion) {
              subnav.classList.add('is-open');
              return;
            }
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                subnav.classList.add('is-open');
              });
            });
          } else {
            subnav.classList.remove('is-open');
            if (reduceMotion) {
              subnav.classList.add('is-hidden');
              return;
            }
            closeTimer = setTimeout(function () {
              subnav.classList.add('is-hidden');
              closeTimer = null;
            }, 220);
          }
        }

        menuBtn.addEventListener('click', function () {
          var currentlyOpen = menuBtn.getAttribute('aria-expanded') === 'true';
          setMenuOpen(!currentlyOpen);
        });
        document.addEventListener('keydown', function (ev) {
          if (ev.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
            setMenuOpen(false);
            menuBtn.focus();
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}
