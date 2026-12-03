import { afterEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn(() => ({ auth: {} })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  createClient.mockClear();
  vi.resetModules();
});

describe("standalone Supabase client", () => {
  it("uses the configured public backend and browser session storage", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example");
    const { supabase } = await import("./client");
    void supabase.auth;
    expect(createClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "sb_publishable_example",
      expect.objectContaining({
        auth: expect.objectContaining({ storage: window.localStorage, persistSession: true }),
      }),
    );
  });

  it("continues when browser storage is blocked", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example");
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    const { supabase } = await import("./client");
    expect(() => supabase.auth).not.toThrow();
    expect(createClient).toHaveBeenCalledWith(
      expect.any(String), expect.any(String),
      expect.objectContaining({ auth: expect.objectContaining({ storage: undefined }) }),
    );
  });
});
