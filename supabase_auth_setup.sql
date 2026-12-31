-- Ejecutar en Supabase Dashboard -> SQL Editor
-- Requiere que Email/Password y Google estén configurados en Authentication.

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.task_completions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated;
GRANT ALL ON TABLE public.push_subscriptions TO service_role;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

DROP POLICY IF EXISTS "Users manage their categories" ON public.categories;
CREATE POLICY "Users manage their categories"
  ON public.categories FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage their tasks" ON public.tasks;
CREATE POLICY "Users manage their tasks"
  ON public.tasks FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage their completions" ON public.task_completions;
CREATE POLICY "Users manage their completions"
  ON public.task_completions FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage their push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users manage their push subscriptions"
  ON public.push_subscriptions FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.create_default_categories()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.categories (name, color, icon, sort_order, user_id)
  VALUES
    ('Trabajo', '#007AFF', 'briefcase', 1, NEW.id),
    ('Personal', '#34C759', 'user', 2, NEW.id),
    ('Salud', '#FF3B30', 'heart', 3, NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS create_default_categories_on_signup ON auth.users;
CREATE TRIGGER create_default_categories_on_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_default_categories();

CREATE TABLE IF NOT EXISTS public.legacy_data_claim (
  id boolean PRIMARY KEY DEFAULT true,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT legacy_data_claim_singleton CHECK (id)
);

ALTER TABLE public.legacy_data_claim ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_legacy_data()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_id uuid := auth.uid();
  claimed_user_id uuid;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  LOCK TABLE public.legacy_data_claim IN ACCESS EXCLUSIVE MODE;

  SELECT user_id INTO claimed_user_id
  FROM public.legacy_data_claim
  WHERE id = true;

  IF claimed_user_id IS NOT NULL THEN
    RETURN claimed_user_id;
  END IF;

  UPDATE public.categories SET user_id = current_user_id WHERE user_id IS NULL;
  UPDATE public.tasks SET user_id = current_user_id WHERE user_id IS NULL;
  UPDATE public.task_completions SET user_id = current_user_id WHERE user_id IS NULL;
  UPDATE public.push_subscriptions SET user_id = current_user_id WHERE user_id IS NULL;

  INSERT INTO public.legacy_data_claim (id, user_id)
  VALUES (true, current_user_id);

  RETURN current_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_legacy_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_legacy_data() TO authenticated;