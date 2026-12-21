import { API_URL } from "./api.config";

export type ProviderVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export type GemTransactionType =
  | "BONUS"
  | "PURCHASE"
  | "CONSUMPTION"
  | "REFUND"
  | "ADJUSTMENT";

export type AdminGemTransaction = {
  id: string;
  providerId: string;

  type: GemTransactionType;

  amount: number;

  description: string | null;

  createdAt: string;
};

export type CompletedMission = {
  id: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  description: string;
  budget: number | null;
  status: "COMPLETED";
  createdAt: string;
  updatedAt: string;

  client: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
  };
};

export type AdminProvider = {
  id: string;
  userId: string;

  jobTitle: string;
  category: string;

  city: string;
  district: string | null;

  experience: number | null;
  priceFrom: number | null;
  description: string | null;

  /*
   * Gems
   */
  gemBalance: number;

  gemTransactions?: AdminGemTransaction[];

  /*
   * Validation admin
   */
  isVerified: boolean;

  verificationStatus:
    ProviderVerificationStatus;

  rejectionReason: string | null;

  verifiedAt: string | null;

  verifiedById: string | null;

  /*
   * Statistiques
   */
  missionsDone: number;

  rating: number;

  /*
   * Dates
   */
  createdAt: string;

  updatedAt: string;

  /*
   * Utilisateur lié
   */
  user: {
    id: string;

    fullName: string;

    email: string;

    phone: string | null;

    role: "PROVIDER";

    createdAt: string;
  };

  /*
   * Missions terminées
   */
  assignedMissions?: CompletedMission[];
};

type ApiErrorBody = {
  message?: string | string[];
};

export class AdminProvidersApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);

    this.name =
      "AdminProvidersApiError";
  }
}

function getAccessToken(): string {
  if (
    typeof window ===
    "undefined"
  ) {
    throw new AdminProvidersApiError(
      "Cette opération doit être effectuée depuis le navigateur.",
      500,
    );
  }

  const token =
    localStorage.getItem(
      "access_token",
    );

  if (!token) {
    throw new AdminProvidersApiError(
      "Votre session administrateur est introuvable.",
      401,
    );
  }

  return token;
}

async function parseErrorMessage(
  response: Response,
  defaultMessage: string,
): Promise<never> {
  const body =
    (await response
      .json()
      .catch(
        () => ({}),
      )) as ApiErrorBody;

  const message =
    Array.isArray(
      body.message,
    )
      ? body.message.join(
          " ",
        )
      : body.message;

  throw new AdminProvidersApiError(
    message ||
      defaultMessage,

    response.status,
  );
}

export async function getAdminProviders(): Promise<
  AdminProvider[]
> {
  if (
    typeof window ===
    "undefined"
  ) {
    return [];
  }

  const token =
    getAccessToken();

  const response =
    await fetch(
      `${API_URL}/admin/providers`,
      {
        method: "GET",

        headers: {
          Authorization:
            `Bearer ${token}`,
        },

        cache:
          "no-store",
      },
    );

  if (!response.ok) {
    return parseErrorMessage(
      response,
      "Impossible de charger les prestataires.",
    );
  }

  const body =
    (await response
      .json()
      .catch(
        () => null,
      )) as
      | AdminProvider[]
      | null;

  if (
    !Array.isArray(
      body,
    )
  ) {
    throw new AdminProvidersApiError(
      "La réponse reçue pour les prestataires est invalide.",
      500,
    );
  }

  return body;
}

export async function getAdminProvider(
  id: string,
): Promise<AdminProvider> {
  const token =
    getAccessToken();

  const response =
    await fetch(
      `${API_URL}/admin/providers/${encodeURIComponent(
        id,
      )}`,
      {
        method: "GET",

        headers: {
          Authorization:
            `Bearer ${token}`,
        },

        cache:
          "no-store",
      },
    );

  if (!response.ok) {
    return parseErrorMessage(
      response,
      "Impossible de charger ce prestataire.",
    );
  }

  return (
    (await response.json()) as AdminProvider
  );
}

export async function approveAdminProvider(
  id: string,
): Promise<AdminProvider> {
  const token = getAccessToken();

  const response = await fetch(
    `${API_URL}/admin/providers/${encodeURIComponent(
      id,
    )}/approve`,
    {
      method: "PATCH",

      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },

      cache: "no-store",
    },
  );

  if (!response.ok) {
    return parseErrorMessage(
      response,
      "Impossible de valider ce profil prestataire.",
    );
  }

  const body = (await response.json()) as {
    message: string;

    welcomeBonusGranted: boolean;

    provider: AdminProvider;
  };

  return body.provider;
}

export async function rejectAdminProvider(
  id: string,
  reason: string,
): Promise<AdminProvider> {
  const cleanReason =
    reason.trim();

  if (!cleanReason) {
    throw new AdminProvidersApiError(
      "Le motif du refus est obligatoire.",
      400,
    );
  }

  const token =
    getAccessToken();

  const response =
    await fetch(
      `${API_URL}/admin/providers/${encodeURIComponent(
        id,
      )}/reject`,
      {
        method: "PATCH",

        headers: {
          Authorization:
            `Bearer ${token}`,

          "Content-Type":
            "application/json",
        },

        body:
          JSON.stringify({
            reason:
              cleanReason,
          }),

        cache:
          "no-store",
      },
    );

  if (!response.ok) {
    return parseErrorMessage(
      response,
      "Impossible de refuser ce profil prestataire.",
    );
  }

  return (
    (await response.json()) as AdminProvider
  );
}

export async function grantAdminProviderGems(
  id: string,
  amount: number,
  reason?: string,
): Promise<AdminProvider> {
  const token = getAccessToken();

  const response = await fetch(
    `${API_URL}/admin/providers/${encodeURIComponent(
      id,
    )}/gems/grant`,
    {
      method: "PATCH",

      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        amount,
        reason:
          reason?.trim() ||
          undefined,
      }),

      cache: "no-store",
    },
  );

  if (!response.ok) {
    return parseErrorMessage(
      response,
      "Impossible d’offrir les Gems à ce prestataire.",
    );
  }

  const body = (await response.json()) as {
    message: string;
    provider: AdminProvider;
  };

  return body.provider;
}