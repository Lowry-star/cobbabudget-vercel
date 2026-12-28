// Budget data access through the signed-in browser client; row access is limited to the owner.
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type MonthRow = Tables<"budget_months">;
export type CategoryRow = Tables<"budget_categories">;
export type ExpenseRow = Tables<"expenses">;

export interface MonthBundle {
  month: MonthRow;
  categories: CategoryRow[];
  expenses: ExpenseRow[];
}

async function userId() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Please sign in again.");
  return id;
}

export const settingsQuery = () =>
  queryOptions({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_settings").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const monthQuery = (key: string) =>
  queryOptions({
    queryKey: ["month", key],
    queryFn: async (): Promise<MonthBundle | null> => {
      const recurring = await supabase.rpc("apply_recurring_expenses", { p_month: key });
      if (recurring.error) throw recurring.error;
      const { data, error } = await supabase
        .from("budget_months")
        .select("*, budget_categories(*)")
        .eq("month", key)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const expenses: ExpenseRow[] = [];
      for (let start = 0; ; start += 500) {
        const page = await supabase.from("expenses").select("*").eq("month_id", data.id).order("id").range(start, start + 499);
        if (page.error) throw page.error;
        expenses.push(...page.data);
        if (page.data.length < 500) break;
      }
      const { budget_categories, ...month } = data;
      return {
        month: { ...month, salary: Number(month.salary) },
        categories: budget_categories
          .map((c) => ({ ...c, planned: Number(c.planned) }))
          .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
        expenses: expenses
          .map((e) => ({ ...e, amount: Number(e.amount) }))
          .sort(
            (a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at),
          ),
      };
    },
  });

export const previousPlanQuery = (key: string) =>
  queryOptions({
    queryKey: ["previous-plan", key],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("budget_months")
        .select("month, salary, budget_categories(name, bucket, planned, position)")
        .lt("month", key)
        .order("month", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data || data.budget_categories.length === 0) return null;
      return {
        month: data.month,
        salary: Number(data.salary),
        categories: [...data.budget_categories]
          .sort((a, b) => a.position - b.position)
          .map((c) => ({ name: c.name, bucket: c.bucket, planned: Number(c.planned) })),
      };
    },
  });

export async function saveCurrency(currency: string) {
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: await userId(), currency, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function createMonth(
  key: string,
  salary: number,
  lines: { name: string; bucket: string; planned: number }[],
) {
  const { data, error } = await supabase
    .from("budget_months")
    .insert({ month: key, salary })
    .select("id")
    .single();
  if (error) throw error;
  if (lines.length) {
    const { error: catError } = await supabase.from("budget_categories").insert(
      lines.map((l, i) => ({
        month_id: data.id,
        name: l.name,
        bucket: l.bucket,
        planned: l.planned,
        position: i,
      })),
    );
    if (catError) {
      await supabase.from("budget_months").delete().eq("id", data.id);
      throw catError;
    }
  }
}

export async function updateSalary(monthId: string, salary: number) {
  const { error } = await supabase.from("budget_months").update({ salary }).eq("id", monthId);
  if (error) throw error;
}

export async function addCategory(input: {
  month_id: string;
  name: string;
  bucket: string;
  planned: number;
  position: number;
}) {
  const { error } = await supabase.from("budget_categories").insert(input);
  if (error) throw error;
}

export async function updateCategory(id: string, patch: { name?: string; planned?: number }) {
  const { error } = await supabase.from("budget_categories").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteCategory(id: string) {
  const { error } = await supabase.from("budget_categories").delete().eq("id", id);
  if (error) throw error;
}

export async function savePlannedAmounts(lines: { id: string; planned: number }[]) {
  const results = await Promise.all(
    lines.map((l) => supabase.from("budget_categories").update({ planned: l.planned }).eq("id", l.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

export async function addExpense(input: {
  month_id: string;
  category_id: string;
  amount: number;
  note: string;
  spent_on: string;
  recurring_id?: string | null;
}) {
  const { error } = await supabase.from("expenses").insert(input);
  if (error) throw error;
}

export async function updateExpense(
  id: string,
  patch: { category_id: string; amount: number; note: string; spent_on: string },
) {
  const { data, error } = await supabase.from("expenses").update(patch).eq("id", id).select("id");
  if (error) throw error;
  // Updating a row that no longer exists is not an error for the database.
  if (!data.length) throw new Error("That expense no longer exists. It may have been deleted on another device.");
}

export async function deleteExpense(id: string) {
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw error;
}
