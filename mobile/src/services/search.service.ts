import type { Mission } from "./missions.service";
import type { ProviderProfile } from "./provider.service";
import { API_URL } from "../config/api.config";

export type GlobalSuggestionType = "PROVIDER" | "MISSION" | "PROFESSION" | "CATEGORY" | "CITY";
export type GlobalSuggestion = { id?: string; type: GlobalSuggestionType; label: string; subtitle: string; value: string };
export type GlobalSearchParams = { q?: string; city?: string; category?: string; latitude?: number; longitude?: number; radiusKm?: number; limit?: number };
export type SearchProviderProfile = Omit<ProviderProfile, "gemBalance"> & {
  distanceKm?: number | null;
  hasActiveWork?: boolean;
  isAvailable?: boolean;
  availabilityStatus?: "AVAILABLE" | "BUSY";
};
export type GlobalSearchResponse = {
  providers: SearchProviderProfile[];
  missions: Mission[];
  suggestions: GlobalSuggestion[];
  locationUsed?: boolean;
  radiusKm?: number | null;
  meta: { providersCount: number; missionsCount: number; total: number };
};

function buildQueryString(params: GlobalSearchParams): string {
  const query = new URLSearchParams();
  for (const key of ["q", "city", "category"] as const) {
    const value = params[key]?.trim();
    if (value) query.set(key, value);
  }
  const { latitude, longitude, radiusKm, limit } = params;
  if (latitude !== undefined && longitude !== undefined) {
    query.set("latitude", String(latitude));
    query.set("longitude", String(longitude));
  }
  if (radiusKm !== undefined) query.set("radiusKm", String(radiusKm));
  if (limit !== undefined) query.set("limit", String(limit));
  return query.toString() ? `?${query.toString()}` : "";
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL.replace(/\/+$/, "")}${path}`, {
      method: "GET", headers: { Accept: "application/json" }, signal,
    });
  } catch (error) {
    if (error instanceof TypeError && !signal?.aborted) {
      throw new Error("Impossible de joindre le serveur DAYKARA. Vérifiez votre connexion.");
    }
    throw error;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join("\n") : data?.message;
    throw new Error(typeof message === "string" && message ? message : "Impossible d’effectuer la recherche.");
  }
  if (data === null) throw new Error("Réponse invalide du serveur DAYKARA.");
  return data as T;
}

export async function globalSearch(params: GlobalSearchParams = {}, signal?: AbortSignal): Promise<GlobalSearchResponse> {
  const data = await request<GlobalSearchResponse>(`/search${buildQueryString({ limit: 20, ...params })}`, signal);
  if (!Array.isArray(data.providers) || !Array.isArray(data.missions) || !Array.isArray(data.suggestions) || !data.meta) {
    throw new Error("Résultats de recherche invalides.");
  }
  return data;
}

export async function getSearchSuggestions(value: string, signal?: AbortSignal): Promise<GlobalSuggestion[]> {
  const q = value.trim();
  if (q.length < 2) return [];
  const data = await request<{ suggestions: GlobalSuggestion[] }>(`/search/suggestions${buildQueryString({ q, limit: 5 })}`, signal);
  return Array.isArray(data.suggestions) ? data.suggestions : [];
}
