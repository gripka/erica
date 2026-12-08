import {
  CLAREA_BASE_CSS,
  CLAREA_HEAD_ASSETS,
  renderClareaFooter,
  renderClareaHeader,
} from './brand-theme';

export function renderHomePage(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Clarea Psicologia — Agendamento, Gestão Clínica e Prontuário</title>
  <meta name="description" content="Clarea: plataforma de agendamento online, gestão de consultório e prontuário criptografado para profissionais de psicologia." />
  ${CLAREA_HEAD_ASSETS}
  <style>
    ${CLAREA_BASE_CSS}

    .hero-band {
      padding: 68px 0 60px;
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
      font-size: clamp(2.35rem, 4.4vw, 3.6rem);
      line-height: 1.08;
      letter-spacing: -0.02em;
      margin: 0 0 22px;
      color: var(--ink);
      max-width: 18ch;
    }

    .hero-lead {
      font-size: 1.05rem;
      line-height: 1.7;
      color: var(--ink-soft);
      max-width: 54ch;
      margin: 0 0 30px;
    }

    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 14px;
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
      padding: 64px 0 16px;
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
      font-size: clamp(1.85rem, 3vw, 2.5rem);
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
      padding: 56px 0 8px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }

    .closing-copy h2 {
      font-family: var(--font-display);
      font-size: 1.9rem;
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
        padding: 40px 0 36px;
      }
      .hero-grid {
        grid-template-columns: 1fr;
        gap: 32px;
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
        padding: 40px 0 8px;
      }
      .section-intro {
        grid-template-columns: 1fr;
        gap: 12px;
        margin-bottom: 24px;
      }
      .pillars-grid {
        grid-template-columns: 1fr;
      }
      .pillar-cell,
      .pillar-cell:nth-child(even) {
        padding: 24px 0;
        border-left: none;
      }
      .pillar-cell + .pillar-cell {
        border-top: 1px solid var(--rule);
      }
      .closing-band {
        padding: 36px 0 4px;
      }
    }

    @media (max-width: 480px) {
      .hero-actions {
        flex-direction: column;
        align-items: stretch;
      }
      .hero-actions .btn-panel,
      .hero-actions .btn-outline,
      .closing-band .btn-panel {
        width: 100%;
      }
    }
  </style>
</head>
<body>
  ${renderClareaHeader('home')}

  <main class="main-content">
    <section class="hero-band">
      <div class="wrap hero-grid hero-reveal">
        <div>
          <p class="hero-context">Clarea Psicologia — agenda.ngtserver.com.br</p>
          <h1 class="hero-title">Clareza na rotina clínica, sigilo absoluto em cada atendimento.</h1>
          <p class="hero-lead">Plataforma dedicada ao consultório de psicologia para organizar agendamentos online, sincronizar sessões com o Google Calendar e manter prontuários, evoluções e documentos sob criptografia e conformidade com a LGPD.</p>
          <div class="hero-actions">
            <a class="btn-panel" href="/painel">Acessar painel do profissional</a>
            <a class="btn-outline" href="/privacidade">Ler Política de Privacidade</a>
          </div>
        </div>

        <aside class="hero-aside" aria-label="Compromissos da plataforma">
          <h2 class="aside-heading">Arquitetura construída para o sigilo clínico</h2>

          <div class="aside-item">
            <h3 class="aside-item-title">Criptografia AES-256-GCM em repouso</h3>
            <p class="aside-item-desc">Anamnese, histórico, evoluções clínicas, transcrições de sessão e credenciais OAuth são cifrados antes da gravação em banco.</p>
          </div>

          <div class="aside-item">
            <h3 class="aside-item-title">Isolamento estrito por profissional</h3>
            <p class="aside-item-desc">Cada consultório opera isolado por identificador próprio (professional_id), sem cruzamento de agendas ou pacientes.</p>
          </div>

          <div class="aside-item">
            <h3 class="aside-item-title">Conformidade LGPD e CFP 06/2019</h3>
            <p class="aside-item-desc">Consentimento explícito no agendamento público, exportação estruturada de dados e modelos clínicos alinhados ao CFP.</p>
          </div>
        </aside>
      </div>
    </section>

    <section class="pillars-section" aria-labelledby="pillars-heading">
      <div class="wrap">
        <div class="section-intro">
          <h2 id="pillars-heading" class="section-title">Estrutura pensada para o dia a dia do consultório</h2>
          <p class="section-sub">Cada recurso resolve uma etapa concreta do atendimento psicológico, sem ruído visual nem exposição de dados sensíveis.</p>
        </div>

        <div class="pillars-grid">
          <article class="pillar-cell">
            <h3 class="pillar-title">Agenda inteligente com Google Calendar e Meet</h3>
            <p class="pillar-text">Link público próprio para o paciente escolher data, horário e modalidade. Bloqueio automático de feriados nacionais com abertura sob demanda, intervalo configurável entre sessões, opção de agenda dedicada no Google Calendar e geração automática de link do Google Meet.</p>
          </article>

          <article class="pillar-cell">
            <h3 class="pillar-title">Prontuário criptografado e documentos CFP 06/2019</h3>
            <p class="pillar-text">Registro reservado de anamnese, histórico clínico, evoluções por sessão e transcrições anexadas por consulta protegidas com AES-256-GCM. Emissão rápida de declarações, atestados, relatórios e laudos com impressão limpa.</p>
          </article>

          <article class="pillar-cell">
            <h3 class="pillar-title">Financeiro organizado com Pix e recibos</h3>
            <p class="pillar-text">Acompanhamento mensal de sessões pagas, pendentes e em atraso, definição de valor padrão ou personalizado por paciente, geração de cobrança Pix com QR Code e emissão instantânea de recibo de atendimento.</p>
          </article>

          <article class="pillar-cell">
            <h3 class="pillar-title">Privacidade por padrão e transparência LGPD</h3>
            <p class="pillar-text">Modo Privacidade para desfocar nomes, contatos e valores na tela durante o expediente. Uso estritamente limitado das APIs do Google conforme a Google API Services User Data Policy, sem venda ou publicidade.</p>
          </article>
        </div>

        <div class="closing-band">
          <div class="closing-copy">
            <h2>Já atende pela Clarea?</h2>
            <p>Entre com sua conta Google conectada para gerenciar sua agenda, pacientes e prontuários.</p>
          </div>
          <a class="btn-panel" href="/painel">Acessar painel</a>
        </div>
      </div>
    </section>
  </main>

  ${renderClareaFooter()}
</body>
</html>`;
}
