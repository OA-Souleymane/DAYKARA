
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
  Plus,
  Search,
  RefreshCw,
  Tags,
  BadgePercent,
  CalendarClock,
  CalendarDays,
  CalendarX,
  Clock,
  Power,
  Pencil,
  Trash2,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ImageIcon,
  Store,
  Save,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  getAdminShopById,
  type Shop,
} from "../../../../services/shops.service";

import {
  getManagedShopPromotions,
  createShopPromotion,
  updateShopPromotion,
  deleteShopPromotion,
  toggleShopPromotionStatus,
  extendShopPromotion,
  getPromotionStatus,
  getPromotionStatistics,
  getPromotionDiscount,
  getPromotionProgress,
  calculateDiscountPercent,
  calculateSavedAmount,
  formatPromotionAmount,
  formatPromotionDate,
  formatPromotionRemainingTime,
  toPromotionDateTimeInput,
  fromPromotionDateTimeInput,
  isPromotionEndingSoon,
  isPromotionExpired,
  validatePromotionPrices,
  validatePromotionDates,
  PROMOTION_STATUS_LABELS,
  PROMOTION_STATUS_STYLES,
  type ShopPromotion,
  type PromotionStatus,
  type CreateShopPromotionPayload,
  type UpdateShopPromotionPayload,
} from "../../../../services/shop-promotions.service";

// =====================================================
// CONSTANTES
// =====================================================

const PAGE_SIZE = 12;

const MAX_INTEGER = 2147483647;

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-50";

const BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// TYPES
// =====================================================

type PromotionForm = {
  title: string;
  description: string;
  imageUrl: string;

  oldPrice: string;
  newPrice: string;
  discountPercent: string;

  startsAt: string;
  endsAt: string;

  isActive: boolean;
};

type DialogState =
  | { type: "create" }
  | { type: "edit"; promotion: ShopPromotion }
  | { type: "extend"; promotion: ShopPromotion }
  | { type: "toggle"; promotion: ShopPromotion }
  | { type: "delete"; promotion: ShopPromotion };

type StatusFilter =
  | "ALL"
  | "ENDING_SOON"
  | PromotionStatus;

// =====================================================
// UTILITAIRES
// =====================================================

function createEmptyForm(): PromotionForm {
  const now = new Date();

  const end = new Date(
    now.getTime() + 7 * 86400000
  );

  return {
    title: "",
    description: "",
    imageUrl: "",

    oldPrice: "",
    newPrice: "",
    discountPercent: "",

    startsAt: toPromotionDateTimeInput(now),
    endsAt: toPromotionDateTimeInput(end),

    isActive: true,
  };
}

