"use client";

import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/** App-wide toast host (shadcn's sonner wrapper), themed from our tokens. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        style: {
          background: "var(--altrex-surface)",
          color: "var(--altrex-text)",
          border: "1px solid var(--altrex-border)",
        },
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
