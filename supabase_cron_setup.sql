-- Ejecutar en Supabase Dashboard -> SQL Editor
-- Reemplazar REEMPLAZAR_CON_CRON_SECRET una sola vez.

create extension if not exists pg_cron;
create extension if not exists pg_net;

delete from vault.secrets
where name = 'mi_agenda_cron_secret';

select vault.create_secret(
  'mi-agenda-cron-2026-A7k9P2m',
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
--
-- Verificar ejecuciones y respuestas:
-- select * from cron.job_run_details
-- where jobid = (select jobid from cron.job where jobname = 'mi-agenda-reminders')
-- order by start_time desc
-- limit 10;

