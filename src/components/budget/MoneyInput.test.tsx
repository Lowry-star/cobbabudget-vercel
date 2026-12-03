import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { MoneyInput } from "./MoneyInput";

it("replaces a salary of 5000 with 6000 without appending the previous value", () => {
  const save = vi.fn();
  render(<MoneyInput value={5000} onCommit={save} aria-label="Salary" />);
  const input = screen.getByLabelText("Salary");
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "6000" } });
  fireEvent.blur(input);
  expect(save).toHaveBeenCalledWith(6000);
});