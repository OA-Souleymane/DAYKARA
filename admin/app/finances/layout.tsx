import type { ReactNode } from "react";

import AdminShell from "../../components/AdminShell";

export default function FinanceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AdminShell
      title="Finances"
      description="Gestion financière DAYKARA"
    >
      {children}
    </AdminShell>
  );
}