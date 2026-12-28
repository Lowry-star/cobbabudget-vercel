import { beforeEach, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn(), getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
import { completeAuthLink } from "./auth-links";

const session = { data: { session: { access_token: "t" } }, error: null };
beforeEach(() => {
  vi.resetAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: null } });
});

it("exchanges a one-time code only once, even if the page runs its effect twice", async () => {
  auth.exchangeCodeForSession.mockResolvedValue(session);
  const link = "https://x.test/reset-password?code=once";
  const [a, b] = await Promise.all([completeAuthLink(link), completeAuthLink(link)]);
  expect(a).toEqual({ status: "signed-in" });
  expect(b).toEqual({ status: "signed-in" });
  expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith("once");
});
it("reports a spent or wrong-browser code instead of signing in", async () => {
  auth.exchangeCodeForSession.mockResolvedValue({ data: { session: null }, error: { message: "bad code" } });
  expect(await completeAuthLink("https://x.test/a?code=spent")).toEqual({ status: "failed", message: "bad code" });
});
it("supports links that work from any browser", async () => {
  auth.verifyOtp.mockResolvedValue(session);
  expect(await completeAuthLink("https://x.test/r?token_hash=h&type=recovery")).toEqual({ status: "signed-in" });
  expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "h", type: "recovery" });
});
it("shows Supabase's reason when the link expired, from the query or the hash", async () => {
  const expected = { status: "failed", message: "Link expired" };
  expect(await completeAuthLink("https://x.test/r?error=denied&error_description=Link+expired")).toEqual(expected);
  expect(await completeAuthLink("https://x.test/r#error=denied&error_description=Link+expired")).toEqual(expected);
});
it("recognises a visit without any link", async () => {
  expect(await completeAuthLink("https://x.test/reset-password")).toEqual({ status: "no-link" });
});
it("reports a lost connection", async () => {
  auth.exchangeCodeForSession.mockRejectedValue(new Error("offline"));
  expect(await completeAuthLink("https://x.test/r?code=net")).toEqual({ status: "failed", message: "offline" });
});
