import { API_URL } from "./api.config";

/*
 * ============================================================
 * TYPES
 * ============================================================
 */

export type WalletTransactionType =
  | "RECHARGE"
  | "COMMISSION"
  | "ADMIN_CREDIT"
  | "ADMIN_DEBIT"
  | "REFUND";

export type WalletRechargeStatus =
  | "TEST_CONFIRMED"
  | "PENDING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED";

export type ProviderVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

/*
 * ============================================================
 * TABLEAU DE BORD FINANCIER
 * ============================================================
 */

export interface FinancialSettings {
  commissionRate: number;
  minimumWalletBalance: number;
  freeTrialMaxCommission: number;
}

export interface AdminCreditBeneficiary {
  providerId: string;
  fullName: string;
  jobTitle: string;
  totalCredited: number;
  creditsCount: number;
  lastCreditAt: string;
}

export interface AdminCreditBeneficiaries extends PaginatedResponse<AdminCreditBeneficiary> {
  currency: string;
  summary: {
    totalCredited: number;
    operationsCount: number;
    beneficiariesCount: number;
  };
}

export interface FinancialDay {
  day: string;
  recharges: number;
  commissions: number;
  adminCredits: number;
  adminDebits: number;
  refunds: number;
  operations: number;
}

export interface WalletDashboard {
  financialTrend?: { today: string; timezone: string; days: FinancialDay[] };
  currency: string;

  walletsCount: number;
  providersCount: number;

  totalBalance: number;
  totalReservedBalance: number;
  totalAvailableBalance: number;

  totalCommissions: number;
  totalRecharges: number;

  totalAdminCredits: number;
  totalAdminDebits: number;

  pendingRecharges: number;

  freeTrialsUsed: number;
  freeTrialsRemaining: number;

  activeWorks: number;

  settings: FinancialSettings;
}

/*
 * ============================================================
 * PORTEFEUILLES
 * ============================================================
 */

export interface ProviderWallet {
  providerId: string;
  walletId: string | null;

  fullName: string;
  email: string;
  phone: string | null;

  jobTitle: string;
  category: string;
  city: string;

  verificationStatus: ProviderVerificationStatus;

  currency: string;

  balance: number;
  reservedBalance: number;
  availableBalance: number;

  minimumWalletBalance: number;

  isVisible: boolean;
  hasActiveWork: boolean;

  freeTrialUsed: boolean;
  freeTrialUsedAt: string | null;

  updatedAt: string | null;
}

export interface ProviderActiveWork {
  providerId: string;
  missionId: string | null;
  contactRequestId: string | null;
  createdAt: string;
}

export interface ProviderWalletDetails {
  providerId: string;
  walletId: string | null;

  provider: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    jobTitle: string;
    city: string;
    verificationStatus: ProviderVerificationStatus;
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

  activeWork: ProviderActiveWork | null;

  createdAt: string | null;
  updatedAt: string | null;
}

/*
 * ============================================================
 * TRANSACTIONS
 * ============================================================
 */

export interface WalletTransaction {
  id: string;
  walletId: string;

  type: WalletTransactionType;

  amount: number;

  balanceBefore: number;
  balanceAfter: number;

  idempotencyKey: string;

  description: string | null;

  missionId: string | null;
  contactRequestId: string | null;
  rechargeId: string | null;
  adminId: string | null;

  currency?: string;

  direction?: "CREDIT" | "DEBIT";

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

  createdAt: string;
}

/*
 * ============================================================
 * RECHARGEMENTS
 * ============================================================
 */

export interface WalletRecharge {
  id: string;
  walletId: string;

  amount: number;
  currency: string;

  operator: string;
  paymentProvider: string;

  externalReference: string | null;
  reference: string;

  status: WalletRechargeStatus;

  paidAt: string | null;

  createdAt: string;
  updatedAt: string;
}

/*
 * ============================================================
 * AJUSTEMENTS ADMINISTRATIFS
 * ============================================================
 */

export interface AdjustWalletPayload {
  amount: number;
  reason: string;
  requestId: string;
}

export interface AdjustWalletResponse {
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
}

/*
 * ============================================================
 * ERREURS API
 * ============================================================
 */

export class WalletApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);

    this.name = "WalletApiError";
    this.status = status;
  }
}

/*
 * ============================================================
 * AUTHENTIFICATION
 * ============================================================
 */

function getAccessToken(): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Cette opération doit être exécutée côté client.",
    );
  }

  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new WalletApiError(
      "Votre session a expiré. Veuillez vous reconnecter.",
      401,
    );
  }

  return token;
}

