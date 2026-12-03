import { BUCKETS, currencySymbol, formatMoney, type summarize } from "@/lib/budget";
import { MoneyInput } from "./MoneyInput";
import { cn } from "@/lib/utils";

type Summary = ReturnType<typeof summarize>;

const TONE = { needs: "bg-needs", wants: "bg-wants", savings: "bg-savings" } as const;

export function SalaryHero({
  summary,
  currency,
  onSalary,
}: {
  summary: Summary;
  currency: string;
  onSalary: (n: number) => void;
}) {
  const scale = Math.max(summary.salary, summary.planned, 1);
  const spentPct = Math.min(100, (summary.spent / Math.max(summary.salary, 1)) * 100);
  const overPlanned = summary.unplanned < 0;

  return (
    <section className="animate-rise rounded-3xl bg-ink p-6 text-ink-foreground shadow-lift sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <label htmlFor="salary" className="text-sm text-ink-muted">
            Take-home salary <span className="opacity-70">· tap to edit</span>
          </label>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="figure text-2xl text-ink-muted">{currencySymbol(currency)}</span>
            <MoneyInput
              id="salary"
              aria-label="Take-home salary"
              value={summary.salary}
              onCommit={onSalary}
              className="max-w-[14ch] text-left text-5xl font-semibold text-ink-foreground placeholder:text-ink-muted hover:bg-ink-line/50 sm:text-6xl"
            />
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm text-ink-muted">Left to spend</p>
          <p
            className={cn(
              "figure text-3xl font-semibold sm:text-4xl",
              summary.leftToSpend < 0 ? "text-destructive" : "text-accent",
            )}
          >
            {formatMoney(summary.leftToSpend, currency)}
          </p>
        </div>
      </div>

      <div className="mt-7">
        <div className="flex h-3.5 overflow-hidden rounded-full bg-ink-line" role="img" aria-label="How your salary is planned">
          {BUCKETS.map((b) => (
            <span
              key={b.id}
              className={cn("h-full transition-[width] duration-500", TONE[b.id])}
              style={{ width: `${(summary.byBucket[b.id].planned / scale) * 100}%` }}
            />
          ))}
        </div>
        <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-line/60" aria-hidden="true">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-ink-foreground/70 transition-[width] duration-500"
            style={{ width: `${spentPct}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-muted">
          {BUCKETS.map((b) => (
            <span key={b.id} className="inline-flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", TONE[b.id])} /> {b.label}{" "}
              <span className="figure text-ink-foreground">
                {summary.salary > 0 ? Math.round((summary.byBucket[b.id].planned / summary.salary) * 100) : 0}%
              </span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-3 rounded-full bg-ink-foreground/70" /> Spent so far
          </span>
        </div>
      </div>

      <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-ink-line sm:grid-cols-3">
        <Stat label="Planned" value={formatMoney(summary.planned, currency)} />
        <Stat
          label={overPlanned ? "Over-planned by" : "Not planned yet"}
          value={formatMoney(Math.abs(summary.unplanned), currency)}
          warn={overPlanned}
        />
        <Stat label="Spent" value={formatMoney(summary.spent, currency)} className="col-span-2 sm:col-span-1" />
      </dl>
    </section>
  );
}

function Stat({
  label,
  value,
  warn,
  className,
}: {
  label: string;
  value: string;
  warn?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("bg-ink px-4 py-3.5", className)}>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={cn("figure mt-0.5 text-lg font-medium", warn && "text-destructive")}>{value}</dd>
    </div>
  );
}
