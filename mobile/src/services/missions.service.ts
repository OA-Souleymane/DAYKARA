// mobile/src/services/missions.service.ts

import { API_URL } from "../config/api.config";
import { getToken } from "./auth.storage";
import type { MissionPhotoInput } from "./mission-photo.service";

export function missionPhotoUrl(path?: string | null): string | null {
  if (!path || !/^\/missions\/[a-f0-9-]+\/photo(?:\?v=[a-f0-9-]+)?$/i.test(path)) return null;
  return API_URL.replace(/\/+$/, "") + path;
}

function missionBody(payload: Record<string, string | number | boolean | string[] | undefined>, photo?: MissionPhotoInput): { body: string | FormData; headers: Record<string, string> } {
  if (!photo) return { body: JSON.stringify(payload), headers: { "Content-Type": "application/json" } };
  const body = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value !== undefined) body.append(key, Array.isArray(value) ? JSON.stringify(value) : String(value));
  }
  if (photo.blob) body.append("photo", photo.blob, photo.fileName);
  else body.append("photo", { uri: photo.uri, name: photo.fileName, type: photo.mimeType } as unknown as Blob);
  // Ne pas fixer Content-Type : fetch ajoute la boundary du multipart.
  return { body, headers: {} };
}

export type MissionStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type CommissionStatus = "NOT_SET" | "RESERVED" | "WAIVED" | "DEBITED" | "RELEASED";
export type CancellationStatus = "NONE" | "PENDING" | "APPROVED" | "REJECTED";

export type MissionClient = {
  id: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
};

export type MissionAssignedProvider = {
  id: string;

  user?: {
    id: string;
    fullName: string;
    phone?: string | null;
  } | null;
};

export type Mission = {
  id: string;

  title: string;
  category: string;

  city: string;
  district?: string | null;

  description: string;
  budget?: number | null;
  imageUrl?: string | null;
  imageSize?: number | null;
  imageWidth?: number | null;
  imageHeight?: number | null;

  serviceAmount?: number | null;
  commissionRateBps?: number | null;
  nominalCommission?: number | null;
  commissionAmount?: number | null;
  clientTotalAmount?: number | null;
  usesFreeTrial?: boolean;
  commissionStatus?: CommissionStatus;
  completedAt?: string | null;
  commissionDebitedAt?: string | null;
  cancellationStatus?: CancellationStatus;
  cancellationReason?: string | null;
  cancellationRequestedAt?: string | null;
  cancellationReviewedAt?: string | null;
  cancellationReviewedBy?: string | null;
  cancellationReviewNote?: string | null;

  status: MissionStatus;

  createdAt: string;
  updatedAt: string;

  clientId?: string | null;

  client?: MissionClient | null;

  assignedProviderId?: string | null;

  assignedProvider?: MissionAssignedProvider | null;
};

export type MissionsMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

export type MissionsResponse = {
  data: Mission[];
  meta: MissionsMeta;
};

export type GetMissionsParams = {
  q?: string;
  category?: string;
  city?: string;
  status?: MissionStatus;
  page?: number;
  limit?: number;
};

export type CreateMissionPayload = {
  title: string;
  category: string;
  city: string;
  district?: string;
  description: string;
  budget?: number;
  photo?: MissionPhotoInput;
};

export type CreateGuestMissionPayload = CreateMissionPayload & {
  guestName: string;
  guestPhone?: string;
  guestEmail?: string;
  documentIds: string[];
};

export type UpdateMissionPayload = {
  title?: string;
  category?: string;
  city?: string;
  district?: string;
  description?: string;
  budget?: number;
  photo?: MissionPhotoInput;
  removePhoto?: boolean;
};

export type PrivateWorkText = Partial<Record<"title" | "description" | "category" | "city" | "district", string>>;

export type MissionContactResponse = {
  privateText?: PrivateWorkText | null;
  missionId: string;

  client: {
    id: string | null;
    fullName: string;
    phone?: string | null;
    email?: string | null;
    otherContact?: string | null;
  };
};

export type AcceptMissionResponse = {
  privateText?: PrivateWorkText | null;
  message: string;

  alreadyAccepted: boolean;

  balance: number;
  reservedBalance: number;
  availableBalance: number;

  missionsDone: number;

  mission: Mission;

  clientContact?: {
    id: string | null;
    fullName: string;
    phone?: string | null;
    email?: string | null;
    otherContact?: string | null;
  };
};

/*
 * ============================================================
 * RÉPONSE API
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

    throw new Error(
      message ||
        "Une erreur est survenue.",
    );
  }

  if (data === null) throw new Error("Réponse API invalide.");
  return data as T;
}

/*
 * ============================================================
 * QUERY STRING
 * ============================================================
 */

