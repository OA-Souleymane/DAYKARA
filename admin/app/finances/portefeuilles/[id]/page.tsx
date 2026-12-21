"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Banknote,
  Lock,
  PlusCircle,
  MinusCircle,
  RefreshCw,
  ShieldCheck,
  Eye,
  EyeOff,
  Gift,
  BriefcaseBusiness,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  LoaderCircle,
  ArrowLeftRight,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  X,
  type LucideIcon,
} from "lucide-react";

// =====================================================
// CONFIGURATION API
// =====================================================

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const PAGE_SIZE = 10;

// =====================================================
// TYPES
// =====================================================

type OperationType = "credit" | "debit";

type HistoryTab = "transactions" | "recharges";

type VerificationStatus =
  | "APPROVED"
  | "PENDING"
  | "REJECTED";

type TransactionType =
  | "RECHARGE"
  | "COMMISSION"
  | "ADMIN_CREDIT"
  | "ADMIN_DEBIT"
  | "REFUND";

type RechargeStatus =
  | "PENDING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED";

type WalletDetails = {
  providerId: string;
  walletId: string | null;

  provider: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    jobTitle: string;
    city: string;
    verificationStatus: VerificationStatus;
    missionsDone: number;
  };

  currency: string;

  balance: number;
  reservedBalance: number;
  availableBalance: number;

  minimumWalletBalance: number;
  missingMinimumAmount: number;

  commissionRate: number;

  isVisible: boolean;

  freeTrial: {
    used: boolean;
    available: boolean;
    usedAt: string | null;
    maximumCommission: number;
  };

  activeWork: {
    missionId: string | null;
    contactRequestId: string | null;
    startedAt?: string;
    createdAt?: string;
  } | null;

  createdAt: string | null;
  updatedAt: string | null;
};

type WalletTransaction = {
  id: string;
  type: TransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;

  admin?: {
    id: string;
    fullName: string;
  } | null;

  mission?: {
    id: string;
    title: string;
  } | null;

  contactRequest?: {
    id: string;
    title: string;
  } | null;
};

type WalletRecharge = {
  id: string;
  amount: number;
  currency: string;
  operator: string;
  reference: string;
  status: RechargeStatus;
  paidAt: string | null;
  createdAt: string;
};

type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type PaginatedResponse<T> = {
  data: T[];
  meta: PaginationMeta;
};

type OperationPayload = {
  amount: number;
  reason: string;
  requestId: string;
};

type OperationResponse = {
  message: string;
  alreadyProcessed: boolean;
  transaction: WalletTransaction;

  wallet: {
    id: string;
    balance: number;
    reservedBalance: number;
    availableBalance: number;
    currency: string;
  };
};

// =====================================================
// REQUÊTES API
// =====================================================

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Votre session a expiré. Veuillez vous reconnecter.",
    );
  }

  const headers = new Headers(options.headers);

  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(
    `${API_URL}${path}`,
    {
      ...options,
      headers,
      cache: "no-store",
    },
  );

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const message = result?.message;

    throw new Error(
      Array.isArray(message)
        ? message.join(" — ")
        : typeof message === "string"
          ? message
          : `Erreur API (${response.status})`,
    );
  }

  if (result === null) {
    throw new Error("Réponse API invalide.");
  }

  return result as T;
}

// =====================================================
// FORMATAGE
// =====================================================

function formatAmount(amount: number): string {
  return `${new Intl.NumberFormat("fr-FR").format(
    amount,
  )} FCFA`;
}

