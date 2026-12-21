
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  LayoutDashboard,
  Users,
  BriefcaseBusiness,
  ClipboardList,
  Gem,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
  Loader2,
} from "lucide-react";

import ShopSidebarMenu from "./ShopSidebarMenu";

// =====================================================
// MENUS PRINCIPAUX
// =====================================================

const mainMenus = [
  {
    label: "Tableau de bord",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Utilisateurs",
    href: "/utilisateurs",
    icon: Users,
  },
  {
    label: "Prestataires",
    href: "/prestataires",
    icon: BriefcaseBusiness,
  },
  {
    label: "Missions",
    href: "/missions",
    icon: ClipboardList,
  },
];

const secondaryMenus = [
  {
    label: "Gestion des Gems",
    href: "/gems",
    icon: Gem,
  },
  {
    label: "Paramètres",
    href: "/parametres",
    icon: Settings,
  },
];

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [logoutDialog, setLogoutDialog] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [adminName, setAdminName] =
    useState("Administrateur");

  const [adminEmail, setAdminEmail] =
    useState("");

  // ===================================================
  // INFORMATIONS ADMINISTRATEUR
  // ===================================================

  useEffect(() => {
    try {
      const storedUser =
        localStorage.getItem("user");

      if (storedUser) {
        const user = JSON.parse(storedUser);

        setAdminName(
          user.fullName || "Administrateur"
        );

        setAdminEmail(user.email || "");
      }
    } catch {
      setAdminName("Administrateur");
    }

    const savedCollapsed =
      localStorage.getItem(
        "daykara_sidebar_collapsed"
      );

    setCollapsed(savedCollapsed === "true");
  }, []);

  // ===================================================
  // FERMETURE DU MENU MOBILE
  // ===================================================

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // ===================================================
  // GESTION DE LA TOUCHE ESCAPE
  // ===================================================

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);

        if (!loggingOut) {
          setLogoutDialog(false);
        }
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [loggingOut]);

  // ===================================================
  // RÉDUIRE LA SIDEBAR
  // ===================================================

  function toggleCollapsed() {
    const nextValue = !collapsed;

    setCollapsed(nextValue);

    localStorage.setItem(
      "daykara_sidebar_collapsed",
      String(nextValue)
    );
  }

  // ===================================================
  // MENU ACTIF
  // ===================================================

  function isActive(href: string) {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  // ===================================================
  // DÉCONNEXION
  // ===================================================

  function handleLogout() {
    setLoggingOut(true);

    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");

    setMobileOpen(false);
    setLogoutDialog(false);

    router.replace("/connexion");
  }

  // ===================================================
  // INITIALES ADMINISTRATEUR
  // ===================================================

  const initials =
    adminName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((name) => name.charAt(0).toUpperCase())
      .join("") || "AD";

  // ===================================================
  // AFFICHAGE D'UN MENU
  // ===================================================

  function renderMenu(
    item: (typeof mainMenus)[number],
    compact: boolean
  ) {
    const Icon = item.icon;
    const active = isActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        title={compact ? item.label : undefined}
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={() => setMobileOpen(false)}
        className={`group relative flex min-h-11
          items-center rounded-xl transition-colors
          ${
            compact
              ? "justify-center px-2"
              : "gap-3 px-3"
          }
          ${
            active
              ? "bg-[#EAF3FC] font-semibold text-[#005BC4]"
              : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
      >
        {active && (
          <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-[#005BC4]" />
        )}

        <Icon
          size={20}
          strokeWidth={1.8}
          className="shrink-0"
        />

        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate text-sm">
              {item.label}
            </span>

            {active && (
              <ChevronRight
                size={15}
                className="shrink-0"
              />
            )}
          </>
        )}
      </Link>
    );
  }

  // ===================================================
  // CONTENU DE LA SIDEBAR
  // ===================================================

  function renderSidebar(compact: boolean) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-white">

        {/* LOGO */}

        <div
          className={`flex min-h-20 shrink-0 items-center
            border-b border-slate-100
            ${
              compact
                ? "justify-center px-2"
                : "gap-3 px-5"
            }`}
        >
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#005BC4] text-2xl font-extrabold text-white">
              D
            </div>

            {!compact && (
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight text-[#082354]">
                  DAY
                  <span className="text-[#FF7800]">
                    KARA
                  </span>
                </h1>

                <p className="text-[11px] text-slate-400">
                  Administration
                </p>
              </div>
            )}
          </Link>
        </div>

        {/* NAVIGATION */}

        <nav
          aria-label="Navigation principale"
          className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-5"
        >
          {!compact && (
            <p className="mb-3 px-3 text-[10px] font-bold tracking-wider text-slate-400">
              MENU PRINCIPAL
            </p>
          )}

          {mainMenus.map((item) =>
            renderMenu(item, compact)
          )}

          {/* MODULE BOUTIQUES */}

          <ShopSidebarMenu
            collapsed={compact}
            onNavigate={() => setMobileOpen(false)}
          />

          {/* ADMINISTRATION */}

          <div className="pb-1 pt-5">
            {!compact ? (
              <p className="px-3 text-[10px] font-bold tracking-wider text-slate-400">
                ADMINISTRATION
              </p>
            ) : (
              <div className="mx-2 border-t border-slate-100" />
            )}
          </div>

          {secondaryMenus.map((item) =>
            renderMenu(item, compact)
          )}
        </nav>

        {/* PROFIL ADMINISTRATEUR */}

        <div className="shrink-0 border-t border-slate-100 p-3">

          <div
            className={`mb-3 flex items-center rounded-xl bg-slate-50 p-2
              ${
                compact
                  ? "justify-center"
                  : "gap-3"
              }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-[#005BC4]">
              {initials}
            </div>

            {!compact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {adminName}
                </p>

                {adminEmail && (
                  <p className="truncate text-[11px] text-slate-500">
                    {adminEmail}
                  </p>
                )}

                <p className="mt-1 flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                  <ShieldCheck size={12} />
                  Administrateur
                </p>
              </div>
            )}
          </div>

          {/* DÉCONNEXION */}

          <button
            type="button"
            title="Déconnexion"
            aria-label="Déconnexion"
            onClick={() => setLogoutDialog(true)}
            className={`flex min-h-11 w-full items-center rounded-xl text-sm font-medium text-red-500 transition hover:bg-red-50
              ${
                compact
                  ? "justify-center"
                  : "gap-3 px-3"
              }`}
          >
            <LogOut size={20} strokeWidth={1.8} />

            {!compact && (
              <span>Déconnexion</span>
            )}
          </button>

          {/* RÉDUIRE LA SIDEBAR */}

          <button
            type="button"
            onClick={toggleCollapsed}
            title={
              collapsed
                ? "Développer le menu"
                : "Réduire le menu"
            }
            className={`mt-2 hidden min-h-10 w-full items-center rounded-lg text-xs font-medium text-slate-400 transition hover:bg-slate-50 hover:text-slate-700 lg:flex
              ${
                compact
                  ? "justify-center"
                  : "gap-3 px-3"
              }`}
          >
            {compact ? (
              <PanelLeftOpen size={19} />
            ) : (
              <>
                <PanelLeftClose size={19} />
                Réduire le menu
              </>
            )}
          </button>

          {!compact && (
            <p className="mt-3 text-center text-[10px] text-slate-400">
              DAYKARA · Version 1.0
            </p>
          )}
        </div>
      </div>
    );
  }

  // ===================================================
  // INTERFACE PRINCIPALE
  // ===================================================

  return (
    <>
      {/* SIDEBAR DESKTOP */}

      <aside
        className={`sticky top-0 hidden h-dvh shrink-0
          border-r border-slate-200 bg-white
          transition-[width] duration-300 lg:block
          ${
            collapsed
              ? "w-[76px]"
              : "w-[260px]"
          }`}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* BOUTON MOBILE */}

      <button
        type="button"
        aria-label="Ouvrir le menu"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(true)}
        className="fixed left-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#082354] shadow-sm lg:hidden"
      >
        <Menu size={23} />
      </button>

      {/* OVERLAY MOBILE */}

      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      {/* SIDEBAR MOBILE */}

      <aside
        inert={!mobileOpen}
        aria-hidden={!mobileOpen}
        className={`fixed bottom-0 left-0 top-0 z-[60]
          w-[280px] max-w-[85vw] bg-white shadow-xl
          transition-transform duration-300 lg:hidden
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full"
          }`}
      >
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setMobileOpen(false)}
          className="absolute right-3 top-5 z-10 rounded-lg p-2 text-slate-400 hover:bg-slate-100"
        >
          <X size={19} />
        </button>

        {renderSidebar(false)}
      </aside>

      {/* DIALOGUE DE DÉCONNEXION */}

      {logoutDialog && (
        <div
          onClick={() => {
            if (!loggingOut) {
              setLogoutDialog(false);
            }
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            onClick={(event) =>
              event.stopPropagation()
            }
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
              <LogOut size={27} />
            </div>

            <h2
              id="logout-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >
              Se déconnecter ?
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Êtes-vous sûr de vouloir vous
              déconnecter de votre espace
              d'administration DAYKARA ?
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutDialog(false)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {loggingOut && (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                )}

                Déconnexion
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
