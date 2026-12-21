"use client";

import { ChevronDown, FileText, ShieldCheck, Lock, History, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const base = "/documents-juridiques";
const items = [
  { label: "Conditions générales", href: `${base}/cgu`, icon: FileText },
  { label: "Charte de sécurité", href: `${base}/charte-securite`, icon: ShieldCheck },
  { label: "Confidentialité", href: `${base}/confidentialite`, icon: Lock },
  { label: "Historique des versions", href: `${base}/historique`, icon: History },
  { label: "Acceptations", href: `${base}/acceptations`, icon: Users },
];

export default function LegalSidebarMenu({ allowed = () => true, onNavigate }: { allowed?: (href:string)=>boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname === base || pathname.startsWith(`${base}/`);
  const [override, setOverride] = useState<{ path: string; open: boolean } | null>(null);
  const open = override?.path === pathname ? override.open : active;

  if (!items.some(m=>allowed(m.href))) return null;
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls="legal-sidebar-links"
        onClick={() => setOverride({ path: pathname, open: !open })}
        className={`admin-navigation__item w-full text-left ${active ? "admin-navigation__item--active" : ""}`}>
        <FileText size={20} />
        <span className="flex-1">Documents juridiques</span>
        <ChevronDown size={16} className={`ml-auto shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div id="legal-sidebar-links" className="ml-4 mt-1 space-y-1 border-l border-slate-200 pl-2">
        {items.filter(m=>allowed(m.href)).map(({ label, href, icon: Icon }) => {
          const selected = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} onClick={onNavigate}
            aria-current={selected ? "page" : undefined}
            className={`admin-navigation__item !text-sm ${selected ? "admin-navigation__item--active" : ""}`}>
            <Icon size={16} className="shrink-0" /><span>{label}</span>
          </Link>;
        })}
      </div>}
    </div>
  );
}
