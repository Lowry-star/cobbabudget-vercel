import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    const available = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return null;
  return (
    <aside className="mt-8 rounded-xl border bg-secondary/40 p-5">
      <h2 className="font-semibold">Keep your budget close</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Install COBBA Budget on your home screen for quick access. An internet connection is
        required to access saved budgets.
      </p>
      {prompt ? (
        <Button
          className="mt-3"
          onClick={async () => {
            await prompt.prompt();
            await prompt.userChoice;
            setPrompt(null);
          }}
        >
          Install COBBA Budget
        </Button>
      ) : (
        <p className="mt-3 text-sm">
          On iPhone or iPad: open in Safari, tap Share, then Add to Home Screen. On Android or
          desktop: look for Install app or Add to Home screen in your browser menu.
        </p>
      )}
    </aside>
  );
}
