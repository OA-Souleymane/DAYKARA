import { API_URL } from "./api.config";
import { AdminProvidersApiError, type ProviderVerificationStatus } from "./admin-providers.service";

export type ProviderAccountProfile = {
  id: string;
  jobTitle: string;
  category: string;
  city: string;
  district: string | null;
  experience: number | null;
  priceFrom: number | null;
  isVerified: boolean;
  verificationStatus: ProviderVerificationStatus;
  missionsDone: number;
  rating: number;
  createdAt: string;
};

export type AdminProviderAccount = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "PROVIDER";
  isEmailVerified: boolean;
  createdAt: string;
  providerProfile: ProviderAccountProfile | null;
};

export type ProviderAccountStatus = ProviderVerificationStatus | "INCOMPLETE";

export function getProviderAccountStatus(account: AdminProviderAccount): ProviderAccountStatus {
  const profile = account.providerProfile;
  if (!profile || ![profile.jobTitle, profile.category, profile.city]
    .every(value => typeof value === "string" && value.trim().length >= 2)) {
    return "INCOMPLETE";
  }
  return profile.verificationStatus === "APPROVED" || profile.verificationStatus === "REJECTED"
    ? profile.verificationStatus : "PENDING";
}

export async function getAdminProviderAccounts(signal?: AbortSignal): Promise<AdminProviderAccount[]> {
  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  if (!token) throw new AdminProvidersApiError("Votre session a expiré.", 401);
  const response = await fetch(API_URL.replace(/\/+$/, "") + "/admin/providers/accounts", {
    method: "GET", headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    cache: "no-store", signal,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    throw new AdminProvidersApiError(message || "Impossible de charger les comptes prestataires.", response.status);
  }
  if (!Array.isArray(body) || body.some(row => !row || typeof row.id !== "string" ||
    row.role !== "PROVIDER" || !("providerProfile" in row))) {
    throw new AdminProvidersApiError("Réponse des comptes prestataires invalide.", 500);
  }
  return body as AdminProviderAccount[];
}