/*
 * ============================================================
 * CLIENT HTTP
 * ============================================================
 */

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  headers.set(
    "Authorization",
    `Bearer ${token}`,
  );

  if (options.body) {
    headers.set(
      "Content-Type",
      "application/json",
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${API_URL}${endpoint}`,
      {
        ...options,
        headers,
        cache: "no-store",
      },
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "AbortError"
    ) {
      throw error;
    }

    throw new WalletApiError(
      "Impossible de communiquer avec le serveur DAYKARA.",
      0,
    );
  }

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    let message = "Une erreur est survenue.";

    if (Array.isArray(data?.message)) {
      message = data.message.join(" ");
    } else if (
      typeof data?.message === "string"
    ) {
      message = data.message;
    }

    if (response.status === 401) {
      message =
        "Votre session a expiré. Veuillez vous reconnecter.";
    }

    if (response.status === 403) {
      message =
        "Vous ne disposez pas des autorisations nécessaires.";
    }

    throw new WalletApiError(
      message,
      response.status,
    );
  }

  if (data === null) {
    throw new WalletApiError(
      "Réponse invalide du serveur DAYKARA.",
      response.status,
    );
  }

  return data as T;
}

/*
 * ============================================================
 * PARAMÈTRES DE PAGINATION
 * ============================================================
 */

function buildQuery(
  page = 1,
  limit = 20,
  q?: string,
): string {
  const params = new URLSearchParams();

  params.set("page", String(page));

  params.set("limit", String(limit));

  if (q?.trim()) {
    params.set("q", q.trim());
  }

  return params.toString();
}

/*
 * ============================================================
 * TABLEAU DE BORD FINANCIER
 * ============================================================
 */

export async function getAdminCreditBeneficiaries(
  page = 1,
  limit = 10,
  signal?: AbortSignal,
): Promise<AdminCreditBeneficiaries> {
  return apiRequest<AdminCreditBeneficiaries>(
    `/admin/wallets/admin-credit-beneficiaries?${buildQuery(page, limit)}`,
    { signal },
  );
}

export async function getWalletDashboard(
  signal?: AbortSignal,
): Promise<WalletDashboard> {
  return apiRequest<WalletDashboard>(
    "/admin/wallets/dashboard",
    { signal },
  );
}

/*
 * ============================================================
 * LISTE DES PORTEFEUILLES
 * ============================================================
 */

export async function getAdminWallets(
  page = 1,
  limit = 20,
  q?: string,
  signal?: AbortSignal,
): Promise<PaginatedResponse<ProviderWallet>> {
  const query = buildQuery(
    page,
    limit,
    q,
  );

  return apiRequest<
    PaginatedResponse<ProviderWallet>
  >(
    `/admin/wallets?${query}`,
    { signal },
  );
}

/*
 * ============================================================
 * DÉTAIL D'UN PORTEFEUILLE
 * ============================================================
 */

export async function getAdminWalletById(
  providerId: string,
  signal?: AbortSignal,
): Promise<ProviderWalletDetails> {
  return apiRequest<ProviderWalletDetails>(
    `/admin/wallets/${encodeURIComponent(providerId)}`,
    { signal },
  );
}

/*
 * ============================================================
 * HISTORIQUE DES TRANSACTIONS
 * ============================================================
 */

export async function getWalletTransactions(
  providerId: string,
  page = 1,
  limit = 20,
  signal?: AbortSignal,
): Promise<PaginatedResponse<WalletTransaction>> {
  const query = buildQuery(page, limit);

  return apiRequest<
    PaginatedResponse<WalletTransaction>
  >(
    `/admin/wallets/${encodeURIComponent(providerId)}/transactions?${query}`,
    { signal },
  );
}

/*
 * ============================================================
 * HISTORIQUE DES RECHARGEMENTS
 * ============================================================
 */

export async function getWalletRecharges(
  providerId: string,
  page = 1,
  limit = 20,
  signal?: AbortSignal,
): Promise<PaginatedResponse<WalletRecharge>> {
  const query = buildQuery(page, limit);

  return apiRequest<
    PaginatedResponse<WalletRecharge>
  >(
    `/admin/wallets/${encodeURIComponent(providerId)}/recharges?${query}`,
    { signal },
  );
}

/*
 * ============================================================
 * VALIDATION DES AJUSTEMENTS
 * ============================================================
 */

function validateAdjustment(
  payload: AdjustWalletPayload,
): AdjustWalletPayload {
  if (
    !Number.isSafeInteger(payload.amount) ||
    payload.amount <= 0 ||
    payload.amount > 2147483647
  ) {
    throw new Error(
      "Veuillez saisir un montant entier positif valide.",
    );
  }

  const reason = payload.reason.trim();

  if (
    reason.length < 5 ||
    reason.length > 1000
  ) {
    throw new Error(
      "Le motif doit contenir entre 5 et 1000 caractères.",
    );
  }

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      payload.requestId,
    )
  ) {
    throw new Error(
      "Identifiant de transaction invalide.",
    );
  }

  return {
    ...payload,
    reason,
  };
}

/*
 * ============================================================
 * CRÉDITER UN PORTEFEUILLE
 * ============================================================
 */

export async function creditWallet(
  providerId: string,
  payload: AdjustWalletPayload,
): Promise<AdjustWalletResponse> {
  const data = validateAdjustment(payload);

  return apiRequest<AdjustWalletResponse>(
    `/admin/wallets/${encodeURIComponent(providerId)}/credit`,
    {
      method: "POST",
      body: JSON.stringify(data),
    },
  );
}

/*
 * ============================================================
 * DÉBITER UN PORTEFEUILLE
 * ============================================================
 */

export async function debitWallet(
  providerId: string,
  payload: AdjustWalletPayload,
): Promise<AdjustWalletResponse> {
  const data = validateAdjustment(payload);

  return apiRequest<AdjustWalletResponse>(
    `/admin/wallets/${encodeURIComponent(providerId)}/debit`,
    {
      method: "POST",
      body: JSON.stringify(data),
    },
  );
}

/*
 * ============================================================
 * IDENTIFIANT UNIQUE D'UNE OPÉRATION
 * ============================================================
 */

export function createWalletRequestId(): string {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error(
      "La génération sécurisée des identifiants est indisponible.",
    );
  }

  if (globalThis.crypto.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);

  globalThis.crypto.getRandomValues(bytes);

  // UUID version 4
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes)
    .map((byte) =>
      byte.toString(16).padStart(2, "0"),
    )
    .join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/*
 * ============================================================
 * LIBELLÉS DES TRANSACTIONS
 * ============================================================
 */

export const WALLET_TRANSACTION_LABELS:
  Record<WalletTransactionType, string> = {
    RECHARGE: "Rechargement",
    COMMISSION: "Commission DAYKARA",
    ADMIN_CREDIT: "Crédit administratif",
    ADMIN_DEBIT: "Débit administratif",
    REFUND: "Remboursement",
  };

export const WALLET_TRANSACTION_STYLES:
  Record<WalletTransactionType, string> = {
    RECHARGE:
      "bg-emerald-50 text-emerald-700",

    COMMISSION:
      "bg-blue-50 text-blue-700",

    ADMIN_CREDIT:
      "bg-green-50 text-green-700",

    ADMIN_DEBIT:
      "bg-red-50 text-red-700",

    REFUND:
      "bg-violet-50 text-violet-700",
  };

/*
 * ============================================================
 * LIBELLÉS DES RECHARGEMENTS
 * ============================================================
 */

export const WALLET_RECHARGE_LABELS:
  Record<WalletRechargeStatus, string> = {
    PENDING: "En attente",
    TEST_CONFIRMED: "Test confirmé (sans crédit)",
    SUCCEEDED: "Réussi",
    FAILED: "Échoué",
    CANCELLED: "Annulé",
  };

export const WALLET_RECHARGE_STYLES:
  Record<WalletRechargeStatus, string> = {
    PENDING:
      "bg-amber-50 text-amber-700",

    TEST_CONFIRMED: "bg-blue-50 text-blue-700",
    SUCCEEDED:
      "bg-emerald-50 text-emerald-700",

    FAILED:
      "bg-red-50 text-red-700",

    CANCELLED:
      "bg-slate-100 text-slate-600",
  };

/*
 * ============================================================
 * FORMATAGE DES MONTANTS
 * ============================================================
 */

export function formatWalletAmount(
  amount: number,
  showCurrency = true,
): string {
  const formatted = new Intl.NumberFormat(
    "fr-FR",
    {
      maximumFractionDigits: 0,
    },
  ).format(amount);

  return showCurrency
    ? `${formatted} FCFA`
    : formatted;
}

export function formatSignedWalletAmount(
  amount: number,
): string {
  if (amount > 0) {
    return `+${formatWalletAmount(amount)}`;
  }

  if (amount < 0) {
    return `−${formatWalletAmount(
      Math.abs(amount),
    )}`;
  }

  return formatWalletAmount(0);
}

/*
 * ============================================================
 * FORMATAGE DES DATES
 * ============================================================
 */

export function formatWalletDate(
  date?: string | null,
  includeTime = true,
): string {
  if (!date) {
    return "—";
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "fr-FR",
    {
      timeZone: "Africa/Bamako",

      day: "2-digit",
      month: "short",
      year: "numeric",

      ...(includeTime
        ? {
            hour: "2-digit",
            minute: "2-digit",
          }
        : {}),
    },
  ).format(parsed);
}