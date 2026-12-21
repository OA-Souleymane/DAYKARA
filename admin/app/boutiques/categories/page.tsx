
"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";

import {
  ArrowLeft,
  LayoutGrid,
  Plus,
  Search,
  Pencil,
  Trash2,
  Power,
  X,
  Loader2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Store,
  Monitor,
  Smartphone,
  Wrench,
  Zap,
  Construction,
  Droplets,
  Car,
  PaintRoller,
  Tractor,
  Utensils,
  Shirt,
  Armchair,
  Camera,
  Sun,
  Snowflake,
} from "lucide-react";

import {
  getAdminShopCategories,
  createShopCategory,
  updateShopCategory,
  toggleShopCategoryStatus,
  deleteShopCategory,
  type ShopCategory,
  type CreateShopCategoryPayload,
} from "../../../services/shops.service";

// =====================================================
// ICÔNES DISPONIBLES
// =====================================================

const CATEGORY_ICONS = {
  LayoutGrid,
  Store,
  Monitor,
  Smartphone,
  Wrench,
  Zap,
  Construction,
  Droplets,
  Car,
  PaintRoller,
  Tractor,
  Utensils,
  Shirt,
  Armchair,
  Camera,
  Sun,
  Snowflake,
};

type CategoryIconName = keyof typeof CATEGORY_ICONS;

const ICON_OPTIONS = Object.keys(
  CATEGORY_ICONS
) as CategoryIconName[];

const COLORS = [
  "#005BC4",
  "#2563EB",
  "#0891B2",
  "#059669",
  "#16A34A",
  "#D97706",
  "#EA580C",
  "#DC2626",
  "#9333EA",
  "#DB2777",
  "#475569",
  "#082354",
];

// =====================================================
// TYPES
// =====================================================

type CategoryForm = {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  displayOrder: number;
  isActive: boolean;
};

type DialogState =
  | { type: "create" }
  | { type: "edit"; category: ShopCategory }
  | { type: "toggle"; category: ShopCategory }
  | { type: "delete"; category: ShopCategory };

