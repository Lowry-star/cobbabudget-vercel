CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  currency text NOT NULL DEFAULT 'GHS' CHECK (char_length(currency) = 3),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own settings select" ON public.user_settings FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own settings insert" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own settings update" ON public.user_settings FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own settings delete" ON public.user_settings FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.budget_months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  month text NOT NULL CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),
  salary numeric(14,2) NOT NULL DEFAULT 0 CHECK (salary >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_months TO authenticated;
GRANT ALL ON public.budget_months TO service_role;
ALTER TABLE public.budget_months ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own months select" ON public.budget_months FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own months insert" ON public.budget_months FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own months update" ON public.budget_months FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own months delete" ON public.budget_months FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.budget_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  month_id uuid NOT NULL REFERENCES public.budget_months(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  bucket text NOT NULL CHECK (bucket IN ('needs','wants','savings')),
  planned numeric(14,2) NOT NULL DEFAULT 0 CHECK (planned >= 0),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX budget_categories_month_idx ON public.budget_categories(month_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budget_categories TO authenticated;
GRANT ALL ON public.budget_categories TO service_role;
ALTER TABLE public.budget_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own categories select" ON public.budget_categories FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own categories insert" ON public.budget_categories FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.budget_months m WHERE m.id = month_id AND m.user_id = auth.uid())
);
CREATE POLICY "Own categories update" ON public.budget_categories FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (
  user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.budget_months m WHERE m.id = month_id AND m.user_id = auth.uid())
);
CREATE POLICY "Own categories delete" ON public.budget_categories FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  month_id uuid NOT NULL REFERENCES public.budget_months(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.budget_categories(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 120),
  spent_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX expenses_month_idx ON public.expenses(month_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own expenses select" ON public.expenses FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own expenses insert" ON public.expenses FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.budget_months m WHERE m.id = month_id AND m.user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.budget_categories c WHERE c.id = category_id AND c.user_id = auth.uid() AND c.month_id = expenses.month_id)
);
CREATE POLICY "Own expenses update" ON public.expenses FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.budget_categories c WHERE c.id = category_id AND c.user_id = auth.uid() AND c.month_id = expenses.month_id)
);
CREATE POLICY "Own expenses delete" ON public.expenses FOR DELETE TO authenticated USING (user_id = auth.uid());