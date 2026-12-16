"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";

import { queryClient } from "@/lib/query-client";
import { SessionProvider } from "@/components/session-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { installNumberInputFix } from "@/lib/number-input";

export function Providers({ children }: { children: ReactNode }) {
  // Default 0 in number boxes gives way to what's typed.
  useEffect(() => installNumberInputFix(), []);
  return <QueryClientProvider client={queryClient}><ThemeProvider><SessionProvider>{children}</SessionProvider></ThemeProvider></QueryClientProvider>;
}