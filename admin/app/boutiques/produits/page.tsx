
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  ArrowLeft,
  Package,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Star,
  Power,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ImageIcon,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Save,
  Store,
} from "lucide-react";

import {
  getAdminShopById,
  type Shop,
} from "../../../services/shops.service";

import {
  getManagedProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleProductStatus,
  setProductFeatured,
  formatProductPrice,
  calculateDiscount,
  PRODUCT_CONDITION_LABELS,
  PRODUCT_AVAILABILITY_LABELS,
  type ShopProduct,
  type ProductCondition,
  type ProductAvailability,
  type CreateProductPayload,
  type UpdateProductPayload,
} from "../../../services/shop-products.service";

// =====================================================
// TYPES ET CONSTANTES
// =====================================================

const PAGE_SIZE = 12;

const MAX_INTEGER = 2147483647;

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-50";

type ProductForm = {
  name: string;
  description: string;
  category: string;
  brand: string;
  model: string;
  reference: string;

  condition: ProductCondition;

  price: string;
  oldPrice: string;

  availability: ProductAvailability;
  stockQuantity: string;

  warranty: string;

  imageUrl: string;
  images: string[];

  isActive: boolean;
};

type DialogState =
  | { type: "create" }
  | { type: "edit"; product: ShopProduct }
  | { type: "delete"; product: ShopProduct }
  | { type: "toggle"; product: ShopProduct }
  | { type: "featured"; product: ShopProduct };

const EMPTY_FORM: ProductForm = {
  name: "",
  description: "",
  category: "",
  brand: "",
  model: "",
  reference: "",
  condition: "NEW",
  price: "",
  oldPrice: "",
  availability: "IN_STOCK",
  stockQuantity: "",
  warranty: "",
  imageUrl: "",
  images: [],
  isActive: true,
};

const AVAILABILITY_STYLES: Record<
  ProductAvailability,
  string
> = {
  IN_STOCK:
    "bg-emerald-50 text-emerald-700",
  OUT_OF_STOCK:
    "bg-red-50 text-red-600",
  ON_ORDER:
    "bg-amber-50 text-amber-700",
};

// =====================================================
// UTILITAIRES
// =====================================================

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isValidUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

function isValidInteger(value: string) {
  if (!/^\d+$/.test(value.trim())) {
    return false;
  }

  const number = Number(value);

  return (
    Number.isInteger(number) &&
    number >= 0 &&
    number <= MAX_INTEGER
  );
}

function productToForm(
  product: ShopProduct
): ProductForm {
  return {
    name: product.name || "",
    description: product.description || "",
    category: product.category || "",
    brand: product.brand || "",
    model: product.model || "",
    reference: product.reference || "",

    condition: product.condition,

    price:
      product.price != null
        ? String(product.price)
        : "",

    oldPrice:
      product.oldPrice != null
        ? String(product.oldPrice)
        : "",

    availability: product.availability,

    stockQuantity:
      product.stockQuantity != null
        ? String(product.stockQuantity)
        : "",

    warranty: product.warranty || "",

    imageUrl: product.imageUrl || "",
    images: [...(product.images || [])],

    isActive: product.isActive,
  };
}

// =====================================================
// COMPOSANTS
// =====================================================

function Field({
  label,
  required = false,
  help,
  children,
}: {
  label: string;
  required?: boolean;
  help?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}

          {required && (
            <span className="ml-1 text-red-500">
              *
            </span>
          )}
        </span>

        {children}
      </label>

      {help && (
        <p className="mt-1.5 text-xs text-slate-400">
          {help}
        </p>
      )}
    </div>
  );
}

