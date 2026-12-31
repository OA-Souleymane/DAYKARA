"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import FinancialTrend from "../../components/FinancialTrend";

import {
  Wallet,
  Banknote,
  Lock,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  RefreshCw,
  Users,
  Gift,
  BriefcaseBusiness,
  Clock,
  SlidersHorizontal,
  ClipboardX,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  LoaderCircle,
  type LucideIcon,
} from "lucide-react";

import {
  getWalletDashboard,
  getAdminCreditBeneficiaries,
  formatWalletAmount,
  type WalletDashboard,
  type AdminCreditBeneficiaries,
} from "../../services/admin-wallets.service";

// =====================================================
// TYPES
// =====================================================

type StatCardProps = {
  label: string;
  value: string;
  description: string;
  icon: LucideIcon;
  color: string;
  background: string;
};

type InformationRowProps = {
  label: string;
  value: string | number;
  icon?: LucideIcon;
};

// =====================================================
// FORMATAGE
// =====================================================

function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

// =====================================================
// CARTE STATISTIQUE
// =====================================================

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  color,
  background,
}: StatCardProps) {
  return (
    <div
      className="
        min-w-0 rounded-2xl border border-slate-200
        bg-white p-4 transition-colors
        hover:border-blue-200 sm:p-5
      "
    >
      <div
        className={`
          mb-4 flex h-11 w-11 items-center
          justify-center rounded-xl
          ${background} ${color}
        `}
      >
        <Icon size={22} strokeWidth={1.8} />
      </div>

      <p className="text-[13px] font-medium text-slate-500">
        {label}
      </p>

      <h3
        className="
          mt-1 break-words text-xl font-bold
          tracking-tight text-[#082354] xl:text-2xl
        "
      >
        {value}
      </h3>

      <p className="mt-2 text-xs leading-relaxed text-slate-400">
        {description}
      </p>
    </div>
  );
}

// =====================================================
// LIGNE D'INFORMATION
// =====================================================

function InformationRow({
  label,
  value,
  icon: Icon,
}: InformationRowProps) {
  return (
    <div
      className="
        flex items-center justify-between gap-3
        border-b border-slate-100 py-3.5
        last:border-b-0
      "
    >
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div
            className="
              flex h-9 w-9 shrink-0 items-center
              justify-center rounded-lg bg-slate-50
              text-slate-500
            "
          >
            <Icon size={17} strokeWidth={1.8} />
          </div>
        )}

        <span className="text-[13px] text-slate-600">
          {label}
        </span>
      </div>

      <span className="shrink-0 text-right text-sm font-semibold text-[#082354]">
        {value}
      </span>
    </div>
  );
}

// =====================================================
// TITRE DE SECTION
// =====================================================

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-bold text-[#082354]">
        {title}
      </h2>

      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {description}
      </p>
    </div>
  );
}

// =====================================================
// GRAPHIQUE DES SOLDES
// =====================================================

