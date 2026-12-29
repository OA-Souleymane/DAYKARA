
import { API_URL } from "../config/api.config";
import { getToken } from "./auth.storage";

/*
 * ============================================================
 * TYPES
 * ============================================================
 */

export type ContactRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type CommissionStatus =
  | "NOT_SET"
  | "RESERVED"
  | "WAIVED"
  | "DEBITED"
  | "RELEASED";

export type CancellationStatus =
  | "NONE"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export type CreateContactRequestData = {
  providerId: string;

  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;

  title: string;
  description: string;

  city?: string;
  district?: string;

  budget?: number;

  // Obligatoire uniquement pour les demandes des visiteurs.
  documentIds?: string[];
};

export type ContactRequestClient = {
  id: string;
  fullName: string;

  email?: string | null;
  phone?: string | null;
};

/*
 * ============================================================
 * DEMANDE DE PRESTATION
 * ============================================================
 */

export type ContactRequestProvider = {
  id: string;
  jobTitle: string;
  category: string;
  user: { id: string; fullName: string };
};

export type ContactRequest = {
  privateText?: Partial<Record<"title" | "description" | "city" | "district", string>> | null;
  id: string;

  providerId: string;
  clientId?: string | null;

  guestName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;

  clientName?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;

  title: string;
  description: string;

  city?: string | null;
  district?: string | null;

  budget?: number | null;

  status: ContactRequestStatus;

  /*
   * Informations financières.
   */

  serviceAmount?: number | null;

  commissionRateBps?: number | null;

  nominalCommission?: number | null;

  commissionAmount?: number | null;

  clientTotalAmount?: number | null;

  usesFreeTrial?: boolean;

  commissionStatus?: CommissionStatus;

  /*
   * Annulation.
   */

  cancellationStatus?: CancellationStatus;

  cancellationReason?: string | null;

  cancellationRequestedAt?: string | null;

  cancellationReviewedAt?: string | null;

  cancellationReviewedBy?: string | null;

  cancellationReviewNote?: string | null;

  /*
   * Dates.
   */

  acceptedAt?: string | null;
  rejectedAt?: string | null;
  cancelledAt?: string | null;
  completedAt?: string | null;
  commissionDebitedAt?: string | null;

  createdAt: string;
  updatedAt: string;

  client?: ContactRequestClient | null;
  provider?: ContactRequestProvider | null;
  /** Historique uniquement : ne jamais utiliser pour un nouveau débit. */
  gemConsumed?: boolean;
};

/*
 * ============================================================
 * PORTEFEUILLE
 * ============================================================
 */

export type ContactRequestWalletBalance = {
  balance: number;

  reservedBalance: number;

  availableBalance: number;
};

/*
 * ============================================================
 * RÉPONSES API
 * ============================================================
 */

export type CreateContactRequestResponse = {
  message: string;

  contactRequest: ContactRequest;
};

export type MyContactRequestsResponse = {
  total: number;
  requests: ContactRequest[];
};

export type ReceivedContactRequestsResponse =
  ContactRequestWalletBalance & {
    total: number;

    requests: ContactRequest[];
  };

export type ProcessContactRequestResponse =
  ContactRequestWalletBalance & {
    message: string;

    alreadyAccepted?: boolean;

    missionsDone?: number;

    contactRequest: ContactRequest;
  };

export type CompleteContactRequestResponse = {
  message: string;

  alreadyCompleted: boolean;

  balance?: number;

  reservedBalance?: number;

  availableBalance?: number;

  contactRequest: ContactRequest;
};

/*
 * ============================================================
 * ÉLIGIBILITÉ
 * ============================================================
 */

export type ContactRequestEligibility =
  ContactRequestWalletBalance & {
    serviceAmount: number;

    commissionRateBps: number;

    nominalCommission: number;

    commissionAmount: number;

    clientTotalAmount: number;

    freeTrialAvailable: boolean;

    usesFreeTrial: boolean;

    commissionStatus: CommissionStatus;

    minimumWalletBalance: number;

    requiredBalance: number;

    missingAmount: number;

    hasActiveWork: boolean;

    canAccept: boolean;
  };

/*
 * ============================================================
 * CONFIGURATION
 * ============================================================
 */

const BASE_URL = API_URL.replace(/\/+$/, "");

/*
 * ============================================================
 * ERREURS API
 * ============================================================
 */

export class ContactRequestApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);

    this.name = "ContactRequestApiError";
    this.status = status;
  }
}

