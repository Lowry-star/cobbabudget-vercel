import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/budget/Logo";
import { supabase } from "@/integrations/supabase/client";

function safePath(value: string | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/budget";
  return value;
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

      // getSession initializes Supabase Auth and exchanges the OAuth code.
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) {
          setMessage(sessionError.message);
          return;
        }
        if (data.session) {
          if (active) await navigate({ to: safePath(redirectTo), replace: true });
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 150));
      }

      setMessage("Google returned to COBBA Budget, but no session was created. Please try signing in again.");
    }

    void completeSignIn();
    return () => { active = false; };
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
