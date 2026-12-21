
import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type ProductCondition =
  | "NEW"
  | "USED"
  | "REFURBISHED";

export type RentalPriceUnit =
  | "HOUR"
  | "DAY"
  | "WEEK"
  | "MONTH";

export type RentalEquipment = {
  id: string;
  shopId?: string;

  name: string;
  description?: string | null;
  category?: string | null;
  brand?: string | null;
  model?: string | null;

  condition: ProductCondition;

  price: number | null;
  priceUnit: RentalPriceUnit;
  currency: string;

  depositAmount?: number | null;
  minimumDuration: number;

  withOperator: boolean;
  deliveryAvailable: boolean;

  quantity: number;
  isAvailable: boolean;

  imageUrl?: string | null;
  images: string[];

  isActive: boolean;

  priceUnitLabel?: string;
  priceOnRequest?: boolean;
  depositRequired?: boolean | null;
  depositOnRequest?: boolean;

  minimumRentalCost?: number | null;
  minimumTotalCost?: number | null;

  createdAt: string;
  updatedAt?: string;
};

// =====================================================
// PAYLOAD DE CRÉATION
// =====================================================

export type CreateRentalEquipmentPayload = {
  name: string;
  description?: string;
  category?: string;
  brand?: string;
  model?: string;

  condition?: ProductCondition;

  price?: number;
  priceUnit?: RentalPriceUnit;

  depositAmount?: number;
  minimumDuration?: number;

  withOperator?: boolean;
  deliveryAvailable?: boolean;

  quantity?: number;
  isAvailable?: boolean;

  imageUrl?: string;
  images?: string[];

  isActive?: boolean;
};

// =====================================================
// PAYLOAD DE MODIFICATION
// =====================================================

export type UpdateRentalEquipmentPayload =
  Partial<
    Omit<
      CreateRentalEquipmentPayload,
      | "price"
      | "depositAmount"
      | "description"
      | "category"
      | "brand"
      | "model"
      | "imageUrl"
    >
  > & {
    price?: number | null;
    depositAmount?: number | null;

    description?: string | null;
    category?: string | null;
    brand?: string | null;
    model?: string | null;
    imageUrl?: string | null;
  };

// =====================================================
// RÉPONSES API
// =====================================================

export type RentalPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;

  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
};

export type RentalEquipmentsResponse = {
  equipments: RentalEquipment[];
  meta: RentalPagination;
};

export type RentalMutationResponse = {
  message: string;
  equipment: RentalEquipment;
};

export type MessageResponse = {
  message: string;
};

// =====================================================
// LIBELLÉS
// =====================================================

export const RENTAL_PRICE_UNIT_LABELS: Record<
  RentalPriceUnit,
  string
> = {
  HOUR: "Heure",
  DAY: "Jour",
  WEEK: "Semaine",
  MONTH: "Mois",
};

export const RENTAL_PRICE_UNIT_SUFFIXES: Record<
  RentalPriceUnit,
  string
> = {
  HOUR: "heure",
  DAY: "jour",
  WEEK: "semaine",
  MONTH: "mois",
};

export const RENTAL_CONDITION_LABELS: Record<
  ProductCondition,
  string
> = {
  NEW: "Neuf",
  USED: "Occasion",
  REFURBISHED: "Reconditionné",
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
        "L'équipement ou la boutique est introuvable."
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
// RÉCUPÉRER LES ÉQUIPEMENTS D'UNE BOUTIQUE
// =====================================================

export async function getManagedRentalEquipments(
  shopId: string,
  page = 1,
  limit = 20
): Promise<RentalEquipmentsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest<RentalEquipmentsResponse>(
    `/shops/${encodeURIComponent(shopId)}/rentals/manage?${params.toString()}`
  );
}

// =====================================================
// AJOUTER UN ÉQUIPEMENT
// =====================================================

