
import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type PromotionStatus =
  | "ACTIVE"
  | "SCHEDULED"
  | "EXPIRED"
  | "DISABLED";

export type ShopPromotion = {
  id: string;
  shopId?: string;

  title: string;
  description?: string | null;
  imageUrl?: string | null;

  discountPercent?: number | null;

  oldPrice?: number | null;
  newPrice?: number | null;

  startsAt: string;
  endsAt: string;

  isActive: boolean;

  currency?: string;

  status?: PromotionStatus;

  isExpired?: boolean;
  isScheduled?: boolean;
  isCurrentlyActive?: boolean;

  hasDiscount?: boolean;

  savedAmount?: number | null;

  remainingSeconds?: number;
  remainingDays?: number;

  endingSoon?: boolean;

  createdAt: string;
  updatedAt?: string;

  shop?: {
    id: string;
    name: string;
    slug?: string;
    logoUrl?: string | null;
    city?: string;
    phone?: string;
    whatsapp?: string | null;
  };
};

// =====================================================
// PAYLOAD DE CRÉATION
// =====================================================

export type CreateShopPromotionPayload = {
  title: string;

  description?: string;
  imageUrl?: string;

  discountPercent?: number;

  oldPrice?: number;
  newPrice?: number;

  startsAt?: string;
  endsAt: string;

  isActive?: boolean;
};

// =====================================================
// PAYLOAD DE MODIFICATION
// =====================================================

export type UpdateShopPromotionPayload =
  Partial<
    Omit<
      CreateShopPromotionPayload,
      | "description"
      | "imageUrl"
      | "discountPercent"
      | "oldPrice"
      | "newPrice"
    >
  > & {
    description?: string | null;
    imageUrl?: string | null;

    discountPercent?: number | null;

    oldPrice?: number | null;
    newPrice?: number | null;
  };

// =====================================================
// RÉPONSES API
// =====================================================

export type PromotionPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;

  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
};

export type ShopPromotionsResponse = {
  promotions: ShopPromotion[];
  meta: PromotionPagination;
};

export type PromotionMutationResponse = {
  message: string;
  promotion: ShopPromotion;
};

export type MessageResponse = {
  message: string;
};

// =====================================================
// LIBELLÉS DES STATUTS
// =====================================================

export const PROMOTION_STATUS_LABELS: Record<
  PromotionStatus,
  string
> = {
  ACTIVE: "En cours",
  SCHEDULED: "Programmée",
  EXPIRED: "Expirée",
  DISABLED: "Désactivée",
};

export const PROMOTION_STATUS_STYLES: Record<
  PromotionStatus,
  string
> = {
  ACTIVE:
    "bg-emerald-50 text-emerald-700 border-emerald-100",

  SCHEDULED:
    "bg-blue-50 text-blue-700 border-blue-100",

  EXPIRED:
    "bg-red-50 text-red-600 border-red-100",

  DISABLED:
    "bg-slate-100 text-slate-600 border-slate-200",
};

// =====================================================
// AUTHENTIFICATION
// =====================================================

function getAccessToken(): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Session administrateur indisponible."
    );
  }

  const token =
    localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Veuillez vous connecter."
    );
  }

  return token;
}

// =====================================================
// REQUÊTES API
// =====================================================

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAccessToken();

  const headers = new Headers(
    options.headers
  );

  headers.set(
    "Authorization",
    `Bearer ${token}`
  );

  headers.set(
    "Accept",
    "application/json"
  );

  if (options.body) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers,
      cache: "no-store",
    }
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Votre session a expiré. Veuillez vous reconnecter."
      );
    }

    if (response.status === 403) {
      throw new Error(
        "Vous n'avez pas les autorisations nécessaires."
      );
    }

    if (response.status === 404) {
      throw new Error(
        "La promotion ou la boutique est introuvable."
      );
    }

    const message = data?.message;

    throw new Error(
      Array.isArray(message)
        ? message.join("\n")
        : typeof message === "string"
          ? message
          : "Une erreur est survenue."
    );
  }

  return data as T;
}