function buildQueryString(
  params: GetMissionsParams,
): string {
  const searchParams =
    new URLSearchParams();

  if (params.q?.trim()) {
    searchParams.set(
      "q",
      params.q.trim(),
    );
  }

  if (
    params.category?.trim()
  ) {
    searchParams.set(
      "category",
      params.category.trim(),
    );
  }

  if (params.city?.trim()) {
    searchParams.set(
      "city",
      params.city.trim(),
    );
  }

  if (params.status) {
    searchParams.set(
      "status",
      params.status,
    );
  }

  if (params.page) {
    searchParams.set(
      "page",
      String(params.page),
    );
  }

  if (params.limit) {
    searchParams.set(
      "limit",
      String(params.limit),
    );
  }

  const query =
    searchParams.toString();

  return query
    ? `?${query}`
    : "";
}

/*
 * ============================================================
 * MISSIONS PUBLIQUES
 * ============================================================
 */

export async function getMissions(
  params: GetMissionsParams = {},
): Promise<MissionsResponse> {
  const query =
    buildQueryString(params);

  const response =
    await fetch(
      `${API_URL}/missions${query}`,
      {
        method: "GET",

        headers: {
          Accept:
            "application/json",
        },
      },
    );

  return parseResponse<MissionsResponse>(
    response,
  );
}

/*
 * ============================================================
 * MES MISSIONS
 * ============================================================
 */

export async function getMyMissions(
  params: GetMissionsParams = {},
): Promise<MissionsResponse> {
  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté pour consulter vos missions.",
    );
  }

  const query =
    buildQueryString(params);

  const response =
    await fetch(
      `${API_URL}/missions/my${query}`,
      {
        method: "GET",

        headers: {
          Accept:
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },
      },
    );

  return parseResponse<MissionsResponse>(
    response,
  );
}

/*
 * ============================================================
 * DÉTAIL D'UNE MISSION
 * ============================================================
 */

export async function getMissionById(
  missionId: string,
): Promise<Mission> {
  const cleanMissionId =
    missionId.trim();

  if (!cleanMissionId) {
    throw new Error(
      "Identifiant de mission invalide.",
    );
  }

  const response =
    await fetch(
      `${API_URL}/missions/${encodeURIComponent(
        cleanMissionId,
      )}`,
      {
        method: "GET",

        headers: {
          Accept:
            "application/json",
        },
      },
    );

  return parseResponse<Mission>(
    response,
  );
}

/*
 * ============================================================
 * CRÉATION
 * ============================================================
 */

export async function createMission(payload: CreateMissionPayload): Promise<Mission> {
  const token = await getToken();
  if (!token) throw new Error("Vous devez être connecté pour publier une mission.");
  const request = missionBody({
    title: payload.title.trim(),
    category: payload.category.trim(),
    city: payload.city.trim(),
    district: payload.district?.trim() || undefined,
    description: payload.description.trim(),
    budget: payload.budget,
  }, payload.photo);
  return parseResponse<Mission>(await fetch(`${API_URL}/missions`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...request.headers },
    body: request.body,
  }));
}

// Publication invitée : volontairement sans jeton ni appel getToken().
export async function createGuestMission(payload: CreateGuestMissionPayload): Promise<Mission & { guestAccessToken?: string }> {
  const request = missionBody({
    title: payload.title.trim(),
    category: payload.category.trim(),
    city: payload.city.trim(),
    district: payload.district?.trim() || undefined,
    description: payload.description.trim(),
    budget: payload.budget,
    guestName: payload.guestName.trim(),
    guestPhone: payload.guestPhone?.replace(/[\s()-]/g, "") || undefined,
    guestEmail: payload.guestEmail?.trim().toLowerCase() || undefined,
    documentIds: payload.documentIds,
  }, payload.photo);
  return parseResponse<Mission & { guestAccessToken?: string }>(await fetch(`${API_URL}/missions/guest`, {
    method: "POST",
    headers: { Accept: "application/json", ...request.headers },
    body: request.body,
  }));
}

