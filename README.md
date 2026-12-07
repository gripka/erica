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

## Fase 2: WhatsApp Real (Evolution API), Google Calendar e Lembretes 24h

### 1. Subindo a Evolution API e conectando o WhatsApp (QR Code)

1. No `.env`, configure:
   ```env
   WHATSAPP_PROVIDER=evolution
   ENABLE_DEV_ROUTES=false
   EVOLUTION_API_KEY=sua-chave-evolution-forte
   EVOLUTION_DEFAULT_INSTANCE=psicologo-principal
   WEBHOOK_SECRET=seu-segredo-webhook-opcional
   ```

2. Suba todos os serviços incluindo o profile `whatsapp`:
   ```bash
   docker compose --profile whatsapp up -d --build
   ```

3. Crie a instância na Evolution API (ajuste `EVOLUTION_API_KEY` e `WEBHOOK_SECRET`):
   ```bash
   curl -X POST http://127.0.0.1:8080/instance/create \
     -H "apikey: $EVOLUTION_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "instanceName": "psicologo-principal",
       "integration": "WHATSAPP-BAILEYS",
       "qrcode": true,
       "webhook": {
         "url": "http://app:3000/webhooks/whatsapp",
         "byEvents": false,
         "events": ["MESSAGES_UPSERT"],
         "headers": {
           "x-webhook-secret": "seu-segredo-webhook-opcional"
         }
       }
     }'
   ```

4. Gere/consulte o QR Code e escaneie pelo aplicativo **WhatsApp > Dispositivos conectados** no celular:
   ```bash
   curl -H "apikey: $EVOLUTION_API_KEY" \
     http://127.0.0.1:8080/instance/connect/psicologo-principal
   ```
   > Também é possível acessar o gerenciador da Evolution API em `http://127.0.0.1:8080` (via túnel SSH no servidor Linux, já que a porta fica presa em `127.0.0.1`).

---

### 2. Ativando o Google Calendar (Service Account)

1. No Google Cloud Console, ative a **Google Calendar API**, crie uma **Service Account** e gere a chave JSON.
2. Compartilhe a agenda do psicólogo no Google Calendar com o e-mail da Service Account (`client_email`) dando permissão **Fazer alterações nos eventos**.
3. No `.env`, defina `CALENDAR_PROVIDER=google` e forneça **ou**:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` + `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (com `\n` escapados), **ou**
   - `GOOGLE_SERVICE_ACCOUNT_KEY_FILE=/run/secrets/google-sa.json` (descomentando o volume read-only em `docker-compose.yml`).
4. Vincule o ID da agenda do profissional via API Admin:
   ```bash
   curl -X PATCH http://127.0.0.1:3000/api/admin/professionals/psicologo-principal/schedule/settings \
     -H "x-api-key: $ADMIN_API_KEY" \
     -H "Content-Type: application/json" \
     -d '{"calendarProvider":"GOOGLE","googleCalendarId":"seu-id@group.calendar.google.com"}'
   ```

---

### 3. Lembretes Automáticos 24h Antes (e teste manual)

O `ReminderScheduler` roda automaticamente em segundo plano (`REMINDER_ENABLED=true`, cron `REMINDER_CRON_EXPRESSION=*/15 * * * *`, fuso `America/Sao_Paulo`), enviando um único lembrete idempotente (`reminder_sent_at`) com as opções `1) Confirmar presença` e `2) Cancelar consulta`.

Com `ENABLE_DEV_ROUTES=true`, você pode disparar o job manualmente sem esperar 24h:
```bash
curl -X POST http://127.0.0.1:3000/api/dev/run-reminders \
  -H "Content-Type: application/json" \
  -d '{"nowIso":"2026-12-07T09:00:00-03:00"}'
```
