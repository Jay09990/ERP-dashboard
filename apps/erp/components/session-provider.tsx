"use client";

import type { ReactNode } from "react";

import { usePermissionRefresh } from "@/hooks/use-permission-refresh";
import { useSessionCheck } from "@/hooks/use-session-check";

export function SessionProvider({ children }: { children: ReactNode }) {
  useSessionCheck();
  usePermissionRefresh();
  return <>{children}</>;
}