function getApiError(
  data: any,
  status: number,
): string {
  if (Array.isArray(data?.message)) {
    return data.message.join("\n");
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (typeof data?.error === "string") {
    return data.error;
  }

  if (status === 401) {
    return "Votre session a expiré. Veuillez vous reconnecter.";
  }

  if (status === 403) {
    return "Vous n'êtes pas autorisé à effectuer cette action.";
  }

  if (status === 404) {
    return "Demande de prestation introuvable.";
  }

  if (status === 409) {
    return "Cette demande ne peut plus être traitée.";
  }

  return `Erreur serveur (${status}).`;
}

/*
 * ============================================================
 * REQUÊTES API
 * ============================================================
 */

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH";

  authenticated?: boolean;

  body?: unknown;

  signal?: AbortSignal;
};

async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = "GET",
    authenticated = true,
    body,
    signal,
  } = options;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (authenticated) {
    const token = await getToken();

    if (!token) {
      throw new ContactRequestApiError(
        "Vous devez être connecté.",
        401,
      );
    }

    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;

  try {
    response = await fetch(
      `${BASE_URL}${path}`,
      {
        method,
        headers,

        body:
          body !== undefined
            ? JSON.stringify(body)
            : undefined,

        signal,
      },
    );
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Error &&
        error.name === "AbortError")
    ) {
      throw error;
    }

    throw new Error(
      "Impossible de communiquer avec le serveur DAYKARA.",
    );
  }

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new ContactRequestApiError(
      getApiError(data, response.status),
      response.status,
    );
  }

  if (data === null) {
    throw new Error(
      "Réponse invalide du serveur DAYKARA.",
    );
  }

  return data as T;
}

/*
 * ============================================================
 * VALIDATION DE L'IDENTIFIANT
 * ============================================================
 */

function getRequestPath(
  requestId: string,
  action: string,
): string {
  const cleanRequestId = requestId.trim();

  if (!cleanRequestId) {
    throw new Error(
      "Identifiant de demande invalide.",
    );
  }

  return `/contact-requests/${encodeURIComponent(
    cleanRequestId,
  )}/${action}`;
}

/*
 * ============================================================
 * DONNÉES DE CRÉATION
 * ============================================================
 */

function prepareContactRequestData(
  data: CreateContactRequestData,
) {
  const providerId = data.providerId.trim();

  const title = data.title.trim();

  const description = data.description.trim();

  if (!providerId) {
    throw new Error("Prestataire introuvable.");
  }

  if (!title) {
    throw new Error(
      "Veuillez renseigner le titre de la prestation.",
    );
  }

  if (!description) {
    throw new Error(
      "Veuillez décrire la prestation.",
    );
  }

  if (
    data.budget == null ||
    !Number.isSafeInteger(data.budget) ||
    data.budget <= 0 ||
    data.budget > 2147483647
  ) {
    throw new Error(
      "Le budget doit être un montant entier positif.",
    );
  }

  return {
    providerId,
    title,
    description,

    city: data.city?.trim() || undefined,

    district:
      data.district?.trim() || undefined,

    budget: data.budget,
  };
}

/*
 * ============================================================
 * CLIENT CONNECTÉ
 * ============================================================
 *
 * POST /contact-requests
 */

export async function createAuthenticatedContactRequest(
  data: CreateContactRequestData,
): Promise<CreateContactRequestResponse> {
  return apiRequest<CreateContactRequestResponse>(
    "/contact-requests",
    {
      method: "POST",

      body: prepareContactRequestData(data),
    },
  );
}

/*
 * ============================================================
 * CLIENT INVITÉ
 * ============================================================
 *
 * POST /contact-requests/guest
 */

