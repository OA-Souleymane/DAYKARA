
import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type ProductCondition =
  | "NEW"
  | "USED"
  | "REFURBISHED";

export type ProductAvailability =
  | "IN_STOCK"
  | "OUT_OF_STOCK"
  | "ON_ORDER";

export type ShopProduct = {
  id: string;
  shopId?: string;

  name: string;
  description?: string | null;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  reference?: string | null;

  condition: ProductCondition;

  price: number | null;
  oldPrice?: number | null;
  currency: string;

  availability: ProductAvailability;
  stockQuantity?: number | null;

  warranty?: string | null;

  imageUrl?: string | null;
  images: string[];

  isActive: boolean;
  isFeatured: boolean;

  isOnPromotion?: boolean;
  discountPercent?: number;
  priceOnRequest?: boolean;

  createdAt: string;
  updatedAt?: string;
};

export type CreateProductPayload = {
  name: string;
  description?: string;
  category?: string;
  brand?: string;
  model?: string;
  reference?: string;

  condition?: ProductCondition;

  price?: number;
  oldPrice?: number;

  availability?: ProductAvailability;
  stockQuantity?: number;

  warranty?: string;

  imageUrl?: string;
  images?: string[];

  isActive?: boolean;
};

export type UpdateProductPayload = Partial<
  Omit<
    CreateProductPayload,
    "price" | "oldPrice" | "stockQuantity"
  >
> & {
  price?: number | null;
  oldPrice?: number | null;
  stockQuantity?: number | null;
};

export type ProductPagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
};

export type ProductsResponse = {
  products: ShopProduct[];
  meta: ProductPagination;
};

export type ProductMutationResponse = {
  message: string;
  product: ShopProduct;
};

export type MessageResponse = {
  message: string;
};

// =====================================================
// LIBELLÉS
// =====================================================

export const PRODUCT_CONDITION_LABELS: Record<
  ProductCondition,
  string
> = {
  NEW: "Neuf",
  USED: "Occasion",
  REFURBISHED: "Reconditionné",
};

export const PRODUCT_AVAILABILITY_LABELS: Record<
  ProductAvailability,
  string
> = {
  IN_STOCK: "En stock",
  OUT_OF_STOCK: "Rupture de stock",
  ON_ORDER: "Sur commande",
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
        "La ressource demandée est introuvable."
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
// RÉCUPÉRER LES PRODUITS D'UNE BOUTIQUE
// =====================================================

export async function getManagedProducts(
  shopId: string,
  page = 1,
  limit = 20
): Promise<ProductsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  return apiRequest<ProductsResponse>(
    `/shops/${encodeURIComponent(shopId)}/products/manage?${params.toString()}`
  );
}

// =====================================================
// CRÉER UN PRODUIT
// =====================================================

export async function createProduct(
  shopId: string,
  payload: CreateProductPayload
): Promise<ProductMutationResponse> {
  return apiRequest<ProductMutationResponse>(
    `/shops/${encodeURIComponent(shopId)}/products`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// MODIFIER UN PRODUIT
// =====================================================

export async function updateProduct(
  productId: string,
  payload: UpdateProductPayload
): Promise<ProductMutationResponse> {
  return apiRequest<ProductMutationResponse>(
    `/shops/products/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// ACTIVER OU DÉSACTIVER UN PRODUIT
// =====================================================

export async function toggleProductStatus(
  productId: string
): Promise<ProductMutationResponse> {
  return apiRequest<ProductMutationResponse>(
    `/shops/products/${encodeURIComponent(productId)}/toggle`,
    {
      method: "PATCH",
    }
  );
}

// =====================================================
// METTRE UN PRODUIT EN AVANT
// =====================================================

export async function setProductFeatured(
  productId: string,
  isFeatured: boolean
): Promise<ProductMutationResponse> {
  return apiRequest<ProductMutationResponse>(
    `/shops/products/${encodeURIComponent(productId)}/featured`,
    {
      method: "PATCH",
      body: JSON.stringify({
        isFeatured,
      }),
    }
  );
}

// =====================================================
// SUPPRIMER UN PRODUIT
// =====================================================

export async function deleteProduct(
  productId: string
): Promise<MessageResponse> {
  return apiRequest<MessageResponse>(
    `/shops/products/${encodeURIComponent(productId)}`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// FORMATAGE DES PRIX
// =====================================================

export function formatProductPrice(
  price?: number | null
): string {
  if (price == null) {
    return "Prix sur demande";
  }

  return (
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 0,
    }).format(price) + " FCFA"
  );
}

// =====================================================
// CALCUL DE LA RÉDUCTION
// =====================================================

export function calculateDiscount(
  price?: number | null,
  oldPrice?: number | null
): number {
  if (
    price == null ||
    oldPrice == null ||
    oldPrice <= 0 ||
    price < 0 ||
    price >= oldPrice
  ) {
    return 0;
  }

  return Math.round(
    ((oldPrice - price) / oldPrice) * 100
  );
}
