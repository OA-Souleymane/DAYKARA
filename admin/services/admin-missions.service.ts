import { apiRequest } from "./api";
import { API_URL } from "./api.config";

export type MissionStatus = "DRAFT" | "PUBLISHED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type MissionOrigin = "REGISTERED" | "GUEST";
export type AdminMission = {
  id: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  status: MissionStatus;
  budget: number | null;
  clientId: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  client: { id: string; fullName: string } | null;
  assignedProvider: { id: string; jobTitle: string; user: { id: string; fullName: string } } | null;
};
export type AdminMissionDetail = AdminMission & {
  description: string;
  completedAt: string | null;
  cancellationStatus: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
};
export type AdminMissionsResponse = {
  data: AdminMission[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  counts: Record<MissionStatus, number>;
};
export type AdminMissionsFilters = {
  page?: number;
  limit?: number;
  status?: MissionStatus;
  origin?: MissionOrigin;
  q?: string;
};

export async function getAdminMissions(filters: AdminMissionsFilters = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.status) params.set("status", filters.status);
  if (filters.origin) params.set("origin", filters.origin);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  const query = params.toString();
  const result = await apiRequest<AdminMissionsResponse>(`/admin/missions${query ? "?" + query : ""}`, {
    authenticated: true, cache: "no-store", signal,
  });
  if (!result || !Array.isArray(result.data) || !result.counts) throw new Error("Réponse des missions invalide.");
  return result;
}

export async function getAdminMission(id: string, signal?: AbortSignal) {
  const result = await apiRequest<AdminMissionDetail>(`/admin/missions/details/${encodeURIComponent(id)}`, {
    authenticated: true, cache: "no-store", signal,
  });
  if (!result?.id) throw new Error("Mission introuvable.");
  return result;
}

export function missionImageUrl(value?: string | null) {
  return value && /^\/missions\/[a-f0-9-]{36}\/photo(?:\?v=[a-f0-9-]{36})?$/i.test(value)
    ? API_URL.replace(/\/+$/, "") + value
    : null;
}
