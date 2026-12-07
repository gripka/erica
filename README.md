# Sistema de Agendamento via WhatsApp para Psicólogos

Sistema automatizado de agendamento via WhatsApp rodando 100% em containers Docker, com foco em LGPD (armazena apenas nome, telefone, data/hora e status operacional — sem dados clínicos), arquitetura multi-tenant lógica (`professional_id`) e adapters desacoplados para WhatsApp e Agenda.

## Stack
- **Backend:** Node.js 22 + TypeScript + Fastify
- **Banco de Dados:** PostgreSQL 16 + Prisma ORM
- **Infra:** Docker & Docker Compose (`app` + `postgres` na Fase 1; `evolution-api` no profile `whatsapp` para a Fase 2)

---

## Como subir a Fase 1 (App + PostgreSQL + Mock WhatsApp)

1. Crie o arquivo `.env` a partir do exemplo e ajuste senhas e chaves:
   ```bash
   cp .env.example .env
   ```

2. Suba os containers da Fase 1 (`app` + `postgres`):
   ```bash
   docker compose up -d --build
   ```
   > O entrypoint do container `app` executa `npx prisma migrate deploy` automaticamente antes de subir a API.
   > O PostgreSQL fica acessível apenas na rede interna do Docker, e a API faz bind apenas em `127.0.0.1:3000`.

3. Cadastre o primeiro psicólogo via seed (idempotente):
   ```bash
   docker compose exec app npm run prisma:seed
   ```

4. Verifique a saúde da aplicação:
   ```bash
   curl http://127.0.0.1:3000/health
   ```

---

## Testando o fluxo do bot sem celular (Fase 1)

Com `WHATSAPP_PROVIDER=mock` e `ENABLE_DEV_ROUTES=true`:

```bash
curl -X POST http://127.0.0.1:3000/api/dev/simulate-message \
  -H "Content-Type: application/json" \
  -d '{"phone":"5511999998888","message":"Olá"}'
```

Responda em seguida com `"1"` (Agendar), o número do dia, o número do horário e o nome completo.

---

## Customizando a agenda do psicólogo (API Admin)

Todas as rotas administrativas exigem o header `x-api-key` igual ao valor de `ADMIN_API_KEY` no `.env`.

- **Consultar agenda atual:**
  ```bash
  curl -H "x-api-key: $ADMIN_API_KEY" \
    http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule
  ```

- **Fechar/abrir agenda ou limitar data máxima:**
  ```bash
  curl -X PATCH http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule/settings \
    -H "x-api-key: $ADMIN_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{"isBookingOpen": true, "bookingOpenUntil": "2026-12-31"}'
  ```

- **Definir grade semanal recorrente (`1`=Seg .. `7`=Dom):**
  ```bash
  curl -X PUT http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule/rules \
    -H "x-api-key: $ADMIN_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{
      "rules": [
        {"dayOfWeek": 1, "startTime": "08:00", "endTime": "12:00"},
        {"dayOfWeek": 1, "startTime": "14:00", "endTime": "18:00"}
      ]
    }'
  ```

- **Bloquear um dia/faixa (`BLOCK`) ou abrir horário extra (`OPEN`):**
  ```bash
  # Bloqueio de dia inteiro
  curl -X POST http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule/overrides \
    -H "x-api-key: $ADMIN_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{"date":"2026-12-25","type":"BLOCK","reason":"Natal"}'

  # Abertura extra em um sábado
  curl -X POST http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule/overrides \
    -H "x-api-key: $ADMIN_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{"date":"2026-12-19","type":"OPEN","startTime":"09:00","endTime":"13:00","reason":"Atendimento extra"}'
  ```

---

## Fase 2: Subindo a Evolution API (WhatsApp real)

No `.env`, altere `WHATSAPP_PROVIDER=evolution` (e `ENABLE_DEV_ROUTES=false` em produção), configure `EVOLUTION_API_KEY` e suba com o profile `whatsapp`:

```bash
docker compose --profile whatsapp up -d --build
```
