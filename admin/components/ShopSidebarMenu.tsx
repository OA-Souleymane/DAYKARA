"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  ChevronDown,
  Clock,
  LayoutGrid,
  Store,
} from "lucide-react";

type Props = {
  collapsed?: boolean;
  allowed?: (href:string)=>boolean; onNavigate?: () => void;
};

const menus = [
  {
    label: "Toutes les boutiques",
    href: "/boutiques",
    icon: Store,
  },
  {
    label: "En attente de validation",
    href: "/boutiques/en-attente",
    icon: Clock,
  },
  {
    label: "Catégories",
    href: "/boutiques/categories",
    icon: LayoutGrid,
  },
];

export default function ShopSidebarMenu({
  collapsed = false,
  allowed = () => true,
  onNavigate,
}: Props) {
  const pathname = usePathname();
  const id = useId();

  const active =
    pathname === "/boutiques" ||
    pathname.startsWith("/boutiques/");

  const [expanded, setExpanded] = useState(active);

  useEffect(() => {
    if (active) {
      setExpanded(true);
    }
  }, [pathname, active]);

  const selected =
    menus.slice(1).find(
      (item) =>
        pathname === item.href ||
        pathname.startsWith(`${item.href}/`)
    )?.href ?? (active ? menus[0].href : "");

  if (!menus.some(m=>allowed(m.href))) return null;
  return (
    <div className="w-full min-w-0 shrink-0">

      {/* MENU PRINCIPAL */}

      <button
        type="button"
        title="Boutiques"
        aria-label="Boutiques"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={(event) => {
          event.stopPropagation();
          setExpanded((previous) => !previous);
        }}
        className={`
          flex w-full min-h-[44px] items-center
          gap-3 rounded-xl px-3 py-3
          text-left text-sm font-medium
          cursor-pointer transition-colors
          ${
            active
              ? "bg-orange-50 text-[#FF7800]"
              : "text-slate-600 hover:bg-slate-100"
          }
        `}
      >
        <Store size={20} className="shrink-0" />

        {!collapsed && (
          <span className="flex-1">
            Boutiques
          </span>
        )}

        <ChevronDown
          size={16}
          className={`
            ml-auto shrink-0
            transition-transform duration-200
            ${expanded ? "rotate-180" : ""}
          `}
        />
      </button>

      {/* SOUS-MENUS */}

      {expanded && (
        <div
          id={id}
          className="
            ml-5 mt-1 flex flex-col gap-1
            border-l border-slate-200 pl-3
          "
        >
          {menus.filter(m=>allowed(m.href)).map((item) => {
            const Icon = item.icon;
            const isSelected =
              selected === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onNavigate?.()}
                aria-current={
                  isSelected ? "page" : undefined
                }
                className={`
                  flex min-h-[40px] items-center
                  gap-2 rounded-lg px-3 py-2.5
                  text-[13px] font-medium
                  transition-colors
                  ${
                    isSelected
                      ? "bg-orange-50 text-[#FF7800]"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }
                `}
              >
                <Icon
                  size={16}
                  className="shrink-0"
                />

                <span className="leading-5">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}