-- Ejecutar en Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text UNIQUE NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  notify_date date NOT NULL,
  notify_time text NOT NULL,
  sent_at timestamptz DEFAULT now(),
  UNIQUE(task_id, notify_date, notify_time)
);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.push_subscriptions TO anon, authenticated;
GRANT ALL ON TABLE public.notification_logs TO anon, authenticated;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all for anon" ON public.push_subscriptions;
CREATE POLICY "Allow all for anon" ON public.push_subscriptions
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all for anon" ON public.notification_logs;
CREATE POLICY "Allow all for anon" ON public.notification_logs
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