function promotionToForm(
  promotion: ShopPromotion
): PromotionForm {
  return {
    title: promotion.title || "",
    description: promotion.description || "",
    imageUrl: promotion.imageUrl || "",

    oldPrice:
      promotion.oldPrice != null
        ? String(promotion.oldPrice)
        : "",

    newPrice:
      promotion.newPrice != null
        ? String(promotion.newPrice)
        : "",

    discountPercent:
      promotion.discountPercent != null
        ? String(promotion.discountPercent)
        : "",

    startsAt: toPromotionDateTimeInput(
      promotion.startsAt
    ),

    endsAt: toPromotionDateTimeInput(
      promotion.endsAt
    ),

    isActive: promotion.isActive,
  };
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function optionalNumber(
  value: string
): number | undefined {
  return value.trim() === ""
    ? undefined
    : Number(value);
}

function isValidUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

// =====================================================
// COMPOSANTS RÉUTILISABLES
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

function PromotionImage({
  url,
  title,
}: {
  url?: string | null;
  title: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  return (
    <div className="flex h-44 items-center justify-center overflow-hidden bg-slate-50">

      {url && !failed ? (
        <img
          src={url}
          alt={title}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Tags
          size={48}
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

export default function ShopPromotionsPage() {
  const params = useParams<{ id: string }>();

  const shopId = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [promotions, setPromotions] =
    useState<ShopPromotion[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

  const [sortBy, setSortBy] =
    useState("RECENT");

  const [page, setPage] = useState(1);

  const [now, setNow] =
    useState(() => new Date());

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [dialogError, setDialogError] =
    useState("");

  const [form, setForm] =
    useState<PromotionForm>(createEmptyForm);

  const [extensionDate, setExtensionDate] =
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

          getManagedShopPromotions(
            shopId,
            1,
            100
          ),
        ]);

      const allPromotions = [
        ...firstPage.promotions,
      ];

      const totalPages =
        firstPage.meta.totalPages || 1;

      for (
        let currentPage = 2;
        currentPage <= totalPages;
        currentPage++
      ) {
        const response =
          await getManagedShopPromotions(
            shopId,
            currentPage,
            100
          );

        allPromotions.push(
          ...response.promotions
        );
      }

      setShop(shopData);

      setPromotions(
        Array.from(
          new Map(
            allPromotions.map((promotion) => [
              promotion.id,
              promotion,
            ])
          ).values()
        )
      );

      setNow(new Date());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les promotions."
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Actualisation automatique des statuts.

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, sortBy]);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  // ===================================================
  // GESTION DES DIALOGUES
  // ===================================================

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

  useEffect(() => {
    if (!dialog) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [dialog]);

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setDialogError("");
    setExtensionDate("");
  }

  function openCreateDialog() {
    setForm(createEmptyForm());
    setDialogError("");

    setDialog({
      type: "create",
    });
  }

  function openEditDialog(
    promotion: ShopPromotion
  ) {
    setForm(promotionToForm(promotion));
    setDialogError("");

    setDialog({
      type: "edit",
      promotion,
    });
  }

  function openActionDialog(
    type: "extend" | "toggle" | "delete",
    promotion: ShopPromotion
  ) {
    setDialogError("");

    if (type === "extend") {
      const currentEnd = new Date(
        promotion.endsAt
      ).getTime();

      const base = Math.max(
        currentEnd,
        Date.now()
      );

      setExtensionDate(
        toPromotionDateTimeInput(
          new Date(base + 7 * 86400000)
        )
      );
    }

    setDialog({
      type,
      promotion,
    });
  }

  // ===================================================
  // STATISTIQUES
  // ===================================================

  const statistics =
    getPromotionStatistics(promotions, now);

  const stats: {
    label: string;
    value: number;
    icon: typeof Tags;
    color: string;
    filter: StatusFilter;
  }[] = [
    {
      label: "Total promotions",
      value: statistics.total,
      icon: Tags,
      color: "bg-blue-50 text-blue-600",
      filter: "ALL",
    },
    {
      label: "En cours",
      value: statistics.active,
      icon: BadgePercent,
      color: "bg-emerald-50 text-emerald-600",
      filter: "ACTIVE",
    },
    {
      label: "Programmées",
      value: statistics.scheduled,
      icon: CalendarClock,
      color: "bg-indigo-50 text-indigo-600",
      filter: "SCHEDULED",
    },
    {
      label: "Expirées",
      value: statistics.expired,
      icon: CalendarX,
      color: "bg-red-50 text-red-600",
      filter: "EXPIRED",
    },
    {
      label: "Désactivées",
      value: statistics.disabled,
      icon: Power,
      color: "bg-slate-100 text-slate-600",
      filter: "DISABLED",
    },
    {
      label: "Fin prochaine",
      value: statistics.endingSoon,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
      filter: "ENDING_SOON",
    },
  ];

  // ===================================================
  // RECHERCHE ET FILTRES
  // ===================================================

  const searchValue = normalize(search);

  const filteredPromotions = promotions
    .filter((promotion) => {
      const status = getPromotionStatus(
        promotion,
        now
      );

      const matchesSearch =
        !searchValue ||
        normalize(promotion.title).includes(
          searchValue
        ) ||
        normalize(
          promotion.description || ""
        ).includes(searchValue);

      const matchesStatus =
        statusFilter === "ALL" ||
        status === statusFilter ||
        (
          statusFilter === "ENDING_SOON" &&
          isPromotionEndingSoon(
            promotion,
            3,
            now
          )
        );

      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "ENDING_SOON":
          return (
            new Date(a.endsAt).getTime() -
            new Date(b.endsAt).getTime()
          );

        case "DISCOUNT_DESC":
          return (
            (getPromotionDiscount(b) ?? -1) -
            (getPromotionDiscount(a) ?? -1)
          );

        case "TITLE":
          return a.title.localeCompare(
            b.title,
            "fr"
          );

        default:
          return (
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
          );
      }
    });

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredPromotions.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const paginatedPromotions =
    filteredPromotions.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE
    );

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setSortBy("RECENT");
    setPage(1);
  }

  // ===================================================
  // FORMULAIRE
  // ===================================================

  function updateField<
    K extends keyof PromotionForm
  >(
    field: K,
    value: PromotionForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setDialogError("");
  }

  const oldPrice = optionalNumber(
    form.oldPrice
  );

  const newPrice = optionalNumber(
    form.newPrice
  );

  const hasBothPrices =
    oldPrice != null &&
    newPrice != null;

  const automaticDiscount =
    calculateDiscountPercent(
      oldPrice,
      newPrice
    );

  const displayedDiscount = hasBothPrices
    ? automaticDiscount
    : optionalNumber(form.discountPercent);

  const savedAmount = calculateSavedAmount(
    oldPrice,
    newPrice
  );

  function validateForm(): string | null {
    if (form.title.trim().length < 3) {
      return "Le titre doit contenir au moins 3 caractères.";
    }

    if (
      form.imageUrl.trim() &&
      !isValidUrl(form.imageUrl.trim())
    ) {
      return "L'URL de l'image est invalide.";
    }

    const priceError =
      validatePromotionPrices(
        oldPrice,
        newPrice,
        hasBothPrices
          ? undefined
          : optionalNumber(
              form.discountPercent
            )
      );

    if (priceError) return priceError;

    try {
      const start =
        fromPromotionDateTimeInput(
          form.startsAt
        );

      const end =
        fromPromotionDateTimeInput(
          form.endsAt
        );

      const datesChanged =
        dialog?.type !== "edit" ||
        form.startsAt !==
          toPromotionDateTimeInput(
            dialog.promotion.startsAt
          ) ||
        form.endsAt !==
          toPromotionDateTimeInput(
            dialog.promotion.endsAt
          );

      const reactivation =
        dialog?.type === "edit" &&
        !dialog.promotion.isActive &&
        form.isActive;

      const dateError =
        validatePromotionDates(
          start,
          end,
          datesChanged || reactivation
        );

      if (dateError) return dateError;

    } catch (err) {
      return err instanceof Error
        ? err.message
        : "Les dates sont invalides.";
    }

    return null;
  }

  // ===================================================
  // PAYLOAD DE CRÉATION
  // ===================================================

  function buildCreatePayload():
    CreateShopPromotionPayload {
    return {
      title: form.title.trim(),

      description:
        form.description.trim() || undefined,

      imageUrl:
        form.imageUrl.trim() || undefined,

      oldPrice,

      newPrice,

      // Le backend calcule la réduction
      // lorsque les deux prix sont renseignés.

      discountPercent: hasBothPrices
        ? undefined
        : optionalNumber(
            form.discountPercent
          ),

      startsAt: fromPromotionDateTimeInput(
        form.startsAt
      ),

      endsAt: fromPromotionDateTimeInput(
        form.endsAt
      ),

      isActive: form.isActive,
    };
  }

  // ===================================================
  // PAYLOAD DE MODIFICATION
  // ===================================================

  function buildUpdatePayload(
    promotion: ShopPromotion
  ): UpdateShopPromotionPayload {
    const payload: UpdateShopPromotionPayload = {
      title: form.title.trim(),

      description:
        form.description.trim() || null,

      imageUrl:
        form.imageUrl.trim() || null,

      oldPrice: oldPrice ?? null,

      newPrice: newPrice ?? null,

      discountPercent: hasBothPrices
        ? null
        : optionalNumber(
            form.discountPercent
          ) ?? null,
    };

    // Ne pas modifier inutilement les dates
    // d'une promotion déjà expirée.

    if (
      form.startsAt !==
      toPromotionDateTimeInput(
        promotion.startsAt
      )
    ) {
      payload.startsAt =
        fromPromotionDateTimeInput(
          form.startsAt
        );
    }

    if (
      form.endsAt !==
      toPromotionDateTimeInput(
        promotion.endsAt
      )
    ) {
      payload.endsAt =
        fromPromotionDateTimeInput(
          form.endsAt
        );
    }

    if (
      form.isActive !== promotion.isActive
    ) {
      payload.isActive = form.isActive;
    }

    return payload;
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

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      const response =
        dialog.type === "create"
          ? await createShopPromotion(
              shopId,
              buildCreatePayload()
            )
          : await updateShopPromotion(
              dialog.promotion.id,
              buildUpdatePayload(
                dialog.promotion
              )
            );

      setSuccess(
        response.message ||
        (
          dialog.type === "create"
            ? "Promotion ajoutée avec succès."
            : "Promotion modifiée avec succès."
        )
      );

      setDialog(null);

      await loadData();

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la promotion."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // ACTIONS ADMINISTRATIVES
  // ===================================================

  async function handleAction() {
    if (!dialog || processing) return;

    if (
      dialog.type === "create" ||
      dialog.type === "edit"
    ) {
      return;
    }

    const promotion = dialog.promotion;

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      let message = "";

      switch (dialog.type) {
        case "delete": {
          const response =
            await deleteShopPromotion(
              promotion.id
            );

          message =
            response.message ||
            "Promotion supprimée avec succès.";

          break;
        }

        case "toggle": {
          if (
            !promotion.isActive &&
            isPromotionExpired(promotion)
          ) {
            throw new Error(
              "Prolongez la promotion avant de la réactiver."
            );
          }

          const response =
            await toggleShopPromotionStatus(
              promotion.id
            );

          message =
            response.message ||
            "Statut modifié avec succès.";

          break;
        }

        case "extend": {
          const end =
            fromPromotionDateTimeInput(
              extensionDate
            );

          if (
            new Date(end).getTime() <=
            new Date(
              promotion.endsAt
            ).getTime()
          ) {
            throw new Error(
              "La nouvelle date doit être postérieure à la date de fin actuelle."
            );
          }

          const response =
            await extendShopPromotion(
              promotion.id,
              end
            );

          message =
            response.message ||
            "Promotion prolongée avec succès.";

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

  const shopIsPublic =
    shop?.verificationStatus === "APPROVED" &&
    shop.isActive &&
    shop.category?.isActive === true;

  // ===================================================
  // INTERFACE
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
            Promotions et bons plans
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Gérez les offres commerciales,
            les réductions et les promotions.
          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            disabled={loading || processing}
            onClick={() => void loadData()}
            className={`${BUTTON_CLASS} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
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
              loading || processing || !shop
            }
            onClick={openCreateDialog}
            className={`${BUTTON_CLASS} bg-[#005BC4] text-white hover:bg-blue-700`}
          >
            <Plus size={18} />
            Ajouter une promotion
          </button>

        </div>

      </div>

      {/* BOUTIQUE */}

      {shop && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">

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
              {shop.category?.name || "Boutique"}
              {" · "}
              {shop.city}
            </p>

          </div>

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              shopIsPublic
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {shopIsPublic
              ? "Boutique publiée"
              : "Boutique non publiée"}
          </span>

        </div>
      )}

      {shop && !shopIsPublic && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <p>
            Vous pouvez préparer les promotions
            de cette boutique, mais elles ne seront
            visibles au public que lorsque la
            boutique sera validée, active et
            rattachée à une catégorie active.
          </p>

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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">

        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                setStatusFilter(item.filter)
              }
              className={`rounded-xl border bg-white p-4 text-left transition hover:border-blue-300 ${
                statusFilter === item.filter
                  ? "border-blue-500 ring-1 ring-blue-100"
                  : "border-slate-200"
              }`}
            >

              <div className="flex items-center justify-between gap-2">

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

            </button>
          );
        })}

      </div>

      {/* ALERTE EXPIRATION */}

      {!loading &&
        !error &&
        statistics.endingSoon > 0 && (

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

            <Clock
              size={21}
              className="text-amber-600"
            />

            <p className="flex-1 text-sm text-amber-700">
              <strong>
                {statistics.endingSoon} promotion(s)
              </strong>
              {" "}
              se terminent dans les trois
              prochains jours.
            </p>

            <button
              type="button"
              onClick={() =>
                setStatusFilter("ENDING_SOON")
              }
              className="text-sm font-semibold text-amber-700 underline"
            >
              Voir les promotions
            </button>

          </div>

        )}

      {/* FILTRES */}

      <section className="rounded-xl border border-slate-200 bg-white p-4">

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">

          <div className="relative">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              aria-label="Rechercher une promotion"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Rechercher une promotion..."
              className={`${INPUT_CLASS} pl-10`}
            />

          </div>

          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as StatusFilter
              )
            }
            className={INPUT_CLASS}
          >

            <option value="ALL">
              Tous les statuts
            </option>

            <option value="ACTIVE">
              En cours
            </option>

            <option value="SCHEDULED">
              Programmées
            </option>

            <option value="EXPIRED">
              Expirées
            </option>

            <option value="DISABLED">
              Désactivées
            </option>

            <option value="ENDING_SOON">
              Fin prochaine
            </option>

          </select>

          <select
            aria-label="Trier les promotions"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value)
            }
            className={INPUT_CLASS}
          >

            <option value="RECENT">
              Plus récentes
            </option>

            <option value="ENDING_SOON">
              Date de fin croissante
            </option>

            <option value="DISCOUNT_DESC">
              Réductions les plus élevées
            </option>

            <option value="TITLE">
              Ordre alphabétique
            </option>

          </select>

        </div>

        <div className="mt-3 flex items-center justify-between">

          <p className="text-xs text-slate-500">
            {filteredPromotions.length}
            {" promotion(s)"}
          </p>

          {(search ||
            statusFilter !== "ALL" ||
            sortBy !== "RECENT") && (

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
            Chargement des promotions...
          </p>

        </div>

      ) : error ? (

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-10 text-center">

          <AlertTriangle
            size={36}
            className="text-red-500"
          />

          <h2 className="mt-4 font-semibold text-slate-900">
            Impossible de charger les promotions
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void loadData()}
            className={`${BUTTON_CLASS} mt-5 bg-[#005BC4] text-white`}
          >
            Réessayer
          </button>

        </div>

      ) : filteredPromotions.length === 0 ? (

        /* LISTE VIDE */

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-12 text-center">

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-50">

            <Tags
              size={38}
              className="text-blue-400"
            />

          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {promotions.length === 0
              ? "Aucune promotion enregistrée"
              : "Aucun résultat"}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {promotions.length === 0
              ? "Ajoutez la première offre commerciale de cette boutique."
              : "Aucune promotion ne correspond à vos filtres."}
          </p>

          {promotions.length === 0 ? (
            <button
              type="button"
              disabled={!shop || processing}
              onClick={openCreateDialog}
              className={`${BUTTON_CLASS} mt-5 bg-[#005BC4] text-white`}
            >
              <Plus size={17} />
              Ajouter une promotion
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

        /* CARTES DES PROMOTIONS */

        <>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">

            {paginatedPromotions.map(
              (promotion) => {
                const status =
                  getPromotionStatus(
                    promotion,
                    now
                  );

                const discount =
                  getPromotionDiscount(
                    promotion
                  );

                const saved =
                  calculateSavedAmount(
                    promotion.oldPrice,
                    promotion.newPrice
                  );

                const progress =
                  getPromotionProgress(
                    promotion,
                    now
                  );

                const endingSoon =
                  isPromotionEndingSoon(
                    promotion,
                    3,
                    now
                  );

                const isPublic =
                  shopIsPublic &&
                  status === "ACTIVE";

                return (
                  <article
                    key={promotion.id}
                    className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-200"
                  >

                    {/* IMAGE */}

                    <div className="relative">

                      <PromotionImage
                        url={promotion.imageUrl}
                        title={promotion.title}
                      />

                      <span
                        className={`absolute left-3 top-3 rounded-md border px-2.5 py-1 text-xs font-semibold ${PROMOTION_STATUS_STYLES[status]}`}
                      >
                        {
                          PROMOTION_STATUS_LABELS[
                            status
                          ]
                        }
                      </span>

                      {discount != null &&
                        discount > 0 && (

                          <span className="absolute right-3 top-3 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-bold text-white">
                            -{discount}%
                          </span>

                        )}

                    </div>

                    {/* CONTENU */}

                    <div className="flex flex-1 flex-col p-4">

                      <h3 className="line-clamp-2 font-bold text-slate-900">
                        {promotion.title}
                      </h3>

                      {promotion.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {promotion.description}
                        </p>
                      )}

                      {/* PRIX */}

                      <div className="mt-4">

                        {promotion.oldPrice != null && (
                          <p className="text-xs text-slate-400 line-through">
                            {formatPromotionAmount(
                              promotion.oldPrice
                            )}
                          </p>
                        )}

                        {promotion.newPrice != null ? (

                          <p className="text-lg font-bold text-[#005BC4]">
                            {promotion.newPrice === 0
                              ? "Gratuit"
                              : formatPromotionAmount(
                                  promotion.newPrice
                                )}
                          </p>

                        ) : discount != null &&
                          discount > 0 ? (

                          <p className="text-lg font-bold text-[#005BC4]">
                            {discount}% de réduction
                          </p>

                        ) : (

                          <p className="text-sm font-semibold text-[#005BC4]">
                            Offre spéciale
                          </p>

                        )}

                        {saved != null && (
                          <p className="mt-1 text-xs font-medium text-emerald-600">
                            Économie de{" "}
                            {formatPromotionAmount(
                              saved
                            )}
                          </p>
                        )}

                      </div>

                      {/* DATES */}

                      <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">

                        <div className="flex items-start gap-2 text-xs">

                          <CalendarDays
                            size={15}
                            className="shrink-0 text-slate-400"
                          />

                          <div>

                            <span className="text-slate-400">
                              Début
                            </span>

                            <p className="mt-0.5 font-medium text-slate-700">
                              {formatPromotionDate(
                                promotion.startsAt
                              )}
                            </p>

                          </div>

                        </div>

                        <div className="flex items-start gap-2 text-xs">

                          <CalendarX
                            size={15}
                            className="shrink-0 text-slate-400"
                          />

                          <div>

                            <span className="text-slate-400">
                              Fin
                            </span>

                            <p className="mt-0.5 font-medium text-slate-700">
                              {formatPromotionDate(
                                promotion.endsAt
                              )}
                            </p>

                          </div>

                        </div>

                      </div>

                      {/* TEMPS RESTANT */}

                      <div className="mt-4">

                        {status === "ACTIVE" && (

                          <>

                            <div
                              className={`flex items-center gap-1.5 text-xs font-medium ${
                                endingSoon
                                  ? "text-amber-600"
                                  : "text-emerald-600"
                              }`}
                            >

                              <Clock size={15} />

                              Temps restant :{" "}

                              {formatPromotionRemainingTime(
                                promotion.endsAt,
                                now
                              )}

                            </div>

                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">

                              <div
                                className={`h-full rounded-full transition-all ${
                                  endingSoon
                                    ? "bg-amber-500"
                                    : "bg-emerald-500"
                                }`}
                                style={{
                                  width: `${progress}%`,
                                }}
                              />

                            </div>

                          </>

                        )}

                        {status === "SCHEDULED" && (

                          <div className="flex items-center gap-1.5 text-xs font-medium text-blue-600">

                            <CalendarClock size={15} />

                            Début dans{" "}

                            {formatPromotionRemainingTime(
                              promotion.startsAt,
                              now
                            )}

                          </div>

                        )}

                        {status === "EXPIRED" && (

                          <div className="flex items-center gap-1.5 text-xs font-medium text-red-500">

                            <CalendarX size={15} />

                            Promotion terminée

                          </div>

                        )}

                        {status === "DISABLED" && (

                          <div className="flex items-center gap-1.5 text-xs text-slate-500">

                            <Power size={15} />

                            Désactivée manuellement

                          </div>

                        )}

                      </div>

                      {/* VISIBILITÉ */}

                      <div className="mt-auto pt-4">

                        <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">

                          <span className="text-slate-500">
                            Visibilité publique
                          </span>

                          <span
                            className={`font-semibold ${
                              isPublic
                                ? "text-emerald-600"
                                : "text-slate-500"
                            }`}
                          >
                            {isPublic
                              ? "Visible"
                              : "Invisible"}
                          </span>

                        </div>

                      </div>

                    </div>

                    {/* ACTIONS */}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 p-3">

                      <button
                        type="button"
                        disabled={processing}
                        onClick={() =>
                          openEditDialog(
                            promotion
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600"
                      >
                        <Pencil size={15} />
                        Modifier
                      </button>

                      <div className="flex items-center gap-1">

                        <button
                          type="button"
                          disabled={processing}
                          title="Prolonger"
                          aria-label="Prolonger"
                          onClick={() =>
                            openActionDialog(
                              "extend",
                              promotion
                            )
                          }
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <CalendarClock size={18} />
                        </button>

                        <button
                          type="button"
                          disabled={processing}
                          title={
                            promotion.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          aria-label={
                            promotion.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          onClick={() =>
                            openActionDialog(
                              "toggle",
                              promotion
                            )
                          }
                          className={`rounded-lg p-2 hover:bg-slate-100 ${
                            promotion.isActive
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
                              promotion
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
              }
            )}

          </div>

          {/* PAGINATION */}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">

            <p className="text-xs text-slate-500">
              Affichage de{" "}
              {(currentPage - 1) * PAGE_SIZE + 1}
              {" à "}
              {Math.min(
                currentPage * PAGE_SIZE,
                filteredPromotions.length
              )}
              {" sur "}
              {filteredPromotions.length}
              {" promotions"}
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
                disabled={
                  currentPage >= totalPages
                }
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
          onClick={closeDialog}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px]"
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="promotion-form-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          >

            {/* EN-TÊTE */}

            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 p-5">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

                  {dialog.type === "create" ? (
                    <BadgePercent size={23} />
                  ) : (
                    <Pencil size={23} />
                  )}

                </div>

                <div>

                  <h2
                    id="promotion-form-title"
                    className="font-bold text-slate-900"
                  >
                    {dialog.type === "create"
                      ? "Ajouter une promotion"
                      : "Modifier la promotion"}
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

                  {/* INFORMATIONS */}

                  <section className="space-y-4">

                    <h3 className="text-sm font-bold text-slate-900">
                      Informations générales
                    </h3>

                    <Field
                      label="Titre de la promotion"
                      required
                    >

                      <input
                        autoFocus
                        required
                        minLength={3}
                        maxLength={150}
                        value={form.title}
                        onChange={(e) =>
                          updateField(
                            "title",
                            e.target.value
                          )
                        }
                        placeholder="Ex : Promotion spéciale ordinateurs"
                        className={INPUT_CLASS}
                      />

                    </Field>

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
                        placeholder="Présentez les avantages et les conditions de cette offre..."
                        className={`${INPUT_CLASS} resize-y`}
                      />

                    </Field>

                  </section>

                  {/* TARIFICATION */}

                  <section className="space-y-4 border-t border-slate-100 pt-5">

                    <h3 className="text-sm font-bold text-slate-900">
                      Prix et réduction
                    </h3>

                    <p className="text-xs text-slate-500">
                      Vous pouvez renseigner des prix,
                      une réduction générale ou
                      proposer une offre sans prix.
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field label="Ancien prix (FCFA)">

                        <input
                          type="number"
                          min={1}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.oldPrice}
                          onChange={(e) =>
                            updateField(
                              "oldPrice",
                              e.target.value
                            )
                          }
                          placeholder="250000"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field label="Nouveau prix (FCFA)">

                        <input
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.newPrice}
                          onChange={(e) =>
                            updateField(
                              "newPrice",
                              e.target.value
                            )
                          }
                          placeholder="175000"
                          className={INPUT_CLASS}
                        />

                      </Field>

                    </div>

                    <Field
                      label="Réduction (%)"
                      help={
                        hasBothPrices
                          ? "Calculée automatiquement à partir des deux prix."
                          : "Facultatif : entre 1 et 100 %."
                      }
                    >

                      <input
                        type="number"
                        min={hasBothPrices ? 0 : 1}
                        max={100}
                        step={1}
                        readOnly={hasBothPrices}
                        value={
                          hasBothPrices
                            ? automaticDiscount ?? ""
                            : form.discountPercent
                        }
                        onChange={(e) =>
                          updateField(
                            "discountPercent",
                            e.target.value
                          )
                        }
                        placeholder="30"
                        className={`${INPUT_CLASS} ${
                          hasBothPrices
                            ? "bg-slate-50 text-slate-500"
                            : ""
                        }`}
                      />

                    </Field>

                    {/* APERÇU DU PRIX */}

                    {(newPrice != null ||
                      displayedDiscount != null) && (

                        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">

                          <p className="mb-3 text-xs font-semibold text-blue-700">
                            Aperçu de l'offre
                          </p>

                          <div className="flex items-center justify-between gap-3">

                            <div>

                              {oldPrice != null && (
                                <p className="text-sm text-slate-400 line-through">
                                  {formatPromotionAmount(
                                    oldPrice
                                  )}
                                </p>
                              )}

                              <p className="text-xl font-bold text-[#005BC4]">

                                {newPrice != null
                                  ? newPrice === 0
                                    ? "Gratuit"
                                    : formatPromotionAmount(
                                        newPrice
                                      )
                                  : "Offre spéciale"}

                              </p>

                            </div>

                            {displayedDiscount != null &&
                              displayedDiscount > 0 &&
                              displayedDiscount <= 100 && (

                                <div className="rounded-lg bg-red-600 px-4 py-2 text-xl font-bold text-white">

                                  -{displayedDiscount}%

                                </div>

                              )}

                          </div>

                          {savedAmount != null && (

                            <p className="mt-3 border-t border-blue-100 pt-3 text-xs font-medium text-emerald-600">

                              Économie réalisée :{" "}

                              {formatPromotionAmount(
                                savedAmount
                              )}

                            </p>

                          )}

                        </div>

                      )}

                  </section>

                  {/* PÉRIODE */}

                  <section className="space-y-4 border-t border-slate-100 pt-5">

                    <h3 className="text-sm font-bold text-slate-900">
                      Période de validité
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field
                        label="Date de début"
                        required
                      >

                        <input
                          type="datetime-local"
                          required
                          value={form.startsAt}
                          onChange={(e) =>
                            updateField(
                              "startsAt",
                              e.target.value
                            )
                          }
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field
                        label="Date de fin"
                        required
                      >

                        <input
                          type="datetime-local"
                          required
                          min={form.startsAt}
                          value={form.endsAt}
                          onChange={(e) =>
                            updateField(
                              "endsAt",
                              e.target.value
                            )
                          }
                          className={INPUT_CLASS}
                        />

                      </Field>

                    </div>

                    <div className="flex flex-wrap gap-2">

                      {[3, 7, 15, 30].map(
                        (days) => (

                          <button
                            key={days}
                            type="button"
                            onClick={() => {
                              try {
                                const start =
                                  new Date(
                                    fromPromotionDateTimeInput(
                                      form.startsAt
                                    )
                                  ).getTime();

                                const end =
                                  new Date(
                                    start +
                                    days * 86400000
                                  );

                                updateField(
                                  "endsAt",
                                  toPromotionDateTimeInput(
                                    end
                                  )
                                );
                              } catch {
                                setDialogError(
                                  "Renseignez une date de début valide."
                                );
                              }
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
                          >
                            {days} jours
                          </button>

                        )
                      )}

                    </div>

                    <p className="flex items-center gap-2 text-xs text-slate-500">

                      <Clock size={15} />

                      Toutes les dates utilisent
                      l'heure du Mali (UTC+0).

                    </p>

                  </section>

                  {/* IMAGE */}

                  <section className="space-y-4 border-t border-slate-100 pt-5">

                    <h3 className="text-sm font-bold text-slate-900">
                      Image de la promotion
                    </h3>

                    <div className="flex flex-col gap-4 sm:flex-row">

                      <div className="flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:w-40">

                        {isValidUrl(form.imageUrl) ? (

                          <img
                            src={form.imageUrl}
                            alt="Aperçu de la promotion"
                            className="h-full w-full object-cover"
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
                          label="URL de l'image"
                          help="Utilisez une image accessible en HTTP ou HTTPS."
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

                        {form.imageUrl && (

                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                "imageUrl",
                                ""
                              )
                            }
                            className="mt-3 text-xs font-medium text-red-500"
                          >
                            Retirer l'image
                          </button>

                        )}

                      </div>

                    </div>

                  </section>

                  {/* ACTIVATION */}

                  <section className="border-t border-slate-100 pt-5">

                    <button
                      type="button"
                      role="switch"
                      aria-label="Promotion active"
                      aria-checked={form.isActive}
                      onClick={() =>
                        updateField(
                          "isActive",
                          !form.isActive
                        )
                      }
                      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-4 text-left hover:border-blue-200"
                    >

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">

                        <Power size={21} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="text-sm font-semibold text-slate-800">
                          Promotion active
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Publication automatique pendant
                          la période de validité si la
                          boutique est éligible.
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
                  className={`${BUTTON_CLASS} border border-slate-200 text-slate-600 hover:bg-slate-50`}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={processing}
                  className={`${BUTTON_CLASS} bg-[#005BC4] text-white hover:bg-blue-700`}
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
                      ? "Ajouter"
                      : "Enregistrer"}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* =========================================== */}
      {/* DIALOGUES D'ACTION */}
      {/* =========================================== */}

      {dialog &&
        dialog.type !== "create" &&
        dialog.type !== "edit" && (

          <div
            onClick={closeDialog}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          >

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="promotion-action-title"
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
                      : "bg-blue-50 text-blue-600"
                  }`}
                >

                  {dialog.type === "delete" ? (

                    <Trash2 size={25} />

                  ) : dialog.type === "extend" ? (

                    <CalendarClock size={25} />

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
                id="promotion-action-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >

                {dialog.type === "delete"
                  ? "Supprimer la promotion ?"
                  : dialog.type === "extend"
                    ? "Prolonger la promotion"
                    : dialog.promotion.isActive
                      ? "Désactiver la promotion ?"
                      : "Activer la promotion ?"}

              </h2>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">

                {dialog.type === "delete"
                  ? "Cette suppression est définitive. La promotion sera retirée du catalogue."
                  : dialog.type === "extend"
                    ? "Choisissez une nouvelle date de fin pour cette offre."
                    : dialog.promotion.isActive
                      ? "Cette promotion sera immédiatement masquée au public."
                      : "Cette promotion sera publiée pendant sa période de validité si la boutique est éligible."}

              </p>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">

                <p className="text-sm font-semibold text-slate-800">
                  {dialog.promotion.title}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  Fin actuelle :{" "}

                  {formatPromotionDate(
                    dialog.promotion.endsAt
                  )}
                </p>

              </div>

              {/* PROLONGATION */}

              {dialog.type === "extend" && (

                <div className="mt-4 space-y-3">

                  <Field
                    label="Nouvelle date de fin"
                    required
                    help="Heure du Mali (UTC+0)."
                  >

                    <input
                      type="datetime-local"
                      disabled={processing}
                      value={extensionDate}
                      onChange={(e) => {
                        setExtensionDate(
                          e.target.value
                        );

                        setDialogError("");
                      }}
                      className={INPUT_CLASS}
                    />

                  </Field>

                  <div className="flex flex-wrap gap-2">

                    {[3, 7, 15, 30].map(
                      (days) => (

                        <button
                          key={days}
                          type="button"
                          disabled={processing}
                          onClick={() => {
                            const base = Math.max(
                              Date.now(),
                              new Date(
                                dialog.promotion.endsAt
                              ).getTime()
                            );

                            setExtensionDate(
                              toPromotionDateTimeInput(
                                new Date(
                                  base +
                                  days * 86400000
                                )
                              )
                            );

                            setDialogError("");
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                        >
                          +{days} jours
                        </button>

                      )
                    )}

                  </div>

                  {!dialog.promotion.isActive && (

                    <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
                      Cette promotion est désactivée.
                      Vous devrez la réactiver
                      après sa prolongation.
                    </p>

                  )}

                </div>

              )}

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
                  className={`${BUTTON_CLASS} border border-slate-200 text-slate-600`}
                >
                  Annuler
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    void handleAction()
                  }
                  className={`${BUTTON_CLASS} text-white ${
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
                      : dialog.type === "extend"
                        ? "Prolonger"
                        : "Confirmer"}

                </button>

              </div>

            </div>

          </div>

        )}

    </div>
  );
}
