-- Ejecutar en Supabase Dashboard -> SQL Editor
-- Reemplazar REEMPLAZAR_CON_CRON_SECRET una sola vez.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret(
  'REEMPLAZAR_CON_CRON_SECRET',
  'mi_agenda_cron_secret',
  'Secreto usado por /api/cron/reminders'
);

select cron.unschedule(jobid)
from cron.job
where jobname = 'mi-agenda-reminders';

select cron.schedule(
  'mi-agenda-reminders',
  '*/5 * * * *',
  $job$
  select net.http_get(
    url := 'https://app-tareas-wine-nine.vercel.app/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'mi_agenda_cron_secret'
      )
    ),
    timeout_milliseconds := 10000
  );
  $job$
);

-- Verificar el job creado:
-- select * from cron.job where jobname = 'mi-agenda-reminders';

