import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type PlatformSettings = {
  commissionRate: number;
  minimumWalletBalance: number;
  freeTrialMaxCommission: number;
  currency: string;
  freeTrialEnabled: boolean;
  updatedAt: string;
};

export type UpdatePlatformSettings = {
  commissionRate?: number;
  minimumWalletBalance?: number;
  freeTrialMaxCommission?: number;
};

export type UpdatePlatformSettingsResponse = {
  message: string;
  settings: PlatformSettings;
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

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new Error(
      Array.isArray(result?.message)
        ? result.message.join(" — ")
        : typeof result?.message === "string"
          ? result.message
          : "Impossible de traiter votre demande.",
    );
  }

  if (!result) {
    throw new Error("Réponse API invalide.");
  }

  return result as T;
}

// =====================================================
// RÉCUPÉRATION DES PARAMÈTRES
// =====================================================

export async function getPlatformSettings(
  signal?: AbortSignal,
): Promise<PlatformSettings> {
  return apiRequest<PlatformSettings>(
    "/platform-settings/admin",
    {
      method: "GET",
      signal,
    },
  );
}

// =====================================================
// MODIFICATION DES PARAMÈTRES
// =====================================================

export async function updatePlatformSettings(
  data: UpdatePlatformSettings,
): Promise<UpdatePlatformSettingsResponse> {
  return apiRequest<UpdatePlatformSettingsResponse>(
    "/platform-settings/admin",
    {
      method: "PATCH",
      body: JSON.stringify(data),
    },
  );
}