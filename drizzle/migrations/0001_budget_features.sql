BEGIN;
ALTER TABLE public.user_settings ADD CONSTRAINT settings_auth_owner FOREIGN KEY(user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.budget_months ADD CONSTRAINT months_auth_owner FOREIGN KEY(user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.budget_categories ADD CONSTRAINT categories_auth_owner FOREIGN KEY(user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_auth_owner FOREIGN KEY(user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE TABLE public.savings_goals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
 target numeric(14,2) NOT NULL CHECK (target > 0), saved numeric(14,2) NOT NULL DEFAULT 0 CHECK (saved >= 0),
 target_date date, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.recurring_expenses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 category_name text NOT NULL CHECK (char_length(category_name) BETWEEN 1 AND 60),
 bucket text NOT NULL CHECK (bucket IN ('needs','wants','savings')),
 due_day integer NOT NULL CHECK (due_day BETWEEN 1 AND 31),
 start_month text NOT NULL CHECK (start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.reminder_settings (
 user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE, enabled boolean NOT NULL DEFAULT false,
 hour integer NOT NULL DEFAULT 19 CHECK (hour BETWEEN 0 AND 23),
 review_day integer NOT NULL DEFAULT 28 CHECK (review_day BETWEEN 1 AND 31),
 last_daily date, last_review text
);
CREATE INDEX recurring_owner_idx ON public.recurring_expenses(user_id);
CREATE INDEX goals_owner_idx ON public.savings_goals(user_id);
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminder_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own goals" ON public.savings_goals FOR ALL TO authenticated USING(user_id = auth.uid()) WITH CHECK(user_id = auth.uid());
CREATE POLICY "Own recurring" ON public.recurring_expenses FOR ALL TO authenticated USING(user_id = auth.uid()) WITH CHECK(user_id = auth.uid());
CREATE POLICY "Own reminders" ON public.reminder_settings FOR ALL TO authenticated USING(user_id = auth.uid()) WITH CHECK(user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.savings_goals, public.recurring_expenses, public.reminder_settings TO authenticated;
GRANT ALL ON public.savings_goals, public.recurring_expenses, public.reminder_settings TO service_role;
ALTER TABLE public.expenses ADD COLUMN recurring_id uuid REFERENCES public.recurring_expenses(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX expenses_recurring_month_unique ON public.expenses(month_id,recurring_id) WHERE recurring_id IS NOT NULL;
-- The original insert policy predates recurring IDs. Ensure a caller cannot
-- attach their expense to another user's recurring template.
DROP POLICY "Own expenses insert" ON public.expenses;
CREATE POLICY "Own expenses insert" ON public.expenses FOR INSERT TO authenticated WITH CHECK (
 user_id=auth.uid()
 AND EXISTS(SELECT 1 FROM public.budget_months m WHERE m.id=month_id AND m.user_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.budget_categories c WHERE c.id=category_id AND c.user_id=auth.uid() AND c.month_id=expenses.month_id)
 AND (recurring_id IS NULL OR EXISTS(SELECT 1 FROM public.recurring_expenses r WHERE r.id=recurring_id AND r.user_id=auth.uid()))
);
CREATE TABLE public.recurring_runs (
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 month_id uuid NOT NULL REFERENCES public.budget_months(id) ON DELETE CASCADE,
 recurring_id uuid NOT NULL REFERENCES public.recurring_expenses(id) ON DELETE CASCADE,
 PRIMARY KEY (month_id,recurring_id)
);
ALTER TABLE public.recurring_runs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.recurring_runs TO authenticated;
GRANT ALL ON public.recurring_runs TO service_role;
CREATE POLICY "Own recurring runs select" ON public.recurring_runs FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "Own recurring runs insert" ON public.recurring_runs FOR INSERT TO authenticated WITH CHECK(
 user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.budget_months WHERE id=month_id AND user_id=auth.uid())
 AND EXISTS(SELECT 1 FROM public.recurring_expenses WHERE id=recurring_id AND user_id=auth.uid())
);

-- Runs with the caller's RLS permissions. Serializing each month prevents duplicate categories.
CREATE FUNCTION public.apply_recurring_expenses(p_month text) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE m public.budget_months%ROWTYPE; r public.recurring_expenses%ROWTYPE; category uuid; due date; added integer := 0; changed integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in again.'; END IF;
 SELECT * INTO m FROM public.budget_months WHERE month=p_month AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RETURN 0; END IF;
 FOR r IN SELECT * FROM public.recurring_expenses WHERE user_id=auth.uid() AND active AND start_month <= p_month LOOP
  due := (p_month || '-01')::date + (least(r.due_day,extract(day FROM ((p_month || '-01')::date + interval '1 month - 1 day'))::integer)-1);
  IF due > current_date THEN CONTINUE; END IF;
  INSERT INTO public.recurring_runs(month_id,recurring_id) VALUES(m.id,r.id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed=0 THEN CONTINUE; END IF;
  SELECT id INTO category FROM public.budget_categories WHERE month_id=m.id AND user_id=auth.uid() AND name=r.category_name AND bucket=r.bucket ORDER BY position,id LIMIT 1;
  IF category IS NULL THEN
   INSERT INTO public.budget_categories(month_id,name,bucket,planned,position) VALUES(m.id,r.category_name,r.bucket,0,1000) RETURNING id INTO category;
  END IF;
  INSERT INTO public.expenses(month_id,category_id,amount,note,spent_on,recurring_id) VALUES(m.id,category,r.amount,r.name,due,r.id)
  ON CONFLICT (month_id,recurring_id) WHERE recurring_id IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS changed = ROW_COUNT; added := added + changed;
 END LOOP;
 RETURN added;
END $$;
CREATE FUNCTION public.budget_report() RETURNS TABLE(month text,salary numeric,spent numeric,planned numeric) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT m.month,m.salary,
 coalesce((SELECT sum(e.amount) FROM public.expenses e WHERE e.month_id=m.id AND e.user_id=auth.uid()),0),
 coalesce((SELECT sum(c.planned) FROM public.budget_categories c WHERE c.month_id=m.id AND c.user_id=auth.uid()),0)
 FROM public.budget_months m WHERE m.user_id=auth.uid() ORDER BY m.month;
$$;
CREATE FUNCTION public.contribute_to_goal(p_id uuid,p_amount numeric) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
 IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 999999999999.99 THEN RAISE EXCEPTION 'Enter a positive contribution.'; END IF;
 UPDATE public.savings_goals SET saved=saved+round(p_amount,2) WHERE id=p_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Goal not found.'; END IF;
END $$;
-- Requires a recently created sign-in session; no caller-supplied user ID or service key.
CREATE FUNCTION public.delete_my_account() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner_id uuid := auth.uid();
BEGIN
 IF owner_id IS NULL THEN RAISE EXCEPTION 'Please sign in again.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions WHERE id=(auth.jwt()->>'session_id')::uuid AND user_id=owner_id AND created_at > now()-interval '15 minutes') THEN
  RAISE EXCEPTION 'Please sign out and sign in again before deleting your account.';
 END IF;
 DELETE FROM public.budget_months WHERE user_id=owner_id;
 DELETE FROM public.savings_goals WHERE user_id=owner_id;
 DELETE FROM public.recurring_expenses WHERE user_id=owner_id;
 DELETE FROM public.reminder_settings WHERE user_id=owner_id;
 DELETE FROM public.user_settings WHERE user_id=owner_id;
 DELETE FROM auth.users WHERE id=owner_id;
END $$;
REVOKE ALL ON FUNCTION public.apply_recurring_expenses(text), public.contribute_to_goal(uuid,numeric), public.delete_my_account(), public.budget_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_recurring_expenses(text), public.contribute_to_goal(uuid,numeric), public.delete_my_account(), public.budget_report() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
