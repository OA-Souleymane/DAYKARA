// mobile/src/services/provider.service.ts

import { getToken } from "./auth.storage";

import { API_URL } from "../config/api.config";

export type ProviderAvailabilityStatus = "AVAILABLE" | "BUSY";

export type ProviderVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

/*
 * ============================================================
 * CRÉATION PROFIL
 * ============================================================
 */

export type CreateProviderProfilePayload = {
  jobTitle: string;
  category: string;
  city: string;

  district?: string;

  experience?: number;
  priceFrom?: number;
  description?: string;

  /*
   * Position professionnelle
   */
  latitude?: number;
  longitude?: number;
};

export type UpdateProviderProfilePayload =
  Omit<Partial<CreateProviderProfilePayload>, "experience" | "priceFrom" | "latitude" | "longitude"> & {
    experience?: number | null;
    priceFrom?: number | null;
    latitude?: number | null;
    longitude?: number | null;
  };

/*
 * ============================================================
 * PARAMÈTRES RECHERCHE
 * ============================================================
 */

export type SearchProvidersParams = {
  q?: string;
  category?: string;
  city?: string;

  /*
   * Position du client
   */
  latitude?: number;
  longitude?: number;

  /*
   * Rayon de recherche en kilomètres
   */
  radiusKm?: number;

  page?: number;
  limit?: number;
};

/*
 * ============================================================
 * UTILISATEUR PRESTATAIRE
 * ============================================================
 */

export type ProviderUser = {
  id: string;
  fullName: string;

  email?: string | null;
  phone?: string | null;

  role?:
    | "CLIENT"
    | "PROVIDER"
    | "ADMIN";
};

/*
 * ============================================================
 * PROFIL PRESTATAIRE
 * ============================================================
 */

export type ProviderProfile = {
  isHidden?: boolean;
  hiddenReason?: string | null;
  hiddenAt?: string | null;
  id: string;
  userId: string;

  /*
   * Informations professionnelles
   */
  jobTitle: string;
  category: string;

  city: string;

  district?: string | null;

  experience?: number | null;

  priceFrom?: number | null;

  description?: string | null;

  /*
   * ==========================================================
   * LOCALISATION PRESTATAIRE
   * ==========================================================
   */

  latitude?: number | null;

  longitude?: number | null;

  /*
   * Distance calculée par le backend
   * lorsque le client partage sa position.
   *
   * Exemple :
   * 0.85
   * 1.4
   * 12.6
   */
  distanceKm?: number | null;

  /** @deprecated Ancien système : ne pas utiliser pour la disponibilité. */
  gemBalance: number;

  // Retournés par les routes publiques de recherche et de profil.
  hasActiveWork?: boolean;
  isAvailable?: boolean;
  availabilityStatus?: ProviderAvailabilityStatus;

  /*
   * ==========================================================
   * VALIDATION DAYKARA
   * ==========================================================
   */

  isVerified: boolean;

  verificationStatus:
    ProviderVerificationStatus;

  rejectionReason?: string | null;

  verifiedAt?: string | null;

  verifiedById?: string | null;

  /*
   * ==========================================================
   * STATISTIQUES
   * ==========================================================
   */

  missionsDone: number;

  rating: number;

  /*
   * ==========================================================
   * DATES
   * ==========================================================
   */

  createdAt: string;

  updatedAt: string;

  /*
   * Utilisateur lié
   */
  user: ProviderUser;
};

/*
 * ============================================================
 * RÉPONSE RECHERCHE
 * ============================================================
 */

export type SearchProvidersResponse = {
  data: ProviderProfile[];

  locationUsed?: boolean;

  radiusKm?: number | null;

  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

/*
 * ============================================================
 * PARSER RÉPONSE
 * ============================================================
 */

async function parseResponse<T>(
  response: Response,
): Promise<T> {
  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    const message =
      Array.isArray(data?.message)
        ? data.message.join("\n")
        : data?.message;

    const error = new Error(
      message ||
        "Une erreur est survenue pendant la requête.",
    ) as Error & {
      status?: number;

      response?: {
        status: number;
        data: unknown;
      };
    };

    error.status =
      response.status;

    error.response = {
      status: response.status,
      data,
    };

    throw error;
  }

  return data as T;
}

/*
 * ============================================================
 * REQUÊTE PUBLIQUE
 * ============================================================
 *
 * Aucun compte nécessaire.
 */

async function publicRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  try {
    const response =
      await fetch(
        `${API_URL}${endpoint}`,
        {
          ...options,

          headers: {
            Accept:
              "application/json",

            "Content-Type":
              "application/json",

            ...(options.headers ||
              {}),
          },
        },
      );

    return parseResponse<T>(
      response,
    );
  } catch (error) {
    if (
      error instanceof TypeError
    ) {
      throw new Error(
        "Impossible de joindre le serveur DAYKARA. Vérifiez que le backend est lancé et que l’adresse IP est correcte.",
      );
    }

    throw error;
  }
}

/*
 * ============================================================
 * REQUÊTE AUTHENTIFIÉE
 * ============================================================
 */

async function authRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté.",
    );
  }

  try {
    const response =
      await fetch(
        `${API_URL}${endpoint}`,
        {
          ...options,

          headers: {
            Accept:
              "application/json",

            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,

            ...(options.headers ||
              {}),
          },
        },
      );

    return parseResponse<T>(
      response,
    );
  } catch (error) {
    if (
      error instanceof TypeError
    ) {
      throw new Error(
        "Impossible de joindre le serveur DAYKARA. Vérifiez que le backend est lancé et que l’adresse IP est correcte.",
      );
    }

    throw error;
  }
}