export async function updateMission(missionId: string, payload: UpdateMissionPayload): Promise<Mission> {
  const id = missionId.trim();
  if (!id) throw new Error("Identifiant de mission invalide.");
  const token = await getToken();
  if (!token) throw new Error("Vous devez être connecté pour modifier cette mission.");
  const request = missionBody({
    title: payload.title?.trim(),
    category: payload.category?.trim(),
    city: payload.city?.trim(),
    district: payload.district?.trim(),
    description: payload.description?.trim(),
    budget: payload.budget,
    removePhoto: payload.removePhoto,
  }, payload.photo);
  return parseResponse<Mission>(await fetch(`${API_URL}/missions/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...request.headers },
    body: request.body,
  }));
}

/*
 * ============================================================
 * ACCEPTER UNE MISSION PUBLIQUE
 * ============================================================
 *
 * PATCH /missions/:id/accept
 *
 * Le backend :
 *
 * - vérifie que le compte est PROVIDER ;
 * - vérifie que le profil est APPROVED ;
 * - vérifie le solde et l'absence de prestation active ;
 * - réserve la commission due après réduction éventuelle ;
 * - attribue la mission au prestataire ;
 * - passe la mission à IN_PROGRESS ;
 * - révèle ensuite les coordonnées du client.
 */

export async function acceptMission(missionId: string, useFreeTrial = false): Promise<AcceptMissionResponse> {
  return missionAction<AcceptMissionResponse>(missionId, "accept", "PATCH", { useFreeTrial });
}

/*
 * ============================================================
 * ANNULATION
 * ============================================================
 */

export async function cancelMission(
  missionId: string,
): Promise<Mission> {
  const cleanMissionId =
    missionId.trim();

  if (!cleanMissionId) {
    throw new Error(
      "Identifiant de mission invalide.",
    );
  }

  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté pour annuler cette mission.",
    );
  }

  const response =
    await fetch(
      `${API_URL}/missions/${encodeURIComponent(
        cleanMissionId,
      )}/cancel`,
      {
        method: "PATCH",

        headers: {
          Accept:
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },
      },
    );

  return parseResponse<Mission>(
    response,
  );
}

/*
 * ============================================================
 * SUPPRESSION
 * ============================================================
 */

export async function deleteMission(
  missionId: string,
): Promise<{
  message: string;
}> {
  const cleanMissionId =
    missionId.trim();

  if (!cleanMissionId) {
    throw new Error(
      "Identifiant de mission invalide.",
    );
  }

  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté pour supprimer cette mission.",
    );
  }

  const response =
    await fetch(
      `${API_URL}/missions/${encodeURIComponent(
        cleanMissionId,
      )}`,
      {
        method: "DELETE",

        headers: {
          Accept:
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },
      },
    );

  return parseResponse<{
    message: string;
  }>(response);
}

/*
 * ============================================================
 * CONTACT DU CLIENT
 * ============================================================
 *
 * ATTENTION :
 *
 * cette fonction ne permet PLUS d'obtenir
 * directement les coordonnées d'une mission PUBLISHED.
 *
 * Elle fonctionne uniquement si :
 *
 * - la mission a déjà été acceptée ;
 * - le prestataire connecté est celui qui l'a acceptée ;
 * - la mission est IN_PROGRESS ou COMPLETED.
 */

export async function getMissionContact(
  missionId: string,
): Promise<MissionContactResponse> {
  const cleanMissionId =
    missionId.trim();

  if (!cleanMissionId) {
    throw new Error(
      "Identifiant de mission invalide.",
    );
  }

  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté pour accéder au contact.",
    );
  }

  const response =
    await fetch(
      `${API_URL}/missions/${encodeURIComponent(
        cleanMissionId,
      )}/contact`,
      {
        method: "GET",

        headers: {
          Accept:
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },
      },
    );

  return parseResponse<MissionContactResponse>(
    response,
  );
}

export type MissionEligibility = {
  freeTrialAvailable: boolean;
  providerNetAmount: number;
  isFullyFreeTrial: boolean;
  serviceAmount: number;
  commissionRateBps: number;
  nominalCommission: number;
  commissionAmount: number;
  clientTotalAmount: number;
  usesFreeTrial: boolean;
  commissionStatus: CommissionStatus;
  minimumWalletBalance: number;
  availableBalance: number;
  requiredBalance: number;
  missingAmount: number;
  hasActiveWork: boolean;
  canAccept: boolean;
};

export type CompleteMissionResponse = {
  message: string;
  alreadyCompleted: boolean;
  mission: Mission;
};

async function missionAction<T>(
  missionId: string,
  action: string,
  method: "GET" | "PATCH",
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const id = missionId.trim();
  if (!id) throw new Error("Identifiant de mission invalide.");
  const token = await getToken();
  if (!token) throw new Error("Vous devez être connecté.");
  const response = await fetch(
    `${API_URL.replace(/\/+$/, "")}/missions/${encodeURIComponent(id)}/${action}`,
    {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal,
    },
  );
  return parseResponse<T>(response);
}

export function getMissionEligibility(missionId: string, signal?: AbortSignal, useFreeTrial = false) {
  return missionAction<MissionEligibility>(missionId, `eligibility?useFreeTrial=${useFreeTrial}`, "GET", undefined, signal);
}

export function completeMission(missionId: string) {
  return missionAction<CompleteMissionResponse>(missionId, "complete", "PATCH");
}

export function requestMissionCancellation(missionId: string, reason: string) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5 || cleanReason.length > 1000) {
    throw new Error("Le motif doit contenir entre 5 et 1000 caractères.");
  }
  return missionAction<Mission>(missionId, "request-cancellation", "PATCH", { reason: cleanReason });
}
