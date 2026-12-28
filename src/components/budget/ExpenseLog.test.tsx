import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { CategoryRow, ExpenseRow } from "@/lib/budget-api";
import { ExpenseLog } from "./ExpenseLog";

const category = { id: "c1", name: "Transport", bucket: "needs", planned: 100, position: 0 } as CategoryRow;
const expense = { id: "e1", category_id: "c1", amount: 12, note: "Taxi", spent_on: "2026-12-05" } as ExpenseRow;

function open(onEdit: (id: string, input: object) => Promise<unknown>) {
  render(
    <ExpenseLog monthKey="2026-12" categories={[category]} expenses={[expense]} currency="GHS" adding={false} onAdd={vi.fn()} onEdit={onEdit} onDelete={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Edit expense/ }));
  const dialog = within(screen.getByRole("dialog"));
  return { amount: dialog.getByLabelText("Amount"), save: dialog.getByRole("button", { name: "Save changes" }) };
}
afterEach(cleanup);

it("saves a corrected amount and keeps the other details", async () => {
  const onEdit = vi.fn().mockResolvedValue(undefined);
  const { amount, save } = open(onEdit);
  expect(amount).toHaveValue("12");
  fireEvent.change(amount, { target: { value: "1,200.50" } });
  fireEvent.click(save);
  await waitFor(() => expect(screen.queryByText("Save changes")).toBeNull());
  expect(onEdit).toHaveBeenCalledWith("e1", { category_id: "c1", amount: 1200.5, note: "Taxi", spent_on: "2026-12-05" });
});
it("does not save an invalid amount", () => {
  const onEdit = vi.fn();
  const { amount, save } = open(onEdit);
  fireEvent.change(amount, { target: { value: "abc" } });
  fireEvent.click(save);
  expect(onEdit).not.toHaveBeenCalled();
});
it("keeps the form open with the typed amount when saving fails", async () => {
  const { amount, save } = open(vi.fn().mockRejectedValue(new Error("offline")));
  fireEvent.change(amount, { target: { value: "15" } });
  fireEvent.click(save);
  await waitFor(() => expect(save).toBeEnabled());
  expect(amount).toHaveValue("15");
});
