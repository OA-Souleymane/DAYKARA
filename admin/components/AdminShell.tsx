"use client";

import {
  BriefcaseBusiness,
  Camera,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";

import { getAccess, type Access } from "../services/security.service";
import Link from "next/link";

import {
  usePathname,
  useRouter,
} from "next/navigation";

import {
  type ReactNode,
  useEffect,
  useState,
} from "react";

import {
  clearAdminSession,
  getStoredAdminUser,
  hasValidAdminSession,
} from "../services/auth.service";

import type { AdminUser } from "../types/auth";

import ShopSidebarMenu from "./ShopSidebarMenu";
import AdminNotificationBell from "./AdminNotificationBell";

import FinanceSidebarMenu from "./FinanceSidebarMenu";
import LegalSidebarMenu from "./LegalSidebarMenu";
// =====================================================
// TYPES
// =====================================================

type AdminShellProps = {
  children: ReactNode;
  title?: string;
  description?: string;
};

// =====================================================
// NAVIGATION
// =====================================================

const navigation = [
  {
    label: "Tableau de bord",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Prestataires",
    href: "/prestataires",
    icon: Users,
  },
  {
    label: "Clients",
    href: "/clients",
    icon: UserRound,
  },
  {
    label: "Missions",
    href: "/missions",
    icon: BriefcaseBusiness,
  },
  {
    label: "Photos des missions",
    href: "/missions/photos",
    icon: Camera,
  },
  {
    label: "Administrateurs",
    href: "/administrateurs",
    icon: ShieldCheck,
  },
];

// =====================================================
// INITIALES
// =====================================================

function getInitials(fullName?: string) {
  const words =
    fullName
      ?.trim()
      .split(/\s+/)
      .filter(Boolean) || [];

  if (!words.length) {
    return "AD";
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${
    words[words.length - 1][0]
  }`.toUpperCase();
}

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================

export default function AdminShell({
  children,
  title,
  description,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [access, setAccess] = useState<Access | null>(null);
  const [accessError, setAccessError] = useState("");
  const can = (...codes: string[]) => !!access && (access.superAdmin || codes.every(c => access.permissions.includes(c)));
  const [user, setUser] =
    useState<AdminUser | null>(null);

  const [checkingSession, setCheckingSession] =
    useState(true);

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [logoutDialog, setLogoutDialog] =
    useState(false);

  // ===================================================
  // VÉRIFICATION DE LA SESSION
  // ===================================================

  useEffect(() => {
    if (!hasValidAdminSession()) {
      router.replace("/connexion");
      return;
    }

    setUser(getStoredAdminUser());
    let active = true;
    getAccess().then(a => { if(active) setAccess(a); }).catch(e => { if(active) setAccessError(e.message); }).finally(() => { if(active) setCheckingSession(false); });
    return () => { active = false; };
  }, [router, pathname]);

  // ===================================================
  // FERMETURE DU MENU MOBILE
  // ===================================================

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // ===================================================
  // GESTION DE LA TOUCHE ESCAPE
  // ===================================================

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (logoutDialog) {
          setLogoutDialog(false);
        } else {
          setSidebarOpen(false);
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
  }, [logoutDialog]);

  // ===================================================
  // DÉCONNEXION
  // ===================================================

  function handleLogout() {
    clearAdminSession();

    setUser(null);
    setLogoutDialog(false);
    setSidebarOpen(false);
    setCheckingSession(true);

    router.replace("/connexion");
  }

  // ===================================================
  // CHARGEMENT DE LA SESSION
  // ===================================================

  if (checkingSession) {
    return (
      <div className="admin-session-loading">
        <LoaderCircle
          size={28}
          className="admin-session-loading__icon"
        />

        <p>Vérification de votre session...</p>
      </div>
    );
  }

  // ===================================================
  // INTERFACE PRINCIPALE
  // ===================================================

  return (
    <div className="admin-shell">

      {/* OVERLAY MOBILE */}

      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`admin-sidebar ${
          sidebarOpen
            ? "admin-sidebar--open"
            : ""
        }`}
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100dvh",
          overflow: "hidden",
        }}
      >

        {/* LOGO DAYKARA */}

        <div className="admin-sidebar__header" style={{ flexShrink: 0 }}>
          <Link
            href="/dashboard"
            className="admin-sidebar__brand"
            onClick={() => setSidebarOpen(false)}
          >
            <span>
              DAY
              <span className="text-[#FF7800]">
                KARA
              </span>
            </span>

            <small>Administration</small>
          </Link>

          <button
            type="button"
            className="admin-sidebar__close"
            aria-label="Fermer le menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={22} />
          </button>
        </div>

        {/* NAVIGATION PRINCIPALE */}

        <nav
          className="admin-navigation"
          aria-label="Navigation principale"
          style={{
            display: "block",
            flex: "1 1 0%",
            minHeight: 0,
            overflowY: "auto",
            overflowX: "hidden",
          }}
        >
          <span className="admin-navigation__label">
            Gestion
          </span>

          {navigation.filter(item => item.href === "/dashboard" ? can("dashboard.read") : item.href === "/prestataires" ? can("providers.read", "wallets.read") : item.href === "/clients" ? can("clients.read") : item.href === "/missions" ? can("missions.read") : item.href === "/missions/photos" ? can("missions.photos.read") : access?.superAdmin).map((item) => {
            const Icon = item.icon;

            const active =
              pathname === item.href ||
              (
                item.href !== "/dashboard" &&
                item.href !== "/missions" &&
                pathname.startsWith(
                  `${item.href}/`
                )
              );

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={
                  active ? "page" : undefined
                }
                onClick={() =>
                  setSidebarOpen(false)
                }
                className={`admin-navigation__item ${
                  active
                    ? "admin-navigation__item--active"
                    : ""
                }`}
              >
                <Icon size={20} />

                <span>{item.label}</span>
              </Link>
            );
          })}

          {accessError && <p className="p-3 text-sm text-red-700">{accessError}</p>}
          {access?.superAdmin && <div className="mt-4 border-t border-slate-200 pt-4"><span className="admin-navigation__label">Administration et sécurité</span>{[{href:"/roles-permissions",label:"Rôles et permissions"},{href:"/journal-audit",label:"Journal d’audit"},{href:"/sessions",label:"Sessions actives"},{href:"/prestataires-masques",label:"Prestataires masqués"}].map(item=><Link key={item.href} href={item.href} onClick={()=>setSidebarOpen(false)} className={`admin-navigation__item ${pathname===item.href?"admin-navigation__item--active":""}`}><ShieldCheck size={18}/><span>{item.label}</span></Link>)}</div>}
          {/* MODULE BOUTIQUES */}

          <div className="mt-4 border-t border-slate-200 pt-4">

            <span className="admin-navigation__label">
              Commerce et équipements
            </span>

            <div className="mt-2">
              <ShopSidebarMenu allowed={(href) => can(href.endsWith("categories") ? "shop_categories.read" : "shops.read")}
                onNavigate={() =>
                  setSidebarOpen(false)
                }
              />
            </div>

          </div>

          {/* MODULE FINANCES ET ANNULATIONS */}

          <div className="mt-4 border-t border-slate-200 pt-4">
            <span className="admin-navigation__label">
              Gestion financière
            </span>

            <div className="mt-2 space-y-1">
              <FinanceSidebarMenu allowed={(href) => can(href.endsWith("annulations") ? "cancellations.read" : href.endsWith("parametres") ? "finances.read" : "wallets.read")}
                onNavigate={() => setSidebarOpen(false)}
              />


            </div>
          </div>

          {/* DOCUMENTS JURIDIQUES */}
          <div className="mt-4 border-t border-slate-200 pt-4">
            <span className="admin-navigation__label">Confiance et sécurité</span>
            <div className="mt-2">
              <LegalSidebarMenu allowed={(href) => can(href.endsWith("acceptations") ? "legal.acceptances.read" : "legal.read")} onNavigate={() => setSidebarOpen(false)} />
            </div>
          </div>
        </nav>

        {/* PIED DE LA SIDEBAR */}

        <div className="admin-sidebar__footer" style={{ flexShrink: 0 }}>

          <div className="admin-secure-space">
            <ShieldCheck size={20} />

            <div>
              <strong>Espace sécurisé</strong>
              <span>Accès administrateur</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout-button"
            onClick={() =>
              setLogoutDialog(true)
            }
          >
            <LogOut size={19} />
            <span>Se déconnecter</span>
          </button>

        </div>

      </aside>

      {/* CONTENU PRINCIPAL */}

      <div className="admin-main">

        {/* HEADER */}

        <header className="admin-header">

          <div className="admin-header__left">

            <button
              type="button"
              className="admin-menu-button"
              aria-label="Ouvrir le menu"
              aria-expanded={sidebarOpen}
              onClick={() =>
                setSidebarOpen(true)
              }
            >
              <Menu size={23} />
            </button>

            {(title || description) && (
              <div className="admin-header__title">

                {title && <h1>{title}</h1>}

                {description && (
                  <p>{description}</p>
                )}

              </div>
            )}

          </div>

          {/* PROFIL ADMINISTRATEUR */}

          <div className="admin-user">
            {can("providers.read", "wallets.read") && <AdminNotificationBell />}

            <div className="admin-user__avatar">
              {getInitials(user?.fullName)}
            </div>

            <div className="admin-user__information">

              <strong>
                {user?.fullName ||
                  "Administrateur"}
              </strong>

              <span>
                {user?.email ||
                  "Compte administrateur"}
              </span>

            </div>

          </div>

        </header>

        {/* CONTENU DE LA PAGE */}

        <main className="admin-content">
          {children}
        </main>

      </div>

      {/* =========================================== */}
      {/* DIALOGUE DE DÉCONNEXION */}
      {/* =========================================== */}

      {logoutDialog && (

        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={() => setLogoutDialog(false)}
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

            <div className="flex items-start justify-between">

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
                <LogOut size={25} />
              </div>

              <button
                type="button"
                aria-label="Fermer"
                onClick={() =>
                  setLogoutDialog(false)
                }
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>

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
                autoFocus
                onClick={() =>
                  setLogoutDialog(false)
                }
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700"
              >
                <LogOut size={16} />
                Déconnexion
              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