function formatDate(
  value?: string | null,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("fr-FR", {
    timeZone: "Africa/Bamako",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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
// IDENTIFIANT UNIQUE D'OPÉRATION
// =====================================================

function createRequestId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(
    new Uint8Array(16),
  );

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

// =====================================================
// CARTE DE SOLDE
// =====================================================

function BalanceCard({
  label,
  amount,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  amount: number;
  icon: LucideIcon;
  color: string;
  background: string;
}) {
  return (
    <div
      className={`
        min-w-0 rounded-xl p-4
        ${background}
      `}
    >
      <div className={`flex items-center gap-2 ${color}`}>
        <Icon size={18} strokeWidth={1.8} />

        <span className="text-xs font-medium">
          {label}
        </span>
      </div>

      <p
        className={`
          mt-2 break-words text-lg font-bold
          sm:text-xl ${color}
        `}
      >
        {formatAmount(amount)}
      </p>
    </div>
  );
}

// =====================================================
// STATUT DE VÉRIFICATION
// =====================================================

function VerificationBadge({
  status,
}: {
  status: VerificationStatus;
}) {
  const configuration = {
    APPROVED: {
      label: "Prestataire vérifié",
      icon: ShieldCheck,
      style: "bg-emerald-50 text-emerald-700",
    },
    PENDING: {
      label: "En attente de validation",
      icon: Clock,
      style: "bg-amber-50 text-amber-700",
    },
    REJECTED: {
      label: "Prestataire refusé",
      icon: XCircle,
      style: "bg-red-50 text-red-700",
    },
  }[status];

  const Icon = configuration.icon;

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        rounded-full px-2.5 py-1
        text-[11px] font-medium
        ${configuration.style}
      `}
    >
      <Icon size={13} />

      {configuration.label}
    </span>
  );
}

// =====================================================
// IDENTITÉ ET PORTEFEUILLE
// =====================================================

function WalletOverview({
  details,
  onOperation,
}: {
  details: WalletDetails;
  onOperation: (type: OperationType) => void;
}) {
  const provider = details.provider;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">

      {/* Identité */}

      <div className="flex flex-wrap items-center gap-4">
        <div
          className="
            flex h-16 w-16 shrink-0
            items-center justify-center
            rounded-2xl bg-blue-50
            text-xl font-bold text-[#005BC4]
          "
        >
          {getInitials(provider.fullName)}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold text-[#082354]">
            {provider.fullName}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {provider.jobTitle} · {provider.city}
          </p>

          <div className="mt-2">
            <VerificationBadge
              status={provider.verificationStatus}
            />
          </div>
        </div>
      </div>

      {/* Coordonnées */}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-400">
            Adresse e-mail
          </p>

          <p className="mt-1 break-all text-sm font-medium text-slate-700">
            {provider.email}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-400">
            Téléphone
          </p>

          <p className="mt-1 text-sm font-medium text-slate-700">
            {provider.phone || "Non renseigné"}
          </p>
        </div>
      </div>

      {/* Solde total */}

      <div className="mt-5 rounded-2xl bg-[#082354] p-5 text-white">
        <div className="flex items-center gap-2 text-blue-100">
          <Wallet size={19} />

          <span className="text-sm">
            Solde du compte DAYKARA
          </span>
        </div>

        <p className="mt-3 break-words text-3xl font-bold sm:text-4xl">
          {formatAmount(details.balance)}
        </p>

        <p className="mt-2 text-xs text-blue-200">
          Devise : XOF — Franc CFA
        </p>
      </div>

      {/* Soldes disponible et réservé */}

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <BalanceCard
          label="Solde disponible"
          amount={details.availableBalance}
          icon={Banknote}
          color="text-emerald-700"
          background="bg-emerald-50"
        />

        <BalanceCard
          label="Solde réservé"
          amount={details.reservedBalance}
          icon={Lock}
          color="text-amber-700"
          background="bg-amber-50"
        />
      </div>

      {/* Portefeuille non initialisé */}

      {!details.walletId && (
        <div className="mt-4 rounded-xl bg-blue-50 p-3 text-xs text-blue-700">
          Ce portefeuille n&apos;est pas encore initialisé.
          Il sera créé lors du premier crédit.
        </div>
      )}

      {/* Actions financières */}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOperation("credit")}
          className="
            flex items-center justify-center
            gap-2 rounded-xl bg-[#005BC4]
            px-4 py-3 text-sm font-semibold
            text-white transition-colors
            hover:bg-blue-700
          "
        >
          <PlusCircle size={18} />

          Créditer
        </button>

        <button
          type="button"
          disabled={details.availableBalance <= 0}
          onClick={() => onOperation("debit")}
          className="
            flex items-center justify-center
            gap-2 rounded-xl border border-red-200
            bg-red-50 px-4 py-3 text-sm
            font-semibold text-red-600
            transition-colors hover:bg-red-100
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
        >
          <MinusCircle size={18} />

          Débiter
        </button>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-400">
        Toute opération financière est enregistrée avec
        son motif et l&apos;identité de l&apos;administrateur.
      </p>
    </section>
  );
}

// =====================================================
// INFORMATIONS FINANCIÈRES
// =====================================================

function FinancialInformation({
  details,
}: {
  details: WalletDetails;
}) {
  const VisibilityIcon = details.isVisible
    ? Eye
    : EyeOff;

  return (
    <div className="space-y-4">

      {/* Visibilité */}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div
            className={`
              flex h-11 w-11 items-center
              justify-center rounded-xl
              ${
                details.isVisible
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-slate-100 text-slate-500"
              }
            `}
          >
            <VisibilityIcon size={22} />
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Visibilité dans la recherche
            </p>

            <p
              className={`
                mt-1 text-sm font-bold
                ${
                  details.isVisible
                    ? "text-emerald-600"
                    : "text-slate-600"
                }
              `}
            >
              {details.isVisible
                ? "Prestataire visible"
                : "Prestataire masqué"}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-slate-500">
              Solde minimum
            </span>

            <strong className="text-[#082354]">
              {formatAmount(
                details.minimumWalletBalance,
              )}
            </strong>
          </div>

          <div className="flex justify-between gap-3 text-sm">
            <span className="text-slate-500">
              Commission DAYKARA
            </span>

            <strong className="text-[#005BC4]">
              {details.commissionRate} %
            </strong>
          </div>
        </div>

        {details.missingMinimumAmount > 0 && (
          <div className="mt-4 rounded-xl bg-amber-50 p-3">
            <p className="text-xs font-semibold text-amber-700">
              Solde minimum non atteint
            </p>

            <p className="mt-1 text-sm text-amber-700">
              Montant manquant :{" "}
              {formatAmount(
                details.missingMinimumAmount,
              )}
            </p>
          </div>
        )}
      </section>

      {/* Essai gratuit */}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Gift size={22} />
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Essai gratuit
            </p>

            <p className="mt-1 text-sm font-bold text-[#082354]">
              {details.freeTrial.used
                ? "Déjà utilisé"
                : details.freeTrial.available
                  ? "Disponible"
                  : "Indisponible"}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-slate-500">
              Commission maximale
            </span>

            <strong className="text-[#082354]">
              {formatAmount(
                details.freeTrial.maximumCommission,
              )}
            </strong>
          </div>

          {details.freeTrial.used && (
            <div className="flex justify-between gap-3 text-xs">
              <span className="text-slate-500">
                Date d&apos;utilisation
              </span>

              <strong className="text-slate-700">
                {formatDate(details.freeTrial.usedAt)}
              </strong>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          L&apos;essai gratuit est utilisable une seule fois
          et uniquement sur les prestations respectant
          le plafond de commission.
        </p>
      </section>

      {/* Prestation en cours */}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#005BC4]">
            <BriefcaseBusiness size={22} />
          </div>

          <div>
            <p className="text-xs text-slate-500">
              Activité du prestataire
            </p>

            <p className="mt-1 text-sm font-bold text-[#082354]">
              {details.activeWork
                ? "Prestation en cours"
                : "Aucune prestation en cours"}
            </p>
          </div>
        </div>

        {details.activeWork && (
          <div className="mt-4 space-y-3 rounded-xl bg-blue-50 p-3">
            <div>
              <p className="text-xs text-blue-600">
                Type de prestation
              </p>

              <p className="mt-1 text-sm font-semibold text-[#005BC4]">
                {details.activeWork.missionId
                  ? "Mission publique"
                  : "Demande directe"}
              </p>
            </div>

            <div>
              <p className="text-xs text-blue-600">
                Référence
              </p>

              <p className="mt-1 break-all text-xs text-slate-600">
                {details.activeWork.missionId ||
                  details.activeWork.contactRequestId}
              </p>
            </div>

            <div>
              <p className="text-xs text-blue-600">
                Date de début
              </p>

              <p className="mt-1 text-xs font-medium text-slate-700">
                {formatDate(
                  details.activeWork.startedAt ||
                  details.activeWork.createdAt,
                )}
              </p>
            </div>

            <div className="border-t border-blue-100 pt-3">
              <p className="text-xs text-blue-600">
                Commission réservée
              </p>

              <p className="mt-1 text-lg font-bold text-[#005BC4]">
                {formatAmount(details.reservedBalance)}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-between gap-3 text-sm">
          <span className="text-slate-500">
            Prestations réalisées
          </span>

          <strong className="text-[#082354]">
            {details.provider.missionsDone}
          </strong>
        </div>
      </section>
    </div>
  );
}

// =====================================================
// CONFIGURATION DES TRANSACTIONS
// =====================================================

const transactionLabels: Record<
  TransactionType,
  string
> = {
  RECHARGE: "Rechargement Mobile Money",
  COMMISSION: "Commission DAYKARA",
  ADMIN_CREDIT: "Crédit administratif",
  ADMIN_DEBIT: "Débit administratif",
  REFUND: "Remboursement",
};

// =====================================================
// HISTORIQUE DES TRANSACTIONS
// =====================================================

function TransactionList({
  transactions,
}: {
  transactions: WalletTransaction[];
}) {
  if (transactions.length === 0) {
    return (
      <EmptyHistory
        icon={ArrowLeftRight}
        message="Aucune transaction enregistrée."
      />
    );
  }

  return (
    <div className="divide-y divide-slate-100">
      {transactions.map((transaction) => {
        const credit = transaction.amount >= 0;

        const Icon = credit
          ? ArrowDownLeft
          : ArrowUpRight;

        return (
          <div
            key={transaction.id}
            className="px-4 py-4 sm:px-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`
                  flex h-10 w-10 shrink-0
                  items-center justify-center
                  rounded-xl
                  ${
                    credit
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-red-50 text-red-600"
                  }
                `}
              >
                <Icon size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#082354]">
                  {transactionLabels[transaction.type] ||
                    transaction.type}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {formatDate(transaction.createdAt)}
                </p>
              </div>

              <p
                className={`
                  shrink-0 text-right text-sm
                  font-bold
                  ${
                    credit
                      ? "text-emerald-600"
                      : "text-red-600"
                  }
                `}
              >
                {credit ? "+" : "−"}{" "}
                {formatAmount(
                  Math.abs(transaction.amount),
                )}
              </p>
            </div>

            <div className="mt-3 rounded-xl bg-slate-50 p-3">
              {transaction.description && (
                <div className="mb-3">
                  <p className="text-[11px] text-slate-400">
                    Motif
                  </p>

                  <p className="mt-1 break-words text-xs text-slate-600">
                    {transaction.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] text-slate-400">
                    Solde avant
                  </p>

                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    {formatAmount(
                      transaction.balanceBefore,
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] text-slate-400">
                    Solde après
                  </p>

                  <p className="mt-1 text-xs font-semibold text-[#082354]">
                    {formatAmount(
                      transaction.balanceAfter,
                    )}
                  </p>
                </div>
              </div>

              {transaction.admin && (
                <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-500">
                  Administrateur :{" "}
                  <strong>
                    {transaction.admin.fullName}
                  </strong>
                </p>
              )}

              {(transaction.mission ||
                transaction.contactRequest) && (
                <p className="mt-2 text-xs text-slate-500">
                  Prestation :{" "}
                  <strong>
                    {transaction.mission?.title ||
                      transaction.contactRequest?.title}
                  </strong>
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =====================================================
// HISTORIQUE DES RECHARGEMENTS
// =====================================================

function RechargeList({
  recharges,
}: {
  recharges: WalletRecharge[];
}) {
  if (recharges.length === 0) {
    return (
      <EmptyHistory
        icon={Smartphone}
        message="Aucun rechargement Mobile Money enregistré."
      />
    );
  }

  const configurations = {
    PENDING: {
      label: "En attente",
      style: "bg-amber-50 text-amber-700",
    },
    SUCCEEDED: {
      label: "Confirmé",
      style: "bg-emerald-50 text-emerald-700",
    },
    FAILED: {
      label: "Échoué",
      style: "bg-red-50 text-red-700",
    },
    CANCELLED: {
      label: "Annulé",
      style: "bg-slate-100 text-slate-600",
    },
  };

  return (
    <div className="divide-y divide-slate-100">
      {recharges.map((recharge) => {
        const configuration =
          configurations[recharge.status];

        return (
          <div
            key={recharge.id}
            className="p-4 sm:p-5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#005BC4]">
                <Smartphone size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#082354]">
                  {recharge.operator}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {formatDate(recharge.createdAt)}
                </p>
              </div>

              <p className="text-sm font-bold text-[#082354]">
                {formatAmount(recharge.amount)}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`
                  rounded-full px-2.5 py-1
                  text-[11px] font-medium
                  ${configuration.style}
                `}
              >
                {configuration.label}
              </span>

              {recharge.paidAt && (
                <span className="text-xs text-slate-400">
                  Confirmé le{" "}
                  {formatDate(recharge.paidAt)}
                </span>
              )}
            </div>

            <p className="mt-3 break-all text-[11px] text-slate-400">
              Référence : {recharge.reference}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// =====================================================
// HISTORIQUE VIDE
// =====================================================

function EmptyHistory({
  icon: Icon,
  message,
}: {
  icon: LucideIcon;
  message: string;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-14 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon size={26} strokeWidth={1.5} />
      </div>

      <p className="text-sm text-slate-500">
        {message}
      </p>
    </div>
  );
}

// =====================================================
// PAGINATION
// =====================================================

function HistoryPagination({
  meta,
  loading,
  onChange,
}: {
  meta: PaginationMeta;
  loading: boolean;
  onChange: (page: number) => void;
}) {
  if (meta.total === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">
      <p className="text-xs text-slate-500">
        {meta.total} opération(s)
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Page précédente"
          disabled={loading || !meta.hasPreviousPage}
          onClick={() => onChange(meta.page - 1)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft size={17} />
        </button>

        <span className="text-xs font-medium text-slate-600">
          {meta.page} / {meta.totalPages}
        </span>

        <button
          type="button"
          aria-label="Page suivante"
          disabled={loading || !meta.hasNextPage}
          onClick={() => onChange(meta.page + 1)}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

// =====================================================
// BOÎTE DE DIALOGUE FINANCIÈRE
// =====================================================

function OperationDialog({
  type,
  details,
  onClose,
  onSuccess,
}: {
  type: OperationType;
  details: WalletDetails;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const credit = type === "credit";

  const [amount, setAmount] = useState("");

  const [reason, setReason] = useState("");

  const [error, setError] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const [payload, setPayload] =
    useState<OperationPayload | null>(null);

  const [attempted, setAttempted] = useState(false);

  const submittingRef = useRef(false);

  const dialogRef = useRef<HTMLDialogElement>(null);

  const numericAmount = Number(amount);

  const maximumAmount = credit
    ? 2147483647 - details.balance
    : details.availableBalance;

  const validAmount =
    /^\d+$/.test(amount) &&
    Number.isSafeInteger(numericAmount) &&
    numericAmount > 0 &&
    numericAmount <= maximumAmount;

  const validReason =
    reason.trim().length >= 5 &&
    reason.trim().length <= 1000;

  const balanceAfter = validAmount
    ? details.balance +
      (credit ? numericAmount : -numericAmount)
    : details.balance;

  const availableAfter =
    balanceAfter - details.reservedBalance;

  // ===================================================
  // OUVERTURE DU DIALOGUE
  // ===================================================

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  // ===================================================
  // FERMETURE
  // ===================================================

  function closeDialog() {
    if (submittingRef.current) {
      return;
    }

    if (attempted) {
      return;
    }

    onClose();
  }

  // ===================================================
  // VALIDATION AVANT CONFIRMATION
  // ===================================================

  function prepareOperation() {
    setError("");

    if (!validAmount) {
      setError(
        `Saisissez un montant entier compris entre 1 et ${formatAmount(
          maximumAmount,
        )}.`,
      );

      return;
    }

    if (!validReason) {
      setError(
        "Le motif doit contenir entre 5 et 1 000 caractères.",
      );

      return;
    }

    setPayload({
      amount: numericAmount,
      reason: reason.trim(),
      requestId: createRequestId(),
    });
  }

  // ===================================================
  // CONFIRMATION DE L'OPÉRATION
  // ===================================================

  async function confirmOperation() {
    if (!payload || submittingRef.current) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);
    setAttempted(true);
    setError("");

    try {
      const result =
        await apiRequest<OperationResponse>(
          `/admin/wallets/${encodeURIComponent(
            details.providerId,
          )}/${type}`,
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );

      onSuccess(
        result.message ||
          "Opération effectuée avec succès.",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de confirmer l'opération.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="wallet-operation-title"
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh] w-[calc(100%-2rem)]
        max-w-[480px] overflow-y-auto
        rounded-2xl border border-slate-200
        bg-white p-0 shadow-2xl
        backdrop:bg-slate-950/50
      "
    >
      <div className="p-5 sm:p-6">

        {/* En-tête */}

        <div className="flex items-start gap-3">
          <div
            className={`
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl
              ${
                credit
                  ? "bg-blue-50 text-[#005BC4]"
                  : "bg-red-50 text-red-600"
              }
            `}
          >
            {credit ? (
              <PlusCircle size={25} />
            ) : (
              <MinusCircle size={25} />
            )}
          </div>

          <div className="flex-1">
            <h2
              id="wallet-operation-title"
              className="text-lg font-bold text-[#082354]"
            >
              {credit
                ? "Créditer le portefeuille"
                : "Débiter le portefeuille"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {details.provider.fullName}
            </p>
          </div>

          {!attempted && (
            <button
              type="button"
              aria-label="Fermer"
              disabled={submitting}
              onClick={closeDialog}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Solde disponible */}

        <div className="mt-5 rounded-xl bg-slate-50 p-4">
          <p className="text-xs text-slate-500">
            Solde disponible actuel
          </p>

          <p className="mt-1 text-xl font-bold text-[#082354]">
            {formatAmount(details.availableBalance)}
          </p>
        </div>

        {/* Formulaire */}

        {!payload && (
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              prepareOperation();
            }}
          >
            <div>
              <label
                htmlFor="operation-amount"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Montant en FCFA
              </label>

              <div className="relative">
                <input
                  id="operation-amount"
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  autoFocus
                  required
                  maxLength={10}
                  onChange={(event) => {
                    setAmount(
                      event.target.value.replace(
                        /[^\d]/g,
                        "",
                      ),
                    );

                    setError("");
                  }}
                  placeholder="Ex. 5000"
                  className="
                    h-12 w-full rounded-xl
                    border border-slate-200
                    pl-4 pr-20 text-lg
                    font-semibold text-[#082354]
                    outline-none focus:border-blue-400
                  "
                />

                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                  FCFA
                </span>
              </div>

              {!credit && (
                <p className="mt-2 text-xs text-slate-400">
                  Maximum autorisé :{" "}
                  {formatAmount(maximumAmount)}
                </p>
              )}
            </div>

            {/* Montants rapides */}

            <div className="flex flex-wrap gap-2">
              {[1000, 2000, 5000, 10000].map(
                (value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={value > maximumAmount}
                    onClick={() => {
                      setAmount(String(value));
                      setError("");
                    }}
                    className={`
                      rounded-lg border px-3 py-2
                      text-xs font-medium
                      disabled:opacity-40
                      ${
                        numericAmount === value
                          ? "border-blue-200 bg-blue-50 text-[#005BC4]"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }
                    `}
                  >
                    {value.toLocaleString("fr-FR")} F
                  </button>
                ),
              )}
            </div>

            {/* Motif */}

            <div>
              <label
                htmlFor="operation-reason"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Motif de l&apos;opération *
              </label>

              <textarea
                id="operation-reason"
                value={reason}
                required
                minLength={5}
                maxLength={1000}
                rows={4}
                onChange={(event) => {
                  setReason(event.target.value);
                  setError("");
                }}
                placeholder={
                  credit
                    ? "Ex. Recharge manuelle du prestataire..."
                    : "Ex. Correction du solde du prestataire..."
                }
                className="
                  w-full resize-y rounded-xl
                  border border-slate-200 p-3
                  text-sm text-slate-700
                  outline-none focus:border-blue-400
                "
              />

              <p className="mt-1 text-right text-[11px] text-slate-400">
                {reason.length} / 1000
              </p>
            </div>

            {/* Aperçu du nouveau solde */}

            {validAmount && (
              <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-blue-700">
                    Nouveau solde total
                  </span>

                  <strong className="text-[#005BC4]">
                    {formatAmount(balanceAfter)}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-blue-700">
                    Nouveau solde disponible
                  </span>

                  <strong className="text-[#005BC4]">
                    {formatAmount(availableAfter)}
                  </strong>
                </div>

                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-blue-700">
                    Solde réservé inchangé
                  </span>

                  <strong className="text-[#005BC4]">
                    {formatAmount(
                      details.reservedBalance,
                    )}
                  </strong>
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-xs text-red-600"
              >
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={closeDialog}
                className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={!validAmount || !validReason}
                className={`
                  rounded-xl px-4 py-3
                  text-sm font-semibold text-white
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                  ${
                    credit
                      ? "bg-[#005BC4] hover:bg-blue-700"
                      : "bg-red-600 hover:bg-red-700"
                  }
                `}
              >
                Continuer
              </button>
            </div>
          </form>
        )}

        {/* Confirmation définitive */}

        {payload && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertCircle size={19} />

                <p className="text-sm font-semibold">
                  Confirmation de l&apos;opération
                </p>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-amber-700">
                Vérifiez les informations avant de
                confirmer cette opération financière.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="flex justify-between gap-3 text-sm">
                <span className="text-slate-500">
                  Opération
                </span>

                <strong>
                  {credit ? "Crédit" : "Débit"}
                </strong>
              </div>

              <div className="flex justify-between gap-3 text-sm">
                <span className="text-slate-500">
                  Montant
                </span>

                <strong
                  className={
                    credit
                      ? "text-emerald-600"
                      : "text-red-600"
                  }
                >
                  {credit ? "+" : "−"}{" "}
                  {formatAmount(payload.amount)}
                </strong>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-400">
                  Motif
                </p>

                <p className="mt-1 break-words text-sm text-slate-700">
                  {payload.reason}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-[11px] text-slate-400">
                  Référence unique
                </p>

                <p className="mt-1 break-all text-[11px] text-slate-500">
                  {payload.requestId}
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-xs text-red-600"
              >
                <p className="font-semibold">
                  {error}
                </p>

                <p className="mt-2 leading-relaxed">
                  Si le résultat de l&apos;opération est
                  incertain, réessayez avec la même
                  référence pour éviter un double
                  traitement.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              {!attempted && (
                <button
                  type="button"
                  onClick={() => {
                    setPayload(null);
                    setError("");
                  }}
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Modifier
                </button>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void confirmOperation()}
                className={`
                  flex flex-1 items-center
                  justify-center gap-2 rounded-xl
                  px-4 py-3 text-sm font-semibold
                  text-white disabled:opacity-50
                  ${
                    credit
                      ? "bg-[#005BC4] hover:bg-blue-700"
                      : "bg-red-600 hover:bg-red-700"
                  }
                `}
              >
                {submitting ? (
                  <>
                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />

                    Traitement...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />

                    {attempted
                      ? "Réessayer"
                      : "Confirmer"}
                  </>
                )}
              </button>
            </div>

            {attempted && !submitting && error && (
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Fermer et vérifier l&apos;historique
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function WalletDetailsPage() {
  const params = useParams<{ id: string }>();

  const providerId = params.id;

  const [details, setDetails] =
    useState<WalletDetails | null>(null);

  const [transactions, setTransactions] =
    useState<WalletTransaction[]>([]);

  const [recharges, setRecharges] =
    useState<WalletRecharge[]>([]);

  const [meta, setMeta] =
    useState<PaginationMeta | null>(null);

  const [tab, setTab] =
    useState<HistoryTab>("transactions");

  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);

  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [historyError, setHistoryError] =
    useState("");

  const [success, setSuccess] = useState("");

  const [operation, setOperation] =
    useState<OperationType | null>(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const basePath = `/admin/wallets/${encodeURIComponent(
    providerId,
  )}`;

  // ===================================================
  // CHARGEMENT DU PORTEFEUILLE
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadDetails() {
      try {
        setLoading(true);
        setError("");

        const result =
          await apiRequest<WalletDetails>(
            basePath,
            {
              signal: controller.signal,
            },
          );

        if (!controller.signal.aborted) {
          setDetails(result);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(
            error instanceof Error
              ? error.message
              : "Impossible de charger le portefeuille.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadDetails();

    return () => {
      controller.abort();
    };
  }, [basePath, refreshKey]);

  // ===================================================
  // CHARGEMENT DE L'HISTORIQUE
  // ===================================================

  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      try {
        setHistoryLoading(true);
        setHistoryError("");

        const path =
          `${basePath}/${tab}` +
          `?page=${page}&limit=${PAGE_SIZE}`;

        if (tab === "transactions") {
          const result = await apiRequest<
            PaginatedResponse<WalletTransaction>
          >(path, {
            signal: controller.signal,
          });

          if (!controller.signal.aborted) {
            setTransactions(result.data);
            setMeta(result.meta);
          }
        } else {
          const result = await apiRequest<
            PaginatedResponse<WalletRecharge>
          >(path, {
            signal: controller.signal,
          });

          if (!controller.signal.aborted) {
            setRecharges(result.data);
            setMeta(result.meta);
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistoryError(
            error instanceof Error
              ? error.message
              : "Impossible de charger l'historique.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setHistoryLoading(false);
        }
      }
    }

    void loadHistory();

    return () => {
      controller.abort();
    };
  }, [basePath, tab, page, refreshKey]);

  // ===================================================
  // ACTUALISATION
  // ===================================================

  const refresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  // ===================================================
  // CHANGEMENT D'ONGLET
  // ===================================================

  function changeTab(value: HistoryTab) {
    if (value === tab) {
      return;
    }

    setMeta(null);
    setPage(1);
    setHistoryLoading(true);
    setTab(value);
  }

  // ===================================================
  // OPÉRATION RÉUSSIE
  // ===================================================

  function handleOperationSuccess(message: string) {
    setOperation(null);
    setSuccess(message);
    setPage(1);
    setTab("transactions");
    setLoading(true);

    refresh();
  }

  // ===================================================
  // OUVERTURE DU DIALOGUE
  // ===================================================

  function openOperation(type: OperationType) {
    if (
      loading ||
      error ||
      !details ||
      details.providerId !== providerId
    ) {
      return;
    }

    setSuccess("");
    setOperation(type);
  }

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/finances/portefeuilles"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#005BC4] hover:underline"
          >
            <ArrowLeft size={16} />

            Retour aux portefeuilles
          </Link>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#082354] sm:text-[28px]">
            Gestion du portefeuille
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Consultez et gérez le compte du prestataire.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || historyLoading || !!operation}
          onClick={refresh}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={
              loading || historyLoading
                ? "animate-spin"
                : ""
            }
          />

          Actualiser
        </button>
      </div>

      {/* SUCCÈS */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4"
        >
          <CheckCircle2
            size={21}
            className="shrink-0 text-emerald-600"
          />

          <p className="flex-1 text-sm font-medium text-emerald-700">
            {success}
          </p>

          <button
            type="button"
            aria-label="Fermer le message"
            onClick={() => setSuccess("")}
            className="text-emerald-600"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* ERREUR */}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-red-50 p-4"
        >
          <AlertCircle
            size={21}
            className="text-red-600"
          />

          <p className="flex-1 text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={refresh}
            className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-red-600"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* CHARGEMENT */}

      {loading && (
        <div
          role="status"
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white"
        >
          <LoaderCircle
            size={30}
            className="animate-spin text-[#005BC4]"
          />

          <p className="text-sm text-slate-500">
            Chargement du portefeuille...
          </p>
        </div>
      )}

      {/* CONTENU PRINCIPAL */}

      {!loading &&
        !error &&
        details &&
        details.providerId === providerId && (
          <>
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
              <div className="min-w-0 space-y-5">

                {/* PORTEFEUILLE */}

                <WalletOverview
                  details={details}
                  onOperation={openOperation}
                />

                {/* HISTORIQUE */}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="p-5">
                    <h2 className="text-base font-bold text-[#082354]">
                      Historique financier
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Toutes les opérations du compte.
                    </p>
                  </div>

                  {/* Onglets */}

                  <div className="flex gap-2 border-b border-slate-100 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        changeTab("transactions")
                      }
                      className={`
                        flex items-center gap-2
                        border-b-2 px-2 py-3
                        text-xs font-semibold
                        ${
                          tab === "transactions"
                            ? "border-[#005BC4] text-[#005BC4]"
                            : "border-transparent text-slate-500"
                        }
                      `}
                    >
                      <ArrowLeftRight size={16} />

                      Transactions
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        changeTab("recharges")
                      }
                      className={`
                        flex items-center gap-2
                        border-b-2 px-2 py-3
                        text-xs font-semibold
                        ${
                          tab === "recharges"
                            ? "border-[#005BC4] text-[#005BC4]"
                            : "border-transparent text-slate-500"
                        }
                      `}
                    >
                      <Smartphone size={16} />

                      Rechargements
                    </button>
                  </div>

                  {/* Chargement historique */}

                  {historyLoading && (
                    <div
                      role="status"
                      className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"
                    >
                      <LoaderCircle
                        size={20}
                        className="animate-spin text-[#005BC4]"
                      />

                      Chargement...
                    </div>
                  )}

                  {/* Erreur historique */}

                  {!historyLoading && historyError && (
                    <div
                      role="alert"
                      className="m-4 rounded-xl bg-red-50 p-4"
                    >
                      <p className="text-xs text-red-600">
                        {historyError}
                      </p>

                      <button
                        type="button"
                        onClick={refresh}
                        className="mt-2 text-xs font-semibold text-red-700 underline"
                      >
                        Réessayer
                      </button>
                    </div>
                  )}

                  {/* Transactions */}

                  {!historyLoading &&
                    !historyError &&
                    tab === "transactions" && (
                      <TransactionList
                        transactions={transactions}
                      />
                    )}

                  {/* Rechargements */}

                  {!historyLoading &&
                    !historyError &&
                    tab === "recharges" && (
                      <RechargeList
                        recharges={recharges}
                      />
                    )}

                  {/* Pagination */}

                  {!historyLoading &&
                    !historyError &&
                    meta && (
                      <HistoryPagination
                        meta={meta}
                        loading={historyLoading}
                        onChange={setPage}
                      />
                    )}
                </section>
              </div>

              {/* INFORMATIONS COMPLÉMENTAIRES */}

              <FinancialInformation
                details={details}
              />
            </div>

            {/* DATE DE MODIFICATION */}

            <p className="text-center text-xs text-slate-400">
              Dernière modification du portefeuille :{" "}
              {formatDate(details.updatedAt)}
            </p>
          </>
        )}

      {/* DIALOGUE D'OPÉRATION */}

      {operation && details && (
        <OperationDialog
          type={operation}
          details={details}
          onClose={() => {
            setOperation(null);
            refresh();
          }}
          onSuccess={handleOperationSuccess}
        />
      )}
    </div>
  );
}