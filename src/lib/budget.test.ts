import { describe, expect, it } from "vitest";
import {
  applySplitRule,
  formatMoney,
  formatPlain,
  getRule,
  parseAmount,
  ruleTargets,
  shiftMonth,
  starterPlan,
  summarize,
} from "./budget";

describe("split rules", () => {
  it("50/30/20 splits a 5,000 salary into 2,500 / 1,500 / 1,000", () => {
    expect(ruleTargets(5000, getRule("50-30-20"))).toEqual({ needs: 2500, wants: 1500, savings: 1000 });
  });

  it("group targets always add back up to the salary", () => {
    const t = ruleTargets(3333.33, getRule("70-10-20"));
    expect(Math.round((t.needs + t.wants + t.savings) * 100) / 100).toBe(3333.33);
  });

  it("keeps proportions inside a group when re-planning", () => {
    const lines = [
      { id: "rent", bucket: "needs", planned: 300 },
      { id: "food", bucket: "needs", planned: 100 },
    ];
    const out = applySplitRule(lines, 1000, getRule("50-30-20"));
    expect(out.map((l) => l.planned)).toEqual([375, 125]);
  });

  it("splits evenly when nothing is planned in a group yet", () => {
    const lines = [
      { id: "a", bucket: "wants", planned: 0 },
      { id: "b", bucket: "wants", planned: 0 },
    ];
    expect(applySplitRule(lines, 1000, getRule("50-30-20")).map((l) => l.planned)).toEqual([150, 150]);
  });

  it("starter plan plans the whole salary", () => {
    const total = starterPlan(4200, getRule("50-30-20")).reduce((s, l) => s + l.planned, 0);
    expect(Math.round(total * 100) / 100).toBe(4200);
  });
});

describe("summary", () => {
  const categories = [
    { id: "rent", bucket: "needs", planned: 1500 },
    { id: "fun", bucket: "wants", planned: 200 },
  ];
  const expenses = [
    { category_id: "rent", amount: 1500 },
    { category_id: "fun", amount: 250 },
  ];
  const s = summarize(3000, categories, expenses);

  it("left to spend is salary minus everything spent", () => {
    expect(s.leftToSpend).toBe(1250);
  });

  it("not yet planned is salary minus planned amounts", () => {
    expect(s.unplanned).toBe(1300);
  });

  it("flags a category as overspent only when spending passes its plan", () => {
    expect(s.overspent).toEqual(["fun"]);
  });
});

describe("helpers", () => {
  it("moves across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("reads typed amounts with commas and rejects letters", () => {
    expect(parseAmount("2,500.50")).toBe(2500.5);
    expect(parseAmount("abc")).toBeNull();
  });
});

describe("amount limits", () => {
  it("rejects amounts the database cannot store", () => {
    expect(parseAmount("999999999999.99")).toBe(999999999999.99);
    expect(parseAmount("1000000000000")).toBeNull();
  });
  it("rejects amounts that are not numbers", () => {
    for (const bad of ["12abc", "-5", ".", "1.2.3"]) expect(parseAmount(bad)).toBeNull();
  });
});

it("shows pesewas with two digits, and whole amounts without any", () => {
  expect(formatMoney(120.5, "USD")).toBe("$120.50");
  expect(formatMoney(1500, "USD")).toBe("$1,500");
  expect(formatPlain(120.5)).toBe("120.50");
});
