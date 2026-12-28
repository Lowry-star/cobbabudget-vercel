import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/budget/Logo";
import { completeAuthLink } from "@/lib/auth-links";

function safePath(value: string | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/budget";
  return value;
}

export const Route = createFileRoute("/auth_/callback")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  component: AuthCallback,
});

// Google sign-in and the sign-up confirmation email both return here.
function AuthCallback() {
  const { redirect: redirectTo } = Route.useSearch();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function completeSignIn() {
      const result = await completeAuthLink(window.location.href);
      if (!active) return;
      if (result.status === "signed-in") await navigate({ to: safePath(redirectTo), replace: true });
      else setFailure(result.status === "failed" ? result.message : "No sign-in code was received.");
    }
    void completeSignIn();
    return () => {
      active = false;
    };
  }, [navigate, redirectTo]);

  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-6 w-fit">
          <Logo />
        </div>
        {failure === null ? (
          <p role="status" className="text-sm text-muted-foreground">
            Signing you in…
          </p>
        ) : (
          <>
            <p role="alert" className="text-sm text-muted-foreground">
              We couldn't sign you in from that link. If you were confirming your email, it may already be
              confirmed: try signing in with your password.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{failure}</p>
            <a className="mt-5 inline-block text-sm text-primary underline" href="/auth">
              Return to sign in
            </a>
          </>
        )}
      </div>
    </main>
  );
}
