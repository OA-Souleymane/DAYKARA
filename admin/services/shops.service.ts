
import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type ShopVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type ShopType =
  | "RETAIL"
  | "WHOLESALE"
  | "SUPPLIER"
  | "RENTAL"
  | "MIXED";

export type ShopCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;

  _count?: {
    shops: number;
  };
};

export type ShopOpeningHour = {
  id: string;
  shopId: string;
  dayOfWeek: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
};

export type Shop = {
  id: string;
  ownerId?: string | null;
  categoryId?: string;

  name: string;
  slug: string;
  description?: string | null;
  type: ShopType;

  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  website?: string | null;

  country: string;
  city: string;
  district?: string | null;
  address?: string | null;

  latitude?: number | null;
  longitude?: number | null;

  logoUrl?: string | null;
  coverUrl?: string | null;
  images: string[];

  registrationNumber?: string | null;
  taxNumber?: string | null;

  offersSales: boolean;
  offersRental: boolean;
  offersDelivery: boolean;
  offersWholesale: boolean;

  verificationStatus: ShopVerificationStatus;

  verifiedAt?: string | null;
  verifiedById?: string | null;
  rejectionReason?: string | null;

  isActive: boolean;
  isFeatured: boolean;
  featuredUntil?: string | null;

  viewsCount: number;

  createdAt: string;
  updatedAt?: string;

  category?: ShopCategory;

  owner?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string | null;
  } | null;

  openingHours?: ShopOpeningHour[];

  _count?: {
    products?: number;
    rentalEquipments?: number;
    promotions?: number;
    reviews?: number;
  };
};

// =====================================================
// PAGINATION
// =====================================================

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
};

export type ShopsResponse = {
  shops: Shop[];
  meta: PaginationMeta;
};

export type ShopMutationResponse = {
  message: string;
  shop: Shop;
};

export type MessageResponse = {
  message: string;
};

// =====================================================
// FORMULAIRE BOUTIQUE
// =====================================================

export type CreateShopPayload = {
  categoryId: string;
  name: string;
  slug?: string;
  description?: string;

  type?: ShopType;

  phone: string;
  whatsapp?: string;
  email?: string;
  website?: string;

  country?: string;
  city: string;
  district?: string;
  address?: string;

  latitude?: number;
  longitude?: number;

  logoUrl?: string;
  coverUrl?: string;
  images?: string[];

  registrationNumber?: string;
  taxNumber?: string;

  offersSales?: boolean;
  offersRental?: boolean;
  offersDelivery?: boolean;
  offersWholesale?: boolean;
};

export type UpdateShopPayload =
  Partial<CreateShopPayload>;

// =====================================================
// FORMULAIRE CATÉGORIE
// =====================================================

export type CreateShopCategoryPayload = {
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  color?: string;
  isActive?: boolean;
  displayOrder?: number;
};

export type UpdateShopCategoryPayload =
  Partial<CreateShopCategoryPayload>;

// =====================================================
// AUTHENTIFICATION
// =====================================================

function getAccessToken(): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Cette opération nécessite une session administrateur."
    );
  }

  const token = localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
  }

  return token;
}

// =====================================================
// REQUÊTES HTTP
// =====================================================

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAccessToken();

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers,
      cache: "no-store",
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join("\n")
      : data?.message;

    if (response.status === 401) {
      throw new Error(
        "Session expirée. Veuillez vous reconnecter."
      );
    }

    if (response.status === 403) {
      throw new Error(
        message || "Vous n'êtes pas autorisé à effectuer cette opération."
      );
    }

    throw new Error(
      message ||
      `Une erreur est survenue (${response.status}).`
    );
  }

  return data as T;
}

// =====================================================
// LISTE DES BOUTIQUES
// =====================================================

export async function getAdminShops(
  page = 1,
  limit = 20
): Promise<ShopsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest<ShopsResponse>(
    `/shops/admin/list?${params.toString()}`
  );
}

// =====================================================
// DÉTAIL D'UNE BOUTIQUE
// =====================================================

export async function getAdminShopById(
  id: string
): Promise<Shop> {
  return apiRequest<Shop>(
    `/shops/admin/${encodeURIComponent(id)}`
  );
}

// =====================================================
// CRÉER UNE BOUTIQUE
// =====================================================