// =====================================================
// RÉCUPÉRER LES PROMOTIONS D'UNE BOUTIQUE
// =====================================================

export async function getManagedShopPromotions(
  shopId: string,
  page = 1,
  limit = 20
): Promise<ShopPromotionsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest<ShopPromotionsResponse>(
    `/shops/${encodeURIComponent(shopId)}/promotions/manage?${params.toString()}`
  );
}

// =====================================================
// AJOUTER UNE PROMOTION
// =====================================================

export async function createShopPromotion(
  shopId: string,
  payload: CreateShopPromotionPayload
): Promise<PromotionMutationResponse> {
  return apiRequest<PromotionMutationResponse>(
    `/shops/${encodeURIComponent(shopId)}/promotions`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// MODIFIER UNE PROMOTION
// =====================================================

export async function updateShopPromotion(
  promotionId: string,
  payload: UpdateShopPromotionPayload
): Promise<PromotionMutationResponse> {
  return apiRequest<PromotionMutationResponse>(
    `/shops/promotions/${encodeURIComponent(promotionId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// ACTIVER OU DÉSACTIVER UNE PROMOTION
// =====================================================

export async function toggleShopPromotionStatus(
  promotionId: string
): Promise<PromotionMutationResponse> {
  return apiRequest<PromotionMutationResponse>(
    `/shops/promotions/${encodeURIComponent(promotionId)}/toggle`,
    {
      method: "PATCH",
    }
  );
}

// =====================================================
// SUPPRIMER UNE PROMOTION
// =====================================================

export async function deleteShopPromotion(
  promotionId: string
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(
    `/shops/promotions/${encodeURIComponent(promotionId)}`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// PROLONGER UNE PROMOTION
// =====================================================

export async function extendShopPromotion(
  promotionId: string,
  endsAt: string
): Promise<PromotionMutationResponse> {
  const endDate = new Date(endsAt);

  if (
    Number.isNaN(endDate.getTime()) ||
    endDate.getTime() <= Date.now()
  ) {
    throw new Error(
      "La nouvelle date de fin doit être dans le futur."
    );
  }

  return updateShopPromotion(
    promotionId,
    {
      endsAt: endDate.toISOString(),
    }
  );
}

// =====================================================
// CALCUL DU STATUT
// =====================================================

export function getPromotionStatus(
  promotion: ShopPromotion,
  now: Date = new Date()
): PromotionStatus {
  if (!promotion.isActive) {
    return "DISABLED";
  }

  const startsAt = new Date(
    promotion.startsAt
  ).getTime();

  const endsAt = new Date(
    promotion.endsAt
  ).getTime();

  const currentTime = now.getTime();

  if (
    !Number.isFinite(startsAt) ||
    !Number.isFinite(endsAt) ||
    endsAt <= startsAt
  ) {
    return "DISABLED";
  }

  if (endsAt <= currentTime) {
    return "EXPIRED";
  }

  if (startsAt > currentTime) {
    return "SCHEDULED";
  }

  return "ACTIVE";
}

// =====================================================
// VÉRIFIER SI UNE PROMOTION EST EXPIRÉE
// =====================================================

export function isPromotionExpired(
  promotion: ShopPromotion
): boolean {
  return (
    new Date(promotion.endsAt).getTime() <=
    Date.now()
  );
}

// =====================================================
// CALCUL DU POURCENTAGE DE RÉDUCTION
// =====================================================

export function calculateDiscountPercent(
  oldPrice?: number | null,
  newPrice?: number | null
): number | null {
  if (
    oldPrice == null ||
    newPrice == null ||
    !Number.isSafeInteger(oldPrice) ||
    !Number.isSafeInteger(newPrice) ||
    oldPrice <= 0 ||
    newPrice < 0 ||
    newPrice >= oldPrice
  ) {
    return null;
  }

  return Math.floor(
    ((oldPrice - newPrice) / oldPrice) * 100
  );
}

// =====================================================
// CALCUL DU NOUVEAU PRIX
// =====================================================

export function calculatePromotionPrice(
  oldPrice: number,
  discountPercent: number
): number | null {
  if (
    !Number.isSafeInteger(oldPrice) ||
    oldPrice <= 0 ||
    !Number.isInteger(discountPercent) ||
    discountPercent < 1 ||
    discountPercent > 100
  ) {
    return null;
  }

  return Math.floor(
    oldPrice * (100 - discountPercent) / 100
  );
}

// =====================================================
// RÉCUPÉRER LA RÉDUCTION
// =====================================================

export function getPromotionDiscount(
  promotion: ShopPromotion
): number | null {
  if (
    promotion.oldPrice != null &&
    promotion.newPrice != null
  ) {
    return calculateDiscountPercent(
      promotion.oldPrice,
      promotion.newPrice
    );
  }

  return promotion.discountPercent ?? null;
}

// =====================================================
// CALCUL DU MONTANT ÉCONOMISÉ
// =====================================================

export function calculateSavedAmount(
  oldPrice?: number | null,
  newPrice?: number | null
): number | null {
  if (
    oldPrice == null ||
    newPrice == null ||
    !Number.isSafeInteger(oldPrice) ||
    !Number.isSafeInteger(newPrice) ||
    newPrice < 0 ||
    oldPrice <= newPrice
  ) {
    return null;
  }

  return oldPrice - newPrice;
}

// =====================================================
// FORMATAGE DES PRIX
// =====================================================

export function formatPromotionAmount(
  amount?: number | null
): string {
  if (
    amount == null ||
    !Number.isFinite(amount)
  ) {
    return "Non renseigné";
  }

  return (
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 0,
    }).format(amount) + " FCFA"
  );
}

// =====================================================
// FORMATAGE DES DATES
// =====================================================

export function formatPromotionDate(
  value?: string | null,
  withTime = true
): string {
  if (!value) {
    return "Non renseignée";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date invalide";
  }

  const options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Bamako",
  };

  if (withTime) {
    options.hour = "2-digit";
    options.minute = "2-digit";
    options.hourCycle = "h23";
  }

  return new Intl.DateTimeFormat(
    "fr-FR",
    options
  ).format(date);
}

// =====================================================
// CONVERSION POUR DATETIME-LOCAL
// HEURE DU MALI : UTC+0
// =====================================================

export function toPromotionDateTimeInput(
  value: string | Date
): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 16);
}

// =====================================================
// CONVERSION VERS ISO POUR LE BACKEND
// =====================================================

export function fromPromotionDateTimeInput(
  value: string
): string {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
  ) {
    throw new Error(
      "Veuillez renseigner une date valide."
    );
  }

  const date = new Date(`${value}:00Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 16) !== value
  ) {
    throw new Error(
      "La date renseignée est invalide."
    );
  }

  return date.toISOString();
}

// =====================================================
// TEMPS RESTANT
// =====================================================

export type PromotionRemainingTime = {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
};

export function getPromotionRemainingTime(
  endsAt: string,
  now: Date = new Date()
): PromotionRemainingTime {
  const end = new Date(endsAt).getTime();

  const difference =
    Number.isFinite(end)
      ? end - now.getTime()
      : 0;

  const totalSeconds = Math.max(
    0,
    Math.ceil(difference / 1000)
  );

  return {
    totalSeconds,

    days: Math.floor(
      totalSeconds / 86400
    ),

    hours: Math.floor(
      (totalSeconds % 86400) / 3600
    ),

    minutes: Math.floor(
      (totalSeconds % 3600) / 60
    ),

    seconds: totalSeconds % 60,

    isExpired: difference <= 0,
  };
}

// =====================================================
// FORMATAGE DU TEMPS RESTANT
// =====================================================

export function formatPromotionRemainingTime(
  endsAt: string,
  now: Date = new Date()
): string {
  const remaining =
    getPromotionRemainingTime(
      endsAt,
      now
    );

  if (remaining.isExpired) {
    return "Promotion expirée";
  }

  if (remaining.days > 0) {
    return `${remaining.days} j ${remaining.hours} h`;
  }

  if (remaining.hours > 0) {
    return `${remaining.hours} h ${remaining.minutes} min`;
  }

  if (remaining.minutes > 0) {
    return `${remaining.minutes} min`;
  }

  return "Moins d'une minute";
}

// =====================================================
// PROMOTIONS QUI SE TERMINENT BIENTÔT
// =====================================================

export function isPromotionEndingSoon(
  promotion: ShopPromotion,
  days = 3,
  now: Date = new Date()
): boolean {
  if (
    getPromotionStatus(
      promotion,
      now
    ) !== "ACTIVE"
  ) {
    return false;
  }

  const remaining =
    getPromotionRemainingTime(
      promotion.endsAt,
      now
    );

  return (
    remaining.totalSeconds > 0 &&
    remaining.totalSeconds <=
      days * 86400
  );
}

// =====================================================
// PROGRESSION DE LA PROMOTION
// =====================================================

export function getPromotionProgress(
  promotion: ShopPromotion,
  now: Date = new Date()
): number {
  const start = new Date(
    promotion.startsAt
  ).getTime();

  const end = new Date(
    promotion.endsAt
  ).getTime();

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return 0;
  }

  const progress =
    ((now.getTime() - start) /
      (end - start)) * 100;

  return Math.min(
    100,
    Math.max(
      0,
      Math.round(progress)
    )
  );
}

