import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/budget/Logo";
import { supabase } from "@/integrations/supabase/client";
import { completeAuthLink } from "@/lib/auth-links";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Choose a new password — COBBA Budget" },
      { name: "description", content: "Set a new password for your COBBA Budget account." },
      { property: "og:title", content: "Choose a new password — COBBA Budget" },
      { property: "og:description", content: "Set a new password for your COBBA Budget account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "no-link" | "failed">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function openLink() {
      const result = await completeAuthLink(window.location.href);
      if (!active) return;
      if (result.status === "signed-in") {
        // The code is spent; drop it so refreshing the page doesn't try it again.
        window.history.replaceState(window.history.state, "", "/reset-password");
        setState("ready");
        return;
      }
      if (result.status === "failed") {
        setState("failed");
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (active) setState(data.session ? "ready" : "no-link");
    }
    void openLink();
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated");
    navigate({ to: "/budget", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm paper p-7">
        <Logo />
        <h1 className="mt-6 text-2xl font-semibold">Choose a new password</h1>
        {state === "ready" ? (
          <form onSubmit={onSubmit} className="mt-6 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                minLength={6}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11"
              />
            </div>
            <Button type="submit" variant="ink" size="lg" disabled={busy}>
              {busy ? "Saving…" : "Save password"}
            </Button>
          </form>
        ) : (
          <div className="mt-3 text-sm text-muted-foreground">
            <p role="status">
              {state === "checking"
                ? "Checking your reset link…"
                : state === "failed"
                  ? "This reset link has expired, was already used, or was opened in a different browser from the one you asked in. Request a new link and open it in this browser."
                  : "Open this page from the reset link in your email."}
            </p>
            {state !== "checking" && (
              <a className="mt-4 inline-block text-primary underline" href="/auth">
                Return to sign in
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
