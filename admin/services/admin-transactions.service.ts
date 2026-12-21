import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type TransactionType =
  | "RECHARGE"
  | "COMMISSION"
  | "ADMIN_CREDIT"
  | "ADMIN_DEBIT"
  | "REFUND";

export type GlobalTransaction = {
  id: string;

  type: TransactionType;

  amount: number;

  currency: string;

  direction: "CREDIT" | "DEBIT";

  balanceBefore: number;

  balanceAfter: number;

  description: string | null;

  reference: string;

  createdAt: string;

  walletId: string;

  provider: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    jobTitle: string;
    city: string;
  };

  admin: {
    id: string;
    fullName: string;
  } | null;

  mission: {
    id: string;
    title: string;
  } | null;

  contactRequest: {
    id: string;
    title: string;
  } | null;

  recharge: {
    id: string;
    reference: string;
    operator: string;
    status: string;
  } | null;
};

// =====================================================
// FILTRES
// =====================================================

export type TransactionsFilters = {
  page?: number;

  limit?: number;

  q?: string;

  type?: TransactionType | "";

  dateFrom?: string;

  dateTo?: string;
};

// =====================================================
// RÉPONSE API
// =====================================================

export type TransactionsResponse = {
  currency: string;

  summary: {
    totalTransactions: number;

    totalCommissions: number;

    totalRecharges: number;

    totalAdminCredits: number;

    totalAdminDebits: number;

    totalRefunds: number;
  };

  data: GlobalTransaction[];

  meta: {
    total: number;

    page: number;

    limit: number;

    totalPages: number;

    hasNextPage: boolean;

    hasPreviousPage: boolean;
  };
};

// =====================================================
// LIBELLÉS
// =====================================================

export const TRANSACTION_LABELS: Record<
  TransactionType,
  string
> = {
  RECHARGE: "Rechargement",

  COMMISSION: "Commission DAYKARA",

  ADMIN_CREDIT: "Crédit administratif",

  ADMIN_DEBIT: "Débit administratif",

  REFUND: "Remboursement",
};

// =====================================================
// FORMATAGE DES MONTANTS
// =====================================================

export function formatTransactionAmount(
  amount: number,
): string {
  return `${new Intl.NumberFormat(
    "fr-FR",
    {
      maximumFractionDigits: 0,
    },
  ).format(amount)} FCFA`;
}

// =====================================================
// FORMATAGE DES DATES
// =====================================================

export function formatTransactionDate(
  value: string | null,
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

// =====================================================
// HISTORIQUE GLOBAL DES TRANSACTIONS
// =====================================================

export async function getGlobalTransactions(
  filters: TransactionsFilters = {},
  signal?: AbortSignal,
): Promise<TransactionsResponse> {
  const token =
    localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Votre session a expiré. Veuillez vous reconnecter.",
    );
  }

  const params = new URLSearchParams();

  params.set(
    "page",
    String(filters.page ?? 1),
  );

  params.set(
    "limit",
    String(filters.limit ?? 20),
  );

  if (filters.q?.trim()) {
    params.set(
      "q",
      filters.q.trim(),
    );
  }

  if (filters.type) {
    params.set(
      "type",
      filters.type,
    );
  }

  if (filters.dateFrom) {
    params.set(
      "dateFrom",
      filters.dateFrom,
    );
  }

  if (filters.dateTo) {
    params.set(
      "dateTo",
      filters.dateTo,
    );
  }

  const response = await fetch(
    `${API_URL}/admin/wallets/transactions?${params.toString()}`,
    {
      method: "GET",

      headers: {
        Authorization: `Bearer ${token}`,

        Accept: "application/json",
      },

      cache: "no-store",

      signal,
    },
  );

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new Error(
      Array.isArray(result?.message)

        ? result.message.join(" — ")

        : typeof result?.message === "string"

          ? result.message

          : "Impossible de récupérer les transactions.",
    );
  }

  if (!result) {
    throw new Error(
      "Réponse API invalide.",
    );
  }

  return result as TransactionsResponse;
}

// =====================================================
// EXPORT DU SERVICE
// =====================================================

export const adminTransactionsService = {
  getGlobalTransactions,

  formatTransactionAmount,

  formatTransactionDate,
};

export default adminTransactionsService;