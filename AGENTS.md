# AGENTS.md — Regras Permanentes do Projeto VernaPsi

Este arquivo define as diretrizes obrigatórias que devem ser seguidas em todas as sessões futuras neste repositório.

## 1. Arquitetura & Multi-tenant

- Isolamento estrito por `professional_id` (`professionalId`) em **todas** as queries Prisma, rotas, serviços, uploads/documentos, feriados, bloqueios, tarefas da agenda (`AgendaItem`) e fluxos de agendamento público (`/agendar/:slug`).
- Nunca expor, consultar ou alterar registros de um profissional a partir de sessão, slug ou payload de outro profissional.
- Garantir unicidade global de `slug` entre profissionais (normalizado em minúsculas/formato válido, retornando `409 Conflict` em conflito).

## 2. Segurança & LGPD

- **Criptografia:** utilizar AES-256-GCM (`enc:v1:` com AAD vinculado ao `professionalId`) em dados clínicos e sensíveis (prontuários, evoluções, transcrições de sessão, notas sensíveis de `AgendaItem` e tokens OAuth). A descriptografia ocorre apenas em memória para o profissional autenticado.
- **Modo Privacidade (`privacy-blur`):** preservar a classe de desfoque em todos os dados sensíveis visíveis na interface (nomes de pacientes, telefones/contatos, valores financeiros, evoluções e transcrições).
- **Cache do `/painel` em RAM:** o cache de leitura do painel deve ficar **estritamente em memória RAM** (`Map`, ex.: `panelMemoryCache`), sendo limpo no logout. **Nunca** gravar dados clínicos, financeiros ou de pacientes em `localStorage` ou `sessionStorage` (permitido apenas para preferências não sensíveis de UI, como modo privacidade e colunas visíveis).
- **Sigilo de credenciais:** nunca expor `.env`, senhas, segredos, chaves privadas, tokens OAuth ou chaves de API em código-fonte, commits ou logs.

## 3. Infraestrutura (`srvngt`)

- **Domínio e rede:** domínio principal `https://vernapsi.com.br` (Cloudflare + Nginx proxy reverso), apontando para a aplicação em `127.0.0.1:3010->3000/tcp`.
- **Rebuild isolado:** reconstruir e reiniciar **apenas** o container `app`:
  `docker compose up -d --no-deps --build app`
- **Preservação de serviços:** manter `agenda-psicologia-postgres-1` saudável, manter `agenda-psicologia-evolution-api-1` parada (`Exited`) e não tocar nos containers `ts6-*`, outros vhosts do Nginx (`/etc/nginx/conf.d/agenda.conf`, etc.) ou demais serviços do servidor.
- **Execução de testes e typecheck:** rodar sempre via container Docker (`node`/`npm` e `.prisma` atualizados residem na imagem):
  `docker run --rm --entrypoint sh -v /home/gripka/agenda-psicologia:/app -v /app/node_modules -w /app agenda-psicologia-app -c "npm run typecheck && npm test"`
- **Prompt cache em comandos longos:** Ao executar comandos demorados não-daemon (suíte completa de testes, `docker compose ... --build`, builds pesados), defina `NotificationTimeoutSeconds: 180` na chamada de `run_command` para evitar expiração do cache antes da conclusão. Não use loops artificiais de `sleep`/`echo` no terminal e não aplique em processos daemon (`npm run dev`, servidores em background).

## 4. Identidade Visual & UI

- **Marca VernaPsi:**
  - `vernapsilogo2.png`: usar na sidebar expandida do `/painel` e nos cabeçalhos das páginas públicas (`/`, `/privacidade`, `/termos`, `/agendar/:slug`).
  - `vernapsiicon.png`: usar em `<link rel="icon">`, `<link rel="apple-touch-icon">`, tela de login (`/login`), rodapés e avatares/ícones compactos.
- **Zero emojis decorativos:** nunca usar emojis decorativos em títulos, abas, botões, badges, tooltips, avisos ou estados vazios. Quando um ícone ajudar na leitura, usar apenas SVG inline minimalista (`fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`, `stroke-linecap="round"`, `stroke-linejoin="round"`).
- **Estabilidade visual & acessibilidade:**
  - Manter `scrollbar-gutter: stable` em `html` e containers roláveis principais.
  - Respeitar integralmente `@media (prefers-reduced-motion: reduce)`.
  - Evitar Layout Shift (CLS): declarar dimensões/proporções explícitas (`width`/`height`/`aspect-ratio`) em imagens e logos, reservar slots estruturais no HTML/CSS inicial e manter SSR coerente nas sub-rotas `/painel/*` e `/login`.
  - Garantir responsividade mobile limpa a partir de `390px` (`<= 768px`, `<= 640px`, `<= 480px`).
- **Idioma e URLs:** textos em português brasileiro natural, direto e limpo (sem jargões internos desnecessários na UI pública). Não deixar hardcode de domínios legados (`agenda.ngtserver.com.br`); resolver URL pública dinamicamente via `APP_BASE_URL` (e `window.location.origin` no navegador).
- **Paleta & hierarquia visual:** preservar a paleta quente creme/verde da marca VernaPsi (`color-scheme: light only` enquanto não houver tema escuro dedicado), restringindo cores semânticas (verde, âmbar, vermelho) apenas a estados/status e sem degradês decorativos.
- **Tipografia numérica (`tabular-nums`):** aplicar `font-variant-numeric: tabular-nums` sobre a própria `Plus Jakarta Sans` em valores financeiros, contadores de KPIs, grades de horários da Agenda e tabelas do Financeiro/Pacientes (sem trocar para fonte monoespaçada na UI).
- **Micro-visualizações sem bibliotecas externas:** preferir micro-visualizações em CSS puro (`conic-gradient`, `color-mix()`) usando os tokens do tema, evitando dependências externas pesadas de gráficos.

## 5. Workflow Padrão

1. Listar todos os arquivos que serão criados ou modificados antes de editar o código.
2. Aplicar migrations e rodar `npx prisma generate` quando houver alteração no schema do Prisma.
3. Executar `npm run typecheck && npm test` em Docker e garantir 100% de aprovação (sem erros de TypeScript ou regressões no Vitest).
4. Realizar rebuild isolado apenas do container `app` (`docker compose up -d --no-deps --build app`).
5. Validar ao vivo após o rebuild:
   - Status HTTP das rotas principais e sub-rotas `/painel/*`;
   - Validação sintática de scripts inline (`new Function`), integridade de DOM (`missingIds: []`), chamadas resolvidas (`unresolvedCalls: []`) e ausência de emojis;
   - Conferência de saúde dos containers (`app` Up em `127.0.0.1:3010->3000/tcp`, `postgres` healthy, `evolution-api` parada e `ts6-*` intactos).