/*
 * ============================================================
 * CONSTRUIRE QUERY STRING
 * ============================================================
 */

function buildQueryString(
  params: SearchProvidersParams,
): string {
  const query: string[] =
    [];

  if (params.q?.trim()) {
    query.push(
      `q=${encodeURIComponent(
        params.q.trim(),
      )}`,
    );
  }

  if (
    params.category?.trim()
  ) {
    query.push(
      `category=${encodeURIComponent(
        params.category.trim(),
      )}`,
    );
  }

  if (params.city?.trim()) {
    query.push(
      `city=${encodeURIComponent(
        params.city.trim(),
      )}`,
    );
  }

  /*
   * On n'envoie la position que
   * lorsque latitude ET longitude existent.
   */
  if (
    params.latitude !==
      undefined &&
    params.longitude !==
      undefined
  ) {
    query.push(
      `latitude=${encodeURIComponent(
        String(
          params.latitude,
        ),
      )}`,
    );

    query.push(
      `longitude=${encodeURIComponent(
        String(
          params.longitude,
        ),
      )}`,
    );
  }

  if (
    params.radiusKm !==
    undefined
  ) {
    query.push(
      `radiusKm=${encodeURIComponent(
        String(
          params.radiusKm,
        ),
      )}`,
    );
  }

  if (
    params.page !==
    undefined
  ) {
    query.push(
      `page=${encodeURIComponent(
        String(params.page),
      )}`,
    );
  }

  if (
    params.limit !==
    undefined
  ) {
    query.push(
      `limit=${encodeURIComponent(
        String(params.limit),
      )}`,
    );
  }

  return query.length > 0
    ? `?${query.join("&")}`
    : "";
}

/*
 * ============================================================
 * CRÉER LE PROFIL PRESTATAIRE
 * ============================================================
 */

export async function createProviderProfile(
  payload: CreateProviderProfilePayload,
): Promise<ProviderProfile> {
  return authRequest<ProviderProfile>(
    "/providers/profile",
    {
      method: "POST",

      body:
        JSON.stringify(
          payload,
        ),
    },
  );
}

/*
 * ============================================================
 * MON PROFIL PRESTATAIRE
 * ============================================================
 */

export async function getMyProviderProfile(): Promise<ProviderProfile> {
  return authRequest<ProviderProfile>(
    "/providers/profile/me",
    {
      method: "GET",
    },
  );
}

/*
 * ============================================================
 * MODIFIER MON PROFIL PRESTATAIRE
 * ============================================================
 */

export async function updateMyProviderProfile(
  payload: UpdateProviderProfilePayload,
): Promise<ProviderProfile> {
  return authRequest<ProviderProfile>(
    "/providers/profile",
    {
      method: "PATCH",

      body:
        JSON.stringify(
          payload,
        ),
    },
  );
}

/*
 * Ancien nom conservé pour ne pas
 * casser d'autres écrans.
 */

export const updateProviderProfile =
  updateMyProviderProfile;

/*
 * ============================================================
 * LISTE PUBLIQUE
 * ============================================================
 *
 * Le backend décide quels prestataires
 * sont réellement visibles.
 */

export async function getProviders(): Promise<
  ProviderProfile[]
> {
  return publicRequest<
    ProviderProfile[]
  >(
    "/providers",
    {
      method: "GET",
    },
  );
}

/*
 * ============================================================
 * DÉTAIL PRESTATAIRE
 * ============================================================
 *
 * Cette route est publique.
 *
 * Le client n'a pas besoin de compte
 * pour consulter un prestataire visible.
 */

export async function getProviderById(
  providerId: string,
): Promise<ProviderProfile> {
  const cleanProviderId =
    providerId.trim();

  if (!cleanProviderId) {
    throw new Error(
      "Identifiant prestataire invalide.",
    );
  }

  return publicRequest<ProviderProfile>(
    `/providers/${encodeURIComponent(
      cleanProviderId,
    )}`,
    {
      method: "GET",
    },
  );
}

/*
 * ============================================================
 * RECHERCHE PRESTATAIRES
 * ============================================================
 */

export async function searchProviders(
  params: SearchProvidersParams = {},
): Promise<SearchProvidersResponse> {
  const queryString =
    buildQueryString({
      page: 1,
      limit: 10,

      ...params,
    });

  return publicRequest<SearchProvidersResponse>(
    `/providers/search${queryString}`,
    {
      method: "GET",
    },
  );
}

/** En cas de données absentes ou contradictoires, ne pas autoriser le contact. */
export function isProviderAvailable(provider: ProviderProfile): boolean {
  return provider.isVerified === true &&
    provider.verificationStatus === "APPROVED" &&
    provider.isHidden !== true &&
    provider.availabilityStatus === "AVAILABLE" &&
    provider.hasActiveWork === false && provider.isAvailable === true;
}

export function getProviderAvailabilityLabel(provider: ProviderProfile): string {
  if (provider.hasActiveWork === true || provider.availabilityStatus === "BUSY") {
    return "A déjà une mission en cours";
  }
  return isProviderAvailable(provider) ? "Disponible" : "Disponibilité non confirmée";
}
