"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function ThemedMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname().replace(/\/+$/, "") || "/";
  const theme = pathname === "/" ? "qp-theme-dark" : "qp-theme-light";
  return <main className={`${theme} relative flex-1`}>{children}</main>;
}
