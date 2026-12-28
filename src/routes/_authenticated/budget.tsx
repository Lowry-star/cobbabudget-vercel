import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/budget/Logo";
import { CurrencyPicker } from "@/components/budget/CurrencyPicker";
import { SalaryHero } from "@/components/budget/SalaryHero";
import { PlanSection } from "@/components/budget/PlanSection";
import { ExpenseLog } from "@/components/budget/ExpenseLog";
import { StartMonth } from "@/components/budget/StartMonth";
import { BudgetTools } from "@/components/budget/BudgetTools";
import { InstallApp } from "@/components/budget/InstallApp";
import { useBudgetAction } from "@/hooks/use-budget-action";
import { supabase } from "@/integrations/supabase/client";
import { SPLIT_RULES, applySplitRule, getRule, monthKey, monthLabel, shiftMonth, summarize } from "@/lib/budget";
import {
  addCategory,
  addExpense,
  createMonth,
  deleteCategory,
  deleteExpense,
  monthQuery,
  previousPlanQuery,
  saveCurrency,
  savePlannedAmounts,
  settingsQuery,
  updateCategory,
  updateExpense,
  updateSalary,
  type CategoryRow,
  type ExpenseRow,
} from "@/lib/budget-api";

export const Route = createFileRoute("/_authenticated/budget")({
  validateSearch: z.object({
    m: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .optional()
      .catch(undefined),
  }),
  loaderDeps: ({ search }) => ({ m: search.m ?? monthKey(new Date()) }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(monthQuery(deps.m)),
      context.queryClient.ensureQueryData(previousPlanQuery(deps.m)),
      context.queryClient.ensureQueryData(settingsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "My budget — COBBA Budget" },
      { name: "description", content: "Your monthly salary plan and spending." },
      { property: "og:title", content: "My budget — COBBA Budget" },
      { property: "og:description", content: "Your monthly salary plan and spending." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      Opening your budget…
    </div>
  ),
  component: BudgetPage,
});

function BudgetPage() {
  const { m } = Route.useLoaderDeps();
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: bundle } = useSuspenseQuery(monthQuery(m));
  const { data: previous } = useSuspenseQuery(previousPlanQuery(m));
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const [ruleId, setRuleId] = useState("50-30-20");

  const currency = settings?.currency ?? "GHS";

  const currencyAction = useBudgetAction(m, saveCurrency);
  const create = useBudgetAction(m, (a: { salary: number; lines: { name: string; bucket: string; planned: number }[] }) =>
    createMonth(m, a.salary, a.lines),
  );
  const salary = useBudgetAction(m, (n: number) => {
    if (!bundle) throw new Error("Create a budget first.");
    return updateSalary(bundle.month.id, n);
  });
  const update = useBudgetAction(m, (a: { id: string; patch: { name?: string; planned?: number } }) =>
    updateCategory(a.id, a.patch),
  );
  const remove = useBudgetAction(m, (id: string) => deleteCategory(id));
  const add = useBudgetAction(m, addCategory);
  const plan = useBudgetAction(m, savePlannedAmounts);
  const spend = useBudgetAction(m, addExpense);
  const correct = useBudgetAction(m, (a: { id: string; input: Parameters<typeof updateExpense>[1] }) =>
    updateExpense(a.id, a.input),
  );
  const unspend = useBudgetAction(m, deleteExpense);

  async function changeCurrency(code: string) {
    try {
      await currencyAction.mutateAsync(code);
      await qc.invalidateQueries({ queryKey: ["settings"] });
    } catch {
      // The mutation reports the failure.
    }
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  function applyRule() {
    if (!bundle) return;
    const before = bundle.categories.map((c) => ({ id: c.id, planned: c.planned }));
    const next = applySplitRule(bundle.categories, bundle.month.salary, getRule(ruleId));
    plan.mutate(
      next.map((c) => ({ id: c.id, planned: c.planned })),
      {
        onSuccess: () =>
          toast.success(`Plan split ${ruleId.replaceAll("-", "/")}`, {
            action: { label: "Undo", onClick: () => plan.mutate(before) },
          }),
      },
    );
  }

  function confirmDelete(c: CategoryRow) {
    const used = bundle?.expenses.some((e) => e.category_id === c.id);
    if (used && !window.confirm(`Delete "${c.name}"? Its logged expenses will be removed too.`)) return;
    remove.mutate(c.id, {
      onSuccess: () => {
        if (used) return;
        toast.success(`Deleted "${c.name}"`, {
          action: {
            label: "Undo",
            onClick: () =>
              add.mutate({
                month_id: c.month_id,
                name: c.name,
                bucket: c.bucket,
                planned: c.planned,
                position: c.position,
              }),
          },
        });
      },
    });
  }

  function deleteWithUndo(e: ExpenseRow) {
    unspend.mutate(e.id, {
      onSuccess: () =>
        toast.success("Expense deleted", {
          action: {
            label: "Undo",
            onClick: () =>
              spend.mutate({
                month_id: e.month_id,
                category_id: e.category_id,
                amount: e.amount,
                note: e.note,
                spent_on: e.spent_on,
                ...(e.recurring_id ? { recurring_id: e.recurring_id } : {}),
              }),
          },
        }),
    });
  }

  const summary = bundle
    ? summarize(bundle.month.salary, bundle.categories, bundle.expenses)
    : null;

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Logo />
          <nav className="order-3 flex w-full items-center justify-center gap-1 rounded-full border bg-card p-1 sm:order-none sm:w-auto" aria-label="Month">
            <Button asChild variant="ghost" size="icon" className="size-8 rounded-full">
              <Link to="/budget" search={{ m: shiftMonth(m, -1) }} aria-label="Previous month">
                <ChevronLeft />
              </Link>
            </Button>
            <span className="min-w-36 text-center font-display text-base font-semibold">{monthLabel(m)}</span>
            <Button asChild variant="ghost" size="icon" className="size-8 rounded-full">
              <Link to="/budget" search={{ m: shiftMonth(m, 1) }} aria-label="Next month">
                <ChevronRight />
              </Link>
            </Button>
          </nav>
          <div className="flex items-center gap-2">
            <CurrencyPicker value={currency} onChange={changeCurrency} className="hidden sm:flex" />
            <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out" title={user.email ?? undefined}>
              <LogOut /> <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-8">
        {!bundle || !summary ? (
          <StartMonth
            key={m}
            monthKey={m}
            previous={previous}
            currency={currency}
            onCurrency={changeCurrency}
            askCurrency={!settings}
            creating={create.isPending}
            onCreate={(s, lines) => create.mutate({ salary: s, lines })}
          />
        ) : (
          <div className="grid gap-6">
            <SalaryHero summary={summary} currency={currency} onSalary={(n) => salary.mutate(n)} />
            <div className="sm:hidden">
              <CurrencyPicker value={currency} onChange={changeCurrency} />
            </div>
            <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
              <PlanSection
                categories={bundle.categories}
                summary={summary}
                currency={currency}
                ruleId={ruleId}
                onRuleChange={setRuleId}
                onApplyRule={applyRule}
                applying={plan.isPending}
                onUpdate={(id, patch) => update.mutate({ id, patch })}
                onDelete={confirmDelete}
                onAdd={(bucket, name, planned) =>
                  add.mutate({
                    month_id: bundle.month.id,
                    name,
                    bucket,
                    planned,
                    position: bundle.categories.length,
                  })
                }
              />
              <div className="lg:sticky lg:top-20">
                <ExpenseLog
                  key={m}
                  monthKey={m}
                  categories={bundle.categories}
                  expenses={bundle.expenses}
                  currency={currency}
                  adding={spend.isPending}
                  onAdd={(input) => spend.mutateAsync({ ...input, month_id: bundle.month.id })}
                  onEdit={(id, input) => correct.mutateAsync({ id, input })}
                  onDelete={deleteWithUndo}
                />
              </div>
            </div>
          </div>
        )}
        <BudgetTools bundle={bundle} month={m} currency={currency} userId={user.id} email={user.email ?? ""} onCurrency={changeCurrency} />
        <InstallApp />
      </main>
    </div>
  );
}