const EMPTY_FORM: CategoryForm = {
  name: "",
  slug: "",
  description: "",
  icon: "LayoutGrid",
  color: "#005BC4",
  displayOrder: 0,
  isActive: true,
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function generateSlug(value: string) {
  return normalize(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// =====================================================
// PAGE
// =====================================================

export default function ShopCategoriesPage() {
  const [categories, setCategories] = useState<
    ShopCategory[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [dialogError, setDialogError] = useState("");

  const [form, setForm] =
    useState<CategoryForm>(EMPTY_FORM);

  // ===================================================
  // CHARGEMENT
  // ===================================================

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getAdminShopCategories();

      setCategories(
        [...data].sort(
          (a, b) =>
            a.displayOrder - b.displayOrder ||
            a.name.localeCompare(b.name, "fr")
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les catégories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  // ===================================================
  // STATISTIQUES
  // ===================================================

  const totalCategories = categories.length;

  const activeCategories = categories.filter(
    (category) => category.isActive
  ).length;

  const inactiveCategories =
    totalCategories - activeCategories;

  const filteredCategories = categories.filter(
    (category) => {
      const query = normalize(search);

      const searchable = normalize(
        [
          category.name,
          category.slug,
          category.description,
        ]
          .filter(Boolean)
          .join(" ")
      );

      const matchesSearch =
        !query || searchable.includes(query);

      const matchesFilter =
        filter === "ALL" ||
        (filter === "ACTIVE" &&
          category.isActive) ||
        (filter === "INACTIVE" &&
          !category.isActive);

      return matchesSearch && matchesFilter;
    }
  );

  // ===================================================
  // FORMULAIRE
  // ===================================================

  function openCreateDialog() {
    setForm({
      ...EMPTY_FORM,
      displayOrder:
        Math.max(
          0,
          ...categories.map(
            (category) => category.displayOrder
          )
        ) + 1,
    });

    setDialogError("");
    setDialog({ type: "create" });
  }

  function openEditDialog(category: ShopCategory) {
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description || "",
      icon: category.icon || "LayoutGrid",
      color: category.color || "#005BC4",
      displayOrder: category.displayOrder,
      isActive: category.isActive,
    });

    setDialogError("");
    setDialog({ type: "edit", category });
  }

  function openActionDialog(
    type: "toggle" | "delete",
    category: ShopCategory
  ) {
    setDialogError("");
    setDialog({ type, category });
  }

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setDialogError("");
    setForm({ ...EMPTY_FORM });
  }

  function updateField<K extends keyof CategoryForm>(
    field: K,
    value: CategoryForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setDialogError("");
  }

  function handleNameChange(value: string) {
    setForm((previous) => ({
      ...previous,
      name: value,
      slug:
        dialog?.type === "create"
          ? generateSlug(value)
          : previous.slug,
    }));

    setDialogError("");
  }

  // ===================================================
  // CRÉATION ET MODIFICATION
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

    if (form.name.trim().length < 2) {
      setDialogError(
        "Le nom doit contenir au moins 2 caractères."
      );
      return;
    }

    const slug =
      form.slug.trim() || generateSlug(form.name);

    if (
      slug.length < 2 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ) {
      setDialogError("Le slug est invalide.");
      return;
    }

    if (!/^#[0-9A-Fa-f]{6}$/.test(form.color)) {
      setDialogError("La couleur est invalide.");
      return;
    }

    if (
      !Number.isInteger(form.displayOrder) ||
      form.displayOrder < 0
    ) {
      setDialogError(
        "L'ordre doit être un entier positif ou nul."
      );
      return;
    }

    const payload: CreateShopCategoryPayload = {
      name: form.name.trim(),
      slug,
      description: form.description.trim(),
      icon: form.icon,
      color: form.color,
      displayOrder: form.displayOrder,
      isActive: form.isActive,
    };

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      if (dialog.type === "create") {
        await createShopCategory(payload);

        setSuccess(
          "Catégorie créée avec succès."
        );
      } else {
        await updateShopCategory(
          dialog.category.id,
          payload
        );

        setSuccess(
          "Catégorie modifiée avec succès."
        );
      }

      setDialog(null);
      setForm({ ...EMPTY_FORM });

      await loadCategories();
    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la catégorie."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // ACTIVATION ET SUPPRESSION
  // ===================================================

  async function handleAction() {
    if (!dialog || processing) return;

    if (
      dialog.type !== "toggle" &&
      dialog.type !== "delete"
    ) {
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      if (dialog.type === "toggle") {
        await toggleShopCategoryStatus(
          dialog.category.id
        );

        setSuccess(
          dialog.category.isActive
            ? "Catégorie désactivée avec succès."
            : "Catégorie activée avec succès."
        );
      } else {
        await deleteShopCategory(
          dialog.category.id
        );

        setSuccess(
          "Catégorie supprimée avec succès."
        );
      }

      setDialog(null);

      await loadCategories();
    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue."
      );
    } finally {
      setProcessing(false);
    }
  }

  const isFormDialog =
    dialog?.type === "create" ||
    dialog?.type === "edit";

  const PreviewIcon =
    CATEGORY_ICONS[
      form.icon as CategoryIconName
    ] || LayoutGrid;

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <Link
            href="/boutiques"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Retour aux boutiques
          </Link>

          <h1 className="text-2xl font-bold text-slate-900">
            Catégories des boutiques
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Organisez les commerces et fournisseurs
            par catégorie.
          </p>
        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={() => void loadCategories()}
            disabled={loading || processing}
            title="Actualiser"
            className="rounded-lg border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={
                loading ? "animate-spin" : ""
              }
            />
          </button>

          <button
            type="button"
            onClick={openCreateDialog}
            disabled={loading || processing}
            className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus size={18} />
            Ajouter une catégorie
          </button>

        </div>
      </div>

      {/* NOTIFICATIONS */}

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

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle size={20} />

          <span className="flex-1">
            {error}
          </span>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadCategories()}
            className="font-semibold underline"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Total catégories",
            value: totalCategories,
            icon: LayoutGrid,
            color: "bg-blue-50 text-blue-600",
            filter: "ALL" as const,
          },
          {
            label: "Catégories actives",
            value: activeCategories,
            icon: CheckCircle2,
            color: "bg-emerald-50 text-emerald-600",
            filter: "ACTIVE" as const,
          },
          {
            label: "Catégories inactives",
            value: inactiveCategories,
            icon: Power,
            color: "bg-slate-100 text-slate-500",
            filter: "INACTIVE" as const,
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <button
              type="button"
              key={item.label}
              onClick={() => setFilter(item.filter)}
              aria-pressed={filter === item.filter}
              className={`rounded-xl border bg-white p-4 text-left transition ${
                filter === item.filter
                  ? "border-blue-400"
                  : "border-slate-200 hover:border-blue-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.color}`}
                >
                  <Icon size={20} />
                </div>

                <span className="text-2xl font-bold text-slate-900">
                  {loading || error
                    ? "—"
                    : item.value}
                </span>
              </div>

              <p className="mt-3 text-sm text-slate-500">
                {item.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* RECHERCHE ET FILTRES */}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 md:flex-row md:items-center">

        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Rechercher une catégorie..."
            className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={filter}
          aria-label="Filtrer les catégories"
          onChange={(e) =>
            setFilter(
              e.target.value as
                | "ALL"
                | "ACTIVE"
                | "INACTIVE"
            )
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none"
        >
          <option value="ALL">
            Toutes les catégories
          </option>

          <option value="ACTIVE">
            Actives
          </option>

          <option value="INACTIVE">
            Inactives
          </option>
        </select>

        <span className="text-xs text-slate-500">
          {filteredCategories.length} résultat(s)
        </span>

      </div>

      {/* LISTE DES CATÉGORIES */}

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-24">
          <Loader2
            size={30}
            className="animate-spin text-blue-600"
          />

          <p className="text-sm text-slate-500">
            Chargement des catégories...
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">
          Impossible d'afficher les catégories.
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-4 py-20 text-center">

          <LayoutGrid
            size={38}
            className="mb-4 text-slate-300"
          />

          <h3 className="font-semibold text-slate-800">
            Aucune catégorie trouvée
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Ajoutez une catégorie ou modifiez
            vos filtres.
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setFilter("ALL");
            }}
            className="mt-4 text-sm font-semibold text-blue-600"
          >
            Réinitialiser les filtres
          </button>

        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">

          {filteredCategories.map((category) => {
            const Icon =
              CATEGORY_ICONS[
                category.icon as CategoryIconName
              ] || LayoutGrid;

            const color =
              category.color || "#005BC4";

            return (
              <div
                key={category.id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
              >

                <div className="flex items-start justify-between gap-2">

                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${color}15`,
                      color,
                    }}
                  >
                    <Icon size={24} />
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      category.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {category.isActive
                      ? "Active"
                      : "Inactive"}
                  </span>

                </div>

                <h3 className="mt-3 truncate font-semibold text-slate-900">
                  {category.name}
                </h3>

                <p className="mt-1 truncate text-xs text-slate-400">
                  {category.slug}
                </p>

                <p className="mt-3 min-h-10 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {category.description ||
                    "Aucune description."}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">

                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Store size={15} />

                    {category._count?.shops ??
                      "—"} boutique(s)
                  </div>

                  <span className="text-xs text-slate-400">
                    Ordre : {category.displayOrder}
                  </span>

                </div>

                <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">

                  <button
                    type="button"
                    title="Modifier"
                    aria-label="Modifier"
                    disabled={processing}
                    onClick={() =>
                      openEditDialog(category)
                    }
                    className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    type="button"
                    title={
                      category.isActive
                        ? "Désactiver"
                        : "Activer"
                    }
                    aria-label={
                      category.isActive
                        ? "Désactiver"
                        : "Activer"
                    }
                    disabled={processing}
                    onClick={() =>
                      openActionDialog(
                        "toggle",
                        category
                      )
                    }
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  >
                    <Power size={17} />
                  </button>

                  <button
                    type="button"
                    title={
                      (category._count?.shops ?? 0) > 0
                        ? "Cette catégorie contient des boutiques"
                        : "Supprimer"
                    }
                    aria-label="Supprimer"
                    disabled={
                      processing ||
                      (category._count?.shops ?? 0) > 0
                    }
                    onClick={() =>
                      openActionDialog(
                        "delete",
                        category
                      )
                    }
                    className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 size={17} />
                  </button>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BOÎTE DE DIALOGUE */}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={closeDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-dialog-title"
            className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-xl ${
              isFormDialog
                ? "max-w-xl"
                : "max-w-md"
            }`}
            onClick={(e) => e.stopPropagation()}
          >

            {/* EN-TÊTE DU DIALOGUE */}

            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">

              <div>
                <h2
                  id="category-dialog-title"
                  className="font-bold text-slate-900"
                >
                  {dialog.type === "create"
                    ? "Nouvelle catégorie"
                    : dialog.type === "edit"
                      ? "Modifier la catégorie"
                      : dialog.type === "delete"
                        ? "Supprimer la catégorie"
                        : dialog.category.isActive
                          ? "Désactiver la catégorie"
                          : "Activer la catégorie"}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Gestion des catégories DAYKARA
                </p>
              </div>

              <button
                type="button"
                aria-label="Fermer"
                disabled={processing}
                onClick={closeDialog}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>

            </div>

            {isFormDialog ? (

              /* FORMULAIRE */

              <form onSubmit={handleSave}>

                <fieldset
                  disabled={processing}
                  className="space-y-4 p-5"
                >

                  {/* APERÇU */}

                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${form.color}15`,
                        color: form.color,
                      }}
                    >
                      <PreviewIcon size={25} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {form.name ||
                          "Nom de la catégorie"}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Aperçu de la catégorie
                      </p>
                    </div>

                  </div>

                  {/* NOM */}

                  <div>
                    <label
                      htmlFor="category-name"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Nom de la catégorie *
                    </label>

                    <input
                      id="category-name"
                      required
                      maxLength={100}
                      minLength={2}
                      value={form.name}
                      onChange={(e) =>
                        handleNameChange(
                          e.target.value
                        )
                      }
                      placeholder="Ex : Informatique"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />
                  </div>

                  {/* SLUG */}

                  <div>
                    <label
                      htmlFor="category-slug"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Slug
                    </label>

                    <input
                      id="category-slug"
                      maxLength={100}
                      value={form.slug}
                      onChange={(e) =>
                        updateField(
                          "slug",
                          e.target.value
                        )
                      }
                      placeholder="informatique"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                    />

                    <p className="mt-1 text-xs text-slate-400">
                      Identifiant unique de la catégorie.
                    </p>
                  </div>

                  {/* DESCRIPTION */}

                  <div>
                    <label
                      htmlFor="category-description"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Description
                    </label>

                    <textarea
                      id="category-description"
                      rows={3}
                      maxLength={1000}
                      value={form.description}
                      onChange={(e) =>
                        updateField(
                          "description",
                          e.target.value
                        )
                      }
                      placeholder="Description de la catégorie..."
                      className="w-full resize-none rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                    />
                  </div>

                  {/* ICÔNES */}

                  <div>
                    <p className="mb-2 text-sm font-medium text-slate-700">
                      Icône
                    </p>

                    <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">

                      {ICON_OPTIONS.map((name) => {
                        const Icon =
                          CATEGORY_ICONS[name];

                        return (
                          <button
                            key={name}
                            type="button"
                            title={name}
                            aria-label={name}
                            aria-pressed={
                              form.icon === name
                            }
                            onClick={() =>
                              updateField(
                                "icon",
                                name
                              )
                            }
                            className={`flex h-10 items-center justify-center rounded-lg border ${
                              form.icon === name
                                ? "border-blue-500 bg-blue-50 text-blue-600"
                                : "border-slate-200 text-slate-500 hover:bg-slate-50"
                            }`}
                          >
                            <Icon size={20} />
                          </button>
                        );
                      })}

                    </div>
                  </div>

                  {/* COULEURS */}

                  <div>
                    <p className="mb-2 text-sm font-medium text-slate-700">
                      Couleur
                    </p>

                    <div className="flex flex-wrap items-center gap-2">

                      {COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          title={color}
                          aria-label={color}
                          aria-pressed={
                            form.color === color
                          }
                          onClick={() =>
                            updateField(
                              "color",
                              color
                            )
                          }
                          style={{
                            backgroundColor: color,
                          }}
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${
                            form.color === color
                              ? "ring-2 ring-slate-400 ring-offset-2"
                              : ""
                          }`}
                        >
                          {form.color === color && (
                            <CheckCircle2 size={16} />
                          )}
                        </button>
                      ))}

                      <input
                        type="color"
                        aria-label="Couleur personnalisée"
                        value={form.color}
                        onChange={(e) =>
                          updateField(
                            "color",
                            e.target.value
                          )
                        }
                        className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                      />

                    </div>
                  </div>

                  {/* ORDRE ET STATUT */}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                    <div>
                      <label
                        htmlFor="category-order"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >
                        Ordre d'affichage
                      </label>

                      <input
                        id="category-order"
                        type="number"
                        min={0}
                        step={1}
                        required
                        value={form.displayOrder}
                        onChange={(e) =>
                          updateField(
                            "displayOrder",
                            Number(e.target.value)
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="category-status"
                        className="mb-1.5 block text-sm font-medium text-slate-700"
                      >
                        Statut
                      </label>

                      <select
                        id="category-status"
                        value={
                          form.isActive
                            ? "true"
                            : "false"
                        }
                        onChange={(e) =>
                          updateField(
                            "isActive",
                            e.target.value ===
                              "true"
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                      >
                        <option value="true">
                          Active
                        </option>

                        <option value="false">
                          Inactive
                        </option>
                      </select>
                    </div>

                  </div>

                  {dialogError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                    >
                      {dialogError}
                    </div>
                  )}

                </fieldset>

                {/* BOUTONS */}

                <div className="flex justify-end gap-3 border-t border-slate-100 px-5 py-4">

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
                    {processing && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {processing
                      ? "Enregistrement..."
                      : "Enregistrer"}
                  </button>

                </div>

              </form>

            ) : (

              /* CONFIRMATION */

              <div className="p-5">

                <div
                  className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${
                    dialog.type === "delete"
                      ? "bg-red-50 text-red-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {dialog.type === "delete" ? (
                    <Trash2 size={24} />
                  ) : (
                    <AlertTriangle size={24} />
                  )}
                </div>

                <p className="text-sm leading-relaxed text-slate-600">

                  {dialog.type === "delete"
                    ? "Voulez-vous supprimer définitivement cette catégorie ?"
                    : dialog.category.isActive
                      ? "La désactivation masquera cette catégorie ainsi que ses boutiques dans l'application DAYKARA."
                      : "Voulez-vous réactiver cette catégorie ?"}

                </p>

                <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <LayoutGrid
                    size={22}
                    className="text-blue-600"
                  />

                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {dialog.category.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {dialog.category._count
                        ?.shops ?? "—"} boutique(s)
                    </p>
                  </div>
                </div>

                {dialogError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                  >
                    {dialogError}
                  </div>
                )}

                <div className="mt-6 flex justify-end gap-3">

                  <button
                    type="button"
                    disabled={processing}
                    onClick={closeDialog}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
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
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {processing
                      ? "Traitement..."
                      : "Confirmer"}
                  </button>

                </div>

              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
