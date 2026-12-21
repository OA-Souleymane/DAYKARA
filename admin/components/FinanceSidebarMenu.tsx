"use client";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeftRight, ChartNoAxesCombined, ChevronDown, ClipboardX, CreditCard, SlidersHorizontal, Wallet } from "lucide-react";

type Props = { collapsed?: boolean; allowed?: (href:string)=>boolean; onNavigate?: () => void };
const menus = [
  { label: "Vue d'ensemble", href: "/finances", icon: ChartNoAxesCombined },
  { label: "Portefeuilles", href: "/finances/portefeuilles", icon: Wallet },
  { label: "Transactions", href: "/finances/transactions", icon: ArrowLeftRight },
  { label: "Annulations", href: "/finances/annulations", icon: ClipboardX },
  { label: "Moyens de paiement", href: "/finances/moyens-de-paiement", icon: CreditCard },
  { label: "Paramètres financiers", href: "/finances/parametres", icon: SlidersHorizontal }
];
export default function FinanceSidebarMenu({ collapsed = false, allowed = () => true, onNavigate }: Props) {
  const pathname = usePathname();
  const id = useId();
  const active = pathname === "/finances" || pathname.startsWith("/finances/");
  const [expanded, setExpanded] = useState(active);
  useEffect(() => { if (active) setExpanded(true); }, [pathname, active]);
  const selected = menus.slice(1).find(m => pathname === m.href || pathname.startsWith(m.href + "/"))?.href ?? (active ? menus[0].href : "");
  if (!menus.some(m=>allowed(m.href))) return null;
  return (
    <div style={{ width: "100%", minWidth: 0, flexShrink: 0 }}>
      <button type="button" title="Finances" aria-label="Finances" aria-expanded={expanded} aria-controls={id}
        onClick={() => setExpanded(v => !v)}
        className={`admin-navigation__item ${active ? "admin-navigation__item--active" : ""}`}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", cursor: "pointer", border: 0 }}>
        <Wallet size={20} style={{ flexShrink: 0 }} />
        {!collapsed && <span style={{ flex: 1 }}>Finances</span>}
        <ChevronDown size={16} style={{ flexShrink: 0, marginLeft: "auto", transform: expanded ? "rotate(180deg)" : "none" }} />
      </button>
      <div id={id} hidden={!expanded} style={{ display: expanded ? "block" : "none", marginLeft: 16, paddingLeft: 10, borderLeft: "1px solid #e2e8f0", marginTop: 4 }}>
        {expanded && menus.filter(m=>allowed(m.href)).map(({ label, href, icon: Icon }) => (
          <Link key={href} href={href} onClick={onNavigate} aria-current={selected === href ? "page" : undefined}
            className={`admin-navigation__item ${selected === href ? "admin-navigation__item--active" : ""}`}
            style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "10px 8px", whiteSpace: "normal" }}>
            <Icon size={16} style={{ flexShrink: 0 }} /><span>{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