function BalanceChart({
  dashboard,
}: {
  dashboard: WalletDashboard;
}) {
  const total = dashboard.totalBalance;

  const available = dashboard.totalAvailableBalance;

  const reserved = dashboard.totalReservedBalance;

  const availablePercentage =
    total > 0
      ? Math.min(100, Math.max(0, (available / total) * 100))
      : 0;

  const reservedPercentage =
    total > 0
      ? Math.min(100, Math.max(0, (reserved / total) * 100))
      : 0;

  const radius = 65;

  const circumference = 2 * Math.PI * radius;

  const availableLength =
    (availablePercentage / 100) * circumference;

  const reservedLength =
    (reservedPercentage / 100) * circumference;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Répartition des soldes"
        description="Distribution des fonds détenus dans les portefeuilles."
      />

      <div
        className="
          flex flex-col items-center gap-6
          py-4 sm:flex-row sm:justify-center
        "
      >
        {/* Graphique circulaire */}

        <div className="relative h-[170px] w-[170px] shrink-0">
          <svg
            viewBox="0 0 160 160"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`${availablePercentage.toFixed(1)} % du solde est disponible`}
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="17"
            />

            {total > 0 && (
              <>
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#005BC4"
                  strokeWidth="17"
                  strokeDasharray={`${availableLength} ${circumference}`}
                />

                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="17"
                  strokeDasharray={`${reservedLength} ${circumference}`}
                  strokeDashoffset={-availableLength}
                />
              </>
            )}
          </svg>

          <div
            className="
              pointer-events-none absolute inset-0
              flex flex-col items-center justify-center
            "
          >
            <span className="text-2xl font-bold text-[#082354]">
              {availablePercentage.toLocaleString("fr-FR", {
                maximumFractionDigits: 1,
              })}
              %
            </span>

            <span className="mt-1 text-xs text-slate-500">
              Disponible
            </span>
          </div>
        </div>

        {/* Légende */}

        <div className="w-full min-w-0 flex-1 space-y-5">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#005BC4]" />

              <span className="text-xs text-slate-500">
                Solde disponible
              </span>
            </div>

            <p className="text-lg font-bold text-[#082354]">
              {formatWalletAmount(available)}
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />

              <span className="text-xs text-slate-500">
                Solde réservé
              </span>
            </div>

            <p className="text-lg font-bold text-[#082354]">
              {formatWalletAmount(reserved)}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-500">
              Solde total
            </p>

            <p className="mt-1 text-base font-semibold text-[#082354]">
              {formatWalletAmount(total)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// MOUVEMENTS FINANCIERS
// =====================================================

function FinancialMovements({
  dashboard,
}: {
  dashboard: WalletDashboard;
}) {
  const movements = [
    {
      label: "Rechargements confirmés",
      value: dashboard.totalRecharges,
      icon: ArrowDownLeft,
      color: "text-emerald-600",
      background: "bg-emerald-50",
      sign: "+",
    },
    {
      label: "Crédits administratifs",
      value: dashboard.totalAdminCredits,
      icon: ArrowDownLeft,
      color: "text-green-600",
      background: "bg-green-50",
      sign: "+",
    },
    {
      label: "Commissions encaissées",
      value: dashboard.totalCommissions,
      icon: TrendingUp,
      color: "text-blue-600",
      background: "bg-blue-50",
      sign: "−",
    },
    {
      label: "Débits administratifs",
      value: dashboard.totalAdminDebits,
      icon: ArrowUpRight,
      color: "text-red-600",
      background: "bg-red-50",
      sign: "−",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Mouvements financiers"
        description="Montants cumulés des opérations sur les portefeuilles."
      />

      <div>
        {movements.map((movement) => {
          const Icon = movement.icon;

          return (
            <div
              key={movement.label}
              className="
                flex items-center justify-between gap-3
                border-b border-slate-100 py-3.5
                last:border-b-0
              "
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`
                    flex h-10 w-10 shrink-0 items-center
                    justify-center rounded-xl
                    ${movement.background}
                    ${movement.color}
                  `}
                >
                  <Icon size={19} strokeWidth={1.8} />
                </div>

                <span className="text-[13px] font-medium text-slate-600">
                  {movement.label}
                </span>
              </div>

              <span
                className={`
                  shrink-0 text-right text-sm font-semibold
                  ${movement.color}
                `}
              >
                {movement.value > 0 ? movement.sign : ""}
                {formatWalletAmount(movement.value)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
        Les commissions représentent des débits sur les
        portefeuilles des prestataires.
      </p>
    </div>
  );
}

// =====================================================
// BÉNÉFICIAIRES DES CRÉDITS ADMINISTRATIFS
// =====================================================

function AdminCreditsPanel({ refreshKey }: { refreshKey: number }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AdminCreditBeneficiaries | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setResult(null);
    void getAdminCreditBeneficiaries(page, 10, controller.signal).then(response => {
      if (controller.signal.aborted) return;
      const lastPage = Math.max(1, response.meta.totalPages);
      if (page > lastPage) { setPage(lastPage); return; }
      setResult(response);
    }).catch(error => {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? error.message : "Crédits administratifs indisponibles.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [page, retry, refreshKey]);

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle title="Crédits administratifs" description="Crédits manuels enregistrés sur les portefeuilles des prestataires, depuis le début." />
        <Link href="/finances/transactions?type=ADMIN_CREDIT" className="flex items-center gap-1 text-xs font-semibold text-[#005BC4] hover:underline">
          Voir les opérations <ChevronRight size={15} />
        </Link>
      </div>

      {loading && <div role="status" className="flex items-center gap-2 py-4 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> Chargement des crédits…</div>}
      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error}
          <button type="button" onClick={() => setRetry(value => value + 1)} className="ml-2 font-semibold underline">Réessayer</button>
        </div>
      )}
      {result && (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: "Total crédité", value: formatWalletAmount(result.summary.totalCredited) },
              { label: "Prestataires bénéficiaires", value: formatNumber(result.summary.beneficiariesCount) },
              { label: "Opérations de crédit", value: formatNumber(result.summary.operationsCount) },
            ].map(item => (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">{item.label}</p>
                <strong className="mt-1 block break-words text-xl font-bold text-[#082354]">{item.value}</strong>
              </div>
            ))}
          </div>
          {result.data.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">
              Aucun crédit administratif enregistré.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="px-3 py-3 font-semibold">Prestataire</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Total crédité</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Crédits</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Dernier crédit</th>
                    <th scope="col" className="px-3 py-3 text-right font-semibold">Portefeuille</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.data.map(row => (
                    <tr key={row.providerId}>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[#082354]">{row.fullName}</div>
                        <div className="mt-1 text-xs text-slate-500">{row.jobTitle}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-emerald-700">{formatWalletAmount(row.totalCredited)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatNumber(row.creditsCount)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600">
                        {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "UTC" }).format(new Date(row.lastCreditAt))}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`/finances/portefeuilles/${encodeURIComponent(row.providerId)}`} className="inline-flex items-center gap-1 text-xs font-semibold text-[#005BC4] hover:underline">
                          Ouvrir <ChevronRight size={15} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.meta.totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>Page {result.meta.page} sur {result.meta.totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={!result.meta.hasPreviousPage || loading} onClick={() => setPage(value => value - 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40"><ChevronLeft size={14} /> Précédent</button>
                <button type="button" disabled={!result.meta.hasNextPage || loading} onClick={() => setPage(value => value + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 disabled:opacity-40">Suivant <ChevronRight size={14} /></button>
              </div>
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">Les crédits manuels sont distincts des rechargements Mobile Money et des commissions encaissées.</p>
        </>
      )}
    </section>
  );
}

// =====================================================
// ACTIVITÉ DES PRESTATAIRES
// =====================================================

function ProviderActivity({
  dashboard,
}: {
  dashboard: WalletDashboard;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Activité des prestataires"
        description="Suivi des comptes et des prestations."
      />

      <InformationRow
        label="Total des prestataires"
        value={formatNumber(dashboard.providersCount)}
        icon={Users}
      />

      <InformationRow
        label="Portefeuilles créés"
        value={formatNumber(dashboard.walletsCount)}
        icon={Wallet}
      />

      <InformationRow
        label="Prestations en cours"
        value={formatNumber(dashboard.activeWorks)}
        icon={BriefcaseBusiness}
      />

      <InformationRow
        label="Rechargements en attente"
        value={formatNumber(dashboard.pendingRecharges)}
        icon={Clock}
      />
    </div>
  );
}

// =====================================================
// ESSAIS GRATUITS
// =====================================================

function FreeTrialActivity({
  dashboard,
}: {
  dashboard: WalletDashboard;
}) {
  const used = dashboard.freeTrialsUsed;

  const remaining = dashboard.freeTrialsRemaining;

  const total = used + remaining;

  const percentage =
    total > 0
      ? Math.min(100, Math.max(0, (used / total) * 100))
      : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Essais gratuits"
        description="Suivi des avantages accordés aux prestataires."
      />

      <div className="mb-5 flex items-center gap-4">
        <div
          className="
            flex h-12 w-12 shrink-0 items-center
            justify-center rounded-xl
            bg-violet-50 text-violet-600
          "
        >
          <Gift size={25} strokeWidth={1.8} />
        </div>

        <div>
          <p className="text-2xl font-bold text-[#082354]">
            {percentage.toLocaleString("fr-FR", {
              maximumFractionDigits: 1,
            })}
            %
          </p>

          <p className="text-xs text-slate-500">
            Taux d'utilisation
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-label="Utilisation des essais gratuits"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
        className="h-2.5 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-violet-500 transition-all duration-500"
          style={{
            width: `${percentage}%`,
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-violet-50 p-3">
          <p className="text-xs text-violet-600">
            Essais utilisés
          </p>

          <p className="mt-1 text-xl font-bold text-violet-700">
            {formatNumber(used)}
          </p>
        </div>

        <div className="rounded-xl bg-emerald-50 p-3">
          <p className="text-xs text-emerald-600">
            Essais restants
          </p>

          <p className="mt-1 text-xl font-bold text-emerald-700">
            {formatNumber(remaining)}
          </p>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        Un essai gratuit par prestataire, applicable aux
        prestations respectant le plafond de commission.
      </p>
    </div>
  );
}

// =====================================================
// PARAMÈTRES FINANCIERS
// =====================================================

function FinancialSettings({
  dashboard,
}: {
  dashboard: WalletDashboard;
}) {
  const settings = dashboard.settings;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Règles financières"
        description="Configuration actuellement appliquée par DAYKARA."
      />

      <div className="space-y-3">
        <div className="rounded-xl bg-blue-50 p-4">
          <p className="text-xs font-medium text-blue-600">
            Commission DAYKARA
          </p>

          <p className="mt-1 text-3xl font-bold text-[#005BC4]">
            {settings.commissionRate.toLocaleString("fr-FR", {
              maximumFractionDigits: 2,
            })}
            %
          </p>
        </div>

        <InformationRow
          label="Solde minimum"
          value={formatWalletAmount(
            settings.minimumWalletBalance,
          )}
          icon={Wallet}
        />

        <InformationRow
          label="Plafond essai gratuit"
          value={formatWalletAmount(
            settings.freeTrialMaxCommission,
          )}
          icon={Gift}
        />
      </div>

      <Link
        href="/finances/parametres"
        className="
          mt-4 flex items-center justify-center gap-2
          rounded-xl border border-blue-100
          bg-blue-50 px-4 py-3 text-sm
          font-semibold text-[#005BC4]
          transition-colors hover:bg-blue-100
        "
      >
        <SlidersHorizontal size={17} />

        Modifier les paramètres
      </Link>
    </div>
  );
}

// =====================================================
// ACCÈS RAPIDES
// =====================================================

function QuickActions() {
  const actions = [
    {
      label: "Gérer les portefeuilles",
      description: "Consulter, créditer et débiter les comptes",
      href: "/finances/portefeuilles",
      icon: Wallet,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      label: "Historique des transactions",
      description: "Suivre les mouvements financiers",
      href: "/finances/transactions",
      icon: ArrowLeftRight,
      color: "text-emerald-600",
      background: "bg-emerald-50",
    },
    {
      label: "Paramètres financiers",
      description: "Configurer les règles de fonctionnement",
      href: "/finances/parametres",
      icon: SlidersHorizontal,
      color: "text-violet-600",
      background: "bg-violet-50",
    },
    {
      label: "Demandes d'annulation",
      description: "Traiter les demandes des clients",
      href: "/annulations",
      icon: ClipboardX,
      color: "text-orange-600",
      background: "bg-orange-50",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <SectionTitle
        title="Accès rapides"
        description="Accéder aux principales fonctionnalités financières."
      />

      <div className="space-y-2">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href}
              href={action.href}
              className="
                group flex items-center gap-3
                rounded-xl border border-transparent
                p-3 transition-colors
                hover:border-slate-200 hover:bg-slate-50
              "
            >
              <div
                className={`
                  flex h-11 w-11 shrink-0 items-center
                  justify-center rounded-xl
                  ${action.background}
                  ${action.color}
                `}
              >
                <Icon size={20} strokeWidth={1.8} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#082354]">
                  {action.label}
                </p>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {action.description}
                </p>
              </div>

              <ChevronRight
                size={17}
                className="
                  shrink-0 text-slate-400
                  transition-transform
                  group-hover:translate-x-1
                "
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// =====================================================
// CHARGEMENT
// =====================================================

function DashboardSkeleton() {
  return (
    <div
      className="animate-pulse space-y-5"
      role="status"
      aria-label="Chargement des statistiques financières"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="mb-4 h-11 w-11 rounded-xl bg-slate-100" />

            <div className="h-3 w-28 rounded bg-slate-100" />

            <div className="mt-3 h-7 w-36 max-w-full rounded bg-slate-100" />

            <div className="mt-3 h-3 w-full rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-64 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="h-5 w-40 rounded bg-slate-100" />

            <div className="mt-3 h-3 w-52 max-w-full rounded bg-slate-100" />

            <div className="mt-6 h-36 rounded-xl bg-slate-50" />
          </div>
        ))}
      </div>
    </div>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function FinanceDashboardPage() {
  const [dashboard, setDashboard] =
    useState<WalletDashboard | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [lastUpdated, setLastUpdated] =
    useState<Date | null>(null);

  const requestRef =
    useRef<AbortController | null>(null);

  // ===================================================
  // CHARGEMENT DES DONNÉES
  // ===================================================

  const loadDashboard = useCallback(async () => {
    requestRef.current?.abort();

    const controller = new AbortController();

    requestRef.current = controller;

    try {
      setLoading(true);

      setError("");

      const result = await getWalletDashboard(
        controller.signal,
      );

      if (controller.signal.aborted) {
        return;
      }

      setDashboard(result);

      setLastUpdated(new Date());
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setError(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données financières.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // ===================================================
  // INITIALISATION
  // ===================================================

  useEffect(() => {
    void loadDashboard();

    return () => {
      requestRef.current?.abort();
    };
  }, [loadDashboard]);

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <div className="w-full min-w-0 space-y-6">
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
            <span>Finances</span>

            <ChevronRight size={13} />

            <span className="font-medium text-[#005BC4]">
              Vue d&apos;ensemble
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#082354] sm:text-[28px]">
            Tableau de bord financier
          </h1>

          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Suivez et gérez les activités financières de DAYKARA.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadDashboard()}
          className="
            flex shrink-0 items-center justify-center
            gap-2 rounded-xl border border-slate-200
            bg-white px-4 py-2.5 text-sm font-medium
            text-slate-600 transition-colors
            hover:bg-slate-50
            disabled:cursor-not-allowed
            disabled:opacity-60
          "
        >
          <RefreshCw
            size={17}
            className={loading ? "animate-spin" : ""}
          />

          Actualiser
        </button>
      </div>

      {/* DERNIÈRE ACTUALISATION */}

      {lastUpdated && (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Clock size={14} />

          Dernière actualisation :{" "}
          {lastUpdated.toLocaleString("fr-FR", {
            timeZone: "Africa/Bamako",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      )}

      {/* ERREUR */}

      {error && (
        <div
          role="alert"
          className="
            flex flex-col gap-4 rounded-2xl
            border border-red-100 bg-red-50 p-4
            sm:flex-row sm:items-center
          "
        >
          <AlertCircle
            size={22}
            className="shrink-0 text-red-600"
          />

          <div className="flex-1">
            <p className="text-sm font-semibold text-red-700">
              Impossible d&apos;actualiser les données
            </p>

            <p className="mt-1 text-xs leading-relaxed text-red-600">
              {error}
            </p>

            {dashboard && (
              <p className="mt-1 text-xs text-red-600">
                Les dernières données récupérées restent affichées.
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDashboard()}
            className="
              rounded-lg border border-red-200
              bg-white px-3 py-2 text-xs
              font-semibold text-red-600
              hover:bg-red-100
              disabled:opacity-50
            "
          >
            Réessayer
          </button>
        </div>
      )}

      {/* CHARGEMENT INITIAL */}

      {loading && !dashboard && (
        <DashboardSkeleton />
      )}

      {/* ACTUALISATION */}

      {loading && dashboard && (
        <div
          role="status"
          className="flex items-center gap-2 text-xs text-[#005BC4]"
        >
          <LoaderCircle size={15} className="animate-spin" />

          Actualisation des statistiques...
        </div>
      )}

      {/* DONNÉES FINANCIÈRES */}

      {dashboard && (
        <>
          {/* CARTES PRINCIPALES */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Solde total"
              value={formatWalletAmount(
                dashboard.totalBalance,
              )}
              description="Total détenu dans les portefeuilles"
              icon={Wallet}
              color="text-[#005BC4]"
              background="bg-blue-50"
            />

            <StatCard
              label="Commissions encaissées"
              value={formatWalletAmount(
                dashboard.totalCommissions,
              )}
              description="Commissions effectivement débitées"
              icon={TrendingUp}
              color="text-emerald-600"
              background="bg-emerald-50"
            />

            <StatCard
              label="Solde disponible"
              value={formatWalletAmount(
                dashboard.totalAvailableBalance,
              )}
              description="Fonds non réservés des prestataires"
              icon={Banknote}
              color="text-cyan-600"
              background="bg-cyan-50"
            />

            <StatCard
              label="Solde réservé"
              value={formatWalletAmount(
                dashboard.totalReservedBalance,
              )}
              description="Commissions des prestations en cours"
              icon={Lock}
              color="text-amber-600"
              background="bg-amber-50"
            />
          </div>

          <FinancialTrend trend={dashboard.financialTrend} />

          <AdminCreditsPanel refreshKey={lastUpdated?.getTime() ?? 0} />

          {/* GRAPHIQUES ET MOUVEMENTS */}

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <BalanceChart dashboard={dashboard} />

            <FinancialMovements dashboard={dashboard} />
          </div>

          {/* ACTIVITÉ */}

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <ProviderActivity dashboard={dashboard} />

            <FreeTrialActivity dashboard={dashboard} />
          </div>

          {/* PARAMÈTRES ET ACCÈS RAPIDES */}

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <FinancialSettings dashboard={dashboard} />

            <QuickActions />
          </div>

          {/* PIED DE PAGE */}

          <div className="border-t border-slate-200 py-3 text-center">
            <p className="text-xs text-slate-400">
              DAYKARA — Gestion financière des prestataires
            </p>
          </div>
        </>
      )}
    </div>
  );
}