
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
  Power,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ImageIcon,
  ChevronLeft,
  ChevronRight,
  Truck,
  HardHat,
  Clock,
  Store,
  Save,
  Wrench,
  CalendarDays,
} from "lucide-react";

import {
  getAdminShopById,
  type Shop,
} from "../../../../services/shops.service";

import {
  getManagedRentalEquipments,
  createRentalEquipment,
  updateRentalEquipment,
  deleteRentalEquipment,
  toggleRentalEquipmentStatus,
  setRentalEquipmentAvailability,
  formatRentalAmount,
  formatRentalPrice,
  formatRentalDeposit,
  formatRentalDuration,
  isRentalEquipmentAvailable,
  RENTAL_PRICE_UNIT_LABELS,
  RENTAL_CONDITION_LABELS,
  type RentalEquipment,
  type RentalPriceUnit,
  type ProductCondition,
  type CreateRentalEquipmentPayload,
  type UpdateRentalEquipmentPayload,
} from "../../../../services/rental-equipments.service";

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

type EquipmentForm = {
  name: string;
  description: string;
  category: string;
  brand: string;
  model: string;

  condition: ProductCondition;

  price: string;
  priceUnit: RentalPriceUnit;
  depositAmount: string;
  minimumDuration: string;

  quantity: string;

  withOperator: boolean;
  deliveryAvailable: boolean;
  isAvailable: boolean;
  isActive: boolean;

  imageUrl: string;
  images: string[];
};

type DialogState =
  | { type: "create" }
  | { type: "edit"; equipment: RentalEquipment }
  | { type: "delete"; equipment: RentalEquipment }
  | { type: "toggle"; equipment: RentalEquipment }
  | { type: "availability"; equipment: RentalEquipment };

const EMPTY_FORM: EquipmentForm = {
  name: "",
  description: "",
  category: "",
  brand: "",
  model: "",

  condition: "USED",

  price: "",
  priceUnit: "DAY",
  depositAmount: "",
  minimumDuration: "1",

  quantity: "1",

  withOperator: false,
  deliveryAvailable: false,
  isAvailable: true,
  isActive: true,

  imageUrl: "",
  images: [],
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
      url.protocol === "http:" ||
      url.protocol === "https:"
    );
  } catch {
    return false;
  }
}

function isValidInteger(
  value: string,
  minimum = 0
) {
  if (!/^\d+$/.test(value.trim())) {
    return false;
  }

  const number = Number(value);

  return (
    Number.isInteger(number) &&
    number >= minimum &&
    number <= MAX_INTEGER
  );
}

function optionalNumber(
  value: string
): number | undefined {
  return value.trim() === ""
    ? undefined
    : Number(value);
}

