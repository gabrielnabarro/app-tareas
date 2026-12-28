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