function ProductImage({
  product,
}: {
  product: ShopProduct;
}) {
  const [failed, setFailed] = useState(false);

  const image =
    product.imageUrl || product.images?.[0];

  useEffect(() => {
    setFailed(false);
  }, [image]);

  return (
    <div className="flex h-44 items-center justify-center overflow-hidden bg-slate-50">
      {image && !failed ? (
        <img
          src={image}
          alt={product.name}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-3"
        />
      ) : (
        <Package
          size={52}
          strokeWidth={1.3}
          className="text-slate-300"
        />
      )}
    </div>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function ShopProductsPage() {
  const params = useParams<{ id: string }>();

  const shopId = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [products, setProducts] =
    useState<ShopProduct[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [availabilityFilter, setAvailabilityFilter] =
    useState("ALL");

  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [dialogError, setDialogError] =
    useState("");

  const [form, setForm] =
    useState<ProductForm>({
      ...EMPTY_FORM,
      images: [],
    });

  const [imageInput, setImageInput] =
    useState("");

  const [imageError, setImageError] =
    useState("");

  // ===================================================
  // CHARGEMENT
  // ===================================================

  const loadData = useCallback(async () => {
    if (!shopId) return;

    setLoading(true);
    setError("");

    try {
      const [shopData, firstPage] =
        await Promise.all([
          getAdminShopById(shopId),
          getManagedProducts(shopId, 1, 100),
        ]);

      const allProducts = [
        ...firstPage.products,
      ];

      const totalPages =
        firstPage.meta.totalPages || 1;

      for (
        let currentPage = 2;
        currentPage <= totalPages;
        currentPage++
      ) {
        const response =
          await getManagedProducts(
            shopId,
            currentPage,
            100
          );

        allProducts.push(
          ...response.products
        );
      }

      setShop(shopData);

      setProducts(
        Array.from(
          new Map(
            allProducts.map((product) => [
              product.id,
              product,
            ])
          ).values()
        )
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les produits."
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [
    search,
    availabilityFilter,
    statusFilter,
    categoryFilter,
  ]);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (!dialog) return;

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (
        event.key === "Escape" &&
        !processing
      ) {
        setDialog(null);
        setDialogError("");
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [dialog, processing]);

  // ===================================================
  // STATISTIQUES
  // ===================================================

  const stats = [
    {
      label: "Total produits",
      value: products.length,
      icon: Package,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "En stock",
      value: products.filter(
        (product) =>
          product.availability === "IN_STOCK"
      ).length,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "En rupture",
      value: products.filter(
        (product) =>
          product.availability === "OUT_OF_STOCK"
      ).length,
      icon: AlertTriangle,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Mis en avant",
      value: products.filter(
        (product) => product.isFeatured
      ).length,
      icon: Star,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  // ===================================================
  // FILTRES
  // ===================================================

  const categories = Array.from(
    new Set(
      products
        .map((product) => product.category)
        .filter(
          (value): value is string =>
            Boolean(value)
        )
    )
  ).sort((a, b) =>
    a.localeCompare(b, "fr")
  );

  const searchValue = normalize(search);

  const filteredProducts = products.filter(
    (product) => {
      const matchesSearch =
        !searchValue ||
        [
          product.name,
          product.description,
          product.category,
          product.brand,
          product.model,
          product.reference,
        ].some((value) =>
          normalize(value || "").includes(
            searchValue
          )
        );

      const matchesAvailability =
        availabilityFilter === "ALL" ||
        product.availability ===
          availabilityFilter;

      const matchesCategory =
        !categoryFilter ||
        product.category === categoryFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" &&
          product.isActive) ||
        (statusFilter === "INACTIVE" &&
          !product.isActive) ||
        (statusFilter === "FEATURED" &&
          product.isFeatured);

      return (
        matchesSearch &&
        matchesAvailability &&
        matchesCategory &&
        matchesStatus
      );
    }
  );

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredProducts.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const paginatedProducts =
    filteredProducts.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE
    );

  function resetFilters() {
    setSearch("");
    setAvailabilityFilter("ALL");
    setStatusFilter("ALL");
    setCategoryFilter("");
    setPage(1);
  }

  // ===================================================
  // FORMULAIRE
  // ===================================================

  function updateField<
    K extends keyof ProductForm
  >(
    field: K,
    value: ProductForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setDialogError("");
  }

  function openCreateDialog() {
    setForm({
      ...EMPTY_FORM,
      images: [],
    });

    setImageInput("");
    setImageError("");
    setDialogError("");

    setDialog({
      type: "create",
    });
  }

  function openEditDialog(
    product: ShopProduct
  ) {
    setForm(productToForm(product));

    setImageInput("");
    setImageError("");
    setDialogError("");

    setDialog({
      type: "edit",
      product,
    });
  }

  function openActionDialog(
    type: "delete" | "toggle" | "featured",
    product: ShopProduct
  ) {
    setDialogError("");

    setDialog({
      type,
      product,
    });
  }

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setDialogError("");
    setImageInput("");
    setImageError("");
  }

  // ===================================================
  // STOCK
  // ===================================================

  function handleStockChange(value: string) {
    setForm((previous) => {
      let availability =
        previous.availability;

      if (availability !== "ON_ORDER") {
        if (
          value.trim() !== "" &&
          Number(value) === 0
        ) {
          availability = "OUT_OF_STOCK";
        } else if (
          value.trim() !== "" &&
          Number(value) > 0 &&
          previous.stockQuantity !== "" &&
          Number(previous.stockQuantity) === 0
        ) {
          availability = "IN_STOCK";
        }
      }

      return {
        ...previous,
        stockQuantity: value,
        availability,
      };
    });

    setDialogError("");
  }

  // ===================================================
  // GALERIE
  // ===================================================

  function addImage() {
    const url = imageInput.trim();

    setImageError("");

    if (!isValidUrl(url)) {
      setImageError(
        "Veuillez saisir une URL valide."
      );
      return;
    }

    if (form.images.includes(url)) {
      setImageError(
        "Cette image existe déjà."
      );
      return;
    }

    if (form.images.length >= 10) {
      setImageError(
        "Maximum 10 images autorisées."
      );
      return;
    }

    updateField("images", [
      ...form.images,
      url,
    ]);

    setImageInput("");
  }

  function removeImage(index: number) {
    updateField(
      "images",
      form.images.filter(
        (_, currentIndex) =>
          currentIndex !== index
      )
    );

    setImageError("");
  }

  // ===================================================
  // VALIDATION DU FORMULAIRE
  // ===================================================

  function validateForm(): string | null {
    if (form.name.trim().length < 2) {
      return "Le nom doit contenir au moins 2 caractères.";
    }

    if (
      form.price.trim() &&
      !isValidInteger(form.price)
    ) {
      return "Le prix doit être un entier positif ou nul.";
    }

    if (
      form.oldPrice.trim() &&
      !isValidInteger(form.oldPrice)
    ) {
      return "L'ancien prix est invalide.";
    }

    if (
      form.oldPrice.trim() &&
      !form.price.trim()
    ) {
      return "Renseignez le prix actuel avant l'ancien prix.";
    }

    if (
      form.oldPrice.trim() &&
      Number(form.oldPrice) <= Number(form.price)
    ) {
      return "L'ancien prix doit être supérieur au prix actuel.";
    }

    if (
      form.stockQuantity.trim() &&
      !isValidInteger(form.stockQuantity)
    ) {
      return "La quantité en stock est invalide.";
    }

    if (
      form.stockQuantity.trim() &&
      Number(form.stockQuantity) === 0 &&
      form.availability === "IN_STOCK"
    ) {
      return "Un produit avec un stock nul ne peut pas être déclaré en stock.";
    }

    if (
      form.imageUrl.trim() &&
      !isValidUrl(form.imageUrl.trim())
    ) {
      return "L'URL de l'image principale est invalide.";
    }

    if (
      form.images.length > 10 ||
      form.images.some(
        (image) => !isValidUrl(image)
      )
    ) {
      return "La galerie contient des images invalides.";
    }

    if (imageInput.trim()) {
      return "Ajoutez l'image saisie à la galerie ou effacez son URL.";
    }

    return null;
  }

  // ===================================================
  // CONSTRUCTION DES DONNÉES
  // ===================================================

  function buildCreatePayload():
    CreateProductPayload {
    return {
      name: form.name.trim(),

      description:
        form.description.trim() || undefined,

      category:
        form.category.trim() || undefined,

      brand:
        form.brand.trim() || undefined,

      model:
        form.model.trim() || undefined,

      reference:
        form.reference.trim() || undefined,

      condition: form.condition,

      price:
        form.price.trim() !== ""
          ? Number(form.price)
          : undefined,

      oldPrice:
        form.oldPrice.trim() !== ""
          ? Number(form.oldPrice)
          : undefined,

      availability: form.availability,

      stockQuantity:
        form.stockQuantity.trim() !== ""
          ? Number(form.stockQuantity)
          : undefined,

      warranty:
        form.warranty.trim() || undefined,

      imageUrl:
        form.imageUrl.trim() || undefined,

      images: form.images,

      isActive: form.isActive,
    };
  }

  function buildUpdatePayload():
    UpdateProductPayload {
    return {
      ...buildCreatePayload(),

      description: form.description.trim(),
      category: form.category.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      reference: form.reference.trim(),
      warranty: form.warranty.trim(),

      price:
        form.price.trim() !== ""
          ? Number(form.price)
          : null,

      oldPrice:
        form.oldPrice.trim() !== ""
          ? Number(form.oldPrice)
          : null,

      stockQuantity:
        form.stockQuantity.trim() !== ""
          ? Number(form.stockQuantity)
          : null,
    };
  }

  // ===================================================
  // ENREGISTREMENT
  // ===================================================

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!dialog || processing) return;

    if (
      dialog.type !== "create" &&
      dialog.type !== "edit"
    ) {
      return;
    }

    const validationError = validateForm();

    if (validationError) {
      setDialogError(validationError);
      return;
    }

    if (
      dialog.type === "create" &&
      !shop?.offersSales
    ) {
      setDialogError(
        "La vente de produits est désactivée pour cette boutique."
      );
      return;
    }

    // Le backend doit accepter null pour
    // permettre l'effacement de l'image.

    if (
      dialog.type === "edit" &&
      dialog.product.imageUrl &&
      !form.imageUrl.trim()
    ) {
      setDialogError(
        "L'effacement de l'image principale nécessite une prise en charge backend. Vous pouvez la remplacer par une autre image."
      );
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      const response =
        dialog.type === "create"
          ? await createProduct(
              shopId,
              buildCreatePayload()
            )
          : await updateProduct(
              dialog.product.id,
              buildUpdatePayload()
            );

      setSuccess(
        response.message ||
          (
            dialog.type === "create"
              ? "Produit ajouté avec succès."
              : "Produit modifié avec succès."
          )
      );

      setDialog(null);

      await loadData();

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le produit."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // AUTRES ACTIONS
  // ===================================================

  async function handleAction() {
    if (!dialog || processing) return;

    if (
      dialog.type === "create" ||
      dialog.type === "edit"
    ) {
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      let message = "";

      switch (dialog.type) {
        case "delete": {
          const response =
            await deleteProduct(
              dialog.product.id
            );

          message =
            response.message ||
            "Produit supprimé avec succès.";

          break;
        }

        case "toggle": {
          const response =
            await toggleProductStatus(
              dialog.product.id
            );

          message =
            response.message ||
            "Statut du produit modifié.";

          break;
        }

        case "featured": {
          const response =
            await setProductFeatured(
              dialog.product.id,
              !dialog.product.isFeatured
            );

          message =
            response.message ||
            "Mise en avant modifiée.";

          break;
        }
      }

      setSuccess(message);
      setDialog(null);

      await loadData();

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'effectuer cette action."
      );
    } finally {
      setProcessing(false);
    }
  }

  const isFormDialog =
    dialog?.type === "create" ||
    dialog?.type === "edit";

  const discount = calculateDiscount(
    form.price.trim()
      ? Number(form.price)
      : null,

    form.oldPrice.trim()
      ? Number(form.oldPrice)
      : null
  );

  // ===================================================
  // INTERFACE PRINCIPALE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">

        <div>
          <Link
            href={`/boutiques/${shopId}`}
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Retour à la boutique
          </Link>

          <h1 className="text-2xl font-bold text-slate-900">
            Gestion des produits
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Gérez le catalogue et les stocks
            de cette boutique.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            disabled={loading || processing}
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={
                loading ? "animate-spin" : ""
              }
            />
            Actualiser
          </button>

          <button
            type="button"
            disabled={
              loading ||
              processing ||
              !shop?.offersSales
            }
            onClick={openCreateDialog}
            className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Ajouter un produit
          </button>

        </div>

      </div>

      {/* BOUTIQUE */}

      {shop && (
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">

          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50">

            {shop.logoUrl ? (
              <img
                src={shop.logoUrl}
                alt={shop.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <Store
                size={27}
                className="text-[#005BC4]"
              />
            )}

          </div>

          <div className="min-w-0 flex-1">

            <h2 className="truncate font-bold text-slate-900">
              {shop.name}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {shop.category?.name}
              {" · "}
              {shop.city}
            </p>

          </div>

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              shop.offersSales
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-600"
            }`}
          >
            {shop.offersSales
              ? "Vente activée"
              : "Vente désactivée"}
          </span>

        </div>
      )}

      {/* AVERTISSEMENTS */}

      {shop && !shop.offersSales && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <div>
            La vente est désactivée pour cette
            boutique. Activez-la depuis les
            paramètres de la boutique pour
            ajouter de nouveaux produits.

            <Link
              href={`/boutiques/${shopId}/modifier`}
              className="mt-2 block font-semibold underline"
            >
              Modifier la boutique
            </Link>
          </div>

        </div>
      )}

      {shop &&
        (
          shop.verificationStatus !== "APPROVED" ||
          !shop.isActive ||
          shop.category?.isActive === false
        ) && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

            <AlertTriangle
              size={20}
              className="shrink-0"
            />

            Cette boutique ne remplit pas
            actuellement toutes les conditions
            de publication. Ses produits
            restent invisibles au public.

          </div>
        )}

      {/* SUCCÈS */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2 size={20} />

          <span className="flex-1">
            {success}
          </span>

          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setSuccess("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between">

                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.color}`}
                >
                  <Icon size={21} />
                </div>

                <span className="text-2xl font-bold text-slate-900">
                  {loading ? "—" : item.value}
                </span>

              </div>

              <p className="mt-3 text-xs text-slate-500">
                {item.label}
              </p>

            </div>
          );
        })}

      </div>

      {/* RECHERCHE ET FILTRES */}

      <section className="rounded-xl border border-slate-200 bg-white p-4">

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">

          <div className="relative">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              aria-label="Rechercher un produit"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Rechercher un produit..."
              className={`${INPUT_CLASS} pl-10`}
            />

          </div>

          <select
            aria-label="Disponibilité"
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(
                e.target.value
              )
            }
            className={INPUT_CLASS}
          >
            <option value="ALL">
              Toutes les disponibilités
            </option>

            {Object.entries(
              PRODUCT_AVAILABILITY_LABELS
            ).map(([value, label]) => (
              <option
                key={value}
                value={value}
              >
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Catégorie"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(
                e.target.value
              )
            }
            className={INPUT_CLASS}
          >
            <option value="">
              Toutes les catégories
            </option>

            {categories.map((category) => (
              <option
                key={category}
                value={category}
              >
                {category}
              </option>
            ))}
          </select>

          <select
            aria-label="Statut"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value
              )
            }
            className={INPUT_CLASS}
          >
            <option value="ALL">
              Tous les statuts
            </option>

            <option value="ACTIVE">
              Actifs
            </option>

            <option value="INACTIVE">
              Inactifs
            </option>

            <option value="FEATURED">
              Mis en avant
            </option>
          </select>

        </div>

        <div className="mt-3 flex items-center justify-between">

          <p className="text-xs text-slate-500">
            {filteredProducts.length} produit(s)
          </p>

          {(search ||
            categoryFilter ||
            statusFilter !== "ALL" ||
            availabilityFilter !== "ALL") && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600"
              >
                <X size={14} />
                Réinitialiser
              </button>
            )}

        </div>

      </section>

      {/* CHARGEMENT */}

      {loading ? (

        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white">

          <Loader2
            size={32}
            className="animate-spin text-blue-600"
          />

          <p className="text-sm text-slate-500">
            Chargement des produits...
          </p>

        </div>

      ) : error ? (

        /* ERREUR */

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-10 text-center">

          <AlertTriangle
            size={36}
            className="text-red-500"
          />

          <h2 className="mt-4 font-semibold text-slate-900">
            Impossible de charger les produits
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-5 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white"
          >
            Réessayer
          </button>

        </div>

      ) : filteredProducts.length === 0 ? (

        /* LISTE VIDE */

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-12 text-center">

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-50">

            <ShoppingBag
              size={38}
              className="text-blue-400"
            />

          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {products.length === 0
              ? "Aucun produit enregistré"
              : "Aucun résultat"}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {products.length === 0
              ? "Ajoutez le premier produit de cette boutique."
              : "Aucun produit ne correspond à vos filtres."}
          </p>

          {products.length === 0 ? (
            <button
              type="button"
              disabled={!shop?.offersSales}
              onClick={openCreateDialog}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              <Plus size={17} />
              Ajouter un produit
            </button>
          ) : (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 text-sm font-medium text-blue-600"
            >
              Réinitialiser les filtres
            </button>
          )}

        </div>

      ) : (

        /* LISTE DES PRODUITS */

        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">

            {paginatedProducts.map((product) => {
              const productDiscount =
                calculateDiscount(
                  product.price,
                  product.oldPrice
                );

              return (
                <article
                  key={product.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-200"
                >

                  {/* IMAGE */}

                  <div className="relative">

                    <ProductImage
                      product={product}
                    />

                    {productDiscount > 0 && (
                      <span className="absolute left-3 top-3 rounded-md bg-red-500 px-2 py-1 text-xs font-bold text-white">
                        -{productDiscount}%
                      </span>
                    )}

                    {product.isFeatured && (
                      <span className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-700">
                        <Star
                          size={13}
                          fill="currentColor"
                        />
                        Vedette
                      </span>
                    )}

                  </div>

                  {/* INFORMATIONS */}

                  <div className="flex flex-1 flex-col p-4">

                    <p className="truncate text-xs text-slate-400">
                      {product.category ||
                        "Sans catégorie"}
                    </p>

                    <h3 className="mt-1 line-clamp-2 font-semibold text-slate-900">
                      {product.name}
                    </h3>

                    {(product.brand ||
                      product.model) && (
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {[
                            product.brand,
                            product.model,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">

                      <span className="font-bold text-[#005BC4]">
                        {formatProductPrice(
                          product.price
                        )}
                      </span>

                      {productDiscount > 0 && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatProductPrice(
                            product.oldPrice
                          )}
                        </span>
                      )}

                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">

                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                        {
                          PRODUCT_CONDITION_LABELS[
                            product.condition
                          ]
                        }
                      </span>

                      <span
                        className={`rounded-md px-2 py-1 text-xs font-medium ${
                          AVAILABILITY_STYLES[
                            product.availability
                          ]
                        }`}
                      >
                        {
                          PRODUCT_AVAILABILITY_LABELS[
                            product.availability
                          ]
                        }
                      </span>

                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">

                      <div className="flex justify-between gap-2 text-xs">

                        <span className="text-slate-500">
                          Quantité
                        </span>

                        <span className="font-medium text-slate-700">
                          {product.stockQuantity ??
                            "Non renseignée"}
                        </span>

                      </div>

                      <div className="flex justify-between gap-2 text-xs">

                        <span className="text-slate-500">
                          Référence
                        </span>

                        <span className="truncate font-medium text-slate-700">
                          {product.reference || "—"}
                        </span>

                      </div>

                      <div className="flex justify-between gap-2 text-xs">

                        <span className="text-slate-500">
                          Statut
                        </span>

                        <span
                          className={`font-medium ${
                            product.isActive
                              ? "text-emerald-600"
                              : "text-red-500"
                          }`}
                        >
                          {product.isActive
                            ? "Actif"
                            : "Inactif"}
                        </span>

                      </div>

                    </div>

                  </div>

                  {/* ACTIONS */}

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 p-3">

                    <button
                      type="button"
                      disabled={processing}
                      onClick={() =>
                        openEditDialog(product)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600"
                    >
                      <Pencil size={15} />
                      Modifier
                    </button>

                    <div className="flex gap-1">

                      <button
                        type="button"
                        disabled={processing}
                        title={
                          product.isFeatured
                            ? "Retirer la mise en avant"
                            : "Mettre en avant"
                        }
                        aria-label={
                          product.isFeatured
                            ? "Retirer la mise en avant"
                            : "Mettre en avant"
                        }
                        onClick={() =>
                          openActionDialog(
                            "featured",
                            product
                          )
                        }
                        className={`rounded-lg p-2 hover:bg-amber-50 ${
                          product.isFeatured
                            ? "text-amber-500"
                            : "text-slate-400"
                        }`}
                      >
                        <Star
                          size={18}
                          fill={
                            product.isFeatured
                              ? "currentColor"
                              : "none"
                          }
                        />
                      </button>

                      <button
                        type="button"
                        disabled={processing}
                        title={
                          product.isActive
                            ? "Désactiver"
                            : "Activer"
                        }
                        aria-label={
                          product.isActive
                            ? "Désactiver"
                            : "Activer"
                        }
                        onClick={() =>
                          openActionDialog(
                            "toggle",
                            product
                          )
                        }
                        className={`rounded-lg p-2 hover:bg-slate-100 ${
                          product.isActive
                            ? "text-emerald-600"
                            : "text-slate-400"
                        }`}
                      >
                        <Power size={18} />
                      </button>

                      <button
                        type="button"
                        disabled={processing}
                        title="Supprimer"
                        aria-label="Supprimer"
                        onClick={() =>
                          openActionDialog(
                            "delete",
                            product
                          )
                        }
                        className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                      >
                        <Trash2 size={18} />
                      </button>

                    </div>

                  </div>

                </article>
              );
            })}

          </div>

          {/* PAGINATION */}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">

            <p className="text-xs text-slate-500">
              Affichage de{" "}
              {(currentPage - 1) * PAGE_SIZE + 1}
              {" à "}
              {Math.min(
                currentPage * PAGE_SIZE,
                filteredProducts.length
              )}
              {" sur "}
              {filteredProducts.length}
              {" produits"}
            </p>

            <div className="flex items-center gap-2">

              <button
                type="button"
                aria-label="Page précédente"
                disabled={currentPage <= 1}
                onClick={() =>
                  setPage(currentPage - 1)
                }
                className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="px-2 text-sm text-slate-600">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                aria-label="Page suivante"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setPage(currentPage + 1)
                }
                className="rounded-lg border border-slate-200 p-2 text-slate-600 disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>

            </div>

          </div>
        </>

      )}

      {/* =========================================== */}
      {/* DIALOGUE AJOUT / MODIFICATION */}
      {/* =========================================== */}

      {dialog && isFormDialog && (

        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px]"
          onClick={closeDialog}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-form-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          >

            {/* EN-TÊTE DU DIALOGUE */}

            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 p-5">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

                  {dialog.type === "create" ? (
                    <Package size={23} />
                  ) : (
                    <Pencil size={23} />
                  )}

                </div>

                <div>

                  <h2
                    id="product-form-title"
                    className="font-bold text-slate-900"
                  >
                    {dialog.type === "create"
                      ? "Ajouter un produit"
                      : "Modifier le produit"}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {shop?.name}
                  </p>

                </div>

              </div>

              <button
                type="button"
                disabled={processing}
                aria-label="Fermer"
                onClick={closeDialog}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={21} />
              </button>

            </div>

            {/* FORMULAIRE */}

            <form
              onSubmit={handleSave}
              className="flex min-h-0 flex-1 flex-col"
            >

              <div className="min-h-0 flex-1 overflow-y-auto p-5">

                {dialogError && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                  >
                    <AlertTriangle
                      size={18}
                      className="shrink-0"
                    />
                    {dialogError}
                  </div>
                )}

                <fieldset
                  disabled={processing}
                  className="min-w-0 space-y-6"
                >

                  {/* INFORMATIONS GÉNÉRALES */}

                  <section>

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Informations générales
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <div className="sm:col-span-2">

                        <Field
                          label="Nom du produit"
                          required
                        >
                          <input
                            required
                            autoFocus
                            minLength={2}
                            maxLength={150}
                            value={form.name}
                            onChange={(e) =>
                              updateField(
                                "name",
                                e.target.value
                              )
                            }
                            placeholder="Ex : HP EliteBook 840 G5"
                            className={INPUT_CLASS}
                          />
                        </Field>

                      </div>

                      <Field label="Catégorie">

                        <input
                          list="product-categories"
                          maxLength={100}
                          value={form.category}
                          onChange={(e) =>
                            updateField(
                              "category",
                              e.target.value
                            )
                          }
                          placeholder="Ex : Ordinateurs"
                          className={INPUT_CLASS}
                        />

                        <datalist id="product-categories">

                          {categories.map(
                            (category) => (
                              <option
                                key={category}
                                value={category}
                              />
                            )
                          )}

                        </datalist>

                      </Field>

                      <Field label="Marque">

                        <input
                          maxLength={100}
                          value={form.brand}
                          onChange={(e) =>
                            updateField(
                              "brand",
                              e.target.value
                            )
                          }
                          placeholder="Ex : HP"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field label="Modèle">

                        <input
                          maxLength={100}
                          value={form.model}
                          onChange={(e) =>
                            updateField(
                              "model",
                              e.target.value
                            )
                          }
                          placeholder="Ex : EliteBook 840 G5"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field label="Référence">

                        <input
                          maxLength={100}
                          value={form.reference}
                          onChange={(e) =>
                            updateField(
                              "reference",
                              e.target.value
                            )
                          }
                          placeholder="Ex : HP-840-G5"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field label="État du produit">

                        <select
                          value={form.condition}
                          onChange={(e) =>
                            updateField(
                              "condition",
                              e.target.value as ProductCondition
                            )
                          }
                          className={INPUT_CLASS}
                        >

                          {Object.entries(
                            PRODUCT_CONDITION_LABELS
                          ).map(([value, label]) => (
                            <option
                              key={value}
                              value={value}
                            >
                              {label}
                            </option>
                          ))}

                        </select>

                      </Field>

                      <Field label="Garantie">

                        <input
                          maxLength={255}
                          value={form.warranty}
                          onChange={(e) =>
                            updateField(
                              "warranty",
                              e.target.value
                            )
                          }
                          placeholder="Ex : 6 mois"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <div className="sm:col-span-2">

                        <Field label="Description">

                          <textarea
                            rows={4}
                            maxLength={5000}
                            value={form.description}
                            onChange={(e) =>
                              updateField(
                                "description",
                                e.target.value
                              )
                            }
                            placeholder="Caractéristiques et informations du produit..."
                            className={`${INPUT_CLASS} resize-y`}
                          />

                        </Field>

                      </div>

                    </div>

                  </section>

                  {/* PRIX */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Prix et réduction
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field
                        label="Prix actuel (FCFA)"
                        help="Laisser vide pour un prix sur demande."
                      >
                        <input
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.price}
                          onChange={(e) =>
                            updateField(
                              "price",
                              e.target.value
                            )
                          }
                          placeholder="185000"
                          className={INPUT_CLASS}
                        />
                      </Field>

                      <Field
                        label="Ancien prix (FCFA)"
                        help="Facultatif, pour afficher une réduction."
                      >
                        <input
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.oldPrice}
                          onChange={(e) =>
                            updateField(
                              "oldPrice",
                              e.target.value
                            )
                          }
                          placeholder="210000"
                          className={INPUT_CLASS}
                        />
                      </Field>

                    </div>

                    {discount > 0 && (

                      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">

                        <span className="text-sm font-bold text-emerald-700">
                          Réduction de {discount} %
                        </span>

                        <span className="text-xs text-emerald-600">
                          Économie de{" "}
                          {formatProductPrice(
                            Number(form.oldPrice) -
                            Number(form.price)
                          )}
                        </span>

                      </div>

                    )}

                  </section>

                  {/* STOCK */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Stock et disponibilité
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field
                        label="Quantité en stock"
                        help="Laisser vide si la quantité est inconnue."
                      >
                        <input
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.stockQuantity}
                          onChange={(e) =>
                            handleStockChange(
                              e.target.value
                            )
                          }
                          placeholder="10"
                          className={INPUT_CLASS}
                        />
                      </Field>

                      <Field label="Disponibilité">

                        <select
                          value={form.availability}
                          onChange={(e) =>
                            updateField(
                              "availability",
                              e.target.value as ProductAvailability
                            )
                          }
                          className={INPUT_CLASS}
                        >

                          {Object.entries(
                            PRODUCT_AVAILABILITY_LABELS
                          ).map(([value, label]) => (
                            <option
                              key={value}
                              value={value}
                            >
                              {label}
                            </option>
                          ))}

                        </select>

                      </Field>

                    </div>

                  </section>

                  {/* IMAGES */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Images du produit
                    </h3>

                    <div className="flex flex-col gap-4 sm:flex-row">

                      <div className="flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:w-36">

                        {isValidUrl(
                          form.imageUrl
                        ) ? (
                          <img
                            src={form.imageUrl}
                            alt="Image principale"
                            className="h-full w-full object-contain p-2"
                          />
                        ) : (
                          <ImageIcon
                            size={35}
                            className="text-slate-300"
                          />
                        )}

                      </div>

                      <div className="flex-1">

                        <Field
                          label="URL de l'image principale"
                          help="Utilisez une URL HTTP ou HTTPS accessible."
                        >
                          <input
                            type="url"
                            value={form.imageUrl}
                            onChange={(e) =>
                              updateField(
                                "imageUrl",
                                e.target.value
                              )
                            }
                            placeholder="https://..."
                            className={INPUT_CLASS}
                          />
                        </Field>

                      </div>

                    </div>

                    <div className="mt-5">

                      <div className="mb-2 flex items-center justify-between">

                        <span className="text-sm font-medium text-slate-700">
                          Galerie d'images
                        </span>

                        <span className="text-xs text-slate-400">
                          {form.images.length}/10
                        </span>

                      </div>

                      <div className="flex gap-2">

                        <input
                          type="text"
                          aria-label="URL de la galerie"
                          value={imageInput}
                          onChange={(e) => {
                            setImageInput(
                              e.target.value
                            );
                            setImageError("");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addImage();
                            }
                          }}
                          placeholder="URL de l'image..."
                          className={INPUT_CLASS}
                        />

                        <button
                          type="button"
                          disabled={
                            form.images.length >= 10
                          }
                          onClick={addImage}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-50 px-3 text-sm font-medium text-blue-600 disabled:opacity-50"
                        >
                          <Plus size={17} />
                          Ajouter
                        </button>

                      </div>

                      {imageError && (
                        <p className="mt-2 text-xs text-red-600">
                          {imageError}
                        </p>
                      )}

                      {form.images.length > 0 && (

                        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">

                          {form.images.map(
                            (image, index) => (

                              <div
                                key={`${image}-${index}`}
                                className="relative h-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                              >

                                <img
                                  src={image}
                                  alt={`Image ${index + 1}`}
                                  className="h-full w-full object-cover"
                                />

                                <button
                                  type="button"
                                  aria-label="Retirer l'image"
                                  onClick={() =>
                                    removeImage(index)
                                  }
                                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-red-600"
                                >
                                  <X size={14} />
                                </button>

                              </div>

                            )
                          )}

                        </div>

                      )}

                    </div>

                  </section>

                  {/* ACTIVATION */}

                  <section className="border-t border-slate-100 pt-5">

                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.isActive}
                      onClick={() =>
                        updateField(
                          "isActive",
                          !form.isActive
                        )
                      }
                      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left"
                    >

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Power size={21} />
                      </div>

                      <div className="flex-1">

                        <p className="text-sm font-semibold text-slate-800">
                          Produit actif
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Autoriser la publication du produit
                          si la boutique est éligible.
                        </p>

                      </div>

                      <div
                        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                          form.isActive
                            ? "bg-[#005BC4]"
                            : "bg-slate-300"
                        }`}
                      >

                        <span
                          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                            form.isActive
                              ? "left-6"
                              : "left-1"
                          }`}
                        />

                      </div>

                    </button>

                  </section>

                </fieldset>

              </div>

              {/* PIED DU DIALOGUE */}

              <div className="flex shrink-0 justify-end gap-3 border-t border-slate-100 bg-white p-4">

                <button
                  type="button"
                  disabled={processing}
                  onClick={closeDialog}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={processing}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >

                  {processing ? (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={17} />
                  )}

                  {processing
                    ? "Enregistrement..."
                    : dialog.type === "create"
                      ? "Ajouter le produit"
                      : "Enregistrer"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* =========================================== */}
      {/* DIALOGUE DE CONFIRMATION */}
      {/* =========================================== */}

      {dialog &&
        dialog.type !== "create" &&
        dialog.type !== "edit" && (

          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
            onClick={closeDialog}
          >

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="product-action-title"
              onClick={(e) =>
                e.stopPropagation()
              }
              className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            >

              <div className="flex items-start justify-between">

                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                    dialog.type === "delete"
                      ? "bg-red-50 text-red-600"
                      : dialog.type === "featured"
                        ? "bg-amber-50 text-amber-600"
                        : "bg-blue-50 text-blue-600"
                  }`}
                >

                  {dialog.type === "delete" ? (
                    <Trash2 size={25} />
                  ) : dialog.type === "featured" ? (
                    <Star size={25} />
                  ) : (
                    <Power size={25} />
                  )}

                </div>

                <button
                  type="button"
                  disabled={processing}
                  aria-label="Fermer"
                  onClick={closeDialog}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                >
                  <X size={20} />
                </button>

              </div>

              <h2
                id="product-action-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >

                {dialog.type === "delete"
                  ? "Supprimer le produit ?"
                  : dialog.type === "toggle"
                    ? dialog.product.isActive
                      ? "Désactiver le produit ?"
                      : "Activer le produit ?"
                    : dialog.product.isFeatured
                      ? "Retirer la mise en avant ?"
                      : "Mettre le produit en avant ?"}

              </h2>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">

                {dialog.type === "delete"
                  ? "Cette suppression est définitive. Le produit sera retiré du catalogue."
                  : dialog.type === "toggle"
                    ? dialog.product.isActive
                      ? "Ce produit ne sera plus visible dans l'application mobile."
                      : "Ce produit pourra être publié si la boutique remplit les conditions de visibilité."
                    : dialog.product.isFeatured
                      ? "Ce produit ne bénéficiera plus de la mise en avant."
                      : "Ce produit bénéficiera d'une priorité dans les résultats compatibles."}

              </p>

              <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-50">

                  {dialog.product.imageUrl ? (
                    <img
                      src={dialog.product.imageUrl}
                      alt={dialog.product.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Package
                      size={24}
                      className="text-blue-500"
                    />
                  )}

                </div>

                <div className="min-w-0">

                  <p className="truncate text-sm font-semibold text-slate-800">
                    {dialog.product.name}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatProductPrice(
                      dialog.product.price
                    )}
                  </p>

                </div>

              </div>

              {dialogError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600"
                >
                  {dialogError}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">

                <button
                  type="button"
                  disabled={processing}
                  onClick={closeDialog}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
                >
                  Annuler
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    void handleAction()
                  }
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                    dialog.type === "delete"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-[#005BC4] hover:bg-blue-700"
                  }`}
                >

                  {processing && (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  )}

                  {processing
                    ? "Traitement..."
                    : dialog.type === "delete"
                      ? "Supprimer"
                      : "Confirmer"}

                </button>

              </div>

            </div>

          </div>

        )}

    </div>
  );
}
