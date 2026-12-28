// Pure budgeting rules: splits, totals and month helpers. No I/O here so it stays testable.

export type Bucket = "needs" | "wants" | "savings";

export const BUCKETS: { id: Bucket; label: string; hint: string }[] = [
  { id: "needs", label: "Needs", hint: "Rent, food, transport, bills" },
  { id: "wants", label: "Wants", hint: "Fun, eating out, shopping" },
  { id: "savings", label: "Savings", hint: "Emergency fund, investing, debt" },
];

export function isBucket(value: string): value is Bucket {
  return value === "needs" || value === "wants" || value === "savings";
}

export type SplitRule = Record<Bucket, number>;

export const SPLIT_RULES: { id: string; rule: SplitRule; note: string }[] = [
  { id: "50-30-20", rule: { needs: 50, wants: 30, savings: 20 }, note: "The classic balance" },
  { id: "60-20-20", rule: { needs: 60, wants: 20, savings: 20 }, note: "Higher living costs" },
  { id: "70-10-20", rule: { needs: 70, wants: 10, savings: 20 }, note: "Tight month, still saving" },
];

export function getRule(id: string): SplitRule {
  return SPLIT_RULES.find((r) => r.id === id)?.rule ?? { needs: 50, wants: 30, savings: 20 };
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Money each group should get from the salary. Savings absorbs rounding so the parts add up. */
export function ruleTargets(salary: number, rule: SplitRule): Record<Bucket, number> {
  const needs = round2((salary * rule.needs) / 100);
  const wants = round2((salary * rule.wants) / 100);
  const savings = round2((salary * rule.savings) / 100);
  const drift = round2(salary - needs - wants - savings);
  const total = rule.needs + rule.wants + rule.savings;
  return { needs, wants, savings: total === 100 ? round2(savings + drift) : savings };
}

export interface PlanLine {
  bucket: string;
  planned: number;
}

/**
 * Re-plans categories so each group matches the rule's target.
 * Inside a group, existing proportions are kept; a group with nothing planned is split evenly.
 */
export function applySplitRule<T extends PlanLine>(lines: T[], salary: number, rule: SplitRule): T[] {
  const targets = ruleTargets(salary, rule);
  const result = lines.map((l) => ({ ...l }));
  for (const bucket of BUCKETS.map((b) => b.id)) {
    const items = result.filter((l) => l.bucket === bucket);
    if (items.length === 0) continue;
    const target = targets[bucket];
    const total = items.reduce((s, l) => s + Number(l.planned), 0);
    let assigned = 0;
    items.forEach((item, i) => {
      if (i === items.length - 1) {
        item.planned = round2(target - assigned);
      } else {
        const share = total > 0 ? Number(item.planned) / total : 1 / items.length;
        item.planned = round2(target * share);
        assigned = round2(assigned + item.planned);
      }
    });
  }
  return result;
}

export const STARTER_CATEGORIES: { name: string; bucket: Bucket; weight: number }[] = [
  { name: "Rent & housing", bucket: "needs", weight: 40 },
  { name: "Food & groceries", bucket: "needs", weight: 30 },
  { name: "Transport", bucket: "needs", weight: 15 },
  { name: "Utilities & data", bucket: "needs", weight: 15 },
  { name: "Eating out & fun", bucket: "wants", weight: 40 },
  { name: "Shopping & personal", bucket: "wants", weight: 35 },
  { name: "Gifts & giving", bucket: "wants", weight: 25 },
  { name: "Emergency fund", bucket: "savings", weight: 50 },
  { name: "Investments", bucket: "savings", weight: 30 },
  { name: "Debt repayment", bucket: "savings", weight: 20 },
];

export function starterPlan(salary: number, rule: SplitRule) {
  return applySplitRule(
    STARTER_CATEGORIES.map((c) => ({ name: c.name, bucket: c.bucket, planned: c.weight })),
    salary,
    rule,
  );
}

export interface CategoryLike {
  id: string;
  bucket: string;
  planned: number;
}
export interface ExpenseLike {
  category_id: string;
  amount: number;
}

export function summarize(salary: number, categories: CategoryLike[], expenses: ExpenseLike[]) {
  const spentByCategory: Record<string, number> = {};
  for (const e of expenses) {
    spentByCategory[e.category_id] = round2((spentByCategory[e.category_id] ?? 0) + Number(e.amount));
  }
  const byBucket: Record<Bucket, { planned: number; spent: number }> = {
    needs: { planned: 0, spent: 0 },
    wants: { planned: 0, spent: 0 },
    savings: { planned: 0, spent: 0 },
  };
  let planned = 0;
  for (const c of categories) {
    planned = round2(planned + Number(c.planned));
    if (isBucket(c.bucket)) {
      byBucket[c.bucket].planned = round2(byBucket[c.bucket].planned + Number(c.planned));
      byBucket[c.bucket].spent = round2(byBucket[c.bucket].spent + (spentByCategory[c.id] ?? 0));
    }
  }
  const spent = round2(expenses.reduce((s, e) => s + Number(e.amount), 0));
  const overspent = categories
    .filter((c) => (spentByCategory[c.id] ?? 0) > Number(c.planned))
    .map((c) => c.id);
  return {
    salary,
    planned,
    unplanned: round2(salary - planned),
    spent,
    leftToSpend: round2(salary - spent),
    spentByCategory,
    byBucket,
    overspent,
  };
}

// ---------- Months ----------

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(key: string, delta: number): string {
  const [y = 2026, m = 1] = key.split("-").map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}

export function monthLabel(key: string, style: "long" | "short" = "long"): string {
  const [y = 2026, m = 1] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en", { month: style, year: "numeric" });
}

// ---------- Money ----------

export const CURRENCIES: { code: string; name: string }[] = [
  { code: "GHS", name: "Ghana cedi" },
  { code: "NGN", name: "Nigerian naira" },
  { code: "XOF", name: "West African CFA franc" },
  { code: "KES", name: "Kenyan shilling" },
  { code: "ZAR", name: "South African rand" },
  { code: "USD", name: "US dollar" },
  { code: "EUR", name: "Euro" },
  { code: "GBP", name: "British pound" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "INR", name: "Indian rupee" },
];

export function formatMoney(amount: number, currency: string, opts: { compact?: boolean } = {}) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      notation: opts.compact ? "compact" : "standard",
      maximumFractionDigits: opts.compact ? 1 : 2,
      minimumFractionDigits: opts.compact || Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

/** Largest amount the database columns, numeric(14,2), can hold. */
export const MAX_AMOUNT = 999_999_999_999.99;

/** Reads what someone typed ("2,500.50", " 300 ") as a non-negative amount, or null. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (cleaned === "") return null;
  if (!/^\d*\.?\d*$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n <= MAX_AMOUNT ? round2(n) : null;
}

export function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

export function formatPlain(amount: number): string {
  return amount.toLocaleString("en", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
