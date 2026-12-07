import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyPicker } from "./CurrencyPicker";
import { supabase } from "@/integrations/supabase/client";
import { featureData, exportAccountData, monthlyHistory } from "@/lib/features-api";
import { downloadFile, dueDate, goalProgress, localDate, toCsv } from "@/lib/features";
import { formatMoney, monthKey } from "@/lib/budget";
import type { MonthBundle } from "@/lib/budget-api";
import type { Reminder } from "@/integrations/supabase/types";

function useReminders(settings: Reminder | null | undefined, userId: string) {
  useEffect(() => {
    if (!settings?.enabled) return;
    let running = false;
    let cancelled = false;
    async function check() {
      const now = new Date();
      if (
        cancelled ||
        running ||
        document.visibilityState !== "visible" ||
        now.getHours() < settings!.hour
      )
        return;
      running = true;
      try {
        const today = localDate(now),
          month = today.slice(0, 7);
        // Conditional updates claim each reminder across devices and tabs exactly once.
        const daily = await supabase
          .from("reminder_settings")
          .update({ last_daily: today })
          .eq("user_id", userId)
          .eq("enabled", true)
          .or(`last_daily.is.null,last_daily.neq.${today}`)
          .select("user_id");
        if (daily.error) return;
        const reviewDue = today >= dueDate(month, settings!.review_day);
        const review = reviewDue
          ? await supabase
              .from("reminder_settings")
              .update({ last_review: month })
              .eq("user_id", userId)
              .eq("enabled", true)
              .or(`last_review.is.null,last_review.neq.${month}`)
              .select("user_id")
          : null;
        if (cancelled) return;
        const message = review?.data?.length
          ? "Time to review this month's budget and savings goals."
          : daily.data?.length
            ? "Take a minute to record today's spending."
            : null;
        if (!message) return;
        toast.info(message, { duration: 12000 });
        if ("Notification" in window && Notification.permission === "granted") {
          const registration =
            "serviceWorker" in navigator
              ? await navigator.serviceWorker.getRegistration()
              : undefined;
          if (registration)
            await registration.showNotification("COBBA Budget reminder", {
              body: message,
              tag: "cobba-reminder",
              icon: "/icon-192.png",
            });
          else
            new Notification("COBBA Budget reminder", {
              body: message,
              tag: "cobba-reminder",
              icon: "/icon-192.png",
            });
        }
      } catch {
        // A blocked notification or offline device must not interrupt budgeting.
      } finally {
        running = false;
      }
    }
    void check();
    const timer = window.setInterval(() => void check(), 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [settings?.enabled, settings?.hour, settings?.review_day, userId]);
}

const tabs = ["Savings goals", "Recurring expenses", "Reports", "Account & reminders"] as const;
type Tab = (typeof tabs)[number];
const field = "grid gap-1 text-sm";
const card = "rounded-xl border bg-card p-5";

export function BudgetTools({
  bundle,
  month,
  currency,
  userId,
  email,
  onCurrency,
}: {
  bundle: MonthBundle | null;
  month: string;
  currency: string;
  userId: string;
  email: string;
  onCurrency: (code: string) => void;
}) {
  const qc = useQueryClient();
  const features = useQuery({ queryKey: ["features", userId], queryFn: featureData });
  const history = useQuery({ queryKey: ["history", userId], queryFn: monthlyHistory });
  const [tab, setTab] = useState<Tab>("Savings goals");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [deleteText, setDeleteText] = useState("");
  useReminders(features.data?.reminders, userId);

  async function run(
    action: () => PromiseLike<{ error: { message: string } | null }>,
    done?: () => void,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await action();
      if (result.error) throw new Error(result.error.message);
      done?.();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["features"] }),
        qc.invalidateQueries({ queryKey: ["month"] }),
        qc.invalidateQueries({ queryKey: ["history"] }),
      ]);
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save. Try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function form(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return new FormData(event.currentTarget);
  }
  async function exportAll() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      downloadFile(
        `cobba-account-${localDate()}.json`,
        JSON.stringify(await exportAccountData(), null, 2),
        "application/json",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function deleteAccount() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await supabase.rpc("delete_my_account");
      if (result.error) throw new Error(result.error.message);
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut({ scope: "local" });
      window.location.replace("/auth");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete your account.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const money = (amount: number) => formatMoney(amount, currency);
  function expenseCsv() {
    if (!bundle) return;
    downloadFile(
      `cobba-expenses-${month}.csv`,
      toCsv([
        ["Date", "Category", "Bucket", "Note", "Amount", "Currency"],
        ...bundle.expenses.map((e) => {
          const c = bundle.categories.find((c) => c.id === e.category_id);
          return [e.spent_on, c?.name, c?.bucket, e.note, e.amount, currency];
        }),
      ]),
      "text/csv;charset=utf-8",
    );
  }
  function printReport() {
    if (!bundle) return;
    const popup = window.open("", "_blank", "width=900,height=700");
    if (!popup) {
      toast.error("Allow pop-ups to open the printable report.");
      return;
    }
    popup.opener = null;
    const escape = (value: unknown) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
      );
    const rows = bundle.categories
      .map(
        (c) =>
          `<tr><td>${escape(c.name)}</td><td>${escape(c.bucket)}</td><td>${escape(money(c.planned))}</td><td>${escape(money(bundle.expenses.filter((e) => e.category_id === c.id).reduce((s, e) => s + e.amount, 0)))}</td></tr>`,
      )
      .join("");
    const expenses = bundle.expenses
      .map(
        (e) =>
          `<tr><td>${escape(e.spent_on)}</td><td>${escape(bundle.categories.find((c) => c.id === e.category_id)?.name)}</td><td>${escape(e.note)}</td><td>${escape(money(e.amount))}</td></tr>`,
      )
      .join("");
    popup.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>COBBA Budget ${escape(month)}</title><style>body{font:14px Arial;margin:32px;color:#12352a}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}@page{margin:15mm}</style></head><body><h1>COBBA Budget — ${escape(month)}</h1><p>Salary: ${escape(money(bundle.month.salary))} · Total spent: ${escape(money(bundle.expenses.reduce((s, e) => s + e.amount, 0)))}</p><h2>Plan and spending</h2><table><thead><tr><th>Category</th><th>Bucket</th><th>Planned</th><th>Spent</th></tr></thead><tbody>${rows}</tbody></table><h2>Expense log</h2><table><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Amount</th></tr></thead><tbody>${expenses}</tbody></table><p>Generated ${escape(localDate())} · ${escape(currency)}. Currency preferences change labels; amounts are not converted.</p></body></html>`,
    );
    popup.document.close();
    popup.focus();
    popup.print();
  }
  return (
    <section className="mt-10 border-t pt-8" aria-labelledby="tools-title">
      <h2 id="tools-title" className="text-2xl font-semibold">
        Make your next move
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Build savings, automate regular bills, and see your progress.
      </p>
      <div className="my-5 flex flex-wrap gap-2" role="tablist" aria-label="Budget tools">
        {tabs.map((name) => (
          <button
            type="button"
            key={name}
            role="tab"
            aria-selected={tab === name}
            aria-controls="budget-tool-panel"
            id={`tab-${tabs.indexOf(name)}`}
            className={`rounded-full border px-4 py-2 text-sm ${tab === name ? "bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="budget-tool-panel" aria-labelledby={`tab-${tabs.indexOf(tab)}`}>
        {features.isPending ? (
          <p role="status">Loading your tools…</p>
        ) : features.error ? (
          <p role="alert" className={card}>
            {features.error.message}{" "}
            <Button variant="outline" onClick={() => features.refetch()}>
              Try again
            </Button>
          </p>
        ) : (
          <>
            {tab === "Savings goals" && (
              <div className="grid gap-5 md:grid-cols-2">
                <form
                  className={card + " grid content-start gap-4"}
                  onSubmit={(e) => {
                    const element = e.currentTarget,
                      d = form(e);
                    void run(
                      () =>
                        supabase
                          .from("savings_goals")
                          .insert({
                            name: String(d.get("name")).trim(),
                            target: Number(d.get("target")),
                            target_date: String(d.get("date")) || null,
                          }),
                      () => element.reset(),
                    );
                  }}
                >
                  <h3 className="text-lg font-semibold">Create a savings goal</h3>
                  <label className={field}>
                    Goal name
                    <Input name="name" required maxLength={60} placeholder="Emergency fund" />
                  </label>
                  <label className={field}>
                    Target amount ({currency})
                    <Input
                      name="target"
                      type="number"
                      min="0.01"
                      max="999999999999.99"
                      step="0.01"
                      required
                    />
                  </label>
                  <label className={field}>
                    Target date (optional)
                    <Input name="date" type="date" />
                  </label>
                  <Button disabled={busy}>Create goal</Button>
                  <p className="text-xs text-muted-foreground">
                    Contributions track money you have saved. They do not transfer money or create
                    expenses.
                  </p>
                </form>
                <div className="grid content-start gap-4">
                  {!features.data?.goals.length && (
                    <p className={card}>No goals yet. Give your savings a destination.</p>
                  )}
                  {features.data?.goals.map((g) => (
                    <article className={card} key={g.id}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold">{g.name}</h3>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete goal “${g.name}”? This removes its savings record.`,
                              )
                            )
                              void run(() =>
                                supabase.from("savings_goals").delete().eq("id", g.id),
                              );
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                      <p className="my-2 figure">
                        {money(Number(g.saved))} of {money(Number(g.target))}
                      </p>
                      <progress
                        className="h-3 w-full accent-primary"
                        max={100}
                        value={goalProgress(Number(g.saved), Number(g.target))}
                        aria-label={`${g.name} progress`}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        {Math.round(goalProgress(Number(g.saved), Number(g.target)))}% saved
                        {g.target_date ? ` · Target ${g.target_date}` : ""}
                        {Number(g.saved) >= Number(g.target) ? " · Goal reached!" : ""}
                      </p>
                      <form
                        className="mt-4 flex gap-2"
                        onSubmit={(e) => {
                          const el = e.currentTarget,
                            d = form(e);
                          void run(
                            () =>
                              supabase.rpc("contribute_to_goal", {
                                p_id: g.id,
                                p_amount: Number(d.get("amount")),
                              }),
                            () => el.reset(),
                          );
                        }}
                      >
                        <Input
                          aria-label={`Contribution to ${g.name} in ${currency}`}
                          name="amount"
                          required
                          type="number"
                          step="0.01"
                          min="0.01"
                          max="999999999999.99"
                          placeholder="Add savings"
                        />
                        <Button disabled={busy}>Add</Button>
                      </form>
                    </article>
                  ))}
                </div>
              </div>
            )}
            {tab === "Recurring expenses" && (
              <div className="grid gap-5 md:grid-cols-2">
                <form
                  className={card + " grid content-start gap-4"}
                  onSubmit={(e) => {
                    const el = e.currentTarget,
                      d = form(e);
                    void run(
                      () =>
                        supabase
                          .from("recurring_expenses")
                          .insert({
                            name: String(d.get("name")).trim(),
                            amount: Number(d.get("amount")),
                            category_name: String(d.get("category")).trim(),
                            bucket: String(d.get("bucket")),
                            due_day: Number(d.get("day")),
                            start_month: String(d.get("start")),
                          }),
                      () => el.reset(),
                    );
                  }}
                >
                  <h3 className="text-lg font-semibold">Add a monthly expense</h3>
                  <label className={field}>
                    Name
                    <Input name="name" required maxLength={60} placeholder="Monthly rent" />
                  </label>
                  <label className={field}>
                    Amount ({currency})
                    <Input
                      name="amount"
                      required
                      type="number"
                      step="0.01"
                      min="0.01"
                      max="999999999999.99"
                    />
                  </label>
                  <label className={field}>
                    Category
                    <Input
                      name="category"
                      list="category-names"
                      required
                      maxLength={60}
                      placeholder="Rent & housing"
                    />
                    <datalist id="category-names">
                      {bundle?.categories.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </label>
                  <label className={field}>
                    Bucket
                    <select className="h-9 rounded-md border bg-background px-3" name="bucket">
                      <option value="needs">Needs</option>
                      <option value="wants">Wants</option>
                      <option value="savings">Savings</option>
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={field}>
                      Day of month
                      <Input name="day" type="number" min={1} max={31} required defaultValue={1} />
                    </label>
                    <label className={field}>
                      Starts in
                      <Input
                        name="start"
                        type="month"
                        required
                        defaultValue={monthKey(new Date())}
                      />
                    </label>
                  </div>
                  <Button disabled={busy}>Save recurring expense</Button>
                  <p className="text-xs text-muted-foreground">
                    Due expenses are logged once when you open an existing monthly budget. Days
                    29–31 use the last available day in shorter months. Pausing or deleting a
                    template keeps already logged expenses. This records spending; it does not pay a
                    bill.
                  </p>
                </form>
                <div className="grid content-start gap-4">
                  {!features.data?.recurring.length && (
                    <p className={card}>No recurring expenses yet.</p>
                  )}
                  {features.data?.recurring.map((r) => (
                    <article className={card} key={r.id}>
                      <h3 className="font-semibold">{r.name}</h3>
                      <p className="my-2">
                        {money(Number(r.amount))} · Day {r.due_day}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {r.category_name} · {r.bucket} · From {r.start_month}
                      </p>
                      <div className="mt-4 flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void run(() =>
                              supabase
                                .from("recurring_expenses")
                                .update({ active: !r.active })
                                .eq("id", r.id),
                            )
                          }
                        >
                          {r.active ? "Pause" : "Resume"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete recurring expense “${r.name}”? Logged expenses will be kept.`,
                              )
                            )
                              void run(() =>
                                supabase.from("recurring_expenses").delete().eq("id", r.id),
                              );
                          }}
                        >
                          Delete
                        </Button>
                        <span className="self-center text-xs">
                          {r.active ? "Active" : "Paused"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
            {tab === "Reports" && (
              <div className={card}>
                <h3 className="text-lg font-semibold">Monthly spending</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Amounts shown in {currency}. Changing currency does not convert historical
                  amounts.
                </p>
                <div className="my-5 flex flex-wrap gap-2">
                  <Button disabled={!bundle} onClick={expenseCsv}>
                    Export {month} expenses (CSV)
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!history.data?.length}
                    onClick={() =>
                      downloadFile(
                        "cobba-monthly-report.csv",
                        toCsv([
                          ["Month", "Salary", "Planned", "Spent", "Remaining", "Currency"],
                          ...history.data!.map((m) => [
                            m.month,
                            m.salary,
                            m.planned,
                            m.spent,
                            m.salary - m.spent,
                            currency,
                          ]),
                        ]),
                        "text/csv;charset=utf-8",
                      )
                    }
                  >
                    Export monthly totals (CSV)
                  </Button>
                  <Button variant="outline" disabled={!bundle} onClick={printReport}>
                    Print / Save PDF
                  </Button>
                </div>
                {!bundle && (
                  <p className="mb-4 text-sm">
                    Create this month's budget to export its expenses or PDF.
                  </p>
                )}
                {history.isPending ? (
                  <p>Loading reports…</p>
                ) : history.error ? (
                  <p role="alert">
                    {history.error.message}{" "}
                    <Button variant="outline" onClick={() => history.refetch()}>
                      Retry reports
                    </Button>
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">
                        Monthly salary, spending, and remaining amounts
                      </caption>
                      <thead>
                        <tr className="border-b">
                          <th className="py-3">Month</th>
                          <th>Salary</th>
                          <th>Spent</th>
                          <th>Remaining</th>
                          <th className="min-w-32">Salary used</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.data?.map((m) => (
                          <tr key={m.month} className="border-b">
                            <th className="py-3 pr-3 font-medium">{m.month}</th>
                            <td className="pr-3">{money(m.salary)}</td>
                            <td className="pr-3">{money(m.spent)}</td>
                            <td className="pr-3">{money(m.salary - m.spent)}</td>
                            <td>
                              <progress
                                aria-label={`${m.month} salary spent`}
                                className="w-24 accent-primary"
                                max={100}
                                value={goalProgress(m.spent, m.salary)}
                              />
                              <span className="ml-2 text-xs">
                                {m.salary ? Math.round((m.spent / m.salary) * 100) : 0}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!history.data?.length && (
                      <p className="py-4">
                        Your monthly reports will appear after you create a budget.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            {tab === "Account & reminders" && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className={card + " space-y-5"}>
                  <h3 className="text-lg font-semibold">Your account</h3>
                  <p className="break-all text-sm">{email}</p>
                  <div>
                    <p className="mb-2 text-sm">Preferred currency (labels only)</p>
                    <CurrencyPicker value={currency} onChange={onCurrency} />
                  </div>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          supabase.auth.resetPasswordForEmail(email, {
                            redirectTo: window.location.origin + "/reset-password",
                          }),
                        () => toast.info("Check your inbox and Spam for the password link."),
                      )
                    }
                  >
                    Set or change password by email
                  </Button>
                  <Button className="block" variant="outline" disabled={busy} onClick={exportAll}>
                    Download all my data (JSON)
                  </Button>
                  <a className="block text-sm text-primary underline" href="/privacy">
                    Privacy Policy
                  </a>
                  <div className="border-t pt-5">
                    <h4 className="font-semibold text-destructive">Delete account</h4>
                    <p className="my-2 text-sm text-muted-foreground">
                      Permanently delete your account, budgets, expenses, goals, and preferences.
                      Export your data first. Sign out and sign in again if your last sign-in was
                      over 15 minutes ago.
                    </p>
                    <label className={field}>
                      Type DELETE to confirm
                      <Input
                        value={deleteText}
                        onChange={(e) => setDeleteText(e.target.value)}
                        autoComplete="off"
                      />
                    </label>
                    <Button
                      className="mt-3"
                      variant="destructive"
                      disabled={busy || deleteText !== "DELETE"}
                      onClick={() => {
                        if (
                          !window.confirm(
                            "Permanently delete your COBBA Budget account and all saved data? This cannot be undone.",
                          )
                        )
                          return;
                        void deleteAccount();
                      }}
                    >
                      Delete my account permanently
                    </Button>
                  </div>
                </div>
                <form
                  key={features.data?.reminders?.user_id ?? "new"}
                  className={card + " grid content-start gap-4"}
                  onSubmit={(e) => {
                    const d = form(e);
                    void run(() =>
                      supabase
                        .from("reminder_settings")
                        .upsert({
                          user_id: userId,
                          enabled: d.get("enabled") === "on",
                          hour: Number(d.get("hour")),
                          review_day: Number(d.get("day")),
                        }),
                    );
                  }}
                >
                  <h3 className="text-lg font-semibold">Budget reminders</h3>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      name="enabled"
                      type="checkbox"
                      defaultChecked={features.data?.reminders?.enabled ?? false}
                    />
                    Remind me to log spending and review my month
                  </label>
                  <label className={field}>
                    Daily reminder hour (your device's local time)
                    <Input
                      name="hour"
                      type="number"
                      min={0}
                      max={23}
                      defaultValue={features.data?.reminders?.hour ?? 19}
                      required
                    />
                  </label>
                  <label className={field}>
                    Monthly review day
                    <Input
                      name="day"
                      type="number"
                      min={1}
                      max={31}
                      defaultValue={features.data?.reminders?.review_day ?? 28}
                      required
                    />
                  </label>
                  <Button disabled={busy}>Save reminders</Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      if (!("Notification" in window)) {
                        toast.info("This browser supports in-app reminders only.");
                        return;
                      }
                      const permission = await Notification.requestPermission();
                      toast.info(
                        permission === "granted"
                          ? "Browser notifications enabled on this device."
                          : "You can still receive in-app reminders.",
                      );
                    }}
                  >
                    Enable browser notifications
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Reminders appear while COBBA Budget is open and visible, or when you return
                    after the scheduled time. They are not sent by email or delivered while the app
                    is closed. Browser notification permission is specific to this device.
                  </p>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
