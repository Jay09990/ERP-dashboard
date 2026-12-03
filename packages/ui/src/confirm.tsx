"use client";

import { AlertTriangle } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./components/ui/alert-dialog";
import { buttonVariants } from "./components/ui/button";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button and warning icon, for deletes and cancellations. */
  destructive?: boolean;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let current: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

/**
 * Promise-based replacement for window.confirm, rendered with shadcn's
 * AlertDialog by <ConfirmHost /> (mounted once in the app shell).
 *
 *   if (!(await confirmDialog({ title: "Delete quotation?", destructive: true }))) return;
 */
export function confirmDialog(
  options: ConfirmOptions | string,
): Promise<boolean> {
  const opts = typeof options === "string" ? { title: options } : options;
  // A second request while one is open answers the first with "no".
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { ...opts, resolve };
    emit();
  });
}

function settle(ok: boolean) {
  const pending = current;
  current = null;
  emit();
  pending?.resolve(ok);
}

function defaultLabel(pending: ConfirmOptions | null) {
  if (!pending?.destructive) return "Confirm";
  if (/cancel/i.test(pending.title)) return "Yes, cancel";
  if (/remove/i.test(pending.title)) return "Remove";
  return "Delete";
}

export function ConfirmHost() {
  const pending = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );

  return (
    <AlertDialog
      open={pending != null}
      onOpenChange={(open) => {
        if (!open) settle(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            {pending?.destructive && (
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-destructive/15 text-destructive">
                <AlertTriangle className="size-[18px]" />
              </span>
            )}
            <div className="flex flex-col gap-1.5">
              <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
              {pending?.description ? (
                <AlertDialogDescription>
                  {pending.description}
                </AlertDialogDescription>
              ) : (
                <AlertDialogDescription className="sr-only">
                  Confirm this action
                </AlertDialogDescription>
              )}
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(false)}>
            {pending?.cancelLabel ?? "Cancel"}
          </AlertDialogCancel>
          <AlertDialogAction
            className={
              pending?.destructive
                ? buttonVariants({ variant: "destructive" })
                : undefined
            }
            onClick={() => settle(true)}
          >
            {pending?.confirmLabel ?? defaultLabel(pending)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
