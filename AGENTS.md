# Regras do Projeto — Agenda Psicologia

## Stack e Arquitetura
- Backend: Node.js + TypeScript + Fastify + PostgreSQL (Prisma ORM).
- Manter arquitetura desacoplada via padrão Adapter para `WhatsAppProvider` e `CalendarProvider`.
- Multi-tenancy lógico obrigatório: tabelas principais devem conter `professional_id`.

## Privacidade (LGPD)
- Armazenar apenas dados estritamente necessários para agendamento (nome, telefone, data/hora).
- Nunca criar campos para prontuários, queixas, diagnósticos ou observações clínicas.

## Infraestrutura (Arch Linux + Docker)
- Todos os serviços no `docker-compose.yml` devem ter `restart: unless-stopped` e `TZ=America/Sao_Paulo`.
- Fazer bind de portas HTTP apenas em `127.0.0.1` (acesso externo somente via proxy reverso).
- Manter a porta do PostgreSQL acessível apenas na rede interna do Docker.
- Nunca commitar `.env`, tokens ou credenciais; manter `.env` no `.gitignore`.