// =====================================================
// VALIDATION DES PRIX
// =====================================================

export function validatePromotionPrices(
  oldPrice?: number | null,
  newPrice?: number | null,
  discountPercent?: number | null
): string | null {
  const max = 2147483647;

  if (
    oldPrice != null &&
    (
      !Number.isInteger(oldPrice) ||
      oldPrice <= 0 ||
      oldPrice > max
    )
  ) {
    return "L'ancien prix est invalide.";
  }

  if (
    newPrice != null &&
    (
      !Number.isInteger(newPrice) ||
      newPrice < 0 ||
      newPrice > max
    )
  ) {
    return "Le nouveau prix est invalide.";
  }

  if (
    oldPrice != null &&
    newPrice == null
  ) {
    return "Veuillez renseigner le nouveau prix.";
  }

  if (
    oldPrice != null &&
    newPrice != null &&
    newPrice >= oldPrice
  ) {
    return "Le nouveau prix doit être inférieur à l'ancien prix.";
  }

  if (
    discountPercent != null &&
    (
      !Number.isInteger(discountPercent) ||
      discountPercent < 1 ||
      discountPercent > 100
    )
  ) {
    return "La réduction doit être comprise entre 1 et 100 %.";
  }

  return null;
}

// =====================================================
// VALIDATION DES DATES
// =====================================================

