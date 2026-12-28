import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), getSession: vi.fn(), updateUser: vi.fn() }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));
vi.mock("@/components/budget/Logo", () => ({ Logo: () => null }));
import { Route } from "@/routes/reset-password";

const Page = Route.options.component as ComponentType;
beforeEach(() => {
  vi.resetAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: null } });
});
afterEach(cleanup);

it("lets someone choose a new password from an emailed link", async () => {
  auth.exchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null });
  auth.updateUser.mockResolvedValue({ error: null });
  window.history.replaceState(null, "", "/reset-password?code=good");
  render(<Page />);
  fireEvent.change(await screen.findByLabelText("New password"), { target: { value: "new-password" } });
  expect(window.location.search).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Save password" }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/budget", replace: true }));
  expect(auth.updateUser).toHaveBeenCalledWith({ password: "new-password" });
});
it("explains a link that no longer works", async () => {
  auth.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: { message: "bad" } });
  window.history.replaceState(null, "", "/reset-password?code=old");
  render(<Page />);
  expect(await screen.findByText(/has expired, was already used/)).toBeInTheDocument();
  expect(screen.queryByLabelText("New password")).toBeNull();
});
