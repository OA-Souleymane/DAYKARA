"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  Wallet,
  Users,
  Banknote,
  Lock,
  Search,
  RefreshCw,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Gift,
  CheckCircle2,
  Clock,
  XCircle,
  BriefcaseBusiness,
  AlertCircle,
  LoaderCircle,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  getAdminWallets,
  getWalletDashboard,
  formatWalletAmount,
  formatWalletDate,
  type ProviderWallet,
  type WalletDashboard,
  type PaginationMeta,
  type ProviderVerificationStatus,
} from "../../../services/admin-wallets.service";

// =====================================================
// CONSTANTES
// =====================================================

const DEFAULT_PAGE_SIZE = 20;

const INITIAL_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: DEFAULT_PAGE_SIZE,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

// =====================================================
// FORMATAGE
// =====================================================

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);

  if (parts.length >= 2) {
    return (
      parts[0][0] +
      parts[parts.length - 1][0]
    ).toUpperCase();
  }

  return name.slice(0, 2).toUpperCase() || "PR";
}

// =====================================================
// CARTE STATISTIQUE
// =====================================================

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  color: string;
  background: string;
}) {
  return (
    <div
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white p-4
      "
    >
      <div className="flex items-center gap-3">
        <div
          className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl
            ${color} ${background}
          `}
        >
          <Icon size={21} strokeWidth={1.8} />
        </div>

        <div className="min-w-0">
          <p className="text-xs text-slate-500">
            {label}
          </p>

          <p
            className="
              mt-1 break-words text-lg
              font-bold text-[#082354]
              xl:text-xl
            "
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// STATUT DE VÉRIFICATION
// =====================================================

function VerificationBadge({
  status,
}: {
  status: ProviderVerificationStatus;
}) {
  const configurations = {
    APPROVED: {
      label: "Vérifié",
      icon: CheckCircle2,
      style: "bg-emerald-50 text-emerald-700",
    },

    PENDING: {
      label: "En attente",
      icon: Clock,
      style: "bg-amber-50 text-amber-700",
    },

    REJECTED: {
      label: "Refusé",
      icon: XCircle,
      style: "bg-red-50 text-red-700",
    },
  };

  const configuration = configurations[status];

  const Icon = configuration.icon;

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        px-2.5 py-1 text-[11px] font-medium
        ${configuration.style}
      `}
    >
      <Icon size={13} />

      {configuration.label}
    </span>
  );
}

// =====================================================
// VISIBILITÉ DU PRESTATAIRE
// =====================================================

function VisibilityBadge({
  visible,
}: {
  visible: boolean;
}) {
  const Icon = visible ? Eye : EyeOff;

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        px-2.5 py-1 text-[11px] font-medium

        ${
          visible
            ? "bg-emerald-50 text-emerald-700"
            : "bg-slate-100 text-slate-600"
        }
      `}
    >
      <Icon size={13} />

      {visible ? "Visible" : "Masqué"}
    </span>
  );
}

// =====================================================
// STATUT DE L'ESSAI GRATUIT
// =====================================================

function FreeTrialBadge({
  used,
  enabled,
}: {
  used: boolean;
  enabled: boolean | undefined;
}) {
  const label = used
    ? "Utilisé"
    : enabled === false
      ? "Désactivé"
      : enabled === true
        ? "Disponible"
        : "Non utilisé";

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full
        px-2.5 py-1 text-[11px] font-medium

        ${
          used || enabled === false
            ? "bg-slate-100 text-slate-600"
            : "bg-violet-50 text-violet-700"
        }
      `}
    >
      <Gift size={13} />

      {label}
    </span>
  );
}

// =====================================================
// IDENTITÉ DU PRESTATAIRE
// =====================================================

