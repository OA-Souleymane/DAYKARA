"use client";

import {
  Suspense,
  useEffect,
  useState,
  useRef,
} from "react";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  TrendingUp,
  Smartphone,
  PlusCircle,
  MinusCircle,
  RefreshCw,
  Search,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  LoaderCircle,
  FilterX,
  Eye,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  getGlobalTransactions,
  formatTransactionAmount,
  formatTransactionDate,
  TRANSACTION_LABELS,
  type TransactionType,
  type GlobalTransaction,
  type TransactionsFilters,
  type TransactionsResponse,
} from "./../../../services/admin-transactions.service";

// =====================================================
// CONSTANTES
// =====================================================

const INITIAL_FILTERS: TransactionsFilters = {
  page: 1,
  limit: 20,
  q: "",
  type: undefined,
  dateFrom: "",
  dateTo: "",
};

const TRANSACTION_TYPES: TransactionType[] = [
  "COMMISSION",
  "RECHARGE",
  "ADMIN_CREDIT",
  "ADMIN_DEBIT",
  "REFUND",
];

// =====================================================
// CARTE STATISTIQUE
// =====================================================

function StatCard({
  label,
  amount,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  amount?: number;
  icon: LucideIcon;
  color: string;
  background: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">

      <div className="flex items-center gap-3">

        <div
          className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl
            ${background} ${color}
          `}
        >
          <Icon size={21} strokeWidth={1.8} />
        </div>

        <div className="min-w-0">

          <p className="text-xs text-slate-500">
            {label}
          </p>

          <p className="mt-1 break-words text-lg font-bold text-[#082354]">
            {amount === undefined
              ? "—"
              : formatTransactionAmount(amount)}
          </p>

        </div>

      </div>

    </div>
  );
}

// =====================================================
// BADGE DE TRANSACTION
// =====================================================

function TransactionBadge({
  type,
}: {
  type: TransactionType;
}) {
  const styles: Record<
    TransactionType,
    string
  > = {
    COMMISSION: "bg-blue-50 text-blue-700",

    RECHARGE: "bg-emerald-50 text-emerald-700",

    ADMIN_CREDIT: "bg-cyan-50 text-cyan-700",

    ADMIN_DEBIT: "bg-red-50 text-red-700",

    REFUND: "bg-violet-50 text-violet-700",
  };

  return (
    <span
      className={`
        inline-flex rounded-full
        px-2.5 py-1 text-[11px]
        font-medium
        ${styles[type] || "bg-slate-100 text-slate-600"}
      `}
    >
      {TRANSACTION_LABELS[type] || type}
    </span>
  );
}

// =====================================================
// MONTANT SIGNÉ
// =====================================================

function SignedAmount({
  amount,
}: {
  amount: number;
}) {
  return (
    <span
      className={`
        whitespace-nowrap text-sm font-bold

        ${
          amount >= 0
            ? "text-emerald-600"
            : "text-red-600"
        }
      `}
    >
      {amount >= 0 ? "+" : "−"}{" "}

      {formatTransactionAmount(
        Math.abs(amount),
      )}
    </span>
  );
}

// =====================================================
// DÉTAIL D'UNE TRANSACTION
// =====================================================

function TransactionDetails({
  transaction,
  onClose,
}: {
  transaction: GlobalTransaction;
  onClose: () => void;
}) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => {
      dialog?.close();
    };
  }, []);

  const fields = [
    {
      label: "Prestataire",
      value: transaction.provider.fullName,
    },

    {
      label: "Métier",
      value: transaction.provider.jobTitle,
    },

    {
      label: "Téléphone",
      value: transaction.provider.phone || "—",
    },

    {
      label: "Date de transaction",
      value: formatTransactionDate(
        transaction.createdAt,
      ),
    },

    {
      label: "Solde avant",
      value: formatTransactionAmount(
        transaction.balanceBefore,
      ),
    },

    {
      label: "Solde après",
      value: formatTransactionAmount(
        transaction.balanceAfter,
      ),
    },

    {
      label: "Administrateur",
      value: transaction.admin?.fullName || "—",
    },

    {
      label: "Prestation",
      value:
        transaction.mission?.title ||
        transaction.contactRequest?.title ||
        "—",
    },

    {
      label: "Opérateur",
      value: transaction.recharge?.operator || "—",
    },

    {
      label: "Référence de rechargement",
      value: transaction.recharge?.reference || "—",
    },

    {
      label: "Motif",
      value: transaction.description || "—",
    },

    {
      label: "Référence de transaction",
      value: transaction.reference,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="transaction-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh] w-[calc(100%-2rem)]
        max-w-[540px] overflow-y-auto
        rounded-2xl border border-slate-200
        bg-white p-0 shadow-2xl
        backdrop:bg-slate-950/50
      "
    >

      <div className="p-5 sm:p-6">

        <div className="flex items-center justify-between gap-3">

          <h2
            id="transaction-title"
            className="text-lg font-bold text-[#082354]"
          >
            Détail de la transaction
          </h2>

          <button
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
          >
            <X size={20} />
          </button>

        </div>

        <div className="mt-5 rounded-xl bg-slate-50 p-4">

          <TransactionBadge
            type={transaction.type}
          />

          <div className="mt-3">
            <SignedAmount
              amount={transaction.amount}
            />
          </div>

        </div>

        <div className="mt-4 divide-y divide-slate-100">

          {fields.map((field) => (
            <div
              key={field.label}
              className="grid grid-cols-2 gap-3 py-3"
            >

              <p className="text-xs text-slate-500">
                {field.label}
              </p>

              <p className="break-all text-right text-xs font-medium text-slate-700">
                {field.value}
              </p>

            </div>
          ))}

        </div>

        <Link
          href={`/finances/portefeuilles/${encodeURIComponent(
            transaction.provider.id,
          )}`}
          className="
            mt-5 flex items-center
            justify-center gap-2
            rounded-xl bg-[#005BC4]
            px-4 py-3 text-sm
            font-semibold text-white
            hover:bg-blue-700
          "
        >
          Consulter le portefeuille

          <ArrowUpRight size={16} />
        </Link>

      </div>

    </dialog>
  );
}

// =====================================================
// TABLEAU DES TRANSACTIONS
// =====================================================

function TransactionsTable({
  transactions,
  onDetails,
}: {
  transactions: GlobalTransaction[];

  onDetails: (
    transaction: GlobalTransaction,
  ) => void;
}) {
  return (
    <div className="hidden overflow-x-auto lg:block">

      <table className="w-full border-collapse text-left">

        <thead>

          <tr className="border-y border-slate-100 bg-slate-50">

            {[
              "Prestataire",
              "Opération",
              "Montant",
              "Solde avant",
              "Solde après",
              "Date",
              "Actions",
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="
                  whitespace-nowrap px-4 py-3
                  text-[11px] font-semibold
                  uppercase text-slate-500
                "
              >
                {label}
              </th>
            ))}

          </tr>

        </thead>

        <tbody>

          {transactions.map((transaction) => (

            <tr
              key={transaction.id}
              className="
                border-b border-slate-100
                last:border-b-0
                hover:bg-slate-50/70
              "
            >

              {/* Prestataire */}

              <td className="min-w-[180px] px-4 py-4">

                <Link
                  href={`/finances/portefeuilles/${encodeURIComponent(
                    transaction.provider.id,
                  )}`}
                  className="text-sm font-semibold text-[#082354] hover:text-[#005BC4]"
                >
                  {transaction.provider.fullName}
                </Link>

                <p className="mt-1 text-xs text-slate-400">
                  {transaction.provider.jobTitle}
                </p>

              </td>

              {/* Type */}

              <td className="px-4 py-4">

                <TransactionBadge
                  type={transaction.type}
                />

              </td>

              {/* Montant */}

              <td className="px-4 py-4">

                <SignedAmount
                  amount={transaction.amount}
                />

              </td>

              {/* Solde avant */}

              <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">

                {formatTransactionAmount(
                  transaction.balanceBefore,
                )}

              </td>

              {/* Solde après */}

              <td className="whitespace-nowrap px-4 py-4 text-xs font-semibold text-[#082354]">

                {formatTransactionAmount(
                  transaction.balanceAfter,
                )}

              </td>

              {/* Date */}

              <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-500">

                {formatTransactionDate(
                  transaction.createdAt,
                )}

              </td>

              {/* Actions */}

              <td className="px-4 py-4">

                <button
                  type="button"
                  onClick={() =>
                    onDetails(transaction)
                  }
                  className="
                    inline-flex items-center gap-1.5
                    rounded-lg bg-blue-50
                    px-3 py-2 text-xs
                    font-semibold text-[#005BC4]
                    hover:bg-blue-100
                  "
                >
                  <Eye size={15} />

                  Détails
                </button>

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

function TransactionMobileCard({
  transaction,
  onDetails,
}: {
  transaction: GlobalTransaction;

  onDetails: () => void;
}) {
  const credit = transaction.amount >= 0;

  const Icon = credit
    ? ArrowDownLeft
    : ArrowUpRight;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">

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
            {transaction.provider.fullName}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {transaction.provider.jobTitle}
          </p>

        </div>

      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">

        <TransactionBadge
          type={transaction.type}
        />

        <SignedAmount
          amount={transaction.amount}
        />

      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">

        <div className="rounded-lg bg-slate-50 p-3">

          <p className="text-[11px] text-slate-400">
            Solde avant
          </p>

          <p className="mt-1 text-xs font-semibold text-slate-700">

            {formatTransactionAmount(
              transaction.balanceBefore,
            )}

          </p>

        </div>

        <div className="rounded-lg bg-blue-50 p-3">

          <p className="text-[11px] text-blue-500">
            Solde après
          </p>

          <p className="mt-1 text-xs font-semibold text-[#005BC4]">

            {formatTransactionAmount(
              transaction.balanceAfter,
            )}

          </p>

        </div>

      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">

        <p className="text-[11px] text-slate-400">

          {formatTransactionDate(
            transaction.createdAt,
          )}

        </p>

        <button
          type="button"
          onClick={onDetails}
          className="flex items-center gap-1.5 text-xs font-semibold text-[#005BC4]"
        >
          Détails

          <ChevronRight size={15} />

        </button>

      </div>

    </div>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function TransactionsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Chargement des transactions…</div>}>
      <TransactionsContent />
    </Suspense>
  );
}

function TransactionsContent() {
  const searchParams = useSearchParams();
  const requestedType = TRANSACTION_TYPES.find(value => value === searchParams?.get("type"));
  const [result, setResult] =
    useState<TransactionsResponse | null>(null);

  const [filters, setFilters] =
    useState<TransactionsFilters>({
      ...INITIAL_FILTERS,
      type: requestedType,
    });

  const [search, setSearch] = useState("");

  useEffect(() => {
    setFilters(previous => previous.type === requestedType
      ? previous
      : { ...previous, type: requestedType, page: 1 });
  }, [requestedType]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [selectedTransaction, setSelectedTransaction] =
    useState<GlobalTransaction | null>(null);

  // ===================================================
  // RECHERCHE TEMPORISÉE
  // ===================================================

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const q = search.trim();

      setFilters((previous) => {
        if (previous.q === q) {
          return previous;
        }

        return {
          ...previous,
          q,
          page: 1,
        };
      });
    }, 400);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [search]);

  // ===================================================
  // CHARGEMENT
  // ===================================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadTransactions() {
      setLoading(true);
      setError("");

      if (
        filters.dateFrom &&
        filters.dateTo &&
        filters.dateFrom > filters.dateTo
      ) {
        setError(
          "La date de début doit précéder la date de fin.",
        );

        setResult(null);
        setLoading(false);

        return;
      }

      try {
        const response =
          await getGlobalTransactions(
            filters,
            controller.signal,
          );

        if (controller.signal.aborted) {
          return;
        }

        const lastPage = Math.max(
          1,
          response.meta.totalPages,
        );

        if (
          (filters.page ?? 1) > lastPage
        ) {
          setFilters((previous) => ({
            ...previous,
            page: lastPage,
          }));

          return;
        }

        setResult(response);
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult(null);

          setError(
            error instanceof Error
              ? error.message
              : "Une erreur est survenue.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadTransactions();

    return () => {
      controller.abort();
    };
  }, [filters, refreshKey]);

  // ===================================================
  // MODIFICATION DES FILTRES
  // ===================================================

  function updateFilters(
    values: Partial<TransactionsFilters>,
  ) {
    setFilters((previous) => ({
      ...previous,
      ...values,
      page: 1,
    }));
  }

  function resetFilters() {
    setSearch("");

    setFilters({
      ...INITIAL_FILTERS,
    });
  }

  function changePage(page: number) {
    if (
      loading ||
      !result ||
      page < 1 ||
      page > result.meta.totalPages
    ) {
      return;
    }

    setFilters((previous) => ({
      ...previous,
      page,
    }));
  }

  function refresh() {
    setRefreshKey(
      (previous) => previous + 1,
    );
  }

  const summary = result?.summary;

  const transactions = result?.data ?? [];

  const meta = result?.meta;

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">

            <Link
              href="/finances"
              className="hover:text-[#005BC4]"
            >
              Finances
            </Link>

            <ChevronRight size={13} />

            <span className="font-medium text-[#005BC4]">
              Transactions
            </span>

          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#082354] sm:text-[28px]">
            Historique des transactions
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Suivez toutes les opérations financières de DAYKARA.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="
            flex items-center justify-center
            gap-2 rounded-xl border
            border-slate-200 bg-white
            px-4 py-2.5 text-sm
            font-medium text-slate-600
            hover:bg-slate-50
            disabled:opacity-50
          "
        >

          <RefreshCw
            size={17}
            className={
              loading ? "animate-spin" : ""
            }
          />

          Actualiser

        </button>

      </div>

      {/* STATISTIQUES */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Commissions encaissées"
          amount={loading ? undefined : summary?.totalCommissions}
          icon={TrendingUp}
          color="text-blue-600"
          background="bg-blue-50"
        />

        <StatCard
          label="Rechargements"
          amount={loading ? undefined : summary?.totalRecharges}
          icon={Smartphone}
          color="text-emerald-600"
          background="bg-emerald-50"
        />

        <StatCard
          label="Crédits administratifs"
          amount={loading ? undefined : summary?.totalAdminCredits}
          icon={PlusCircle}
          color="text-cyan-600"
          background="bg-cyan-50"
        />

        <StatCard
          label="Débits administratifs"
          amount={loading ? undefined : summary?.totalAdminDebits}
          icon={MinusCircle}
          color="text-red-600"
          background="bg-red-50"
        />

      </div>

      <p className="text-xs text-slate-400">
        Les statistiques correspondent aux filtres sélectionnés.
      </p>

      {/* FILTRES */}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">

        <div className="mb-4 flex items-center justify-between gap-3">

          <h2 className="text-sm font-bold text-[#082354]">
            Filtres de recherche
          </h2>

          <button
            type="button"
            onClick={resetFilters}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#005BC4]"
          >

            <FilterX size={15} />

            Réinitialiser

          </button>

        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">

          {/* Recherche */}

          <div className="min-w-0">

            <label
              htmlFor="transaction-search"
              className="mb-2 block text-xs font-medium text-slate-600"
            >
              Rechercher
            </label>

            <div className="relative">

              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="transaction-search"
                type="search"
                value={search}
                maxLength={200}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Nom, motif, référence..."
                className="
                  h-11 w-full rounded-xl
                  border border-slate-200
                  bg-white pl-10 pr-3
                  text-sm outline-none
                  focus:border-blue-400
                "
              />

            </div>

          </div>

          {/* Type */}

          <div className="min-w-0">

            <label
              htmlFor="transaction-type"
              className="mb-2 block text-xs font-medium text-slate-600"
            >
              Type de transaction
            </label>

            <select
              id="transaction-type"
              value={filters.type || ""}
              onChange={(event) =>
                updateFilters({
                  type: event.target.value
                    ? event.target.value as TransactionType
                    : undefined,
                })
              }
              className="
                h-11 w-full rounded-xl
                border border-slate-200
                bg-white px-3 text-sm
                text-slate-600 outline-none
                focus:border-blue-400
              "
            >

              <option value="">
                Toutes les opérations
              </option>

              {TRANSACTION_TYPES.map((type) => (

                <option key={type} value={type}>

                  {TRANSACTION_LABELS[type]}

                </option>

              ))}

            </select>

          </div>

          {/* Date de début */}

          <div className="min-w-0">

            <label
              htmlFor="transaction-date-from"
              className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >

              <CalendarDays size={14} />

              Date de début

            </label>

            <input
              id="transaction-date-from"
              type="date"
              value={filters.dateFrom || ""}
              max={filters.dateTo || undefined}
              onChange={(event) =>
                updateFilters({
                  dateFrom: event.target.value,
                })
              }
              className="
                h-11 w-full min-w-0
                rounded-xl border
                border-slate-200 bg-white
                px-3 text-sm text-slate-600
                outline-none focus:border-blue-400
              "
            />

          </div>

          {/* Date de fin */}

          <div className="min-w-0">

            <label
              htmlFor="transaction-date-to"
              className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >

              <CalendarDays size={14} />

              Date de fin

            </label>

            <input
              id="transaction-date-to"
              type="date"
              value={filters.dateTo || ""}
              min={filters.dateFrom || undefined}
              onChange={(event) =>
                updateFilters({
                  dateTo: event.target.value,
                })
              }
              className="
                h-11 w-full min-w-0
                rounded-xl border
                border-slate-200 bg-white
                px-3 text-sm text-slate-600
                outline-none focus:border-blue-400
              "
            />

          </div>

        </div>

      </section>

      {/* HISTORIQUE */}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">

          <div>

            <h2 className="text-base font-bold text-[#082354]">
              Liste des transactions
            </h2>

            <p className="mt-1 text-xs text-slate-500">

              {loading
                ? "Chargement..."
                : `${meta?.total ?? 0} transaction(s)`}

            </p>

          </div>

          <select
            aria-label="Nombre de transactions par page"
            value={filters.limit}
            onChange={(event) =>
              updateFilters({
                limit: Number(event.target.value),
              })
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
          >

            {[10, 20, 50, 100].map((limit) => (

              <option key={limit} value={limit}>

                {limit} par page

              </option>

            ))}

          </select>

        </div>

        {/* Chargement */}

        {loading && (

          <div
            role="status"
            className="flex min-h-[240px] flex-col items-center justify-center gap-3"
          >

            <LoaderCircle
              size={30}
              className="animate-spin text-[#005BC4]"
            />

            <p className="text-sm text-slate-500">
              Chargement des transactions...
            </p>

          </div>

        )}

        {/* Erreur */}

        {!loading && error && (

          <div
            role="alert"
            className="m-4 flex flex-wrap items-center gap-3 rounded-xl bg-red-50 p-4"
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

        {/* Aucun résultat */}

        {!loading &&
          !error &&
          transactions.length === 0 && (

            <div className="flex flex-col items-center px-4 py-16 text-center">

              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">

                <ArrowLeftRight
                  size={28}
                  strokeWidth={1.5}
                />

              </div>

              <h3 className="text-base font-bold text-[#082354]">
                Aucune transaction trouvée
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Aucune opération ne correspond aux critères sélectionnés.
              </p>

              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-blue-50 px-4 py-2.5 text-xs font-semibold text-[#005BC4]"
              >
                Réinitialiser les filtres
              </button>

            </div>

          )}

        {/* Résultats */}

        {!loading &&
          !error &&
          transactions.length > 0 && (

            <>

              <TransactionsTable
                transactions={transactions}
                onDetails={setSelectedTransaction}
              />

              <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:hidden">

                {transactions.map((transaction) => (

                  <TransactionMobileCard
                    key={transaction.id}
                    transaction={transaction}
                    onDetails={() =>
                      setSelectedTransaction(
                        transaction,
                      )
                    }
                  />

                ))}

              </div>

            </>

          )}

        {/* PAGINATION */}

        {!loading &&
          !error &&
          meta &&
          meta.total > 0 && (

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-4">

              <p className="text-xs text-slate-500">

                Affichage de{" "}

                {(meta.page - 1) * meta.limit + 1}

                {" à "}

                {Math.min(
                  meta.page * meta.limit,
                  meta.total,
                )}

                {" sur "}

                {meta.total}

              </p>

              <div className="flex items-center gap-2">

                <button
                  type="button"
                  aria-label="Page précédente"
                  disabled={!meta.hasPreviousPage}
                  onClick={() =>
                    changePage(meta.page - 1)
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >

                  <ChevronLeft size={17} />

                </button>

                <span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-[#005BC4]">

                  {meta.page} / {meta.totalPages}

                </span>

                <button
                  type="button"
                  aria-label="Page suivante"
                  disabled={!meta.hasNextPage}
                  onClick={() =>
                    changePage(meta.page + 1)
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >

                  <ChevronRight size={17} />

                </button>

              </div>

            </div>

          )}

      </section>

      {/* BOÎTE DE DIALOGUE */}

      {selectedTransaction && (

        <TransactionDetails
          transaction={selectedTransaction}
          onClose={() =>
            setSelectedTransaction(null)
          }
        />

      )}

    </div>
  );
}