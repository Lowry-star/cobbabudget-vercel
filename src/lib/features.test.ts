import { describe, it, expect } from "vitest";
import { dueDate, toCsv, goalProgress, localDate } from "./features";
describe("feature boundaries", () => {
  it("clamps recurring dates at month end including leap years", () => {
    expect(dueDate("2027-02", 31)).toBe("2027-02-28");
    expect(dueDate("2028-02", 31)).toBe("2028-02-29");
    expect(dueDate("2026-04", 31)).toBe("2026-04-30");
  });
  it("escapes CSV notes and neutralizes spreadsheet formulas", () => {
    expect(toCsv([['=HYPERLINK("bad")', "a,b", "line\n2"]])).toBe(
      '\uFEFF"\'=HYPERLINK(""bad"")","a,b","line\n2"',
    );
    expect(toCsv([["  +CMD", "@SUM(A1)"]])).toContain("'  +CMD");
  });
  it("caps progress without losing over-target balances", () => {
    expect(goalProgress(125, 100)).toBe(100);
    expect(goalProgress(25, 100)).toBe(25);
  });
  it("formats dates using the user's local calendar", () => {
    expect(localDate(new Date(2026, 11, 4, 23, 59))).toBe("2026-12-04");
  });
});
