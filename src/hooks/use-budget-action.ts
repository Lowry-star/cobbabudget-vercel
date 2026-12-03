import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Runs a budget change, then refreshes that month's data; shows a toast if it fails. */
export function useBudgetAction<TArgs>(month: string, fn: (args: TArgs) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["month", month] }),
    onError: (e: Error) => toast.error(e.message || "Couldn't save that change"),
  });
}
