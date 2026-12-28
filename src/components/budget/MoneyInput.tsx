import { useEffect, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPlain, parseAmount } from "@/lib/budget";

interface Props {
  value: number;
  onCommit: (value: number) => void;
  className?: string;
  "aria-label": string;
  id?: string;
}

/** Amount field that saves when you leave it or press Enter, not on every keystroke. */
export function MoneyInput({ value, onCommit, className, id, ...rest }: Props) {
  const [draft, setDraft] = useState(formatPlain(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(formatPlain(value));
  }, [value, focused]);

  function commit() {
    setFocused(false);
    const n = parseAmount(draft);
    if (n === null) {
      if (draft.trim() !== "") toast.error("That amount isn't valid, so the old one was kept");
      setDraft(formatPlain(value));
      return;
    }
    setDraft(formatPlain(n));
    if (n !== value) onCommit(n);
  }

  return (
    <input
      id={id}
      inputMode="decimal"
      aria-label={rest["aria-label"]}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.target.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          e.preventDefault();
          setDraft(formatPlain(value));
        }
      }}
      placeholder="0"
      className={cn(
        "figure w-full bg-transparent text-right outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring rounded-md",
        className,
      )}
    />
  );
}
