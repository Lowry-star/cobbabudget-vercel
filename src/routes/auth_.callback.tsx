import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/budget/Logo";
import { supabase } from "@/integrations/supabase/client";

function safePath(value: string | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/budget";
}

export const Route = createFileRoute("/auth_/callback")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
    error_description: typeof search.error_description === "string" ? search.error_description : undefined,
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const { redirect: redirectTo, error, error_description: errorDescription } = Route.useSearch();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Completing Google sign-in…");

  useEffect(() => {
    let active = true;

    async function completeSignIn() {
      if (error) {
        setMessage(errorDescription || "Google sign-in was cancelled or could not be completed.");
        return;
      }

      const code = new URL(window.location.href).searchParams.get("code");
      if (!code) {
        setMessage("Google returned without a sign-in code. Please try signing in again.");
        return;
      }

      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        setMessage(exchangeError.message);
        return;
      }
      if (!data.session) {
        setMessage("Google returned, but Supabase did not create a session. Please try signing in again.");
        return;
      }

      if (active) await navigate({ to: safePath(redirectTo), replace: true });
    }

    void completeSignIn();
    return () => {
      active = false;
    };
  }, [error, errorDescription, navigate, redirectTo]);

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-6 w-fit"><Logo /></div>
        <p role="status" className="text-sm text-muted-foreground">{message}</p>
        {message !== "Completing Google sign-in…" && (
          <a className="mt-5 inline-block text-sm text-primary underline" href="/auth">Return to sign in</a>
        )}
      </div>
    </main>
  );
}
