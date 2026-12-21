
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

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
  type LucideIcon,
} from "lucide-react";

import {
  createShop,
  getAdminShopCategories,
  SHOP_TYPE_LABELS,
  type ShopType,
  type ShopCategory,
  type CreateShopPayload,
} from "../../../services/shops.service";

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

const INITIAL_FORM: ShopForm = {
  name: "",
  categoryId: "",
  type: "RETAIL",
  description: "",

  phone: "",
  whatsapp: "",
  email: "",
  website: "",

  country: "Mali",
  city: "Bamako",
  district: "",
  address: "",
  latitude: "",
  longitude: "",

  logoUrl: "",
  coverUrl: "",
  images: [],

  registrationNumber: "",
  taxNumber: "",

  offersSales: true,
  offersRental: false,
  offersDelivery: false,
  offersWholesale: false,
};

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-50";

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
// COMPOSANTS RÉUTILISABLES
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
  children,
  help,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  help?: string;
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
  onChange: (checked: boolean) => void;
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
            checked ? "left-6" : "left-1"
          }`}
        />
      </div>

    </button>
  );
}

// =====================================================
// UTILITAIRES
// =====================================================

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

function optional(value: string) {
  return value.trim() || undefined;
}

// =====================================================
// PAGE
// =====================================================

export default function NouvelleBoutiquePage() {
  const router = useRouter();

  const [form, setForm] =
    useState<ShopForm>(INITIAL_FORM);

  const [categories, setCategories] =
    useState<ShopCategory[]>([]);

  const [loadingCategories, setLoadingCategories] =
    useState(true);

  const [categoryError, setCategoryError] =
    useState("");

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] = useState("");

  const [imageInput, setImageInput] =
    useState("");

  const [imageError, setImageError] =
    useState("");

  const [createdShop, setCreatedShop] =
    useState<{
      id: string;
      name: string;
    } | null>(null);

  // ===================================================
  // CHARGEMENT DES CATÉGORIES
  // ===================================================

  async function loadCategories() {
    setLoadingCategories(true);
    setCategoryError("");

    try {
      const data = await getAdminShopCategories();

      const activeCategories = data
        .filter((category) => category.isActive)
        .sort(
          (a, b) =>
            a.displayOrder - b.displayOrder ||
            a.name.localeCompare(b.name, "fr")
        );

      setCategories(activeCategories);
    } catch (err) {
      setCategoryError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les catégories."
      );
    } finally {
      setLoadingCategories(false);
    }
  }

  useEffect(() => {
    void loadCategories();
  }, []);

  // ===================================================
  // MODIFICATION DES CHAMPS
  // ===================================================

  function updateField<K extends keyof ShopForm>(
    field: K,
    value: ShopForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
  }

  function handleTypeChange(type: ShopType) {
    setForm((previous) => ({
      ...previous,

      type,

      offersSales:
        type === "RETAIL" ||
        type === "WHOLESALE" ||
        type === "SUPPLIER" ||
        type === "MIXED",

      offersRental:
        type === "RENTAL" ||
        type === "MIXED",

      offersWholesale:
        type === "WHOLESALE" ||
        type === "SUPPLIER" ||
        type === "MIXED",
    }));

    setError("");
  }

  // ===================================================
  // GESTION DES IMAGES
  // ===================================================

  function addImage() {
    const url = imageInput.trim();

    setImageError("");

    if (!url) {
      setImageError(
        "Veuillez renseigner une URL."
      );
      return;
    }

    if (!isValidUrl(url)) {
      setImageError(
        "Veuillez saisir une URL HTTP ou HTTPS valide."
      );
      return;
    }

    if (form.images.includes(url)) {
      setImageError(
        "Cette image est déjà ajoutée."
      );
      return;
    }

    if (form.images.length >= 10) {
      setImageError(
        "Vous pouvez ajouter au maximum 10 images."
      );
      return;
    }

    setForm((previous) => ({
      ...previous,
      images: [...previous.images, url],
    }));

    setImageInput("");
  }

  function removeImage(index: number) {
    setForm((previous) => ({
      ...previous,

      images: previous.images.filter(
        (_, currentIndex) =>
          currentIndex !== index
      ),
    }));

    setImageError("");
  }

  // ===================================================
  // VALIDATION DU FORMULAIRE
  // ===================================================

  function validateForm(): string | null {
    if (form.name.trim().length < 2) {
      return "Le nom de la boutique doit contenir au moins 2 caractères.";
    }

    if (
      !form.categoryId ||
      !categories.some(
        (category) =>
          category.id === form.categoryId
      )
    ) {
      return "Veuillez sélectionner une catégorie active.";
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

    if (form.city.trim().length < 2) {
      return "Veuillez renseigner une ville valide.";
    }

    if (!form.country.trim()) {
      return "Veuillez renseigner le pays.";
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.email.trim()
      )
    ) {
      return "L'adresse e-mail est invalide.";
    }

    if (
      form.website.trim() &&
      !isValidUrl(form.website.trim())
    ) {
      return "L'adresse du site internet est invalide.";
    }

    if (
      form.logoUrl.trim() &&
      !isValidUrl(form.logoUrl.trim())
    ) {
      return "L'URL du logo est invalide.";
    }

    if (
      form.coverUrl.trim() &&
      !isValidUrl(form.coverUrl.trim())
    ) {
      return "L'URL de la couverture est invalide.";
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
        return "La latitude doit être comprise entre -90 et 90.";
      }

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        return "La longitude doit être comprise entre -180 et 180.";
      }
    }

    if (
      !form.offersSales &&
      !form.offersRental &&
      !form.offersWholesale
    ) {
      return "Sélectionnez au moins une activité : vente, location ou vente en gros.";
    }

    if (imageInput.trim()) {
      return "Ajoutez l'image saisie à la galerie ou effacez son URL avant d'enregistrer.";
    }

    return null;
  }

  // ===================================================
  // ENREGISTREMENT
  // ===================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (processing || createdShop) return;

    setError("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    const payload: CreateShopPayload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      type: form.type,
      description: optional(form.description),

      phone: normalizePhone(form.phone),

      whatsapp: form.whatsapp.trim()
        ? normalizePhone(form.whatsapp)
        : undefined,

      email: optional(form.email),
      website: optional(form.website),

      country: form.country.trim(),
      city: form.city.trim(),
      district: optional(form.district),
      address: optional(form.address),

      latitude: form.latitude.trim()
        ? Number(form.latitude)
        : undefined,

      longitude: form.longitude.trim()
        ? Number(form.longitude)
        : undefined,

      logoUrl: optional(form.logoUrl),
      coverUrl: optional(form.coverUrl),

      images: form.images,

      registrationNumber: optional(
        form.registrationNumber
      ),

      taxNumber: optional(form.taxNumber),

      offersSales: form.offersSales,
      offersRental: form.offersRental,
      offersDelivery: form.offersDelivery,
      offersWholesale: form.offersWholesale,
    };

    setProcessing(true);

    try {
      const response = await createShop(payload);

      setCreatedShop({
        id: response.shop.id,
        name: response.shop.name,
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de créer la boutique."
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* EN-TÊTE */}

      <div>
        <Link
          href="/boutiques"
          className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={16} />
          Retour aux boutiques
        </Link>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Nouvelle boutique
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Enregistrez un nouveau commerce ou
          fournisseur sur DAYKARA.
        </p>
      </div>

      {/* INFORMATION */}

      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

        <Info
          size={20}
          className="mt-0.5 shrink-0 text-blue-600"
        />

        <div>
          <p className="text-sm font-semibold text-blue-800">
            Validation administrative
          </p>

          <p className="mt-1 text-xs leading-relaxed text-blue-700">
            La boutique sera créée avec le statut
            En attente de validation. Elle ne sera
            visible dans l'application qu'après
            son approbation et si elle est active.
          </p>
        </div>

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
          disabled={processing || !!createdShop}
          className="min-w-0 space-y-5"
        >

          {/* ======================================= */}
          {/* INFORMATIONS GÉNÉRALES */}
          {/* ======================================= */}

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
                  placeholder="Ex : IBS Tech"
                  className={INPUT_CLASS}
                />
              </Field>

              <Field
                label="Catégorie"
                required
              >
                <select
                  required
                  disabled={
                    loadingCategories ||
                    !!categoryError
                  }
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
                    {loadingCategories
                      ? "Chargement..."
                      : "Sélectionner une catégorie"}
                  </option>

                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>

                {categoryError && (
                  <div className="mt-2 text-xs text-red-600">
                    {categoryError}

                    <button
                      type="button"
                      onClick={() =>
                        void loadCategories()
                      }
                      className="ml-2 font-semibold underline"
                    >
                      Réessayer
                    </button>
                  </div>
                )}
              </Field>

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

              <div className="flex items-end">
                <Link
                  href="/boutiques/categories"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-blue-600 hover:bg-blue-50"
                >
                  <Plus size={16} />
                  Gérer les catégories
                </Link>
              </div>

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
                    placeholder="Présentez les activités, produits et services de la boutique..."
                    className={`${INPUT_CLASS} resize-y`}
                  />
                </Field>

                <p className="mt-1 text-right text-xs text-slate-400">
                  {form.description.length}/5000
                </p>
              </div>

            </div>

          </FormSection>

          {/* ======================================= */}
          {/* COORDONNÉES */}
          {/* ======================================= */}

          <FormSection
            title="Coordonnées"
            description="Informations permettant aux clients de contacter le commerce."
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
                  placeholder="+223 70 00 00 00"
                  className={INPUT_CLASS}
                />
              </Field>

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
                  placeholder="+223 70 00 00 00"
                  className={INPUT_CLASS}
                />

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
              </Field>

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

          {/* ======================================= */}
          {/* LOCALISATION */}
          {/* ======================================= */}

          <FormSection
            title="Localisation"
            description="Adresse et position géographique du commerce."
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
                  list="daykara-shop-cities"
                  maxLength={100}
                  value={form.city}
                  onChange={(e) =>
                    updateField(
                      "city",
                      e.target.value
                    )
                  }
                  placeholder="Sélectionner ou saisir une ville"
                  className={INPUT_CLASS}
                />

                <datalist id="daykara-shop-cities">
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
                  placeholder="12.6392"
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
                  placeholder="-8.0029"
                  className={INPUT_CLASS}
                />
              </Field>

            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">

              <Info
                size={16}
                className="shrink-0 text-blue-600"
              />

              Les coordonnées GPS permettront aux
              utilisateurs de retrouver les boutiques
              situées à proximité.

            </div>

          </FormSection>

          {/* ======================================= */}
          {/* SERVICES PROPOSÉS */}
          {/* ======================================= */}

          <FormSection
            title="Services proposés"
            description="Sélectionnez les activités disponibles dans cette boutique."
            icon={ShoppingBag}
          >

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

              <ServiceOption
                title="Vente de produits"
                description="Commercialisation de produits et matériels."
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
                description="Location d'outils, machines et équipements."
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
                description="Livraison des produits ou équipements."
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

          </FormSection>

          {/* ======================================= */}
          {/* IMAGES */}
          {/* ======================================= */}

          <FormSection
            title="Images de la boutique"
            description="Logo, couverture et galerie de présentation."
            icon={ImageIcon}
          >

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

              {/* LOGO */}

              <div className="space-y-3">

                <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">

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
                        Aperçu du logo
                      </p>
                    </div>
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

                <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">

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
                        Aperçu de la couverture
                      </p>

                    </div>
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
                  placeholder="URL de l'image..."
                  className={INPUT_CLASS}
                />

                <button
                  type="button"
                  onClick={addImage}
                  disabled={
                    form.images.length >= 10
                  }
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

              {form.images.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

                  {form.images.map(
                    (image, index) => (
                      <div
                        key={image}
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
              )}

            </div>

          </FormSection>

          {/* ======================================= */}
          {/* INFORMATIONS ADMINISTRATIVES */}
          {/* ======================================= */}

          <FormSection
            title="Informations administratives"
            description="Informations légales facultatives du commerce."
            icon={FileText}
          >

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

              <Field
                label="Numéro RCCM"
                help="Registre du commerce et du crédit mobilier."
              >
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

              <Field
                label="Numéro NIF"
                help="Numéro d'identification fiscale."
              >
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

        {/* ========================================= */}
        {/* BOUTONS D'ENREGISTREMENT */}
        {/* ========================================= */}

        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-xs text-slate-500">
            Les champs marqués d'un{" "}
            <span className="text-red-500">*</span>
            {" "}sont obligatoires.
          </p>

          <div className="flex justify-end gap-3">

            <button
              type="button"
              disabled={processing}
              onClick={() =>
                router.push("/boutiques")
              }
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={
                processing ||
                loadingCategories ||
                !!categoryError ||
                categories.length === 0 ||
                !!createdShop
              }
              className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {processing ? (
                <Loader2
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <Save size={18} />
              )}

              {processing
                ? "Enregistrement..."
                : "Créer la boutique"}

            </button>

          </div>

        </div>

      </form>

      {/* =========================================== */}
      {/* DIALOGUE DE SUCCÈS */}
      {/* =========================================== */}

      {createdShop && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="success-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-xl"
          >

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={36} />
            </div>

            <h2
              id="success-dialog-title"
              className="mt-4 text-xl font-bold text-slate-900"
            >
              Boutique créée !
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              La boutique{" "}
              <strong className="text-slate-800">
                {createdShop.name}
              </strong>
              {" "}a été enregistrée avec succès.
            </p>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
              En attente de validation
            </div>

            <div className="mt-6 flex flex-col gap-2">

              <button
                type="button"
                onClick={() =>
                  router.replace(
                    `/boutiques/${createdShop.id}`
                  )
                }
                className="rounded-lg bg-[#005BC4] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Consulter la boutique
              </button>

              <button
                type="button"
                onClick={() =>
                  router.replace("/boutiques")
                }
                className="rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Retour aux boutiques
              </button>

              <button
                type="button"
                onClick={() => {
                  setForm({
                    ...INITIAL_FORM,
                    images: [],
                  });

                  setImageInput("");
                  setImageError("");
                  setError("");
                  setCreatedShop(null);

                  window.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  });
                }}
                className="px-4 py-2 text-sm font-medium text-blue-600"
              >
                Ajouter une autre boutique
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  );
}
