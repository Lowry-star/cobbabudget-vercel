import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ onAuthStateChange: vi.fn(), signOut: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { IdleLogout } from "./IdleLogout";

const KEY = "cobba:last-activity";
const pass = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const store = new Map<string, string>();
let emit: (event: string, session: object | null) => void;

function start(session: object | null = {}) {
  auth.onAuthStateChange.mockImplementation((listener: (event: string, session: object | null) => void) => {
    // Supabase announces a remembered session as SIGNED_IN before INITIAL_SESSION.
    if (session) listener("SIGNED_IN", session);
    listener("INITIAL_SESSION", session);
    emit = listener;
    return { data: { subscription: { unsubscribe: () => {} } } };
  });
  auth.signOut.mockReturnValue(new Promise(() => {}));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IdleLogout />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("warns in the last minute, then signs out at five minutes", async () => {
  start();
  await pass(238);
  expect(screen.queryByText("Still there?")).toBeNull();
  await pass(4);
  expect(screen.getByText("Still there?")).toBeInTheDocument();
  expect(auth.signOut).not.toHaveBeenCalled();
  await pass(59);
  expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
});
it("gives a full five minutes again after choosing to stay", async () => {
  start();
  await pass(250);
  fireEvent.click(screen.getByRole("button", { name: "Stay signed in" }));
  expect(screen.queryByText("Still there?")).toBeNull();
  await pass(230);
  expect(screen.queryByText("Still there?")).toBeNull();
  expect(auth.signOut).not.toHaveBeenCalled();
});
it("closes the warning when another tab is being used", async () => {
  start();
  await pass(250);
  store.set(KEY, String(Date.now()));
  await pass(1);
  expect(screen.queryByText("Still there?")).toBeNull();
});
it("starts a fresh five minutes for a new sign-in, even after an old visit", async () => {
  store.set(KEY, String(Date.now() - 60 * 60 * 1000));
  start(null);
  act(() => emit("SIGNED_IN", {}));
  await pass(230);
  expect(auth.signOut).not.toHaveBeenCalled();
  await pass(75);
  expect(auth.signOut).toHaveBeenCalledOnce();
});
it("signs out straight away when returning after the limit", () => {
  store.set(KEY, String(Date.now() - 6 * 60 * 1000));
  start();
  expect(auth.signOut).toHaveBeenCalledOnce();
});
it("leaves signed-out visitors alone", async () => {
  start(null);
  await pass(400);
  expect(screen.queryByText("Still there?")).toBeNull();
  expect(auth.signOut).not.toHaveBeenCalled();
});
