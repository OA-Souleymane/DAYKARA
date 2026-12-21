
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import {
  ArrowLeft,
  Store,
  Phone,
  MapPin,
  ImageIcon,
  FileText,
  ShoppingBag,
  Truck,
  Package,
  Wrench,
  Save,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Plus,
  X,
  Info,
  RotateCcw,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import {
  getAdminShopById,
  getAdminShopCategories,
  updateShop,
  SHOP_TYPE_LABELS,
  SHOP_STATUS_LABELS,
  type Shop,
  type ShopType,
  type ShopCategory,
  type UpdateShopPayload,
} from "../../../../services/shops.service";

// =====================================================
// TYPES
// =====================================================

type ShopForm = {
  name: string;
  categoryId: string;
  type: ShopType;
  description: string;

  phone: string;
  whatsapp: string;
  email: string;
  website: string;

  country: string;
  city: string;
  district: string;
  address: string;
  latitude: string;
  longitude: string;

  logoUrl: string;
  coverUrl: string;
  images: string[];

  registrationNumber: string;
  taxNumber: string;

  offersSales: boolean;
  offersRental: boolean;
  offersDelivery: boolean;
  offersWholesale: boolean;
};

type DialogType = "save" | "cancel" | "reset" | "success";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-50 disabled:bg-slate-50";

const CITIES = [
  "Bamako",
  "Kayes",
  "Koulikoro",
  "Sikasso",
  "Ségou",
  "Mopti",
  "Gao",
  "Tombouctou",
  "Kidal",
  "Koutiala",
  "Bougouni",
  "Dioïla",
  "Nioro",
  "Kita",
  "San",
  "Douentza",
  "Bandiagara",
  "Ménaka",
  "Taoudénit",
  "Yanfolila",
];

// =====================================================
// UTILITAIRES
// =====================================================

function shopToForm(shop: Shop): ShopForm {
  return {
    name: shop.name || "",

    categoryId:
      shop.categoryId ||
      shop.category?.id ||
      "",

    type: shop.type || "RETAIL",

    description: shop.description || "",

    phone: shop.phone || "",
    whatsapp: shop.whatsapp || "",
    email: shop.email || "",
    website: shop.website || "",

    country: shop.country || "Mali",
    city: shop.city || "",
    district: shop.district || "",
    address: shop.address || "",

    latitude:
      shop.latitude != null
        ? String(shop.latitude)
        : "",

    longitude:
      shop.longitude != null
        ? String(shop.longitude)
        : "",

    logoUrl: shop.logoUrl || "",
    coverUrl: shop.coverUrl || "",

    images: [...(shop.images || [])],

    registrationNumber:
      shop.registrationNumber || "",

    taxNumber: shop.taxNumber || "",

    offersSales: shop.offersSales,
    offersRental: shop.offersRental,
    offersDelivery: shop.offersDelivery,
    offersWholesale: shop.offersWholesale,
  };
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

function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, "");
}

function isValidPhone(value: string) {
  return /^\+?[0-9]{8,15}$/.test(
    normalizePhone(value)
  );
}

// =====================================================
// COMPOSANTS
// =====================================================

function FormSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#005BC4]">
          <Icon size={20} />
        </div>

        <div>
          <h2 className="font-semibold text-slate-900">
            {title}
          </h2>

          {description && (
            <p className="mt-0.5 text-xs text-slate-500">
              {description}
            </p>
          )}
        </div>

      </div>

      <div className="p-5">
        {children}
      </div>

    </section>
  );
}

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

