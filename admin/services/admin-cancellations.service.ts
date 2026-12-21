import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type CancellationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export type CancellationType =
  | "MISSION"
  | "CONTACT_REQUEST";

export type CancellationRequest = {
  id: string;

  type: CancellationType;

  title: string;

  status: string;

  city: string | null;

  client: {
    id: string | null;
    fullName: string;
    phone: string | null;
    email: string | null;
  } | null;

  provider: {
    id: string;
    fullName: string;
    jobTitle: string;
    phone: string | null;
    email: string | null;
  } | null;

  serviceAmount: number | null;

  commissionAmount: number;

  reservedCommission: number;

  commissionStatus: string;

  clientTotalAmount: number | null;

  usesFreeTrial: boolean;

  cancellationStatus: CancellationStatus;

  cancellationReason: string | null;

  cancellationRequestedAt: string | null;

  cancellationReviewedAt: string | null;

  cancellationReviewedBy: string | null;

  cancellationReviewNote: string | null;

  reviewedBy: {
    id: string;
    fullName: string;
  } | null;
};

export type CancellationsResponse = {
  currency: string;

  summary: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    totalReservedCommission: number;
  };

  data: CancellationRequest[];
};

// =====================================================
// REQUÊTES API
// =====================================================

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token =
    localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Votre session a expiré.",
    );
  }

  const headers = new Headers(options.headers);

  headers.set(
    "Authorization",
    `Bearer ${token}`,
  );

  headers.set("Accept", "application/json");

  if (options.body) {
    headers.set(
      "Content-Type",
      "application/json",
    );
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
          : "Impossible de traiter la demande.",
    );
  }

  if (!result) {
    throw new Error(
      "Réponse API invalide.",
    );
  }

  return result as T;
}

// =====================================================
// LISTE DES ANNULATIONS
// =====================================================

export function getCancellations(
  signal?: AbortSignal,
): Promise<CancellationsResponse> {
  return apiRequest<CancellationsResponse>(
    "/admin/cancellations",
    {
      method: "GET",
      signal,
    },
  );
}

// =====================================================
// TRAITEMENT D'UNE ANNULATION
// =====================================================

export function reviewCancellation(
  id: string,
  type: CancellationType,
  approved: boolean,
  note: string,
): Promise<unknown> {
  const resource =
    type === "MISSION"
      ? "missions"
      : "contact-requests";

  const action = approved
    ? "approve-cancellation"
    : "reject-cancellation";

  return apiRequest(
    `/${resource}/${encodeURIComponent(id)}/${action}`,
    {
      method: "PATCH",

      body: JSON.stringify({
        note: note.trim(),
      }),
    },
  );
}