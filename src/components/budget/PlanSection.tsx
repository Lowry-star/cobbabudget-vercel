import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BUCKETS,
  SPLIT_RULES,
  formatMoney,
  getRule,
  parseAmount,
  ruleTargets,
  type Bucket,
  type summarize,
} from "@/lib/budget";
import type { CategoryRow } from "@/lib/budget-api";
import { MoneyInput } from "./MoneyInput";
import { cn } from "@/lib/utils";

type Summary = ReturnType<typeof summarize>;

const DOT = { needs: "bg-needs", wants: "bg-wants", savings: "bg-savings" } as const;

interface Props {
  categories: CategoryRow[];
  summary: Summary;
  currency: string;
  ruleId: string;
  onRuleChange: (id: string) => void;
  onApplyRule: () => void;
  applying: boolean;
  onUpdate: (id: string, patch: { name?: string; planned?: number }) => void;
  onDelete: (category: CategoryRow) => void;
  onAdd: (bucket: Bucket, name: string, planned: number) => void;
}

export function PlanSection(props: Props) {
  const { summary, currency, ruleId } = props;
  const targets = ruleTargets(summary.salary, getRule(ruleId));

  return (
    <section className="paper overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-5 sm:px-6">
        <div>
          <h2 className="text-2xl font-semibold">Your plan</h2>
          <p className="text-sm text-muted-foreground">Set how much each line gets this month.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-muted p-0.5" role="radiogroup" aria-label="Split rule">
            {SPLIT_RULES.map((r) => (
              <button
                key={r.id}
                role="radio"
                aria-checked={ruleId === r.id}
                title={r.note}
                onClick={() => props.onRuleChange(r.id)}
                className={cn(
                  "figure rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  ruleId === r.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r.id.replaceAll("-", "/")}
              </button>
            ))}
          </div>
          <Button size="sm" variant="accent" onClick={props.onApplyRule} disabled={props.applying || summary.salary <= 0}>
            <Wand2 /> Apply split
          </Button>
        </div>
      </header>

      <div className="divide-y">
        {BUCKETS.map((b) => (
          <BucketBlock
            key={b.id}
            bucket={b.id}
            label={b.label}
            hint={b.hint}
            target={targets[b.id]}
            {...props}
          />
        ))}
      </div>
    </section>
  );
}

function BucketBlock({
  bucket,
  label,
  hint,
  target,
  categories,
  summary,
  currency,
  onUpdate,
  onDelete,
  onAdd,
}: Props & { bucket: Bucket; label: string; hint: string; target: number }) {
  const items = categories.filter((c) => c.bucket === bucket);
  const planned = summary.byBucket[bucket].planned;
  const diff = Math.round((target - planned) * 100) / 100;

  return (
    <div className="px-5 py-5 sm:px-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={cn("size-3 rounded-full", DOT[bucket])} />
          <h3 className="text-lg font-semibold">{label}</h3>
          <span className="hidden text-xs text-muted-foreground sm:inline">{hint}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          <span className="figure text-sm font-medium text-foreground">{formatMoney(planned, currency)}</span>
          {" of "}
          <span className="figure">{formatMoney(target, currency)}</span> suggested
          {Math.abs(diff) >= 0.01 && (
            <span className={cn("ml-1.5 figure", diff < 0 ? "text-destructive" : "text-positive")}>
              ({diff > 0 ? "+" : "−"}
              {formatMoney(Math.abs(diff), currency)} {diff > 0 ? "free" : "over"})
            </span>
          )}
        </p>
      </div>

      <ul className="grid gap-1">
        {items.map((c) => (
          <CategoryRowView
            key={c.id}
            category={c}
            spent={summary.spentByCategory[c.id] ?? 0}
            currency={currency}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ))}
      </ul>

      <AddCategory bucket={bucket} label={label} onAdd={onAdd} />
    </div>
  );
}

function CategoryRowView({
  category,
  spent,
  currency,
  onUpdate,
  onDelete,
}: {
  category: CategoryRow;
  spent: number;
  currency: string;
  onUpdate: Props["onUpdate"];
  onDelete: Props["onDelete"];
}) {
  const [name, setName] = useState(category.name);
  const pct = category.planned > 0 ? Math.min(100, (spent / category.planned) * 100) : spent > 0 ? 100 : 0;
  const over = spent > category.planned;
  const remaining = Math.round((category.planned - spent) * 100) / 100;

  return (
    <li className="group grid grid-cols-[1fr_auto_auto] items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-2 transition-colors hover:bg-muted/70">
      <input
        aria-label="Category name"
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const trimmed = name.trim();
          if (!trimmed) setName(category.name);
          else if (trimmed !== category.name) onUpdate(category.id, { name: trimmed });
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="min-w-0 truncate rounded-md bg-transparent px-1 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <MoneyInput
        aria-label={`Planned for ${category.name}`}
        value={category.planned}
        onCommit={(n) => onUpdate(category.id, { planned: n })}
        className="w-28 border border-transparent px-2 py-1 font-medium hover:border-input focus:border-input focus:bg-card"
      />
      <button
        onClick={() => onDelete(category)}
        aria-label={`Delete ${category.name}`}
        className="rounded-md p-1.5 text-muted-foreground opacity-60 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
      >
        <Trash2 className="size-4" />
      </button>
      <div className="col-span-3 flex items-center gap-3 px-1">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-[width] duration-500", over ? "bg-destructive" : "bg-primary")}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className={cn("figure shrink-0 text-xs", over ? "text-destructive" : "text-muted-foreground")}>
          {spent > 0 ? `${formatMoney(spent, currency)} spent · ` : ""}
          {over ? `${formatMoney(-remaining, currency)} over` : `${formatMoney(remaining, currency)} left`}
        </span>
      </div>
    </li>
  );
}

function AddCategory({ bucket, label, onAdd }: { bucket: Bucket; label: string; onAdd: Props["onAdd"] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = amount.trim() === "" ? 0 : parseAmount(amount);
    if (n === null) {
      toast.error("Enter the amount as a number, for example 250");
      return;
    }
    if (!name.trim()) {
      toast.error("Give the category a name");
      return;
    }
    onAdd(bucket, name.trim(), n);
    setName("");
    setAmount("");
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Plus className="size-4" /> Add to {label.toLowerCase()}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-2">
      <input
        autoFocus
        aria-label="New category name"
        placeholder="e.g. School fees"
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        className="h-9 min-w-0 flex-1 rounded-md border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <input
        aria-label="Planned amount"
        inputMode="decimal"
        placeholder="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        className="figure h-9 w-28 rounded-md border bg-card px-3 text-right text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <Button size="sm" type="submit" variant="ink" className="h-9">
        Add
      </Button>
      <Button size="sm" type="button" variant="ghost" className="h-9" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}
