
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  Store,
  Plus,
  Search,
  RefreshCw,
  ShieldCheck,
  Clock,
  Ban,
  XCircle,
  Eye,
  Pencil,
  Trash2,
  MapPin,
  Phone,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  AlertTriangle,
  CheckCircle2,
  Power,
  LayoutGrid,
} from "lucide-react";

import {
  getAdminShops,
  approveShop,
  rejectShop,
  suspendShop,
  toggleShopStatus,
  deleteShop,
  SHOP_STATUS_LABELS,
  SHOP_TYPE_LABELS,
  type Shop,
  type ShopVerificationStatus,
} from "../../services/shops.service";

const PAGE_SIZE = 15;

type ActionType =
  | "approve"
  | "reject"
  | "suspend"
  | "toggle"
  | "delete";

type DialogState = {
  action: ActionType;
  shop: Shop;
};

const STATUS_STYLES: Record<
  ShopVerificationStatus,
  string
> = {
  PENDING:
    "bg-amber-50 text-amber-700 border-amber-200",
  APPROVED:
    "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED:
    "bg-red-50 text-red-700 border-red-200",
  SUSPENDED:
    "bg-slate-100 text-slate-700 border-slate-200",
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function BoutiquesPage() {
  const [shops, setShops] = useState<Shop[]>([]);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    ShopVerificationStatus | "ALL"
  >("ALL");

  const [page, setPage] = useState(1);

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [reason, setReason] = useState("");
  const [dialogError, setDialogError] = useState("");

  // ===================================================
  // CHARGEMENT DES BOUTIQUES
  // ===================================================

  const loadShops = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      // Chargement de toutes les pages de l'API.
      // Nécessaire tant que les filtres et statistiques
      // ne sont pas disponibles côté backend.

      const first = await getAdminShops(1, 100);

      const allShops = [...first.shops];

      for (
        let currentPage = 2;
        currentPage <= first.meta.totalPages;
        currentPage++
      ) {
        const response = await getAdminShops(
          currentPage,
          100
        );

        allShops.push(...response.shops);
      }

      // Éviter les doublons entre les pages.
      const uniqueShops = Array.from(
        new Map(
          allShops.map((shop) => [shop.id, shop])
        ).values()
      );

      setShops(uniqueShops);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les boutiques."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShops();
  }, [loadShops]);

  useEffect(() => {
    setPage(1);
  }, [search, status]);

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

  const stats = {
    total: shops.length,

    approved: shops.filter(
      (shop) =>
        shop.verificationStatus === "APPROVED"
    ).length,

    pending: shops.filter(
      (shop) =>
        shop.verificationStatus === "PENDING"
    ).length,

    rejected: shops.filter(
      (shop) =>
        shop.verificationStatus === "REJECTED"
    ).length,

    suspended: shops.filter(
      (shop) =>
        shop.verificationStatus === "SUSPENDED"
    ).length,
  };

  const statCards = [
    {
      label: "Total boutiques",
      value: stats.total,
      icon: Store,
      filter: "ALL" as const,
      style: "bg-blue-50 text-blue-600",
    },
    {
      label: "Validées",
      value: stats.approved,
      icon: ShieldCheck,
      filter: "APPROVED" as const,
      style: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "En attente",
      value: stats.pending,
      icon: Clock,
      filter: "PENDING" as const,
      style: "bg-amber-50 text-amber-600",
    },
    {
      label: "Rejetées",
      value: stats.rejected,
      icon: XCircle,
      filter: "REJECTED" as const,
      style: "bg-red-50 text-red-600",
    },
    {
      label: "Suspendues",
      value: stats.suspended,
      icon: Ban,
      filter: "SUSPENDED" as const,
      style: "bg-slate-100 text-slate-600",
    },
  ];

  // ===================================================
  // RECHERCHE ET FILTRES
  // ===================================================

  const filteredShops = shops.filter((shop) => {
    const query = normalize(search);

    const searchable = normalize(
      [
        shop.name,
        shop.phone,
        shop.city,
        shop.district,
        shop.category?.name,
        shop.owner?.fullName,
      ]
        .filter(Boolean)
        .join(" ")
    );

    const matchesSearch =
      !query || searchable.includes(query);

    const matchesStatus =
      status === "ALL" ||
      shop.verificationStatus === status;

    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(
    1,
    Math.ceil(filteredShops.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const displayedShops = filteredShops.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // ===================================================
  // BOÎTE DE DIALOGUE
  // ===================================================

  function openDialog(
    action: ActionType,
    shop: Shop
  ) {
    setReason("");
    setDialogError("");
    setDialog({ action, shop });
  }

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setReason("");
    setDialogError("");
  }

  const dialogTitles: Record<ActionType, string> = {
    approve: "Valider la boutique",
    reject: "Rejeter la boutique",
    suspend: "Suspendre la boutique",
    toggle: dialog?.shop.isActive
      ? "Désactiver la boutique"
      : "Activer la boutique",
    delete: "Supprimer la boutique",
  };

  const dialogDescriptions: Record<
    ActionType,
    string
  > = {
    approve:
      "Cette boutique pourra être visible dans l'application DAYKARA si elle est active et sa catégorie également.",
    reject:
      "Cette boutique sera rejetée et ne sera pas visible dans l'application.",
    suspend:
      "Cette boutique et ses offres seront retirées de l'espace public.",
    toggle: dialog?.shop.isActive
      ? "La boutique ne sera plus visible dans l'application."
      : "La boutique sera activée. Sa visibilité dépendra également de son statut de validation.",
    delete:
      "Cette action est irréversible. Les produits, locations, promotions et autres données associées seront également supprimés.",
  };

  // ===================================================
  // EXÉCUTION DES ACTIONS
  // ===================================================

  async function handleAction() {
    if (!dialog || processing) return;

    const { action, shop } = dialog;

    if (
      (action === "reject" ||
        action === "suspend") &&
      !reason.trim()
    ) {
      setDialogError(
        "Veuillez renseigner un motif."
      );
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      let response: { message: string };

      switch (action) {
        case "approve":
          response = await approveShop(shop.id);
          break;

        case "reject":
          response = await rejectShop(
            shop.id,
            reason.trim()
          );
          break;

        case "suspend":
          response = await suspendShop(
            shop.id,
            reason.trim()
          );
          break;

        case "toggle":
          response = await toggleShopStatus(
            shop.id
          );
          break;

        case "delete":
          response = await deleteShop(shop.id);
          break;
      }

      setSuccess(
        response.message ||
          "Opération effectuée avec succès."
      );

      setDialog(null);
      setReason("");

      await loadShops();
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

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-medium text-blue-600">
            <Store size={15} />
            Commerce et équipements
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Gestion des boutiques
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Gérez les boutiques, commerces et
            fournisseurs de DAYKARA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <Link
            href="/boutiques/categories"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LayoutGrid size={17} />
            Catégories
          </Link>

          <button
            type="button"
            onClick={() => void loadShops()}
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

          <Link
            href="/boutiques/nouvelle"
            className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Ajouter une boutique
          </Link>

        </div>
      </div>

      {/* NOTIFICATION DE SUCCÈS */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2
            size={20}
            className="shrink-0"
          />

          <span className="flex-1">
            {success}
          </span>

          <button
            type="button"
            aria-label="Fermer la notification"
            onClick={() => setSuccess("")}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* MESSAGE D'ERREUR */}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <span className="flex-1">
            {error}
          </span>

          <button
            type="button"
            onClick={() => void loadShops()}
            disabled={loading}
            className="font-semibold underline"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {statCards.map((item) => {
          const Icon = item.icon;
          const selected = status === item.filter;

          return (
            <button
              type="button"
              key={item.label}
              onClick={() => setStatus(item.filter)}
              aria-pressed={selected}
              className={`rounded-xl border bg-white p-4 text-left transition hover:border-blue-300 ${
                selected
                  ? "border-blue-400 ring-1 ring-blue-100"
                  : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.style}`}
                >
                  <Icon size={20} />
                </div>

                <span className="text-2xl font-bold text-slate-900">
                  {loading || error
                    ? "—"
                    : item.value}
                </span>
              </div>

              <p className="mt-3 text-xs font-medium text-slate-500">
                {item.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* BLOC PRINCIPAL */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        {/* RECHERCHE ET FILTRES */}

        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center">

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
              placeholder="Rechercher une boutique..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-50"
            />

            {search && (
              <button
                type="button"
                aria-label="Effacer la recherche"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrer par statut"
            value={status}
            onChange={(e) =>
              setStatus(
                e.target.value as
                  | ShopVerificationStatus
                  | "ALL"
              )
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="ALL">
              Tous les statuts
            </option>
            <option value="PENDING">
              En attente
            </option>
            <option value="APPROVED">
              Validées
            </option>
            <option value="REJECTED">
              Rejetées
            </option>
            <option value="SUSPENDED">
              Suspendues
            </option>
          </select>

          <span className="whitespace-nowrap text-xs text-slate-500">
            {filteredShops.length} résultat(s)
          </span>

        </div>

        {/* CHARGEMENT */}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <Loader2
              size={30}
              className="animate-spin text-blue-600"
            />
            <p className="text-sm text-slate-500">
              Chargement des boutiques...
            </p>
          </div>
        ) : error ? (
          <div className="px-4 py-16 text-center text-sm text-slate-500">
            Impossible d'afficher les boutiques.
          </div>
        ) : displayedShops.length === 0 ? (

          /* AUCUN RÉSULTAT */

          <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
              <Store
                size={30}
                className="text-slate-400"
              />
            </div>

            <h3 className="font-semibold text-slate-800">
              Aucune boutique trouvée
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {search || status !== "ALL"
                ? "Essayez de modifier vos filtres."
                : "Ajoutez votre première boutique."}
            </p>

            {search || status !== "ALL" ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatus("ALL");
                }}
                className="mt-4 text-sm font-semibold text-blue-600"
              >
                Réinitialiser les filtres
              </button>
            ) : (
              <Link
                href="/boutiques/nouvelle"
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white"
              >
                <Plus size={17} />
                Ajouter une boutique
              </Link>
            )}
          </div>

        ) : (

          /* TABLEAU DES BOUTIQUES */

          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">

              <thead className="border-b border-slate-200 bg-slate-50">
                <tr className="text-xs font-semibold text-slate-500">
                  <th className="px-4 py-3.5">
                    Boutique
                  </th>
                  <th className="px-4 py-3.5">
                    Localisation
                  </th>
                  <th className="px-4 py-3.5">
                    Contact
                  </th>
                  <th className="px-4 py-3.5">
                    Statut
                  </th>
                  <th className="px-4 py-3.5">
                    Visibilité
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">

                {displayedShops.map((shop) => (
                  <tr
                    key={shop.id}
                    className="transition hover:bg-slate-50/70"
                  >

                    {/* BOUTIQUE */}

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-blue-50">
                          {shop.logoUrl ? (
                            <img
                              src={shop.logoUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Store
                              size={21}
                              className="text-blue-600"
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <Link
                            href={`/boutiques/${shop.id}`}
                            className="block max-w-[200px] truncate font-semibold text-slate-900 hover:text-blue-600"
                          >
                            {shop.name}
                          </Link>

                          <p className="mt-0.5 text-xs text-slate-500">
                            {shop.category?.name ||
                              "Sans catégorie"}
                          </p>

                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {SHOP_TYPE_LABELS[
                              shop.type
                            ] || shop.type}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* LOCALISATION */}

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <MapPin
                          size={15}
                          className="text-slate-400"
                        />
                        {shop.city}
                      </div>

                      <p className="mt-1 pl-5 text-xs text-slate-400">
                        {shop.district ||
                          shop.country}
                      </p>
                    </td>

                    {/* CONTACT */}

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone
                          size={14}
                          className="text-slate-400"
                        />
                        {shop.phone}
                      </div>

                      {shop.email && (
                        <p className="mt-1 max-w-[170px] truncate text-xs text-slate-400">
                          {shop.email}
                        </p>
                      )}
                    </td>

                    {/* STATUT */}

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${
                          STATUS_STYLES[
                            shop.verificationStatus
                          ]
                        }`}
                      >
                        {SHOP_STATUS_LABELS[
                          shop.verificationStatus
                        ]}
                      </span>
                    </td>

                    {/* VISIBILITÉ */}

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          shop.isActive
                            ? "text-emerald-600"
                            : "text-slate-400"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            shop.isActive
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }`}
                        />

                        {shop.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>

                      <p className="mt-1 text-[11px] text-slate-400">
                        {!shop.isActive ||
                        shop.verificationStatus !==
                          "APPROVED" ||
                        shop.category?.isActive ===
                          false
                          ? "Non publiée"
                          : shop.category?.isActive ===
                              true
                            ? "Publiée"
                            : "Catégorie à vérifier"}
                      </p>
                    </td>

                    {/* ACTIONS */}

                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-1">

                        <Link
                          href={`/boutiques/${shop.id}`}
                          title="Consulter"
                          aria-label="Consulter"
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Eye size={17} />
                        </Link>

                        <Link
                          href={`/boutiques/${shop.id}/modifier`}
                          title="Modifier"
                          aria-label="Modifier"
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil size={16} />
                        </Link>

                        {shop.verificationStatus !==
                          "APPROVED" && (
                          <button
                            type="button"
                            title="Valider"
                            aria-label="Valider"
                            disabled={processing}
                            onClick={() =>
                              openDialog(
                                "approve",
                                shop
                              )
                            }
                            className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                          >
                            <ShieldCheck size={17} />
                          </button>
                        )}

                        {shop.verificationStatus ===
                          "PENDING" && (
                          <button
                            type="button"
                            title="Rejeter"
                            aria-label="Rejeter"
                            disabled={processing}
                            onClick={() =>
                              openDialog(
                                "reject",
                                shop
                              )
                            }
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                          >
                            <XCircle size={17} />
                          </button>
                        )}

                        {shop.verificationStatus ===
                          "APPROVED" && (
                          <button
                            type="button"
                            title="Suspendre"
                            aria-label="Suspendre"
                            disabled={processing}
                            onClick={() =>
                              openDialog(
                                "suspend",
                                shop
                              )
                            }
                            className="rounded-lg p-2 text-amber-600 hover:bg-amber-50"
                          >
                            <Ban size={17} />
                          </button>
                        )}

                        <button
                          type="button"
                          title={
                            shop.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          aria-label={
                            shop.isActive
                              ? "Désactiver"
                              : "Activer"
                          }
                          disabled={processing}
                          onClick={() =>
                            openDialog(
                              "toggle",
                              shop
                            )
                          }
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <Power size={17} />
                        </button>

                        <button
                          type="button"
                          title="Supprimer"
                          aria-label="Supprimer"
                          disabled={processing}
                          onClick={() =>
                            openDialog(
                              "delete",
                              shop
                            )
                          }
                          className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}

        {!loading &&
          !error &&
          filteredShops.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">

              <p className="text-xs text-slate-500">
                Affichage de{" "}
                {(currentPage - 1) * PAGE_SIZE + 1}
                {" à "}
                {Math.min(
                  currentPage * PAGE_SIZE,
                  filteredShops.length
                )}
                {" sur "}
                {filteredShops.length} boutiques
              </p>

              <div className="flex items-center gap-2">

                <button
                  type="button"
                  aria-label="Page précédente"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                </button>

                <span className="px-2 text-xs font-medium text-slate-600">
                  Page {currentPage} / {totalPages}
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
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                </button>

              </div>
            </div>
          )}
      </div>

      {/* BOÎTE DE DIALOGUE PERSONNALISÉE */}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={closeDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-dialog-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  dialog.action === "approve"
                    ? "bg-emerald-50 text-emerald-600"
                    : dialog.action === "delete" ||
                        dialog.action === "reject"
                      ? "bg-red-50 text-red-600"
                      : "bg-amber-50 text-amber-600"
                }`}
              >
                {dialog.action === "approve" ? (
                  <ShieldCheck size={25} />
                ) : dialog.action === "delete" ? (
                  <Trash2 size={24} />
                ) : (
                  <AlertTriangle size={25} />
                )}
              </div>

              <button
                type="button"
                aria-label="Fermer"
                disabled={processing}
                onClick={closeDialog}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <h2
              id="shop-dialog-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >
              {dialogTitles[dialog.action]}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {dialogDescriptions[dialog.action]}
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <Store
                size={22}
                className="shrink-0 text-blue-600"
              />

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {dialog.shop.name}
                </p>
                <p className="text-xs text-slate-500">
                  {dialog.shop.city}
                  {dialog.shop.district
                    ? `, ${dialog.shop.district}`
                    : ""}
                </p>
              </div>
            </div>

            {(dialog.action === "reject" ||
              dialog.action === "suspend") && (
              <div className="mt-4">
                <label
                  htmlFor="shop-reason"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Motif{" "}
                  <span className="text-red-500">
                    *
                  </span>
                </label>

                <textarea
                  id="shop-reason"
                  rows={4}
                  maxLength={1000}
                  value={reason}
                  disabled={processing}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDialogError("");
                  }}
                  placeholder="Saisissez le motif..."
                  className="w-full resize-none rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-50"
                />

                <p className="mt-1 text-right text-xs text-slate-400">
                  {reason.length}/1000
                </p>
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
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={processing}
                onClick={() => void handleAction()}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                  dialog.action === "delete" ||
                  dialog.action === "reject"
                    ? "bg-red-600 hover:bg-red-700"
                    : dialog.action === "approve"
                      ? "bg-emerald-600 hover:bg-emerald-700"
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
        </div>
      )}
    </div>
  );
}
