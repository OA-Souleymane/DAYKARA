import { API_URL } from "../config/api.config";
import { getToken } from "./auth.storage";

export type WalletTransactionType = "RECHARGE" | "COMMISSION" | "ADMIN_CREDIT" | "ADMIN_DEBIT" | "REFUND";
export type WalletRechargeStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "TEST_CONFIRMED";
export type ProviderVerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type WalletFreeTrial = {
  enabled: boolean; available: boolean; temporarilyUnavailable: boolean;
  used: boolean; usedAt: string | null; maximumCommission: number;
};
export type WalletActiveWork = {
  missionId: string | null; contactRequestId: string | null; startedAt: string;
};
export type ProviderWallet = {
  id: string; providerId: string; providerName: string; currency: string;
  balance: number; reservedBalance: number; availableBalance: number;
  minimumWalletBalance: number; hasMinimumBalance: boolean; missingMinimumAmount: number;
  commissionRate: number; verificationStatus: ProviderVerificationStatus; isApproved: boolean;
  freeTrial: WalletFreeTrial; hasActiveWork: boolean; activeWork: WalletActiveWork | null;
  canAcceptRegularMission: boolean; canAcceptFreeTrialMission: boolean;
  createdAt: string; updatedAt: string;
};
export type WalletTransaction = {
  id: string; type: WalletTransactionType; direction: "CREDIT" | "DEBIT";
  amount: number; balanceBefore: number; balanceAfter: number; description: string | null;
  missionId: string | null; contactRequestId: string | null; rechargeId: string | null;
  currency: string; createdAt: string;
};
export type WalletRecharge = {
  id: string; amount: number; currency: string; operator: string; reference: string;
  status: WalletRechargeStatus; paidAt: string | null; createdAt: string; updatedAt: string;
};
export type WalletPagination = {
  total: number; page: number; limit: number; totalPages: number;
  hasNextPage: boolean; hasPreviousPage: boolean;
};
export type WalletTransactionsResponse = { data: WalletTransaction[]; meta: WalletPagination };
export type WalletRechargesResponse = { data: WalletRecharge[]; meta: WalletPagination };
export type WalletEligibility = {
  serviceAmount: number; commissionRate: number; commissionRateBps: number;
  nominalCommission: number; commissionAmount: number; clientTotalAmount: number;
  freeTrialAvailable: boolean; freeTrialEligible: boolean; usesFreeTrial: boolean;
  freeTrialMaxCommission: number; minimumWalletBalance: number; currency: string;
  wallet: { balance: number; reservedBalance: number; availableBalance: number;
    minimumWalletBalance: number; requiredBalance: number; missingAmount: number;
    hasSufficientBalance: boolean; balanceAfterCompletion: number | null };
  isApproved: boolean; hasActiveWork: boolean; canAccept: boolean; message: string;
};

export class WalletApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message); this.name = "WalletApiError";
  }
}

async function apiRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = await getToken();
  if (!token) throw new WalletApiError("Veuillez vous reconnecter.", 401);
  const response = await fetch(`${API_URL.replace(/\/+$/, "")}${path}`, {
    method: "GET", headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(result?.message) ? result.message.join("\n")
      : typeof result?.message === "string" ? result.message
      : response.status === 401 ? "Votre session a expire. Veuillez vous reconnecter."
      : response.status === 403 ? "Acces au portefeuille non autorise."
      : "Impossible de recuperer les informations du portefeuille.";
    throw new WalletApiError(message, response.status);
  }
  if (!result || typeof result !== "object") throw new WalletApiError("Reponse API invalide.", response.status);
  return result as T;
}

export function getMyWallet(signal?: AbortSignal): Promise<ProviderWallet> {
  return apiRequest("/wallet/me", signal);
}
function pagination(page: number, limit: number): string {
  if (!Number.isInteger(page) || page < 1 || page > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Pagination invalide.");
  }
  return `page=${page}&limit=${limit}`;
}
export async function getMyWalletTransactions(page = 1, limit = 20, signal?: AbortSignal): Promise<WalletTransactionsResponse> {
  const response = await apiRequest<WalletTransactionsResponse>(`/wallet/me/transactions?${pagination(page, limit)}`, signal);
  if (!Array.isArray(response.data) || !response.meta ||
      !Number.isInteger(response.meta.total) || !Number.isInteger(response.meta.totalPages) ||
      !Number.isInteger(response.meta.page) || !Number.isInteger(response.meta.limit) ||
      typeof response.meta.hasNextPage !== "boolean" || typeof response.meta.hasPreviousPage !== "boolean") {
    throw new WalletApiError("Format API invalide : transactions.", 502);
  }
  return response;
}
export async function getMyWalletRecharges(page = 1, limit = 20, signal?: AbortSignal): Promise<WalletRechargesResponse> {
  const response = await apiRequest<WalletRechargesResponse>(`/wallet/me/recharges?${pagination(page, limit)}`, signal);
  if (!Array.isArray(response.data) || !response.meta ||
      !Number.isInteger(response.meta.total) || !Number.isInteger(response.meta.totalPages) ||
      !Number.isInteger(response.meta.page) || !Number.isInteger(response.meta.limit) ||
      typeof response.meta.hasNextPage !== "boolean" || typeof response.meta.hasPreviousPage !== "boolean") {
    throw new WalletApiError("Format API invalide : recharges.", 502);
  }
  return response;
}
export function checkWalletEligibility(serviceAmount: number, signal?: AbortSignal): Promise<WalletEligibility> {
  if (!Number.isSafeInteger(serviceAmount) || serviceAmount <= 0 || serviceAmount > 2147483647) {
    throw new Error("Montant de prestation invalide.");
  }
  return apiRequest(`/wallet/me/eligibility?serviceAmount=${serviceAmount}`, signal);
}
export function formatWalletAmount(amount: number, showCurrency = true): string {
  const value = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount);
  return showCurrency ? `${value} FCFA` : value;
}
export function getWalletTransactionLabel(type: WalletTransactionType): string {
  const labels: Record<WalletTransactionType, string> = {
    RECHARGE: "Rechargement", COMMISSION: "Commission DAYKARA", ADMIN_CREDIT: "Crédit administratif",
    ADMIN_DEBIT: "Débit administratif", REFUND: "Remboursement",
  };
  return labels[type] ?? type;
}
export function getWalletRechargeStatusLabel(status: WalletRechargeStatus): string {
  const labels: Record<WalletRechargeStatus, string> = {
    TEST_CONFIRMED: "Test confirmé (sans crédit)", PENDING: "En attente", SUCCEEDED: "Réussi", FAILED: "Échoué", CANCELLED: "Annulé",
  };
  return labels[status] ?? status;
}
export function formatWalletTransactionAmount(transaction: WalletTransaction): string {
  return `${transaction.direction === "DEBIT" ? "−" : "+"}${formatWalletAmount(Math.abs(transaction.amount))}`;
}
export function formatWalletDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR", { timeZone: "Africa/Bamako", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export const walletService = { getMyWallet, getMyWalletTransactions, getMyWalletRecharges, checkWalletEligibility, formatWalletAmount, getWalletTransactionLabel, getWalletRechargeStatusLabel, formatWalletTransactionAmount, formatWalletDate };
export default walletService;