function ServiceOption({
  title,
  description,
  icon: Icon,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
        checked
          ? "border-blue-300 bg-blue-50/60"
          : "border-slate-200 bg-white hover:bg-slate-50"
      }`}
    >

      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          checked
            ? "bg-blue-100 text-blue-600"
            : "bg-slate-100 text-slate-500"
        }`}
      >
        <Icon size={20} />
      </div>

      <div className="min-w-0 flex-1">

        <p className="text-sm font-semibold text-slate-800">
          {title}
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
          className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
            checked
              ? "left-6"
              : "left-1"
          }`}
        />
      </div>

    </button>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function EditShopPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const id = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [form, setForm] =
    useState<ShopForm | null>(null);

  const [initialForm, setInitialForm] =
    useState<ShopForm | null>(null);

  const [categories, setCategories] =
    useState<ShopCategory[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [loadingError, setLoadingError] =
    useState("");

  const [error, setError] =
    useState("");

  const [dialog, setDialog] =
    useState<DialogType | null>(null);

  const [dialogError, setDialogError] =
    useState("");

  const [imageInput, setImageInput] =
    useState("");

  const [imageError, setImageError] =
    useState("");

  const hasChanges =
    JSON.stringify(form) !==
      JSON.stringify(initialForm) ||
    imageInput.trim() !== "";

  // ===================================================
  // CHARGEMENT DES DONNÉES
  // ===================================================

  const loadData = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    setLoadingError("");

    try {
      const [shopData, categoryData] =
        await Promise.all([
          getAdminShopById(id),
          getAdminShopCategories(),
        ]);

      const data = shopToForm(shopData);

      setShop(shopData);

      setForm({
        ...data,
        images: [...data.images],
      });

      setInitialForm({
        ...data,
        images: [...data.images],
      });

      setCategories(
        [...categoryData].sort(
          (a, b) =>
            a.displayOrder - b.displayOrder ||
            a.name.localeCompare(b.name, "fr")
        )
      );

    } catch (err) {
      setLoadingError(
        err instanceof Error
          ? err.message
          : "Impossible de charger la boutique."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ===================================================
  // PROTECTION DES MODIFICATIONS NON ENREGISTRÉES
  // ===================================================

  useEffect(() => {
    if (!hasChanges || processing) return;

    function handleBeforeUnload(
      event: BeforeUnloadEvent
    ) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [hasChanges, processing]);

  // ===================================================
  // MODIFICATION DES CHAMPS
  // ===================================================

  function updateField<K extends keyof ShopForm>(
    field: K,
    value: ShopForm[K]
  ) {
    setForm((previous) =>
      previous
        ? {
            ...previous,
            [field]: value,
          }
        : previous
    );

    setError("");
  }

  // Le changement du type ne modifie pas
  // automatiquement les services existants.

  function handleTypeChange(type: ShopType) {
    updateField("type", type);
  }

  // ===================================================
  // GALERIE
  // ===================================================

  function addImage() {
    if (!form) return;

    const url = imageInput.trim();

    setImageError("");

    if (!isValidUrl(url)) {
      setImageError(
        "Veuillez saisir une URL HTTP ou HTTPS valide."
      );
      return;
    }

    if (form.images.includes(url)) {
      setImageError(
        "Cette image est déjà présente."
      );
      return;
    }

    if (form.images.length >= 10) {
      setImageError(
        "La galerie est limitée à 10 images."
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
    if (!form) return;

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
    if (!form || !initialForm) {
      return "Formulaire indisponible.";
    }

    if (form.name.trim().length < 2) {
      return "Le nom doit contenir au moins 2 caractères.";
    }

    if (!form.categoryId) {
      return "Veuillez sélectionner une catégorie.";
    }

    const selectedCategory = categories.find(
      (category) =>
        category.id === form.categoryId
    );

    if (!selectedCategory) {
      return "La catégorie sélectionnée est introuvable.";
    }

    if (
      !selectedCategory.isActive &&
      form.categoryId !== initialForm.categoryId
    ) {
      return "La nouvelle catégorie doit être active.";
    }

    if (!isValidPhone(form.phone)) {
      return "Le numéro de téléphone est invalide.";
    }

    if (
      form.whatsapp.trim() &&
      !isValidPhone(form.whatsapp)
    ) {
      return "Le numéro WhatsApp est invalide.";
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim()
      )
    ) {
      return "L'adresse e-mail est invalide.";
    }

    if (!form.country.trim()) {
      return "Veuillez renseigner le pays.";
    }

    if (form.city.trim().length < 2) {
      return "Veuillez renseigner une ville valide.";
    }

    const urls = [
      {
        label: "site internet",
        value: form.website,
      },
      {
        label: "logo",
        value: form.logoUrl,
      },
      {
        label: "couverture",
        value: form.coverUrl,
      },
    ];

    for (const item of urls) {
      if (
        item.value.trim() &&
        !isValidUrl(item.value.trim())
      ) {
        return `L'URL du champ ${item.label} est invalide.`;
      }
    }

    const hasLatitude =
      form.latitude.trim() !== "";

    const hasLongitude =
      form.longitude.trim() !== "";

    if (hasLatitude !== hasLongitude) {
      return "La latitude et la longitude doivent être renseignées ensemble.";
    }

    if (hasLatitude && hasLongitude) {
      const latitude = Number(form.latitude);
      const longitude = Number(form.longitude);

      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90
      ) {
        return "La latitude est invalide.";
      }

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        return "La longitude est invalide.";
      }
    }

    if (
      !form.offersSales &&
      !form.offersRental &&
      !form.offersWholesale
    ) {
      return "Sélectionnez au moins une activité commerciale.";
    }

    if (form.images.length > 10) {
      return "La galerie est limitée à 10 images.";
    }

    if (
      form.images.some(
        (image) => !isValidUrl(image)
      )
    ) {
      return "Une image possède une URL invalide.";
    }

    if (imageInput.trim()) {
      return "Ajoutez l'image saisie à la galerie ou effacez son URL.";
    }

    return null;
  }

  // ===================================================
  // CONSTRUCTION DU PAYLOAD
  // ===================================================

  function buildPayload() {
    if (!form || !initialForm) {
      return {};
    }

    const payload: Record<string, unknown> = {};

    // Champs obligatoires

    const requiredFields = [
      "name",
      "categoryId",
      "country",
      "city",
    ] as const;

    for (const field of requiredFields) {
      if (form[field] !== initialForm[field]) {
        payload[field] = form[field].trim();
      }
    }

    if (form.type !== initialForm.type) {
      payload.type = form.type;
    }

    if (form.phone !== initialForm.phone) {
      payload.phone =
        normalizePhone(form.phone);
    }

    // Champs facultatifs.
    // null indique une demande d'effacement.

    const optionalFields = [
      "description",
      "email",
      "website",
      "district",
      "address",
      "logoUrl",
      "coverUrl",
      "registrationNumber",
      "taxNumber",
    ] as const;

    for (const field of optionalFields) {
      if (form[field] !== initialForm[field]) {
        payload[field] =
          form[field].trim() || null;
      }
    }

    if (
      form.whatsapp !== initialForm.whatsapp
    ) {
      payload.whatsapp =
        normalizePhone(form.whatsapp) || null;
    }

    // Coordonnées GPS

    if (
      form.latitude !== initialForm.latitude ||
      form.longitude !== initialForm.longitude
    ) {
      payload.latitude =
        form.latitude.trim() !== ""
          ? Number(form.latitude)
          : null;

      payload.longitude =
        form.longitude.trim() !== ""
          ? Number(form.longitude)
          : null;
    }

    // Services proposés

    const booleanFields = [
      "offersSales",
      "offersRental",
      "offersDelivery",
      "offersWholesale",
    ] as const;

    for (const field of booleanFields) {
      if (form[field] !== initialForm[field]) {
        payload[field] = form[field];
      }
    }

    // Galerie

    if (
      JSON.stringify(form.images) !==
      JSON.stringify(initialForm.images)
    ) {
      payload.images = form.images;
    }

    return payload;
  }

  // ===================================================
  // DIALOGUES
  // ===================================================

  function openDialog(type: DialogType) {
    setDialogError("");
    setDialog(type);
  }

  function closeDialog() {
    if (processing) return;

    if (dialog === "success") {
      router.replace(`/boutiques/${id}`);
      return;
    }

    setDialog(null);
    setDialogError("");
  }

  function handleCancel() {
    if (processing) return;

    if (hasChanges) {
      openDialog("cancel");
    } else {
      router.push(`/boutiques/${id}`);
    }
  }

  function resetForm() {
    if (!initialForm) return;

    setForm({
      ...initialForm,
      images: [...initialForm.images],
    });

    setError("");
    setImageInput("");
    setImageError("");
    setDialog(null);
    setDialogError("");
  }

  // ===================================================
  // SOUMISSION
  // ===================================================

  function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!hasChanges || processing) return;

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setError("");
    openDialog("save");
  }

  async function handleSave() {
    if (!form || processing) return;

    const validationError = validateForm();

    if (validationError) {
      setDialogError(validationError);
      return;
    }

    const payload = buildPayload();

    if (Object.keys(payload).length === 0) {
      setDialog(null);
      return;
    }

    setProcessing(true);
    setDialogError("");

    try {
      await updateShop(
        id,
        payload as UpdateShopPayload
      );

      // Recharger les données réellement enregistrées.

      try {
        const updatedShop =
          await getAdminShopById(id);

        const updatedForm =
          shopToForm(updatedShop);

        setShop(updatedShop);

        setForm({
          ...updatedForm,
          images: [...updatedForm.images],
        });

        setInitialForm({
          ...updatedForm,
          images: [...updatedForm.images],
        });

      } catch {
        // La modification a réussi, mais le
        // rechargement des données a échoué.

        setInitialForm({
          ...form,
          images: [...form.images],
        });
      }

      setImageInput("");
      setDialog("success");

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier la boutique."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // CHARGEMENT
  // ===================================================

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">

        <Loader2
          size={32}
          className="animate-spin text-blue-600"
        />

        <p className="text-sm text-slate-500">
          Chargement de la boutique...
        </p>

      </div>
    );
  }

  if (loadingError || !shop || !form) {
    return (
      <div className="space-y-4 p-6">

        <Link
          href="/boutiques"
          className="inline-flex items-center gap-2 text-sm text-slate-500"
        >
          <ArrowLeft size={17} />
          Retour aux boutiques
        </Link>

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-12 text-center">

          <AlertTriangle
            size={36}
            className="text-red-500"
          />

          <h2 className="mt-4 font-semibold text-slate-900">
            Impossible de charger la boutique
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {loadingError ||
              "Boutique introuvable."}
          </p>

          <button
            type="button"
            onClick={() => void loadData()}
            className="mt-5 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white"
          >
            Réessayer
          </button>

        </div>

      </div>
    );
  }

  const availableCategories = categories.filter(
    (category) =>
      category.isActive ||
      category.id === initialForm?.categoryId
  );

  const currentCategory = categories.find(
    (category) =>
      category.id === form.categoryId
  );

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

        <div>

          <button
            type="button"
            onClick={handleCancel}
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Retour à la boutique
          </button>

          <h1 className="text-2xl font-bold text-slate-900">
            Modifier la boutique
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Mettez à jour les informations du commerce.
          </p>

        </div>

        <button
          type="button"
          disabled={!hasChanges || processing}
          onClick={() => openDialog("reset")}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
        >
          <RotateCcw size={17} />
          Réinitialiser
        </button>

      </div>

      {/* IDENTITÉ DE LA BOUTIQUE */}

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4">

        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50">

          {shop.logoUrl ? (
            <img
              src={shop.logoUrl}
              alt={shop.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <Store
              size={30}
              className="text-[#005BC4]"
            />
          )}

        </div>

        <div className="min-w-0 flex-1">

          <h2 className="font-bold text-slate-900">
            {shop.name}
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            {shop.category?.name}
            {" · "}
            {shop.city}
          </p>

          <div className="mt-2 flex items-center gap-1.5 text-xs text-blue-600">

            <ShieldCheck size={15} />

            {SHOP_STATUS_LABELS[
              shop.verificationStatus
            ]}

          </div>

        </div>

        {hasChanges && (
          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
            Modifications non enregistrées
          </span>
        )}

      </div>

      {/* INFORMATION */}

      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

        <Info
          size={19}
          className="shrink-0 text-blue-600"
        />

        <p className="text-xs leading-relaxed text-blue-700">
          Les modifications effectuées par
          l'administrateur ne changent pas
          automatiquement le statut de validation
          de la boutique. Les règles de publication
          restent applicables.
        </p>

      </div>

      {/* ERREURS */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <span className="flex-1 whitespace-pre-line">
            {error}
          </span>

          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setError("")}
          >
            <X size={17} />
          </button>

        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >

        <fieldset
          disabled={processing}
          className="min-w-0 space-y-5"
        >

          {/* INFORMATIONS GÉNÉRALES */}

          <FormSection
            title="Informations générales"
            description="Identité et activité principale du commerce."
            icon={Store}
          >

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <Field
                label="Nom de la boutique"
                required
              >
                <input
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
                  className={INPUT_CLASS}
                />
              </Field>

              <Field
                label="Catégorie"
                required
              >
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) =>
                    updateField(
                      "categoryId",
                      e.target.value
                    )
                  }
                  className={INPUT_CLASS}
                >

                  <option value="">
                    Sélectionner une catégorie
                  </option>

                  {availableCategories.map(
                    (category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}

                        {!category.isActive
                          ? " (inactive)"
                          : ""}
                      </option>
                    )
                  )}

                </select>
              </Field>

              {currentCategory &&
                !currentCategory.isActive && (

                  <div className="md:col-span-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700">
                    Cette catégorie est inactive.
                    La boutique ne peut pas être
                    publiée tant que sa catégorie
                    reste désactivée.
                  </div>

                )}

              <Field label="Type de commerce">

                <select
                  value={form.type}
                  onChange={(e) =>
                    handleTypeChange(
                      e.target.value as ShopType
                    )
                  }
                  className={INPUT_CLASS}
                >

                  {Object.entries(
                    SHOP_TYPE_LABELS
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
                label="Identifiant URL"
                help="Le slug existant est conservé."
              >
                <input
                  readOnly
                  value={shop.slug}
                  className={`${INPUT_CLASS} bg-slate-50 text-slate-500`}
                />
              </Field>

              <div className="md:col-span-2">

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
                    placeholder="Description du commerce..."
                    className={`${INPUT_CLASS} resize-y`}
                  />

                </Field>

                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.description.length}/5000
                </p>

              </div>

            </div>

          </FormSection>

          {/* COORDONNÉES */}

          <FormSection
            title="Coordonnées"
            description="Informations de contact de la boutique."
            icon={Phone}
          >

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <Field
                label="Téléphone"
                required
              >
                <input
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    updateField(
                      "phone",
                      e.target.value
                    )
                  }
                  placeholder="+223..."
                  className={INPUT_CLASS}
                />
              </Field>

              <div>

                <Field label="WhatsApp">

                  <input
                    type="tel"
                    value={form.whatsapp}
                    onChange={(e) =>
                      updateField(
                        "whatsapp",
                        e.target.value
                      )
                    }
                    placeholder="+223..."
                    className={INPUT_CLASS}
                  />

                </Field>

                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      "whatsapp",
                      form.phone
                    )
                  }
                  className="mt-2 text-xs font-medium text-blue-600"
                >
                  Utiliser le numéro de téléphone
                </button>

              </div>

              <Field label="Adresse e-mail">

                <input
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    updateField(
                      "email",
                      e.target.value
                    )
                  }
                  placeholder="contact@boutique.com"
                  className={INPUT_CLASS}
                />

              </Field>

              <Field label="Site internet">

                <input
                  type="url"
                  value={form.website}
                  onChange={(e) =>
                    updateField(
                      "website",
                      e.target.value
                    )
                  }
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />

              </Field>

            </div>

          </FormSection>

          {/* LOCALISATION */}

          <FormSection
            title="Localisation"
            description="Adresse et coordonnées géographiques."
            icon={MapPin}
          >

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <Field
                label="Pays"
                required
              >

                <input
                  required
                  maxLength={100}
                  value={form.country}
                  onChange={(e) =>
                    updateField(
                      "country",
                      e.target.value
                    )
                  }
                  className={INPUT_CLASS}
                />

              </Field>

              <Field
                label="Ville"
                required
              >

                <input
                  required
                  list="edit-shop-cities"
                  maxLength={100}
                  value={form.city}
                  onChange={(e) =>
                    updateField(
                      "city",
                      e.target.value
                    )
                  }
                  className={INPUT_CLASS}
                />

                <datalist id="edit-shop-cities">

                  {CITIES.map((city) => (
                    <option
                      key={city}
                      value={city}
                    />
                  ))}

                </datalist>

              </Field>

              <Field label="Quartier">

                <input
                  maxLength={100}
                  value={form.district}
                  onChange={(e) =>
                    updateField(
                      "district",
                      e.target.value
                    )
                  }
                  placeholder="Ex : ACI 2000"
                  className={INPUT_CLASS}
                />

              </Field>

              <Field label="Adresse complète">

                <input
                  maxLength={500}
                  value={form.address}
                  onChange={(e) =>
                    updateField(
                      "address",
                      e.target.value
                    )
                  }
                  placeholder="Rue, porte, repère..."
                  className={INPUT_CLASS}
                />

              </Field>

              <Field label="Latitude">

                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={form.latitude}
                  onChange={(e) =>
                    updateField(
                      "latitude",
                      e.target.value
                    )
                  }
                  className={INPUT_CLASS}
                />

              </Field>

              <Field label="Longitude">

                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={form.longitude}
                  onChange={(e) =>
                    updateField(
                      "longitude",
                      e.target.value
                    )
                  }
                  className={INPUT_CLASS}
                />

              </Field>

            </div>

            {(form.latitude ||
              form.longitude) && (

              <button
                type="button"
                onClick={() => {
                  setForm((previous) =>
                    previous
                      ? {
                          ...previous,
                          latitude: "",
                          longitude: "",
                        }
                      : previous
                  );

                  setError("");
                }}
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-red-500"
              >
                <X size={15} />
                Effacer les coordonnées GPS
              </button>

            )}

          </FormSection>

          {/* SERVICES PROPOSÉS */}

          <FormSection
            title="Services proposés"
            description="Activités disponibles dans cette boutique."
            icon={ShoppingBag}
          >

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

              <ServiceOption
                title="Vente de produits"
                description="Commercialisation de produits."
                icon={ShoppingBag}
                checked={form.offersSales}
                onChange={(value) =>
                  updateField(
                    "offersSales",
                    value
                  )
                }
              />

              <ServiceOption
                title="Location de matériel"
                description="Location de machines et équipements."
                icon={Wrench}
                checked={form.offersRental}
                onChange={(value) =>
                  updateField(
                    "offersRental",
                    value
                  )
                }
              />

              <ServiceOption
                title="Service de livraison"
                description="Livraison des produits et matériels."
                icon={Truck}
                checked={form.offersDelivery}
                onChange={(value) =>
                  updateField(
                    "offersDelivery",
                    value
                  )
                }
              />

              <ServiceOption
                title="Vente en gros"
                description="Approvisionnement des professionnels."
                icon={Package}
                checked={form.offersWholesale}
                onChange={(value) =>
                  updateField(
                    "offersWholesale",
                    value
                  )
                }
              />

            </div>

            {initialForm?.offersRental &&
              !form.offersRental && (

                <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700">

                  <AlertTriangle
                    size={17}
                    className="shrink-0"
                  />

                  Les équipements existants seront
                  conservés dans la base de données,
                  mais ne devront plus être proposés
                  publiquement à la location.

                </div>

              )}

          </FormSection>

          {/* IMAGES */}

          <FormSection
            title="Images de la boutique"
            description="Modifiez le logo, la couverture et la galerie."
            icon={ImageIcon}
          >

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

              {/* LOGO */}

              <div className="space-y-3">

                <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">

                  {isValidUrl(form.logoUrl) ? (

                    <img
                      src={form.logoUrl}
                      alt="Logo de la boutique"
                      className="h-full w-full object-contain p-3"
                    />

                  ) : (

                    <div className="text-center">

                      <Store
                        size={32}
                        className="mx-auto text-slate-300"
                      />

                      <p className="mt-2 text-xs text-slate-400">
                        Aucun logo
                      </p>

                    </div>

                  )}

                  {form.logoUrl && (

                    <button
                      type="button"
                      aria-label="Supprimer le logo"
                      onClick={() =>
                        updateField("logoUrl", "")
                      }
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-red-600"
                    >
                      <X size={15} />
                    </button>

                  )}

                </div>

                <Field label="URL du logo">

                  <input
                    type="url"
                    value={form.logoUrl}
                    onChange={(e) =>
                      updateField(
                        "logoUrl",
                        e.target.value
                      )
                    }
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />

                </Field>

              </div>

              {/* COUVERTURE */}

              <div className="space-y-3">

                <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">

                  {isValidUrl(form.coverUrl) ? (

                    <img
                      src={form.coverUrl}
                      alt="Couverture de la boutique"
                      className="h-full w-full object-cover"
                    />

                  ) : (

                    <div className="text-center">

                      <ImageIcon
                        size={32}
                        className="mx-auto text-slate-300"
                      />

                      <p className="mt-2 text-xs text-slate-400">
                        Aucune couverture
                      </p>

                    </div>

                  )}

                  {form.coverUrl && (

                    <button
                      type="button"
                      aria-label="Supprimer la couverture"
                      onClick={() =>
                        updateField("coverUrl", "")
                      }
                      className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-red-600"
                    >
                      <X size={15} />
                    </button>

                  )}

                </div>

                <Field label="URL de la couverture">

                  <input
                    type="url"
                    value={form.coverUrl}
                    onChange={(e) =>
                      updateField(
                        "coverUrl",
                        e.target.value
                      )
                    }
                    placeholder="https://..."
                    className={INPUT_CLASS}
                  />

                </Field>

              </div>

            </div>

            {/* GALERIE */}

            <div className="mt-5 border-t border-slate-100 pt-5">

              <div className="mb-3 flex items-center justify-between">

                <h3 className="text-sm font-semibold text-slate-700">
                  Galerie d'images
                </h3>

                <span className="text-xs text-slate-400">
                  {form.images.length}/10 images
                </span>

              </div>

              <div className="flex gap-2">

                <input
                  type="text"
                  aria-label="URL de l'image"
                  value={imageInput}
                  onChange={(e) => {
                    setImageInput(e.target.value);
                    setImageError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addImage();
                    }
                  }}
                  placeholder="URL de la nouvelle image..."
                  className={INPUT_CLASS}
                />

                <button
                  type="button"
                  disabled={form.images.length >= 10}
                  onClick={addImage}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-50 px-3 text-sm font-medium text-blue-600 hover:bg-blue-100 disabled:opacity-50"
                >
                  <Plus size={17} />
                  Ajouter
                </button>

              </div>

              {imageError && (
                <p
                  role="alert"
                  className="mt-2 text-xs text-red-600"
                >
                  {imageError}
                </p>
              )}

              {form.images.length > 0 ? (

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

                  {form.images.map(
                    (image, index) => (

                      <div
                        key={`${image}-${index}`}
                        className="relative h-28 overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      >

                        <img
                          src={image}
                          alt={`Image ${index + 1}`}
                          className="h-full w-full object-cover"
                        />

                        <button
                          type="button"
                          aria-label={`Supprimer l'image ${index + 1}`}
                          onClick={() =>
                            removeImage(index)
                          }
                          className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white hover:bg-red-600"
                        >
                          <X size={14} />
                        </button>

                      </div>

                    )
                  )}

                </div>

              ) : (

                <div className="mt-4 rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Aucune image dans la galerie.
                </div>

              )}

            </div>

          </FormSection>

          {/* INFORMATIONS ADMINISTRATIVES */}

          <FormSection
            title="Informations administratives"
            description="Informations légales du commerce."
            icon={FileText}
          >

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <Field label="Numéro RCCM">

                <input
                  maxLength={100}
                  value={form.registrationNumber}
                  onChange={(e) =>
                    updateField(
                      "registrationNumber",
                      e.target.value
                    )
                  }
                  placeholder="Numéro d'immatriculation"
                  className={INPUT_CLASS}
                />

              </Field>

              <Field label="Numéro NIF">

                <input
                  maxLength={100}
                  value={form.taxNumber}
                  onChange={(e) =>
                    updateField(
                      "taxNumber",
                      e.target.value
                    )
                  }
                  placeholder="Numéro fiscal"
                  className={INPUT_CLASS}
                />

              </Field>

            </div>

          </FormSection>

        </fieldset>

        {/* BOUTONS */}

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-xs text-slate-500">

            {hasChanges
              ? "Vous avez des modifications non enregistrées."
              : "Aucune modification en cours."}

          </p>

          <div className="flex justify-end gap-3">

            <button
              type="button"
              disabled={processing}
              onClick={handleCancel}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={
                processing || !hasChanges
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {processing ? (

                <Loader2
                  size={17}
                  className="animate-spin"
                />

              ) : (

                <Save size={17} />

              )}

              Enregistrer les modifications

            </button>

          </div>

        </div>

      </form>

      {/* =========================================== */}
      {/* BOÎTE DE DIALOGUE */}
      {/* =========================================== */}

      {dialog && (

        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={closeDialog}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-dialog-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  dialog === "success"
                    ? "bg-emerald-50 text-emerald-600"
                    : dialog === "save"
                      ? "bg-blue-50 text-blue-600"
                      : "bg-amber-50 text-amber-600"
                }`}
              >

                {dialog === "success" ? (

                  <CheckCircle2 size={27} />

                ) : dialog === "save" ? (

                  <Save size={24} />

                ) : (

                  <AlertTriangle size={24} />

                )}

              </div>

              <button
                type="button"
                aria-label="Fermer"
                disabled={processing}
                onClick={closeDialog}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={19} />
              </button>

            </div>

            <h2
              id="edit-dialog-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >

              {dialog === "save"
                ? "Enregistrer les modifications"
                : dialog === "cancel"
                  ? "Quitter la page ?"
                  : dialog === "reset"
                    ? "Réinitialiser le formulaire ?"
                    : "Boutique modifiée !"}

            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">

              {dialog === "save"
                ? "Voulez-vous enregistrer les nouvelles informations de cette boutique ?"
                : dialog === "cancel"
                  ? "Les modifications non enregistrées seront perdues."
                  : dialog === "reset"
                    ? "Le formulaire retrouvera ses valeurs initiales."
                    : "Les modifications ont été enregistrées avec succès."}

            </p>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

              <Store
                size={23}
                className="text-blue-600"
              />

              <div>

                <p className="text-sm font-semibold text-slate-800">
                  {form.name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {form.city}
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

            {dialog === "success" ? (

              <button
                type="button"
                onClick={() =>
                  router.replace(`/boutiques/${id}`)
                }
                className="mt-6 w-full rounded-lg bg-[#005BC4] px-4 py-3 text-sm font-semibold text-white"
              >
                Consulter la boutique
              </button>

            ) : (

              <div className="mt-6 flex justify-end gap-3">

                <button
                  type="button"
                  disabled={processing}
                  onClick={closeDialog}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600"
                >

                  {dialog === "cancel"
                    ? "Continuer la modification"
                    : "Annuler"}

                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => {

                    if (dialog === "save") {
                      void handleSave();

                    } else if (
                      dialog === "reset"
                    ) {
                      resetForm();

                    } else if (
                      dialog === "cancel"
                    ) {
                      router.replace(
                        `/boutiques/${id}`
                      );
                    }

                  }}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                    dialog === "cancel"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-[#005BC4] hover:bg-blue-700"
                  }`}
                >

                  {processing && (

                    <Loader2
                      size={16}
                      className="animate-spin"
                    />

                  )}

                  {processing
                    ? "Enregistrement..."
                    : dialog === "save"
                      ? "Enregistrer"
                      : dialog === "reset"
                        ? "Réinitialiser"
                        : "Quitter"}

                </button>

              </div>

            )}

          </div>

        </div>

      )}

    </div>
  );
}