function equipmentToForm(
  equipment: RentalEquipment
): EquipmentForm {
  return {
    name: equipment.name || "",
    description: equipment.description || "",
    category: equipment.category || "",
    brand: equipment.brand || "",
    model: equipment.model || "",

    condition: equipment.condition,

    price:
      equipment.price != null
        ? String(equipment.price)
        : "",

    priceUnit: equipment.priceUnit,

    depositAmount:
      equipment.depositAmount != null
        ? String(equipment.depositAmount)
        : "",

    minimumDuration: String(
      equipment.minimumDuration
    ),

    quantity: String(equipment.quantity),

    withOperator: equipment.withOperator,
    deliveryAvailable: equipment.deliveryAvailable,
    isAvailable: equipment.isAvailable,
    isActive: equipment.isActive,

    imageUrl: equipment.imageUrl || "",
    images: [...(equipment.images || [])],
  };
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

function SwitchOption({
  label,
  description,
  icon,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  description: string;
  icon: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-200 disabled:opacity-50"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800">
          {label}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>
      </div>

      <div
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          checked
            ? "bg-[#005BC4]"
            : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </div>
    </button>
  );
}

function EquipmentImage({
  equipment,
}: {
  equipment: RentalEquipment;
}) {
  const [failed, setFailed] = useState(false);

  const image =
    equipment.imageUrl ||
    equipment.images?.[0];

  useEffect(() => {
    setFailed(false);
  }, [image]);

  return (
    <div className="flex h-44 items-center justify-center overflow-hidden bg-slate-50">
      {image && !failed ? (
        <img
          src={image}
          alt={equipment.name}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain p-3"
        />
      ) : (
        <Wrench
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

export default function ShopRentalsPage() {
  const params = useParams<{ id: string }>();

  const shopId = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [equipments, setEquipments] =
    useState<RentalEquipment[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [categoryFilter, setCategoryFilter] =
    useState("");

  const [availabilityFilter, setAvailabilityFilter] =
    useState("ALL");

  const [priceUnitFilter, setPriceUnitFilter] =
    useState("ALL");

  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [operatorFilter, setOperatorFilter] =
    useState("ALL");

  const [page, setPage] = useState(1);

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [dialogError, setDialogError] =
    useState("");

  const [form, setForm] =
    useState<EquipmentForm>({
      ...EMPTY_FORM,
      images: [],
    });

  const [imageInput, setImageInput] =
    useState("");

  const [imageError, setImageError] =
    useState("");

  // ===================================================
  // CHARGEMENT DES DONNÉES
  // ===================================================

  const loadData = useCallback(async () => {
    if (!shopId) return;

    setLoading(true);
    setError("");

    try {
      const [shopData, firstPage] =
        await Promise.all([
          getAdminShopById(shopId),

          getManagedRentalEquipments(
            shopId,
            1,
            100
          ),
        ]);

      const allEquipments = [
        ...firstPage.equipments,
      ];

      const totalPages =
        firstPage.meta.totalPages || 1;

      for (
        let currentPage = 2;
        currentPage <= totalPages;
        currentPage++
      ) {
        const response =
          await getManagedRentalEquipments(
            shopId,
            currentPage,
            100
          );

        allEquipments.push(
          ...response.equipments
        );
      }

      setShop(shopData);

      setEquipments(
        Array.from(
          new Map(
            allEquipments.map((equipment) => [
              equipment.id,
              equipment,
            ])
          ).values()
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les équipements."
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
    categoryFilter,
    availabilityFilter,
    priceUnitFilter,
    statusFilter,
    operatorFilter,
  ]);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  // ===================================================
  // FERMETURE DU DIALOGUE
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

  // ===================================================
  // STATISTIQUES
  // ===================================================

  const availableCount = equipments.filter(
    isRentalEquipmentAvailable
  ).length;

  const stats = [
    {
      label: "Total équipements",
      value: equipments.length,
      icon: Package,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Disponibles",
      value: availableCount,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Indisponibles",
      value: equipments.length - availableCount,
      icon: Clock,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Avec opérateur",
      value: equipments.filter(
        (equipment) => equipment.withOperator
      ).length,
      icon: HardHat,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  // ===================================================
  // CATÉGORIES ET FILTRES
  // ===================================================

  const categories = Array.from(
    new Set(
      equipments
        .map((equipment) => equipment.category)
        .filter(
          (value): value is string =>
            Boolean(value)
        )
    )
  ).sort((a, b) =>
    a.localeCompare(b, "fr")
  );

  const searchValue = normalize(search);

  const filteredEquipments = equipments.filter(
    (equipment) => {
      const available =
        isRentalEquipmentAvailable(equipment);

      const matchesSearch =
        !searchValue ||
        [
          equipment.name,
          equipment.description,
          equipment.category,
          equipment.brand,
          equipment.model,
        ].some((value) =>
          normalize(value || "").includes(
            searchValue
          )
        );

      const matchesCategory =
        !categoryFilter ||
        equipment.category === categoryFilter;

      const matchesAvailability =
        availabilityFilter === "ALL" ||
        (
          availabilityFilter === "AVAILABLE" &&
          available
        ) ||
        (
          availabilityFilter === "UNAVAILABLE" &&
          !available
        );

      const matchesPriceUnit =
        priceUnitFilter === "ALL" ||
        equipment.priceUnit === priceUnitFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (
          statusFilter === "ACTIVE" &&
          equipment.isActive
        ) ||
        (
          statusFilter === "INACTIVE" &&
          !equipment.isActive
        );

      const matchesOperator =
        operatorFilter === "ALL" ||
        (
          operatorFilter === "WITH_OPERATOR" &&
          equipment.withOperator
        ) ||
        (
          operatorFilter === "WITHOUT_OPERATOR" &&
          !equipment.withOperator
        );

      return (
        matchesSearch &&
        matchesCategory &&
        matchesAvailability &&
        matchesPriceUnit &&
        matchesStatus &&
        matchesOperator
      );
    }
  );

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredEquipments.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const paginatedEquipments =
    filteredEquipments.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE
    );

  function resetFilters() {
    setSearch("");
    setCategoryFilter("");
    setAvailabilityFilter("ALL");
    setPriceUnitFilter("ALL");
    setStatusFilter("ALL");
    setOperatorFilter("ALL");
    setPage(1);
  }

  // ===================================================
  // GESTION DU FORMULAIRE
  // ===================================================

  function updateField<
    K extends keyof EquipmentForm
  >(
    field: K,
    value: EquipmentForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setDialogError("");
  }

  function handleQuantityChange(
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      quantity: value,

      isAvailable:
        value.trim() !== "" &&
        Number(value) === 0
          ? false
          : previous.isAvailable,
    }));

    setDialogError("");
  }

  function openCreateDialog() {
    setForm({
      ...EMPTY_FORM,
      images: [],
    });

    setDialogError("");
    setImageInput("");
    setImageError("");

    setDialog({
      type: "create",
    });
  }

  function openEditDialog(
    equipment: RentalEquipment
  ) {
    setForm(
      equipmentToForm(equipment)
    );

    setDialogError("");
    setImageInput("");
    setImageError("");

    setDialog({
      type: "edit",
      equipment,
    });
  }

  function openActionDialog(
    type: "delete" | "toggle" | "availability",
    equipment: RentalEquipment
  ) {
    setDialogError("");

    setDialog({
      type,
      equipment,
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
  // GALERIE D'IMAGES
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
  // VALIDATION
  // ===================================================

  function validateForm(): string | null {
    if (form.name.trim().length < 2) {
      return "Le nom doit contenir au moins 2 caractères.";
    }

    if (
      form.price.trim() &&
      !isValidInteger(form.price)
    ) {
      return "Le tarif de location est invalide.";
    }

    if (
      form.depositAmount.trim() &&
      !isValidInteger(form.depositAmount)
    ) {
      return "Le montant de la caution est invalide.";
    }

    if (
      !isValidInteger(
        form.minimumDuration,
        1
      )
    ) {
      return "La durée minimale doit être supérieure ou égale à 1.";
    }

    if (!isValidInteger(form.quantity)) {
      return "La quantité doit être un entier positif ou nul.";
    }

    if (
      Number(form.quantity) === 0 &&
      form.isAvailable
    ) {
      return "Un équipement avec une quantité nulle ne peut pas être disponible.";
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
      return "Ajoutez l'image à la galerie ou effacez son URL.";
    }

    if (form.price.trim()) {
      const rentalCost =
        Number(form.price) *
        Number(form.minimumDuration);

      const total =
        rentalCost +
        Number(form.depositAmount || 0);

      if (
        !Number.isSafeInteger(rentalCost) ||
        !Number.isSafeInteger(total)
      ) {
        return "Le coût calculé dépasse la limite autorisée.";
      }
    }

    return null;
  }

  // ===================================================
  // CONSTRUCTION DES PAYLOADS
  // ===================================================

  function buildCreatePayload():
    CreateRentalEquipmentPayload {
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

      condition: form.condition,

      price: optionalNumber(form.price),

      priceUnit: form.priceUnit,

      depositAmount: optionalNumber(
        form.depositAmount
      ),

      minimumDuration: Number(
        form.minimumDuration
      ),

      quantity: Number(form.quantity),

      withOperator: form.withOperator,

      deliveryAvailable:
        form.deliveryAvailable,

      isAvailable:
        Number(form.quantity) > 0 &&
        form.isAvailable,

      isActive: form.isActive,

      imageUrl:
        form.imageUrl.trim() || undefined,

      images: form.images,
    };
  }

  function buildUpdatePayload():
    UpdateRentalEquipmentPayload {
    return {
      ...buildCreatePayload(),

      description:
        form.description.trim() || null,

      category:
        form.category.trim() || null,

      brand:
        form.brand.trim() || null,

      model:
        form.model.trim() || null,

      price:
        form.price.trim() !== ""
          ? Number(form.price)
          : null,

      depositAmount:
        form.depositAmount.trim() !== ""
          ? Number(form.depositAmount)
          : null,

      imageUrl:
        form.imageUrl.trim() || null,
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
      !shop?.offersRental &&
      (
        dialog.type === "create" ||
        form.isActive
      )
    ) {
      setDialogError(
        "L'activité de location est désactivée pour cette boutique."
      );
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      const response =
        dialog.type === "create"
          ? await createRentalEquipment(
              shopId,
              buildCreatePayload()
            )
          : await updateRentalEquipment(
              dialog.equipment.id,
              buildUpdatePayload()
            );

      setSuccess(
        response.message ||
        (
          dialog.type === "create"
            ? "Équipement ajouté avec succès."
            : "Équipement modifié avec succès."
        )
      );

      setDialog(null);

      await loadData();
    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer l'équipement."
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

    const equipment = dialog.equipment;

    if (
      dialog.type === "availability" &&
      !equipment.isAvailable &&
      equipment.quantity <= 0
    ) {
      setDialogError(
        "Augmentez la quantité avant de rendre cet équipement disponible."
      );
      return;
    }

    if (
      dialog.type === "toggle" &&
      !equipment.isActive &&
      !shop?.offersRental
    ) {
      setDialogError(
        "Activez d'abord l'activité de location de la boutique."
      );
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
            await deleteRentalEquipment(
              equipment.id
            );

          message =
            response.message ||
            "Équipement supprimé avec succès.";

          break;
        }

        case "toggle": {
          const response =
            await toggleRentalEquipmentStatus(
              equipment.id
            );

          message =
            response.message ||
            "Statut de l'équipement modifié.";

          break;
        }

        case "availability": {
          const response =
            await setRentalEquipmentAvailability(
              equipment.id,
              !equipment.isAvailable
            );

          message =
            response.message ||
            "Disponibilité modifiée.";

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

  // ===================================================
  // CALCUL DU COÛT MINIMAL
  // ===================================================

  const minimumRentalCost =
    form.price.trim() !== "" &&
    isValidInteger(form.price) &&
    isValidInteger(form.minimumDuration, 1)
      ? Number(form.price) *
        Number(form.minimumDuration)
      : null;

  const minimumTotalCost =
    minimumRentalCost != null &&
    form.depositAmount.trim() !== "" &&
    isValidInteger(form.depositAmount)
      ? minimumRentalCost +
        Number(form.depositAmount)
      : null;

  const isFormDialog =
    dialog?.type === "create" ||
    dialog?.type === "edit";

  const hasFilters =
    search !== "" ||
    categoryFilter !== "" ||
    availabilityFilter !== "ALL" ||
    priceUnitFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    operatorFilter !== "ALL";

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
            Locations de matériel
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Gérez les équipements, les tarifs
            et les disponibilités.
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
              loading ||
              processing ||
              !shop?.offersRental
            }
            onClick={openCreateDialog}
            className={`${BUTTON_CLASS} bg-[#005BC4] text-white hover:bg-blue-700`}
          >
            <Plus size={18} />
            Ajouter un équipement
          </button>

        </div>

      </div>

      {/* INFORMATIONS DE LA BOUTIQUE */}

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
              shop.offersRental
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-600"
            }`}
          >
            {shop.offersRental
              ? "Location activée"
              : "Location désactivée"}
          </span>

        </div>
      )}

      {/* AVERTISSEMENTS */}

      {shop && !shop.offersRental && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <div>
            Cette boutique ne propose pas
            actuellement de location.

            <Link
              href={`/boutiques/${shopId}/modifier`}
              className="mt-2 block font-semibold underline"
            >
              Activer l'activité de location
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

            Les équipements de cette boutique
            ne sont pas visibles au public,
            car la boutique ne remplit pas
            toutes les conditions de publication.

          </div>
        )}

      {/* MESSAGE DE SUCCÈS */}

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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">

          <div className="relative">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              aria-label="Rechercher un équipement"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Rechercher un équipement..."
              className={`${INPUT_CLASS} pl-10`}
            />

          </div>

          <select
            aria-label="Catégorie"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value)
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

            <option value="AVAILABLE">
              Disponibles
            </option>

            <option value="UNAVAILABLE">
              Indisponibles
            </option>
          </select>

          <select
            aria-label="Unité de location"
            value={priceUnitFilter}
            onChange={(e) =>
              setPriceUnitFilter(e.target.value)
            }
            className={INPUT_CLASS}
          >
            <option value="ALL">
              Toutes les unités
            </option>

            {Object.entries(
              RENTAL_PRICE_UNIT_LABELS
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
            aria-label="Opérateur"
            value={operatorFilter}
            onChange={(e) =>
              setOperatorFilter(e.target.value)
            }
            className={INPUT_CLASS}
          >
            <option value="ALL">
              Avec ou sans opérateur
            </option>

            <option value="WITH_OPERATOR">
              Avec opérateur
            </option>

            <option value="WITHOUT_OPERATOR">
              Sans opérateur
            </option>
          </select>

          <select
            aria-label="Statut"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value)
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
          </select>

        </div>

        <div className="mt-3 flex items-center justify-between">

          <p className="text-xs text-slate-500">
            {filteredEquipments.length}
            {" équipement(s)"}
          </p>

          {hasFilters && (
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
            Chargement des équipements...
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
            Impossible de charger les équipements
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

      ) : filteredEquipments.length === 0 ? (

        /* LISTE VIDE */

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-12 text-center">

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-50">

            <Wrench
              size={38}
              className="text-blue-400"
            />

          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {equipments.length === 0
              ? "Aucun équipement enregistré"
              : "Aucun résultat"}
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {equipments.length === 0
              ? "Ajoutez le premier équipement de cette boutique."
              : "Aucun équipement ne correspond à vos filtres."}
          </p>

          {equipments.length === 0 ? (
            <button
              type="button"
              disabled={!shop?.offersRental}
              onClick={openCreateDialog}
              className={`${BUTTON_CLASS} mt-5 bg-[#005BC4] text-white`}
            >
              <Plus size={17} />
              Ajouter un équipement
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

        /* LISTE DES ÉQUIPEMENTS */

        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">

            {paginatedEquipments.map(
              (equipment) => {
                const available =
                  isRentalEquipmentAvailable(
                    equipment
                  );

                return (
                  <article
                    key={equipment.id}
                    className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-200"
                  >

                    {/* IMAGE */}

                    <div className="relative">

                      <EquipmentImage
                        equipment={equipment}
                      />

                      <span
                        className={`absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-semibold ${
                          available
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-600"
                        }`}
                      >
                        {available
                          ? "Disponible"
                          : "Indisponible"}
                      </span>

                      {!equipment.isActive && (
                        <span className="absolute right-3 top-3 rounded-md bg-slate-200 px-2 py-1 text-xs font-medium text-slate-600">
                          Inactif
                        </span>
                      )}

                    </div>

                    {/* INFORMATIONS */}

                    <div className="flex flex-1 flex-col p-4">

                      <p className="truncate text-xs text-slate-400">
                        {equipment.category ||
                          "Sans catégorie"}
                      </p>

                      <h3 className="mt-1 line-clamp-2 font-semibold text-slate-900">
                        {equipment.name}
                      </h3>

                      {(equipment.brand ||
                        equipment.model) && (
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {[
                              equipment.brand,
                              equipment.model,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}

                      <p className="mt-3 font-bold text-[#005BC4]">
                        {formatRentalPrice(
                          equipment.price,
                          equipment.priceUnit
                        )}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">

                        <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                          {
                            RENTAL_CONDITION_LABELS[
                              equipment.condition
                            ]
                          }
                        </span>

                        {equipment.withOperator && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-700">
                            <HardHat size={13} />
                            Avec opérateur
                          </span>
                        )}

                        {equipment.deliveryAvailable && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-700">
                            <Truck size={13} />
                            Livraison
                          </span>
                        )}

                      </div>

                      <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">

                        <div className="flex justify-between gap-2 text-xs">

                          <span className="text-slate-500">
                            Caution
                          </span>

                          <span className="text-right font-medium text-slate-700">
                            {formatRentalDeposit(
                              equipment.depositAmount
                            )}
                          </span>

                        </div>

                        <div className="flex justify-between gap-2 text-xs">

                          <span className="text-slate-500">
                            Quantité
                          </span>

                          <span className="font-medium text-slate-700">
                            {equipment.quantity}
                          </span>

                        </div>

                        <div className="flex justify-between gap-2 text-xs">

                          <span className="text-slate-500">
                            Durée minimale
                          </span>

                          <span className="font-medium text-slate-700">
                            {formatRentalDuration(
                              equipment.minimumDuration,
                              equipment.priceUnit
                            )}
                          </span>

                        </div>

                        <div className="flex justify-between gap-2 text-xs">

                          <span className="text-slate-500">
                            Statut
                          </span>

                          <span
                            className={`font-medium ${
                              equipment.isActive
                                ? "text-emerald-600"
                                : "text-red-500"
                            }`}
                          >
                            {equipment.isActive
                              ? "Actif"
                              : "Inactif"}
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
                          openEditDialog(equipment)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600"
                      >
                        <Pencil size={15} />
                        Modifier
                      </button>

                      <div className="flex gap-1">

                        <button
                          type="button"
                          disabled={
                            processing ||
                            (
                              !equipment.isAvailable &&
                              equipment.quantity <= 0
                            )
                          }
                          title={
                            equipment.isAvailable
                              ? "Rendre indisponible"
                              : "Rendre disponible"
                          }
                          aria-label={
                            equipment.isAvailable
                              ? "Rendre indisponible"
                              : "Rendre disponible"
                          }
                          onClick={() =>
                            openActionDialog(
                              "availability",
                              equipment
                            )
                          }
                          className={`rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 ${
                            equipment.isAvailable
                              ? "text-blue-600"
                              : "text-slate-400"
                          }`}
                        >
                          <CalendarDays size={18} />
                        </button>

                        <button
                          type="button"
                          disabled={processing}
                          title={
                            equipment.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          aria-label={
                            equipment.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          onClick={() =>
                            openActionDialog(
                              "toggle",
                              equipment
                            )
                          }
                          className={`rounded-lg p-2 hover:bg-slate-100 ${
                            equipment.isActive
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
                              equipment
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
                filteredEquipments.length
              )}
              {" sur "}
              {filteredEquipments.length}
              {" équipements"}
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
            aria-labelledby="equipment-form-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          >

            {/* EN-TÊTE */}

            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 p-5">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

                  {dialog.type === "create" ? (
                    <Wrench size={23} />
                  ) : (
                    <Pencil size={23} />
                  )}

                </div>

                <div>

                  <h2
                    id="equipment-form-title"
                    className="font-bold text-slate-900"
                  >
                    {dialog.type === "create"
                      ? "Ajouter un équipement"
                      : "Modifier l'équipement"}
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
                          label="Nom de l'équipement"
                          required
                        >
                          <input
                            autoFocus
                            required
                            minLength={2}
                            maxLength={150}
                            value={form.name}
                            onChange={(e) =>
                              updateField(
                                "name",
                                e.target.value
                              )
                            }
                            placeholder="Ex : Groupe électrogène 10 kVA"
                            className={INPUT_CLASS}
                          />
                        </Field>

                      </div>

                      <Field label="Catégorie">

                        <input
                          list="rental-categories"
                          maxLength={100}
                          value={form.category}
                          onChange={(e) =>
                            updateField(
                              "category",
                              e.target.value
                            )
                          }
                          placeholder="Ex : Construction"
                          className={INPUT_CLASS}
                        />

                        <datalist id="rental-categories">

                          {Array.from(
                            new Set([
                              ...categories,
                              "Construction",
                              "Agriculture",
                              "Énergie",
                              "Transport",
                              "Outillage",
                              "Informatique",
                              "Audiovisuel",
                              "Événementiel",
                            ])
                          ).map((category) => (
                            <option
                              key={category}
                              value={category}
                            />
                          ))}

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
                          placeholder="Ex : Caterpillar"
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
                          placeholder="Modèle de l'équipement"
                          className={INPUT_CLASS}
                        />

                      </Field>

                      <Field label="État de l'équipement">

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
                            RENTAL_CONDITION_LABELS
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
                            placeholder="Caractéristiques, puissance, capacité, conditions de location..."
                            className={`${INPUT_CLASS} resize-y`}
                          />

                        </Field>

                      </div>

                    </div>

                  </section>

                  {/* TARIFICATION */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Tarification et caution
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field
                        label="Tarif de location (FCFA)"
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
                          placeholder="15000"
                          className={INPUT_CLASS}
                        />
                      </Field>

                      <Field label="Unité de location">

                        <select
                          value={form.priceUnit}
                          onChange={(e) =>
                            updateField(
                              "priceUnit",
                              e.target.value as RentalPriceUnit
                            )
                          }
                          className={INPUT_CLASS}
                        >

                          {Object.entries(
                            RENTAL_PRICE_UNIT_LABELS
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

                      <Field
                        label="Caution (FCFA)"
                        help="0 = sans caution. Vide = sur demande."
                      >
                        <input
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.depositAmount}
                          onChange={(e) =>
                            updateField(
                              "depositAmount",
                              e.target.value
                            )
                          }
                          placeholder="50000"
                          className={INPUT_CLASS}
                        />
                      </Field>

                      <Field
                        label={`Durée minimale (${RENTAL_PRICE_UNIT_LABELS[form.priceUnit]})`}
                        required
                      >
                        <input
                          required
                          type="number"
                          min={1}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.minimumDuration}
                          onChange={(e) =>
                            updateField(
                              "minimumDuration",
                              e.target.value
                            )
                          }
                          className={INPUT_CLASS}
                        />
                      </Field>

                    </div>

                    {/* ESTIMATION DU COÛT */}

                    {minimumRentalCost != null &&
                      Number.isSafeInteger(
                        minimumRentalCost
                      ) && (

                        <div className="mt-4 space-y-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">

                          <h4 className="text-sm font-semibold text-blue-800">
                            Estimation du coût minimal
                          </h4>

                          <div className="flex justify-between gap-3 text-xs">

                            <span className="text-slate-600">
                              Location
                            </span>

                            <span className="font-semibold text-slate-800">
                              {formatRentalAmount(
                                minimumRentalCost
                              )}
                            </span>

                          </div>

                          <div className="flex justify-between gap-3 text-xs">

                            <span className="text-slate-600">
                              Caution
                            </span>

                            <span className="font-semibold text-slate-800">
                              {formatRentalDeposit(
                                optionalNumber(
                                  form.depositAmount
                                )
                              )}
                            </span>

                          </div>

                          <div className="flex justify-between gap-3 border-t border-blue-100 pt-3 text-sm">

                            <span className="font-medium text-slate-700">
                              Montant initial
                            </span>

                            <span className="font-bold text-[#005BC4]">
                              {minimumTotalCost != null &&
                              Number.isSafeInteger(
                                minimumTotalCost
                              )
                                ? formatRentalAmount(
                                    minimumTotalCost
                                  )
                                : "À confirmer"}
                            </span>

                          </div>

                          <p className="text-xs text-slate-500">
                            Hors éventuels frais de livraison
                            et d'opérateur.
                          </p>

                        </div>

                      )}

                  </section>

                  {/* QUANTITÉ */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Quantité et disponibilité
                    </h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Field
                        label="Quantité disponible"
                        required
                        help="Une quantité nulle rend l'équipement indisponible."
                      >
                        <input
                          required
                          type="number"
                          min={0}
                          max={MAX_INTEGER}
                          step={1}
                          value={form.quantity}
                          onChange={(e) =>
                            handleQuantityChange(
                              e.target.value
                            )
                          }
                          className={INPUT_CLASS}
                        />
                      </Field>

                      <SwitchOption
                        label="Disponible"
                        description="Disponible à la location."
                        icon={<CalendarDays size={20} />}
                        checked={form.isAvailable}
                        disabled={
                          !isValidInteger(
                            form.quantity,
                            1
                          )
                        }
                        onChange={(value) =>
                          updateField(
                            "isAvailable",
                            value
                          )
                        }
                      />

                    </div>

                  </section>

                  {/* SERVICES ASSOCIÉS */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Services associés
                    </h3>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                      <SwitchOption
                        label="Avec opérateur"
                        description="Location proposée avec un opérateur."
                        icon={<HardHat size={21} />}
                        checked={form.withOperator}
                        onChange={(value) =>
                          updateField(
                            "withOperator",
                            value
                          )
                        }
                      />

                      <SwitchOption
                        label="Livraison disponible"
                        description="Possibilité de livrer l'équipement."
                        icon={<Truck size={21} />}
                        checked={
                          form.deliveryAvailable
                        }
                        onChange={(value) =>
                          updateField(
                            "deliveryAvailable",
                            value
                          )
                        }
                      />

                    </div>

                  </section>

                  {/* IMAGES */}

                  <section className="border-t border-slate-100 pt-5">

                    <h3 className="mb-4 text-sm font-bold text-slate-900">
                      Images de l'équipement
                    </h3>

                    <div className="flex flex-col gap-4 sm:flex-row">

                      <div className="flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:w-36">

                        {isValidUrl(form.imageUrl) ? (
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

                  {/* PUBLICATION */}

                  <section className="border-t border-slate-100 pt-5">

                    <SwitchOption
                      label="Équipement actif"
                      description="Autoriser sa publication si la boutique est éligible."
                      icon={<Power size={21} />}
                      checked={form.isActive}
                      disabled={
                        !shop?.offersRental &&
                        !form.isActive
                      }
                      onChange={(value) =>
                        updateField(
                          "isActive",
                          value
                        )
                      }
                    />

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
      {/* DIALOGUE DE CONFIRMATION */}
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
              aria-labelledby="equipment-action-title"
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
                  ) : dialog.type === "toggle" ? (
                    <Power size={25} />
                  ) : (
                    <CalendarDays size={25} />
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
                id="equipment-action-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >

                {dialog.type === "delete"
                  ? "Supprimer l'équipement ?"
                  : dialog.type === "toggle"
                    ? dialog.equipment.isActive
                      ? "Désactiver l'équipement ?"
                      : "Activer l'équipement ?"
                    : dialog.equipment.isAvailable
                      ? "Rendre indisponible ?"
                      : "Rendre disponible ?"}

              </h2>

              <p className="mt-2 text-sm leading-relaxed text-slate-500">

                {dialog.type === "delete"
                  ? "Cette suppression est définitive. L'équipement sera retiré du catalogue."
                  : dialog.type === "toggle"
                    ? dialog.equipment.isActive
                      ? "Cet équipement ne sera plus visible dans l'application mobile."
                      : "Cet équipement pourra être publié si la boutique remplit les conditions nécessaires."
                    : dialog.equipment.isAvailable
                      ? "L'équipement sera indiqué comme indisponible à la location."
                      : "L'équipement sera déclaré disponible, sous réserve de sa quantité et de son statut."}

              </p>

              <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-50">

                  {dialog.equipment.imageUrl ? (
                    <img
                      src={dialog.equipment.imageUrl}
                      alt={dialog.equipment.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Wrench
                      size={24}
                      className="text-blue-500"
                    />
                  )}

                </div>

                <div className="min-w-0">

                  <p className="truncate text-sm font-semibold text-slate-800">
                    {dialog.equipment.name}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatRentalPrice(
                      dialog.equipment.price,
                      dialog.equipment.priceUnit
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
                      : "Confirmer"}

                </button>

              </div>

            </div>

          </div>

        )}

    </div>
  );
}
