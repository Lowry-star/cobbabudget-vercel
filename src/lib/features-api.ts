import { supabase } from "@/integrations/supabase/client";

export async function featureData() {
  const [goals, recurring, reminders] = await Promise.all([
    supabase.from("savings_goals").select("*").order("created_at"),
    supabase.from("recurring_expenses").select("*").order("created_at"),
    supabase.from("reminder_settings").select("*").maybeSingle(),
  ]);
  for (const result of [goals, recurring, reminders]) if (result.error) throw result.error;
  return { goals: goals.data!, recurring: recurring.data!, reminders: reminders.data };
}

// Supabase pages responses; exporting must include accounts with more than 1,000 records.
export async function exportAccountData() {
  async function all(
    table:
      | "budget_months"
      | "budget_categories"
      | "expenses"
      | "savings_goals"
      | "recurring_expenses"
      | "reminder_settings"
      | "user_settings"
      | "recurring_runs",
  ) {
    const rows: unknown[] = [];
    for (let start = 0; ; start += 500) {
      const order =
        table === "user_settings" || table === "reminder_settings" || table === "recurring_runs"
          ? "user_id"
          : "id";
      let query = supabase
        .from(table)
        .select("*")
        .order(order);
      if (table === "recurring_runs") query = query.order("month_id").order("recurring_id");
      const { data, error } = await query.range(start, start + 499);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 500) return rows;
    }
  }
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  const names = [
    "budget_months",
    "budget_categories",
    "expenses",
    "savings_goals",
    "recurring_expenses",
    "reminder_settings",
    "user_settings",
    "recurring_runs",
  ] as const;
  const tables = await Promise.all(names.map(async (table) => [table, await all(table)]));
  return {
    exported_at: new Date().toISOString(),
    account: { id: data.user.id, email: data.user.email },
    ...Object.fromEntries(tables),
  };
}

export async function monthlyHistory() {
  const months = [];
  for (let start = 0; ; start += 100) {
    const { data, error } = await supabase.rpc("budget_report").range(start, start + 99);
    if (error) throw error;
    months.push(
      ...data.map((m) => ({
        month: m.month,
        salary: Number(m.salary),
        spent: Number(m.spent),
        planned: Number(m.planned),
      })),
    );
    if (data.length < 100) return months;
  }
}
