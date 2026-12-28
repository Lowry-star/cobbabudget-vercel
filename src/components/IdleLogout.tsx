import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { readActivity, writeActivity } from "@/lib/activity";

export const IDLE_LIMIT = 5 * 60 * 1000;
export const IDLE_WARNING = 60 * 1000;

/** Signs out after five idle minutes, shared across tabs, and warns during the last one. */
export function IdleLogout() {
  const queryClient = useQueryClient();
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const actions = useRef({ stay: () => {}, leave: () => {} });

  useEffect(() => {
    let signedIn = false;
    let expiring = false;
    let started = false;
    let lastActivity = Date.now();
    const remember = () => {
      lastActivity = Date.now();
      setSecondsLeft(null);
      writeActivity(lastActivity);
    };
    const expire = () => {
      if (expiring) return;
      expiring = true;
      queryClient.clear();
      void supabase.auth.signOut({ scope: "local" }).finally(() => {
        window.location.replace("/auth");
      });
    };
    const check = () => {
      if (expiring) return;
      if (!signedIn) return setSecondsLeft(null);
      lastActivity = Math.max(lastActivity, readActivity());
      const left = IDLE_LIMIT - (Date.now() - lastActivity);
      if (left <= 0) return expire();
      setSecondsLeft(left <= IDLE_WARNING ? Math.ceil(left / 1000) : null);
    };
    const activity = () => {
      check();
      if (signedIn && !expiring) remember();
    };
    actions.current = { stay: activity, leave: expire };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") {
        started = true;
        signedIn = !!session;
        if (!session) return;
        lastActivity = readActivity() || Date.now();
        check();
        if (!expiring) writeActivity(lastActivity);
        return;
      }
      // Until then, Supabase also reports a remembered session as SIGNED_IN. Treating that
      // as a new sign-in would restart the clock for whoever reopens the app.
      if (!started) return;
      const wasSignedIn = signedIn;
      signedIn = !!session;
      if (event === "SIGNED_IN" && session && !wasSignedIn && !expiring) remember();
      if (event === "SIGNED_OUT") queryClient.clear();
    });
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((event) => window.addEventListener(event, activity, { passive: true }));
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    const interval = window.setInterval(check, 1000);
    return () => {
      data.subscription.unsubscribe();
      events.forEach((event) => window.removeEventListener(event, activity));
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(interval);
    };
  }, [queryClient]);

  return (
    <AlertDialog open={secondsLeft !== null}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Still there?</AlertDialogTitle>
          <AlertDialogDescription>
            To protect your budget, you'll be signed out in less than a minute. Anything you haven't saved will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="figure text-center text-4xl font-semibold" aria-hidden="true">
          {secondsLeft}
        </p>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => actions.current.leave()}>
            Sign out now
          </Button>
          <Button variant="ink" autoFocus onClick={() => actions.current.stay()}>
            Stay signed in
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