export async function createShop(
  payload: CreateShopPayload
): Promise<ShopMutationResponse> {
  return apiRequest<ShopMutationResponse>(
    "/shops/admin",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// MODIFIER UNE BOUTIQUE
// =====================================================

export async function updateShop(
  id: string,
  payload: UpdateShopPayload
): Promise<ShopMutationResponse> {
  return apiRequest<ShopMutationResponse>(
    `/shops/admin/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// VALIDATION ADMINISTRATIVE
// =====================================================

export async function verifyShop(
  id: string,
  status: ShopVerificationStatus,
  reason?: string
): Promise<ShopMutationResponse> {
  return apiRequest<ShopMutationResponse>(
    `/shops/admin/${encodeURIComponent(id)}/verify`,
    {
      method: "PATCH",
      body: JSON.stringify({
        status,
        reason,
      }),
    }
  );
}

// =====================================================
// APPROUVER UNE BOUTIQUE
// =====================================================

export async function approveShop(id: string) {
  return verifyShop(id, "APPROVED");
}

// =====================================================
// REJETER UNE BOUTIQUE
// =====================================================

export async function rejectShop(
  id: string,
  reason: string
) {
  if (!reason.trim()) {
    throw new Error(
      "Le motif du rejet est obligatoire."
    );
  }

  return verifyShop(
    id,
    "REJECTED",
    reason.trim()
  );
}

// =====================================================
// SUSPENDRE UNE BOUTIQUE
// =====================================================

export async function suspendShop(
  id: string,
  reason: string
) {
  if (!reason.trim()) {
    throw new Error(
      "Le motif de suspension est obligatoire."
    );
  }

  return verifyShop(
    id,
    "SUSPENDED",
    reason.trim()
  );
}

// =====================================================
// REMETTRE EN ATTENTE
// =====================================================

export async function resetShopVerification(
  id: string
) {
  return verifyShop(id, "PENDING");
}

// =====================================================
// ACTIVER / DÉSACTIVER UNE BOUTIQUE
// =====================================================

export async function toggleShopStatus(
  id: string
): Promise<ShopMutationResponse> {
  return apiRequest<ShopMutationResponse>(
    `/shops/admin/${encodeURIComponent(id)}/toggle`,
    {
      method: "PATCH",
    }
  );
}

// =====================================================
// SUPPRIMER UNE BOUTIQUE
// =====================================================

export async function deleteShop(
  id: string
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(
    `/shops/admin/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// LISTE DES CATÉGORIES
// =====================================================

export async function getAdminShopCategories():
  Promise<ShopCategory[]> {

  const data = await apiRequest<
    ShopCategory[] | { categories: ShopCategory[] }
  >("/shops/admin/categories");

  return Array.isArray(data)
    ? data
    : data.categories;
}

// =====================================================
// DÉTAIL D'UNE CATÉGORIE
// =====================================================

export async function getShopCategoryById(
  id: string
): Promise<ShopCategory> {
  return apiRequest<ShopCategory>(
    `/shops/admin/categories/${encodeURIComponent(id)}`
  );
}

// =====================================================
// CRÉER UNE CATÉGORIE
// =====================================================

export async function createShopCategory(
  payload: CreateShopCategoryPayload
) {
  return apiRequest<{
    message: string;
    category: ShopCategory;
  }>(
    "/shops/admin/categories",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// MODIFIER UNE CATÉGORIE
// =====================================================

export async function updateShopCategory(
  id: string,
  payload: UpdateShopCategoryPayload
) {
  return apiRequest<{
    message: string;
    category: ShopCategory;
  }>(
    `/shops/admin/categories/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// ACTIVER / DÉSACTIVER UNE CATÉGORIE
// =====================================================

export async function toggleShopCategoryStatus(
  id: string
) {
  return apiRequest<{
    message: string;
    category: ShopCategory;
  }>(
    `/shops/admin/categories/${encodeURIComponent(id)}/toggle`,
    {
      method: "PATCH",
    }
  );
}

// =====================================================
// SUPPRIMER UNE CATÉGORIE
// =====================================================

export async function deleteShopCategory(
  id: string
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(
    `/shops/admin/categories/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// LIBELLÉS DES STATUTS
// =====================================================

export const SHOP_STATUS_LABELS:
  Record<ShopVerificationStatus, string> = {
    PENDING: "En attente",
    APPROVED: "Validée",
    REJECTED: "Rejetée",
    SUSPENDED: "Suspendue",
  };

// =====================================================
// LIBELLÉS DES TYPES
// =====================================================

export const SHOP_TYPE_LABELS:
  Record<ShopType, string> = {
    RETAIL: "Commerce de détail",
    WHOLESALE: "Grossiste",
    SUPPLIER: "Fournisseur",
    RENTAL: "Location de matériel",
    MIXED: "Commerce mixte",
  };