export async function createRentalEquipment(
  shopId: string,
  payload: CreateRentalEquipmentPayload
): Promise<RentalMutationResponse> {
  return apiRequest<RentalMutationResponse>(
    `/shops/${encodeURIComponent(shopId)}/rentals`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// MODIFIER UN ÉQUIPEMENT
// =====================================================

export async function updateRentalEquipment(
  equipmentId: string,
  payload: UpdateRentalEquipmentPayload
): Promise<RentalMutationResponse> {
  return apiRequest<RentalMutationResponse>(
    `/shops/rentals/${encodeURIComponent(equipmentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// ACTIVER OU DÉSACTIVER UN ÉQUIPEMENT
// =====================================================

export async function toggleRentalEquipmentStatus(
  equipmentId: string
): Promise<RentalMutationResponse> {
  return apiRequest<RentalMutationResponse>(
    `/shops/rentals/${encodeURIComponent(equipmentId)}/toggle`,
    {
      method: "PATCH",
    }
  );
}

// =====================================================
// MODIFIER LA DISPONIBILITÉ
// =====================================================

export async function setRentalEquipmentAvailability(
  equipmentId: string,
  isAvailable: boolean
): Promise<RentalMutationResponse> {
  return updateRentalEquipment(
    equipmentId,
    {
      isAvailable,
    }
  );
}

// =====================================================
// MODIFIER LA QUANTITÉ DISPONIBLE
// =====================================================

export async function updateRentalEquipmentQuantity(
  equipmentId: string,
  quantity: number
): Promise<RentalMutationResponse> {
  if (
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > 2147483647
  ) {
    throw new Error(
      "La quantité doit être un entier positif ou nul."
    );
  }

  return updateRentalEquipment(
    equipmentId,
    {
      quantity,
      ...(quantity === 0
        ? { isAvailable: false }
        : {}),
    }
  );
}

// =====================================================
// SUPPRIMER UN ÉQUIPEMENT
// =====================================================

export async function deleteRentalEquipment(
  equipmentId: string
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(
    `/shops/rentals/${encodeURIComponent(equipmentId)}`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// FORMATAGE DES MONTANTS
// =====================================================

export function formatRentalAmount(
  amount?: number | null
): string {
  if (
    amount == null ||
    !Number.isFinite(amount)
  ) {
    return "Sur demande";
  }

  return (
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 0,
    }).format(amount) + " FCFA"
  );
}

// =====================================================
// FORMATAGE DU TARIF DE LOCATION
// =====================================================

export function formatRentalPrice(
  price?: number | null,
  priceUnit: RentalPriceUnit = "DAY"
): string {
  if (price == null) {
    return "Prix sur demande";
  }

  return `${formatRentalAmount(price)} / ${
    RENTAL_PRICE_UNIT_SUFFIXES[priceUnit]
  }`;
}

// =====================================================
// FORMATAGE DE LA CAUTION
// =====================================================

export function formatRentalDeposit(
  depositAmount?: number | null
): string {
  if (depositAmount == null) {
    return "Caution sur demande";
  }

  if (depositAmount === 0) {
    return "Sans caution";
  }

  return formatRentalAmount(
    depositAmount
  );
}

// =====================================================
// FORMATAGE DE LA DURÉE
// =====================================================

export function formatRentalDuration(
  duration: number,
  priceUnit: RentalPriceUnit
): string {
  const labels: Record<
    RentalPriceUnit,
    [string, string]
  > = {
    HOUR: ["heure", "heures"],
    DAY: ["jour", "jours"],
    WEEK: ["semaine", "semaines"],
    MONTH: ["mois", "mois"],
  };

  const label =
    labels[priceUnit][
      duration === 1 ? 0 : 1
    ];

  return `${duration} ${label}`;
}

// =====================================================
// CALCUL DU COÛT DE LOCATION
// =====================================================

export type RentalCost = {
  duration: number;
  rentalCost: number | null;
  depositAmount: number | null;
  totalCost: number | null;
};

export function calculateRentalCost(
  price: number | null | undefined,
  duration: number,
  depositAmount?: number | null,
  minimumDuration = 1
): RentalCost {
  if (
    !Number.isSafeInteger(minimumDuration) ||
    minimumDuration < 1
  ) {
    throw new Error(
      "La durée minimale est invalide."
    );
  }

  if (
    !Number.isSafeInteger(duration) ||
    duration < minimumDuration
  ) {
    throw new Error(
      `La durée doit être supérieure ou égale à ${minimumDuration}.`
    );
  }

  if (
    price != null &&
    (
      !Number.isSafeInteger(price) ||
      price < 0
    )
  ) {
    throw new Error(
      "Le tarif de location est invalide."
    );
  }

  if (
    depositAmount != null &&
    (
      !Number.isSafeInteger(depositAmount) ||
      depositAmount < 0
    )
  ) {
    throw new Error(
      "Le montant de la caution est invalide."
    );
  }

  const rentalCost =
    price == null
      ? null
      : price * duration;

  const totalCost =
    rentalCost == null ||
    depositAmount == null
      ? null
      : rentalCost + depositAmount;

  if (
    (
      rentalCost != null &&
      !Number.isSafeInteger(rentalCost)
    ) ||
    (
      totalCost != null &&
      !Number.isSafeInteger(totalCost)
    )
  ) {
    throw new Error(
      "Le montant calculé dépasse la limite autorisée."
    );
  }

  return {
    duration,
    rentalCost,
    depositAmount: depositAmount ?? null,
    totalCost,
  };
}

// =====================================================
// CALCUL DU COÛT MINIMAL
// =====================================================

export function calculateMinimumRentalCost(
  equipment: RentalEquipment
): RentalCost {
  return calculateRentalCost(
    equipment.price,
    equipment.minimumDuration,
    equipment.depositAmount,
    equipment.minimumDuration
  );
}

// =====================================================
// VÉRIFIER LA DISPONIBILITÉ
// =====================================================

export function isRentalEquipmentAvailable(
  equipment: RentalEquipment
): boolean {
  return (
    equipment.isActive &&
    equipment.isAvailable &&
    equipment.quantity > 0
  );
}