export async function createGuestContactRequest(
  data: CreateContactRequestData,
): Promise<CreateContactRequestResponse> {
  const documentIds = data.documentIds;

  if (
    !Array.isArray(documentIds) ||
    documentIds.length !== 3 ||
    new Set(documentIds).size !== 3 ||
    !documentIds.every(id => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
  ) {
    throw new Error("Veuillez valider les trois documents juridiques en vigueur.");
  }

  const guestName = data.guestName?.trim();

  const guestPhone =
    data.guestPhone?.trim() || undefined;

  const guestEmail =
    data.guestEmail?.trim().toLowerCase() ||
    undefined;

  if (!guestName) {
    throw new Error(
      "Veuillez renseigner votre nom.",
    );
  }

  if (!guestPhone && !guestEmail) {
    throw new Error(
      "Veuillez renseigner votre téléphone ou votre adresse email.",
    );
  }

  return apiRequest<CreateContactRequestResponse>(
    "/contact-requests/guest",
    {
      method: "POST",

      authenticated: false,

      body: {
        ...prepareContactRequestData(data),

        guestName,
        guestPhone,
        guestEmail,
        documentIds,
      },
    },
  );
}

/*
 * ============================================================
 * CRÉATION AUTOMATIQUE
 * ============================================================
 */

export async function createContactRequest(
  data: CreateContactRequestData,
): Promise<CreateContactRequestResponse> {
  const token = await getToken();

  if (token) {
    return createAuthenticatedContactRequest(
      data,
    );
  }

  return createGuestContactRequest(data);
}

/*
 * ============================================================
 * DEMANDES REÇUES
 * ============================================================
 *
 * GET /contact-requests/received
 */

export async function getMyContactRequests(
  signal?: AbortSignal,
): Promise<MyContactRequestsResponse> {
  return apiRequest<MyContactRequestsResponse>(
    "/contact-requests/my", { signal },
  );
}

export async function getMyContactRequestById(
  requestId: string,
  signal?: AbortSignal,
): Promise<ContactRequest> {
  const id = requestId.trim();
  if (!id) throw new Error("Identifiant de demande invalide.");
  return apiRequest<ContactRequest>(
    `/contact-requests/my/${encodeURIComponent(id)}`, { signal },
  );
}

export async function getReceivedContactRequests(
  signal?: AbortSignal,
): Promise<ReceivedContactRequestsResponse> {
  return apiRequest<ReceivedContactRequestsResponse>(
    "/contact-requests/received",
    {
      signal,
    },
  );
}

/*
 * ============================================================
 * VÉRIFIER L'ÉLIGIBILITÉ
 * ============================================================
 *
 * GET /contact-requests/:id/eligibility
 *
 * Le backend vérifie :
 *
 * - validation du prestataire ;
 * - solde disponible ;
 * - solde minimum ;
 * - commission ;
 * - essai gratuit ;
 * - prestation déjà en cours.
 */

export async function getContactRequestEligibility(
  requestId: string,
  choiceOrSignal: boolean | AbortSignal = false,
  requestSignal?: AbortSignal,
): Promise<ContactRequestEligibility> {
  const useFreeTrial = typeof choiceOrSignal === "boolean" ? choiceOrSignal : false;
  const signal = typeof choiceOrSignal === "boolean" ? requestSignal : choiceOrSignal;

  return apiRequest<ContactRequestEligibility>(
    `${getRequestPath(requestId, "eligibility")}?useFreeTrial=${useFreeTrial}`,
    {
      signal,
    },
  );
}

/*
 * ============================================================
 * ACCEPTER UNE DEMANDE
 * ============================================================
 *
 * PATCH /contact-requests/:id/accept
 *
 * La commission est réservée.
 * Aucun débit définitif à cette étape.
 *
 * Le statut devient ACCEPTED.
 */

export async function acceptContactRequest(
  requestId: string,
  useFreeTrial: boolean = false,
): Promise<ProcessContactRequestResponse> {
  return apiRequest<ProcessContactRequestResponse>(
    getRequestPath(requestId, "accept"),
    {
      method: "PATCH",
      body: { useFreeTrial },
    },
  );
}

/*
 * ============================================================
 * REFUSER UNE DEMANDE
 * ============================================================
 *
 * PATCH /contact-requests/:id/reject
 *
 * Aucun débit.
 */

export async function rejectContactRequest(
  requestId: string,
): Promise<ProcessContactRequestResponse> {
  return apiRequest<ProcessContactRequestResponse>(
    getRequestPath(requestId, "reject"),
    {
      method: "PATCH",
    },
  );
}

/*
 * ============================================================
 * TERMINER UNE PRESTATION
 * ============================================================
 *
 * PATCH /contact-requests/:id/complete
 *
 * Le backend :
 *
 * - débite la commission réservée ;
 * - ou consomme l'essai gratuit ;
 * - passe le statut à COMPLETED ;
 * - libère le prestataire.
 */

export async function completeContactRequest(
  requestId: string,
): Promise<CompleteContactRequestResponse> {
  return apiRequest<CompleteContactRequestResponse>(
    getRequestPath(requestId, "complete"),
    {
      method: "PATCH",
    },
  );
}

/*
 * ============================================================
 * ANNULER UNE DEMANDE EN ATTENTE
 * ============================================================
 *
 * PATCH /contact-requests/:id/cancel
 *
 * Réservé au client propriétaire.
 */

export async function cancelContactRequest(
  requestId: string,
): Promise<ContactRequest> {
  return apiRequest<ContactRequest>(
    getRequestPath(requestId, "cancel"),
    {
      method: "PATCH",
    },
  );
}

/*
 * ============================================================
 * DEMANDER UNE ANNULATION
 * ============================================================
 *
 * PATCH /contact-requests/:id/request-cancellation
 *
 * Réservé au client propriétaire.
 *
 * L'administration doit ensuite valider
 * ou refuser l'annulation.
 */

export async function requestContactRequestCancellation(
  requestId: string,
  reason: string,
): Promise<ContactRequest> {
  const cleanReason = reason.trim();

  if (cleanReason.length < 5) {
    throw new Error(
      "Veuillez renseigner un motif d'au moins 5 caractères.",
    );
  }

  if (cleanReason.length > 1000) {
    throw new Error(
      "Le motif ne doit pas dépasser 1 000 caractères.",
    );
  }

  return apiRequest<ContactRequest>(
    getRequestPath(
      requestId,
      "request-cancellation",
    ),
    {
      method: "PATCH",

      body: {
        reason: cleanReason,
      },
    },
  );
}

/*
 * ============================================================
 * LIBELLÉS DES STATUTS
 * ============================================================
 */

export function getContactRequestStatusLabel(
  status: ContactRequestStatus,
): string {
  switch (status) {
    case "PENDING":
      return "En attente";

    case "ACCEPTED":
      return "En cours";

    case "COMPLETED":
      return "Effectuée";

    case "REJECTED":
      return "Refusée";

    case "CANCELLED":
      return "Annulée";

    default:
      return "Inconnu";
  }
}

/*
 * ============================================================
 * LIBELLÉS DES COMMISSIONS
 * ============================================================
 */

export function getContactRequestCommissionLabel(
  status?: CommissionStatus | null,
): string {
  switch (status) {
    case "RESERVED":
      return "Commission réservée";

    case "WAIVED":
      return "Essai gratuit";

    case "DEBITED":
      return "Commission débitée";

    case "RELEASED":
      return "Commission libérée";

    default:
      return "Non définie";
  }
}

/*
 * ============================================================
 * LIBELLÉS DES ANNULATIONS
 * ============================================================
 */

export function getContactRequestCancellationLabel(
  status?: CancellationStatus | null,
): string {
  switch (status) {
    case "PENDING":
      return "Annulation en attente";

    case "APPROVED":
      return "Annulation approuvée";

    case "REJECTED":
      return "Annulation refusée";

    default:
      return "Aucune demande d'annulation";
  }
}

/*
 * ============================================================
 * FORMATAGE DES MONTANTS
 * ============================================================
 */

export function formatContactRequestAmount(
  amount?: number | null,
): string {
  if (
    amount === undefined ||
    amount === null ||
    !Number.isFinite(amount)
  ) {
    return "À discuter";
  }

  return `${amount.toLocaleString("fr-FR")} F CFA`;
}

/*
 * ============================================================
 * FORMATAGE DU TAUX
 * ============================================================
 *
 * 1500 points de base = 15 %
 */

export function formatContactRequestCommissionRate(
  commissionRateBps?: number | null,
): string {
  if (
    commissionRateBps === undefined ||
    commissionRateBps === null ||
    !Number.isFinite(commissionRateBps)
  ) {
    return "—";
  }

  return `${(
    commissionRateBps / 100
  ).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} %`;
}

/*
 * ============================================================
 * FORMATAGE DES DATES
 * ============================================================
 */

export function formatContactRequestDate(
  value?: string | null,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Bamako",
  }).format(date);
}

/*
 * ============================================================
 * VÉRIFIER SI LA PRESTATION PEUT ÊTRE TERMINÉE
 * ============================================================
 */

export function canCompleteContactRequest(
  request: ContactRequest,
): boolean {
  return (
    request.status === "ACCEPTED" &&
    (
      request.commissionStatus === "RESERVED" ||
      request.commissionStatus === "WAIVED"
    ) &&
    request.cancellationStatus !== "PENDING"
  );
}

/*
 * ============================================================
 * EXPORT GLOBAL
 * ============================================================
 */

export const contactRequestService = {
  createContactRequest,

  createAuthenticatedContactRequest,

  createGuestContactRequest,

  getMyContactRequests,
  getMyContactRequestById,
  getReceivedContactRequests,

  getContactRequestEligibility,

  acceptContactRequest,

  rejectContactRequest,

  completeContactRequest,

  cancelContactRequest,

  requestContactRequestCancellation,

  getContactRequestStatusLabel,

  getContactRequestCommissionLabel,

  getContactRequestCancellationLabel,

  formatContactRequestAmount,

  formatContactRequestCommissionRate,

  formatContactRequestDate,

  canCompleteContactRequest,
};

export default contactRequestService;
