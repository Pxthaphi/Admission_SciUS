"use client";

import { withBasePath } from "@/lib/base-path";
import { SessionProvider } from "next-auth/react";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider basePath={withBasePath("/api/auth")}>{children}</SessionProvider>;
}
