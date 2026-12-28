import { useMemo, useState, type FormEvent } from "react";
import { Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BUCKETS, currencySymbol, formatMoney, parseAmount } from "@/lib/budget";
import type { CategoryRow, ExpenseRow } from "@/lib/budget-api";
import { cn } from "@/lib/utils";

const DOT: Record<string, string> = { needs: "bg-needs", wants: "bg-wants", savings: "bg-savings" };

function defaultDate(monthKey: string) {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  if (todayKey === monthKey) return `${todayKey}-${String(today.getDate()).padStart(2, "0")}`;
  return `${monthKey}-01`;
}

function lastDay(monthKey: string) {
  const [y = 2026, m = 1] = monthKey.split("-").map(Number);
  return `${monthKey}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}

export function ExpenseLog({
  monthKey,
  categories,
  expenses,
  currency,
  onAdd,
  onDelete,
  adding,
}: {
  monthKey: string;
  categories: CategoryRow[];
  expenses: ExpenseRow[];
  currency: string;
  onAdd: (input: { category_id: string; amount: number; note: string; spent_on: string }) => Promise<unknown>;
  onDelete: (expense: ExpenseRow) => void;
  adding: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(defaultDate(monthKey));

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const groups = useMemo(() => {
    const map = new Map<string, ExpenseRow[]>();
    for (const e of expenses) map.set(e.spent_on, [...(map.get(e.spent_on) ?? []), e]);
    return [...map.entries()];
  }, [expenses]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseAmount(amount);
    if (!n || n <= 0) {
      toast.error("Enter how much you spent");
      return;
    }
    if (!categoryId) {
      toast.error("Pick a category");
      return;
    }
    try {
      await onAdd({ category_id: categoryId, amount: n, note: note.trim(), spent_on: date });
      setAmount("");
      setNote("");
    } catch {
      // The mutation reports the failure; retain the form so it can be retried.
    }
  }

  return (
    <section className="paper overflow-hidden">
      <header className="border-b px-5 py-5 sm:px-6">
        <h2 className="text-2xl font-semibold">Spending</h2>
        <p className="text-sm text-muted-foreground">Log money as it leaves your pocket.</p>
      </header>

      <form onSubmit={submit} className="grid gap-3 border-b bg-muted/40 px-5 py-5 sm:px-6">
        <div className="grid grid-cols-[1fr_1.2fr] gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="exp-amount">Amount</Label>
            <div className="relative">
              <span className="figure pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                {currencySymbol(currency)}
              </span>
              <Input
                id="exp-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="figure h-10 bg-card pl-14"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="exp-category">Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="exp-category" className="h-10 bg-card">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                {BUCKETS.map((b) => {
                  const items = categories.filter((c) => c.bucket === b.id);
                  if (!items.length) return null;
                  return (
                    <SelectGroup key={b.id}>
                      <SelectLabel>{b.label}</SelectLabel>
                      {items.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="exp-note">Note</Label>
            <Input
              id="exp-note"
              placeholder="Optional"
              maxLength={120}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-10 bg-card"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="exp-date">Date</Label>
            <Input
              id="exp-date"
              type="date"
              min={`${monthKey}-01`}
              max={lastDay(monthKey)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 bg-card"
            />
          </div>
        </div>
        <Button type="submit" variant="ink" disabled={adding || categories.length === 0}>
          {adding ? "Saving…" : "Add expense"}
        </Button>
      </form>

      {groups.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <Receipt className="size-8 text-muted-foreground/60" />
          <p className="mt-3 font-medium">No spending logged yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Your first expense will show up here.</p>
        </div>
      ) : (
        <div className="max-h-[34rem] overflow-y-auto">
          {groups.map(([day, items]) => (
            <div key={day}>
              <p className="sticky top-0 z-10 flex justify-between border-b bg-card/95 px-5 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground backdrop-blur sm:px-6">
                <span>
                  {new Date(`${day}T00:00:00`).toLocaleDateString("en", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="figure normal-case">
                  {formatMoney(items.reduce((s, e) => s + e.amount, 0), currency)}
                </span>
              </p>
              <ul>
                {items.map((e) => {
                  const cat = byId.get(e.category_id);
                  return (
                    <li key={e.id} className="group flex items-center gap-3 border-b px-5 py-3 last:border-b-0 sm:px-6">
                      <span className={cn("size-2.5 shrink-0 rounded-full", DOT[cat?.bucket ?? ""] ?? "bg-muted")} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{cat?.name ?? "Deleted category"}</p>
                        {e.note && <p className="truncate text-xs text-muted-foreground">{e.note}</p>}
                      </div>
                      <span className="figure text-sm font-medium">−{formatMoney(e.amount, currency)}</span>
                      <button
                        onClick={() => onDelete(e)}
                        aria-label="Delete expense"
                        className="rounded-md p-1.5 text-muted-foreground opacity-50 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