function ProviderIdentity({
  provider,
}: {
  provider: ProviderWallet;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className="
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-xl bg-blue-50
          text-xs font-bold text-[#005BC4]
        "
      >
        {getInitials(provider.fullName)}
      </div>

      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-[#082354]">
          {provider.fullName}
        </p>

        <p className="mt-0.5 text-xs text-slate-500">
          {provider.jobTitle}
        </p>

        <p className="mt-0.5 text-[11px] text-slate-400">
          {provider.city}
        </p>
      </div>
    </div>
  );
}

// =====================================================
// SOLDE DISPONIBLE
// =====================================================

function AvailableBalance({
  provider,
}: {
  provider: ProviderWallet;
}) {
  const insufficient =
    provider.availableBalance <
    provider.minimumWalletBalance;

  return (
    <div>
      <p
        className={`
          whitespace-nowrap text-[13px]
          font-semibold

          ${
            insufficient
              ? "text-red-600"
              : "text-emerald-600"
          }
        `}
      >
        {formatWalletAmount(
          provider.availableBalance,
        )}
      </p>

      {insufficient && (
        <p className="mt-1 text-[10px] text-red-500">
          Solde insuffisant
        </p>
      )}
    </div>
  );
}

// =====================================================
// BOUTON DE GESTION
// =====================================================

function ManageWalletButton({
  providerId,
}: {
  providerId: string;
}) {
  return (
    <Link
      href={`/finances/portefeuilles/${encodeURIComponent(
        providerId,
      )}`}
      className="
        inline-flex items-center justify-center
        gap-1.5 rounded-lg border border-blue-100
        bg-blue-50 px-3 py-2 text-xs
        font-semibold text-[#005BC4]
        transition-colors hover:bg-blue-100
      "
    >
      Gérer

      <ArrowUpRight size={14} />
    </Link>
  );
}

// =====================================================
// TABLEAU DES PORTEFEUILLES
// =====================================================

function WalletTable({
  providers,
  freeTrialEnabled,
}: {
  providers: ProviderWallet[];
  freeTrialEnabled: boolean | undefined;
}) {
  return (
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-slate-100 bg-slate-50">
            {[
              "Prestataire",
              "Solde total",
              "Disponible",
              "Réservé",
              "Vérification",
              "Visibilité",
              "Essai gratuit",
              "Actions",
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="
                  whitespace-nowrap px-4 py-3.5
                  text-[11px] font-semibold
                  uppercase tracking-wide
                  text-slate-500
                "
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {providers.map((provider) => (
            <tr
              key={provider.providerId}
              className="
                border-b border-slate-100
                transition-colors
                last:border-b-0 hover:bg-slate-50/70
              "
            >
              {/* Prestataire */}

              <td className="min-w-[210px] px-4 py-4">
                <ProviderIdentity provider={provider} />

                {provider.hasActiveWork && (
                  <div
                    className="
                      ml-[52px] mt-2 flex
                      items-center gap-1.5
                      text-[10px] text-blue-600
                    "
                  >
                    <BriefcaseBusiness size={12} />

                    Prestation en cours
                  </div>
                )}
              </td>

              {/* Solde total */}

              <td className="whitespace-nowrap px-4 py-4">
                <p className="text-[13px] font-bold text-[#082354]">
                  {formatWalletAmount(provider.balance)}
                </p>

                {!provider.walletId && (
                  <p className="mt-1 text-[10px] text-slate-400">
                    Non initialisé
                  </p>
                )}
              </td>

              {/* Solde disponible */}

              <td className="px-4 py-4">
                <AvailableBalance provider={provider} />
              </td>

              {/* Solde réservé */}

              <td className="whitespace-nowrap px-4 py-4">
                <span
                  className={`
                    text-[13px] font-semibold

                    ${
                      provider.reservedBalance > 0
                        ? "text-amber-600"
                        : "text-slate-400"
                    }
                  `}
                >
                  {formatWalletAmount(
                    provider.reservedBalance,
                  )}
                </span>
              </td>

              {/* Vérification */}

              <td className="px-4 py-4">
                <VerificationBadge
                  status={provider.verificationStatus}
                />
              </td>

              {/* Visibilité */}

              <td className="px-4 py-4">
                <VisibilityBadge
                  visible={provider.isVisible}
                />
              </td>

              {/* Essai gratuit */}

              <td className="px-4 py-4">
                <FreeTrialBadge
                  used={provider.freeTrialUsed}
                  enabled={freeTrialEnabled}
                />
              </td>

              {/* Actions */}

              <td className="px-4 py-4">
                <ManageWalletButton
                  providerId={provider.providerId}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// VERSION MOBILE
// =====================================================

function WalletMobileCard({
  provider,
  freeTrialEnabled,
}: {
  provider: ProviderWallet;
  freeTrialEnabled: boolean | undefined;
}) {
  return (
    <div
      className="
        min-w-0 rounded-xl border
        border-slate-200 bg-white p-4
      "
    >
      <div className="flex items-start justify-between gap-2">
        <ProviderIdentity provider={provider} />

        <VisibilityBadge
          visible={provider.isVisible}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <VerificationBadge
          status={provider.verificationStatus}
        />

        <FreeTrialBadge
          used={provider.freeTrialUsed}
          enabled={freeTrialEnabled}
        />

        {provider.hasActiveWork && (
          <span
            className="
              inline-flex items-center gap-1
              rounded-full bg-blue-50
              px-2.5 py-1 text-[11px]
              text-blue-700
            "
          >
            <BriefcaseBusiness size={12} />

            En mission
          </span>
        )}
      </div>

      {/* Soldes */}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="col-span-2 rounded-xl bg-blue-50 p-3">
          <p className="text-xs text-blue-600">
            Solde total
          </p>

          <p className="mt-1 text-xl font-bold text-[#005BC4]">
            {formatWalletAmount(provider.balance)}
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
          <p className="mb-1 text-xs text-slate-500">
            Disponible
          </p>

          <AvailableBalance provider={provider} />
        </div>

        <div className="min-w-0 rounded-xl bg-amber-50 p-3">
          <p className="text-xs text-amber-600">
            Réservé
          </p>

          <p className="mt-1 text-sm font-semibold text-amber-700">
            {formatWalletAmount(
              provider.reservedBalance,
            )}
          </p>
        </div>
      </div>

      {/* Pied de carte */}

      <div
        className="
          mt-4 flex items-center justify-between
          gap-3 border-t border-slate-100 pt-3
        "
      >
        <div>
          <p className="text-[10px] text-slate-400">
            Dernière modification
          </p>

          <p className="mt-1 text-xs text-slate-600">
            {formatWalletDate(
              provider.updatedAt,
              false,
            )}
          </p>
        </div>

        <ManageWalletButton
          providerId={provider.providerId}
        />
      </div>
    </div>
  );
}

// =====================================================
// PAGINATION
// =====================================================

function Pagination({
  meta,
  loading,
  onPageChange,
}: {
  meta: PaginationMeta;
  loading: boolean;
  onPageChange: (page: number) => void;
}) {
  const first =
    meta.total === 0
      ? 0
      : (meta.page - 1) * meta.limit + 1;

  const last = Math.min(
    meta.page * meta.limit,
    meta.total,
  );

  const firstPage = Math.max(
    1,
    Math.min(
      meta.page - 2,
      meta.totalPages - 4,
    ),
  );

  const lastPage = Math.min(
    meta.totalPages,
    firstPage + 4,
  );

  const pages = Array.from(
    {
      length: Math.max(
        0,
        lastPage - firstPage + 1,
      ),
    },
    (_, index) => firstPage + index,
  );

  return (
    <div
      className="
        flex flex-col gap-4 border-t
        border-slate-100 px-4 py-4
        sm:flex-row sm:items-center
        sm:justify-between
      "
    >
      <p className="text-xs text-slate-500">
        Affichage de{" "}
        <span className="font-semibold text-slate-700">
          {first} à {last}
        </span>{" "}
        sur{" "}
        <span className="font-semibold text-slate-700">
          {formatNumber(meta.total)}
        </span>{" "}
        prestataires
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-label="Page précédente"
          disabled={
            loading || !meta.hasPreviousPage
          }
          onClick={() =>
            onPageChange(meta.page - 1)
          }
          className="
            flex h-9 w-9 items-center
            justify-center rounded-lg
            border border-slate-200
            text-slate-600 hover:bg-slate-50
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
        >
          <ChevronLeft size={17} />
        </button>

        {pages.map((page) => (
          <button
            key={page}
            type="button"
            disabled={loading}
            aria-current={
              page === meta.page
                ? "page"
                : undefined
            }
            onClick={() => onPageChange(page)}
            className={`
              flex h-9 min-w-9 items-center
              justify-center rounded-lg
              border px-2 text-xs font-semibold

              ${
                page === meta.page
                  ? "border-[#005BC4] bg-[#005BC4] text-white"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }
            `}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          aria-label="Page suivante"
          disabled={
            loading || !meta.hasNextPage
          }
          onClick={() =>
            onPageChange(meta.page + 1)
          }
          className="
            flex h-9 w-9 items-center
            justify-center rounded-lg
            border border-slate-200
            text-slate-600 hover:bg-slate-50
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

// =====================================================
// ÉTAT VIDE
// =====================================================

function EmptyState({
  search,
  onReset,
}: {
  search: string;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      <div
        className="
          mb-4 flex h-16 w-16 items-center
          justify-center rounded-2xl
          bg-slate-100 text-slate-400
        "
      >
        {search ? (
          <Search size={29} strokeWidth={1.5} />
        ) : (
          <Wallet size={29} strokeWidth={1.5} />
        )}
      </div>

      <h3 className="text-base font-bold text-[#082354]">
        Aucun prestataire trouvé
      </h3>

      <p className="mt-2 max-w-sm text-sm text-slate-500">
        {search
          ? "Aucun prestataire ne correspond à votre recherche."
          : "Les comptes des prestataires apparaîtront ici."}
      </p>

      {search && (
        <button
          type="button"
          onClick={onReset}
          className="
            mt-4 rounded-lg bg-blue-50
            px-4 py-2.5 text-xs font-semibold
            text-[#005BC4] hover:bg-blue-100
          "
        >
          Effacer la recherche
        </button>
      )}
    </div>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function ProviderWalletsPage() {
  const [providers, setProviders] =
    useState<ProviderWallet[]>([]);

  const [dashboard, setDashboard] =
    useState<WalletDashboard | null>(null);

  const [meta, setMeta] =
    useState<PaginationMeta>(INITIAL_META);

  const [search, setSearch] = useState("");

  const [query, setQuery] = useState({
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    q: "",
  });

  const [loading, setLoading] = useState(true);

  const [dashboardLoading, setDashboardLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [dashboardError, setDashboardError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const freeTrialEnabled = dashboard
    ? dashboard.settings.freeTrialMaxCommission > 0
    : undefined;

  // ===================================================
  // RECHERCHE AVEC TEMPORISATION
  // ===================================================

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const value = search.trim();

      setQuery((previous) => {
        if (previous.q === value) {
          return previous;
        }

        return {
          ...previous,
          page: 1,
          q: value,
        };
      });
    }, 400);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [search]);

  // ===================================================
  // CHARGEMENT DES STATISTIQUES
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        setDashboardLoading(true);

        setDashboardError("");

        const result = await getWalletDashboard(
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setDashboard(result);
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setDashboardError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les statistiques.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setDashboardLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      controller.abort();
    };
  }, [refreshKey]);

  // ===================================================
  // CHARGEMENT DES PORTEFEUILLES
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadWallets() {
      try {
        setLoading(true);

        setError("");

        const result = await getAdminWallets(
          query.page,
          query.limit,
          query.q,
          controller.signal,
        );

        if (controller.signal.aborted) {
          return;
        }

        /*
         * Si la page demandée n'existe plus,
         * revenir à la dernière page disponible.
         */

        const lastPage = Math.max(
          1,
          result.meta.totalPages,
        );

        if (query.page > lastPage) {
          setQuery((previous) => ({
            ...previous,
            page: lastPage,
          }));

          return;
        }

        setProviders(result.data);

        setMeta(result.meta);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Impossible de charger les portefeuilles.",
        );

        setProviders([]);

        setMeta({
          ...INITIAL_META,
          limit: query.limit,
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadWallets();

    return () => {
      controller.abort();
    };
  }, [query, refreshKey]);

  // ===================================================
  // ACTUALISATION
  // ===================================================

  const refresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  // ===================================================
  // RÉINITIALISER LA RECHERCHE
  // ===================================================

  function resetSearch() {
    setSearch("");

    setQuery((previous) => ({
      ...previous,
      page: 1,
      q: "",
    }));
  }

  // ===================================================
  // CHANGER DE PAGE
  // ===================================================

  function changePage(page: number) {
    if (
      page < 1 ||
      page > meta.totalPages ||
      loading
    ) {
      return;
    }

    setQuery((previous) => ({
      ...previous,
      page,
    }));
  }

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* EN-TÊTE */}

      <div
        className="
          flex flex-col gap-4
          sm:flex-row sm:items-center
          sm:justify-between
        "
      >
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">
            <Link
              href="/finances"
              className="hover:text-[#005BC4]"
            >
              Finances
            </Link>

            <ChevronRight size={13} />

            <span className="font-medium text-[#005BC4]">
              Portefeuilles
            </span>
          </div>

          <h1
            className="
              text-2xl font-bold tracking-tight
              text-[#082354] sm:text-[28px]
            "
          >
            Portefeuilles des prestataires
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Consultez et gérez les comptes DAYKARA.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading || dashboardLoading}
          className="
            flex shrink-0 items-center
            justify-center gap-2 rounded-xl
            border border-slate-200 bg-white
            px-4 py-2.5 text-sm font-medium
            text-slate-600 hover:bg-slate-50
            disabled:opacity-50
          "
        >
          <RefreshCw
            size={17}
            className={
              loading || dashboardLoading
                ? "animate-spin"
                : ""
            }
          />

          Actualiser
        </button>
      </div>

      {/* STATISTIQUES */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Prestataires"
          value={
            dashboard
              ? formatNumber(
                  dashboard.providersCount,
                )
              : "—"
          }
          icon={Users}
          color="text-blue-600"
          background="bg-blue-50"
        />

        <StatCard
          label="Solde total"
          value={
            dashboard
              ? formatWalletAmount(
                  dashboard.totalBalance,
                )
              : "—"
          }
          icon={Wallet}
          color="text-emerald-600"
          background="bg-emerald-50"
        />

        <StatCard
          label="Solde disponible"
          value={
            dashboard
              ? formatWalletAmount(
                  dashboard.totalAvailableBalance,
                )
              : "—"
          }
          icon={Banknote}
          color="text-cyan-600"
          background="bg-cyan-50"
        />

        <StatCard
          label="Solde réservé"
          value={
            dashboard
              ? formatWalletAmount(
                  dashboard.totalReservedBalance,
                )
              : "—"
          }
          icon={Lock}
          color="text-amber-600"
          background="bg-amber-50"
        />
      </div>

      {/* ERREUR DES STATISTIQUES */}

      {dashboardError && (
        <div
          role="alert"
          className="
            flex items-start gap-2
            rounded-xl border border-amber-100
            bg-amber-50 p-3 text-xs
            text-amber-700
          "
        >
          <AlertCircle
            size={17}
            className="shrink-0"
          />

          <div>
            <p>{dashboardError}</p>

            {dashboard && (
              <p className="mt-1">
                Les dernières statistiques récupérées
                restent affichées.
              </p>
            )}
          </div>
        </div>
      )}

      {/* RAPPEL DU SOLDE MINIMUM */}

      {dashboard && (
        <div
          className="
            flex flex-col gap-3 rounded-xl
            border border-blue-100 bg-blue-50 p-4
            sm:flex-row sm:items-center
          "
        >
          <div
            className="
              flex h-10 w-10 shrink-0
              items-center justify-center
              rounded-lg bg-white text-[#005BC4]
            "
          >
            <Wallet size={20} />
          </div>

          <div className="flex-1">
            <p className="text-sm font-semibold text-[#005BC4]">
              Solde minimum :{" "}
              {formatWalletAmount(
                dashboard.settings.minimumWalletBalance,
              )}
            </p>

            <p className="mt-1 text-xs leading-relaxed text-blue-700">
              Le prestataire doit respecter les conditions
              financières de DAYKARA pour être visible et
              accepter les prestations ordinaires.
            </p>
          </div>

          <Link
            href="/finances/parametres"
            className="
              inline-flex items-center gap-1
              text-xs font-semibold text-[#005BC4]
              hover:underline
            "
          >
            Modifier

            <ChevronRight size={14} />
          </Link>
        </div>
      )}

      {/* LISTE DES PORTEFEUILLES */}

      <section
        className="
          min-w-0 overflow-hidden rounded-2xl
          border border-slate-200 bg-white
        "
      >
        {/* Barre de recherche */}

        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#082354]">
              Liste des prestataires
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {loading
                ? "Chargement des comptes..."
                : `${formatNumber(meta.total)} prestataire(s)`}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            {/* Recherche */}

            <div className="relative min-w-0 flex-1">
              <Search
                size={18}
                className="
                  pointer-events-none absolute
                  left-3 top-1/2
                  -translate-y-1/2 text-slate-400
                "
              />

              <input
                type="search"
                aria-label="Rechercher un prestataire"
                value={search}
                maxLength={200}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Nom, téléphone, métier, ville..."
                className="
                  h-11 w-full rounded-xl
                  border border-slate-200 bg-white
                  pl-10 pr-10 text-sm text-slate-700
                  outline-none transition-colors
                  placeholder:text-slate-400
                  focus:border-blue-400
                  focus:ring-2 focus:ring-blue-50
                "
              />

              {search && (
                <button
                  type="button"
                  aria-label="Effacer la recherche"
                  onClick={resetSearch}
                  className="
                    absolute right-3 top-1/2
                    -translate-y-1/2 text-slate-400
                    hover:text-slate-700
                  "
                >
                  <X size={17} />
                </button>
              )}
            </div>

            {/* Nombre d'éléments */}

            <select
              aria-label="Nombre de prestataires par page"
              value={query.limit}
              onChange={(event) => {
                setQuery((previous) => ({
                  ...previous,
                  page: 1,
                  limit: Number(event.target.value),
                }));
              }}
              className="
                h-11 rounded-xl border
                border-slate-200 bg-white
                px-3 text-sm text-slate-600
                outline-none focus:border-blue-400
              "
            >
              <option value={10}>
                10 par page
              </option>

              <option value={20}>
                20 par page
              </option>

              <option value={50}>
                50 par page
              </option>

              <option value={100}>
                100 par page
              </option>
            </select>
          </div>
        </div>

        {/* ERREUR */}

        {error && (
          <div
            role="alert"
            className="
              m-4 flex flex-col gap-3
              rounded-xl border border-red-100
              bg-red-50 p-4
              sm:flex-row sm:items-center
            "
          >
            <AlertCircle
              size={21}
              className="shrink-0 text-red-600"
            />

            <div className="flex-1">
              <p className="text-sm font-semibold text-red-700">
                Chargement impossible
              </p>

              <p className="mt-1 text-xs text-red-600">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="
                rounded-lg border border-red-200
                bg-white px-3 py-2 text-xs
                font-semibold text-red-600
                disabled:opacity-50
              "
            >
              Réessayer
            </button>
          </div>
        )}

        {/* CHARGEMENT */}

        {loading && (
          <div
            role="status"
            className="
              flex min-h-[240px] flex-col
              items-center justify-center gap-3
            "
          >
            <LoaderCircle
              size={30}
              className="animate-spin text-[#005BC4]"
            />

            <p className="text-sm text-slate-500">
              Chargement des portefeuilles...
            </p>
          </div>
        )}

        {/* AUCUN RÉSULTAT */}

        {!loading &&
          !error &&
          providers.length === 0 && (
            <EmptyState
              search={query.q}
              onReset={resetSearch}
            />
          )}

        {/* RÉSULTATS */}

        {!loading &&
          !error &&
          providers.length > 0 && (
            <>
              {/* Ordinateur */}

              <WalletTable
                providers={providers}
                freeTrialEnabled={freeTrialEnabled}
              />

              {/* Mobile et tablette */}

              <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">
                {providers.map((provider) => (
                  <WalletMobileCard
                    key={provider.providerId}
                    provider={provider}
                    freeTrialEnabled={freeTrialEnabled}
                  />
                ))}
              </div>
            </>
          )}

        {/* PAGINATION */}

        {!loading && !error && meta.total > 0 && (
          <Pagination
            meta={meta}
            loading={loading}
            onPageChange={changePage}
          />
        )}
      </section>
    </div>
  );
}