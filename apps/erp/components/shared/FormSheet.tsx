"use client";

import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@altrex/ui";
import type { ReactNode } from "react";

type FormSheetProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Wider panel for forms with tables (documents, BOQ). */
  size?: "md" | "lg" | "xl";
  /** Opened on top of another sheet (e.g. a new item from a document). */
  stacked?: boolean;
};

const widths = {
  md: "sm:max-w-[560px]",
  lg: "sm:max-w-[760px]",
  xl: "sm:max-w-[1180px]",
};

/**
 * The one container for create/edit forms across the app: a panel that
 * slides in from the right (shadcn Sheet). Confirmations use AlertDialog and
 * read-only previews use Dialog, so every form opens the same way.
 */
export function FormSheet({
  open,
  onClose,
  title,
  description,
  icon,
  footer,
  children,
  size = "lg",
  stacked,
}: FormSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        side="right"
        stacked={stacked}
        className={widths[size]}
        // Keep typed data safe: clicking outside does not close a form.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <SheetHeader>
          <div className="flex items-center gap-3">
            {icon ? <span className="form-sheet-icon">{icon}</span> : null}
            <div className="flex min-w-0 flex-col gap-0.5">
              <SheetTitle>{title}</SheetTitle>
              {description ? (
                <SheetDescription>{description}</SheetDescription>
              ) : (
                <SheetDescription className="sr-only">
                  Form panel
                </SheetDescription>
              )}
            </div>
          </div>
        </SheetHeader>
        <SheetBody>{children}</SheetBody>
        {footer ? <SheetFooter>{footer}</SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}
