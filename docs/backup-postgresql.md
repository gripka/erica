# Backup Local Leve e Seguro do PostgreSQL (`psico_scheduler`)

O script [backup-db.sh](../scripts/backup-db.sh) executa `pg_dump` diretamente dentro do container `agenda-psicologia-postgres-1`, envia a saída em fluxo direto para `gzip` (sem gravar arquivo `.sql` intermediário em disco), usa `umask 077`, prioridade reduzida de CPU/I/O (`nice -n 15` e `ionice -c 3`), trava contra execução concorrente (`flock`), valida integridade com `gzip -t` e remove backups `.sql.gz` mais antigos que a retenção configurada.

## Execução manual

```bash
/home/gripka/agenda-psicologia/scripts/backup-db.sh
```

### Variáveis configuráveis

- `BACKUP_DIR`: diretório de destino (padrão `/var/backups/agenda-psicologia`; se o usuário não tiver permissão de escrita em `/var/backups/agenda-psicologia` e não definir `BACKUP_DIR`, usa automaticamente `~/backups/agenda-psicologia`).
- `RETENTION_DAYS`: quantidade de dias de retenção dos arquivos `.sql.gz` (padrão `14`).
- `PG_CONTAINER`: nome do container PostgreSQL (padrão `agenda-psicologia-postgres-1`).
- `BACKUP_PREFIX`: prefixo do arquivo gerado (padrão `psico_scheduler`).
- `GZIP_LEVEL`: nível de compressão `1..9` (padrão `6`).

## Provisionamento opcional de `/var/backups/agenda-psicologia`

Para gravar diretamente em `/var/backups/agenda-psicologia` com acesso exclusivo ao usuário `gripka`:

```bash
sudo install -d -o gripka -g gripka -m 0700 /var/backups/agenda-psicologia
```

## Agendamento automático diário (03:15)

Em servidores Arch Linux com `systemd --user` (ou com `cron`, caso instalado):

1. Copie as units de [scripts/systemd](../scripts/systemd) para `~/.config/systemd/user/` e ative o timer:
   ```bash
   mkdir -p ~/.config/systemd/user
   cp /home/gripka/agenda-psicologia/scripts/systemd/agenda-psicologia-backup.* ~/.config/systemd/user/
   systemctl --user daemon-reload
   systemctl --user enable --now agenda-psicologia-backup.timer
   ```
2. Para manter o timer ativo mesmo sem sessão SSH aberta, habilite o linger uma vez:
   ```bash
   sudo loginctl enable-linger gripka
   ```
3. Alternativa caso utilize `cron` tradicional:
   ```cron
   15 3 * * * /home/gripka/agenda-psicologia/scripts/backup-db.sh >/dev/null 2>&1
   ```

## Restauração segura

Pare o container `app` antes de restaurar para evitar conexões concorrentes, execute o restore e suba o `app` novamente:

```bash
docker compose stop app
gunzip -c /var/backups/agenda-psicologia/psico_scheduler_YYYYMMDD_HHMMSS.sql.gz | docker exec -i agenda-psicologia-postgres-1 sh -c 'psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-psico_app}" -d "${POSTGRES_DB:-psico_scheduler}"'
docker compose start app
```
