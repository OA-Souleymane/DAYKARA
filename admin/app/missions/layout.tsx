import type { ReactNode } from "react";
import AdminShell from "../../components/AdminShell";

export default function MissionsLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
