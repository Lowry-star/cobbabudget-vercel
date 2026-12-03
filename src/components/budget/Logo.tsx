import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function Logo({ className, tone = "default" }: { className?: string; tone?: "default" | "ink" }) {
  return (
    <Link to="/" className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "grid size-8 place-items-center rounded-lg font-display text-lg font-bold",
          tone === "ink" ? "bg-accent text-accent-foreground" : "bg-ink text-ink-foreground",
        )}
        aria-hidden="true"
      >
        C
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">COBBA Budget</span>
    </Link>
  );
}