export function validatePromotionDates(
  startsAt: string,
  endsAt: string,
  requireFutureEnd = true
): string | null {
  const start = new Date(
    startsAt
  ).getTime();

  const end = new Date(
    endsAt
  ).getTime();

  if (!Number.isFinite(start)) {
    return "La date de début est invalide.";
  }

  if (!Number.isFinite(end)) {
    return "La date de fin est invalide.";
  }

  if (end <= start) {
    return "La date de fin doit être postérieure à la date de début.";
  }

  if (
    requireFutureEnd &&
    end <= Date.now()
  ) {
    return "La date de fin doit être dans le futur.";
  }

  return null;
}

// =====================================================
// STATISTIQUES
// =====================================================

export function getPromotionStatistics(
  promotions: ShopPromotion[],
  now: Date = new Date()
) {
  return {
    total: promotions.length,

    active: promotions.filter(
      (promotion) =>
        getPromotionStatus(
          promotion,
          now
        ) === "ACTIVE"
    ).length,

    scheduled: promotions.filter(
      (promotion) =>
        getPromotionStatus(
          promotion,
          now
        ) === "SCHEDULED"
    ).length,

    expired: promotions.filter(
      (promotion) =>
        getPromotionStatus(
          promotion,
          now
        ) === "EXPIRED"
    ).length,

    disabled: promotions.filter(
      (promotion) =>
        getPromotionStatus(
          promotion,
          now
        ) === "DISABLED"
    ).length,

    endingSoon: promotions.filter(
      (promotion) =>
        isPromotionEndingSoon(
          promotion,
          3,
          now
        )
    ).length,
  };
}
