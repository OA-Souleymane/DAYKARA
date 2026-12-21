"use client";

import type { ReactNode } from "react";
import AdminShell from "./AdminShell";

type AdminLayoutProps = {
  children: ReactNode;
  title?: string;
  description?: string;
};

export default function AdminLayout({
  children,
  title,
  description,
}: AdminLayoutProps) {
  return (
    <AdminShell
      title={title}
      description={description}
    >
      {children}
    </AdminShell>
  );
}