import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { CalendarPlus, Copy, LayoutList, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  SPLIT_RULES,
  currencySymbol,
  formatMoney,
  getRule,
  monthLabel,
  parseAmount,
  starterPlan,
} from "@/lib/budget";
import { CurrencyPicker } from "./CurrencyPicker";
import { cn } from "@/lib/utils";

type Previous = {
  month: string;
  salary: number;
  categories: { name: string; bucket: string; planned: number }[];
} | null;

type Choice = "copy" | "starter" | "blank";

export function StartMonth({
  monthKey,
  previous,
  currency,
  onCurrency,
  askCurrency,
  onCreate,
  creating,
}: {
  monthKey: string;
  previous: Previous;
  currency: string;
  onCurrency: (code: string) => void;
  askCurrency: boolean;
  onCreate: (salary: number, lines: { name: string; bucket: string; planned: number }[]) => void;
  creating: boolean;
}) {
  const [salary, setSalary] = useState(previous ? String(previous.salary) : "");
  const [choice, setChoice] = useState<Choice>(previous ? "copy" : "starter");
  const [ruleId, setRuleId] = useState("50-30-20");
  const amount = parseAmount(salary) ?? 0;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (amount <= 0) {
      toast.error("Enter your take-home salary, for example 2500");
      return;
    }
    const lines =
      choice === "copy" && previous
        ? previous.categories
        : choice === "starter"
          ? starterPlan(amount, getRule(ruleId))
          : [];
    onCreate(amount, lines);
  }

  const options: { id: Choice; icon: typeof Copy; title: string; body: string; show: boolean }[] = [
    {
      id: "copy",
      icon: Copy,
      title: `Copy ${previous ? monthLabel(previous.month, "long").split(" ")[0] : "last month"}'s plan`,
      body: previous ? `${previous.categories.length} lines, same amounts` : "",
      show: !!previous,
    },
    {
      id: "starter",
      icon: Sparkles,
      title: "Starter plan",
      body: "10 common lines, split by a rule",
      show: true,
    },
    { id: "blank", icon: LayoutList, title: "Blank page", body: "Add your own lines", show: true },
  ];

  return (
    <form onSubmit={submit} className="paper mx-auto max-w-2xl animate-rise p-6 sm:p-9">
      <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
        <CalendarPlus className="size-5" />
      </span>
      <h1 className="mt-5 text-3xl font-semibold sm:text-4xl">Set up {monthLabel(monthKey)}</h1>
      <p className="mt-2 text-muted-foreground">Start with what lands in your account after tax.</p>

      {askCurrency && (
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Label>Your currency</Label>
          <CurrencyPicker value={currency} onChange={onCurrency} />
        </div>
      )}

      <div className="mt-6">
        <Label htmlFor="start-salary">Take-home salary</Label>
        <div className="mt-2 flex items-baseline gap-3 border-b-2 border-foreground/80 pb-2 focus-within:border-primary">
          <span className="figure text-2xl text-muted-foreground">{currencySymbol(currency)}</span>
          <input
            id="start-salary"
            autoFocus
            inputMode="decimal"
            placeholder="0"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            className="figure w-full bg-transparent text-4xl font-semibold outline-none sm:text-5xl"
          />
        </div>
      </div>

      <fieldset className="mt-8">
        <legend className="mb-3 text-sm font-medium">How should we start?</legend>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {options
            .filter((o) => o.show)
            .map((o) => (
              <label
                key={o.id}
                className={cn(
                  "cursor-pointer rounded-xl border bg-card p-4 transition-all hover:border-primary/50",
                  choice === o.id && "border-primary ring-2 ring-primary/20",
                )}
              >
                <input
                  type="radio"
                  name="start"
                  value={o.id}
                  checked={choice === o.id}
                  onChange={() => setChoice(o.id)}
                  className="sr-only"
                />
                <o.icon className="size-5 text-primary" />
                <p className="mt-2.5 text-sm font-semibold">{o.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{o.body}</p>
              </label>
            ))}
        </div>
      </fieldset>

      {choice === "starter" && (
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {SPLIT_RULES.map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => setRuleId(r.id)}
              className={cn(
                "rounded-lg border px-3 py-2.5 text-left transition-colors",
                ruleId === r.id ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
              )}
            >
              <span className="figure block text-sm font-semibold">{r.id.replaceAll("-", " / ")}</span>
              <span className={cn("text-xs", ruleId === r.id ? "opacity-75" : "text-muted-foreground")}>
                {r.note}
              </span>
            </button>
          ))}
        </div>
      )}

      {choice === "starter" && amount > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Needs <span className="figure text-foreground">{formatMoney((amount * getRule(ruleId).needs) / 100, currency)}</span>
          {" · "}Wants <span className="figure text-foreground">{formatMoney((amount * getRule(ruleId).wants) / 100, currency)}</span>
          {" · "}Savings <span className="figure text-foreground">{formatMoney((amount * getRule(ruleId).savings) / 100, currency)}</span>
        </p>
      )}

      <Button type="submit" size="lg" variant="ink" className="mt-8 w-full" disabled={creating}>
        {creating ? "Creating…" : `Create ${monthLabel(monthKey, "long").split(" ")[0]} budget`}
      </Button>
    </form>
  );
}
