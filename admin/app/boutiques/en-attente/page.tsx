
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  ArrowLeft,
  Store,
  Clock,
  Search,
  RefreshCw,
  ShieldCheck,
  XCircle,
  Eye,
  MapPin,
  Phone,
  CalendarDays,
  UserRound,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  X,
} from "lucide-react";

import {
  getAdminShops,
  approveShop,
  rejectShop,
  SHOP_TYPE_LABELS,
  type Shop,
} from "../../../services/shops.service";

// =====================================================
// TYPES ET CONSTANTES
// =====================================================

const PAGE_SIZE = 12;

type DialogState = {
  action: "approve" | "reject";
  shop: Shop;
};

type SortType = "oldest" | "recent" | "name";

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Bamako",
  });
}

function getWaitingDays(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) {
    return 0;
  }

  return Math.max(
    0,
    Math.floor(
      (Date.now() - timestamp) / 86400000
    )
  );
}

function getWaitingLabel(value: string) {
  const days = getWaitingDays(value);

  if (days === 0) {
    return "Moins de 24 heures";
  }

  if (days === 1) {
    return "Depuis 1 jour";
  }

  return `Depuis ${days} jours`;
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function PendingShopsPage() {
  const [shops, setShops] =
    useState<Shop[]>([]);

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

  const [city, setCity] =
    useState("");

  const [categoryId, setCategoryId] =
    useState("");

  const [sort, setSort] =
    useState<SortType>("oldest");

  const [page, setPage] =
    useState(1);

  const [dialog, setDialog] =
    useState<DialogState | null>(null);

  const [reason, setReason] =
    useState("");

  const [dialogError, setDialogError] =
    useState("");

  // ===================================================
  // CHARGEMENT DES BOUTIQUES
  // ===================================================

  const loadShops = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const firstPage =
        await getAdminShops(1, 100);

      const allShops = [
        ...firstPage.shops,
      ];

      const totalPages =
        firstPage.meta.totalPages || 1;

      for (
        let currentPage = 2;
        currentPage <= totalPages;
        currentPage++
      ) {
        const response =
          await getAdminShops(
            currentPage,
            100
          );

        allShops.push(
          ...response.shops
        );
      }

      // Suppression des éventuels doublons.

      const uniqueShops = Array.from(
        new Map(
          allShops.map((shop) => [
            shop.id,
            shop,
          ])
        ).values()
      );

      // Uniquement les boutiques en attente.

      setShops(
        uniqueShops.filter(
          (shop) =>
            shop.verificationStatus ===
            "PENDING"
        )
      );

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les demandes."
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
  }, [
    search,
    city,
    categoryId,
    sort,
  ]);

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

  const totalPending = shops.length;

  const recentRequests = shops.filter(
    (shop) =>
      getWaitingDays(shop.createdAt) === 0
  ).length;

  const longWaiting = shops.filter(
    (shop) =>
      getWaitingDays(shop.createdAt) >= 7
  ).length;

  const withoutOwner = shops.filter(
    (shop) => !shop.ownerId && !shop.owner
  ).length;

  // ===================================================
  // FILTRES
  // ===================================================

  const cities = Array.from(
    new Set(
      shops
        .map((shop) => shop.city)
        .filter(Boolean)
    )
  ).sort((a, b) =>
    a.localeCompare(b, "fr")
  );

  const categories = Array.from(
    new Map(
      shops
        .filter((shop) => shop.category)
        .map((shop) => [
          shop.category!.id,
          shop.category!,
        ])
    ).values()
  ).sort((a, b) =>
    a.name.localeCompare(b.name, "fr")
  );

  const searchValue = normalize(search);

  const filteredShops = shops
    .filter((shop) => {
      const matchesSearch =
        !searchValue ||
        [
          shop.name,
          shop.phone,
          shop.whatsapp,
          shop.email,
          shop.city,
          shop.district,
          shop.category?.name,
          shop.owner?.fullName,
          shop.owner?.email,
        ].some((value) =>
          normalize(value || "").includes(
            searchValue
          )
        );

      const matchesCity =
        !city || shop.city === city;

      const matchesCategory =
        !categoryId ||
        shop.categoryId === categoryId ||
        shop.category?.id === categoryId;

      return (
        matchesSearch &&
        matchesCity &&
        matchesCategory
      );
    })
    .sort((a, b) => {
      if (sort === "name") {
        return a.name.localeCompare(
          b.name,
          "fr"
        );
      }

      const dateA =
        new Date(a.createdAt).getTime();

      const dateB =
        new Date(b.createdAt).getTime();

      return sort === "recent"
        ? dateB - dateA
        : dateA - dateB;
    });

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredShops.length / PAGE_SIZE
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const paginatedShops =
    filteredShops.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE
    );

  function resetFilters() {
    setSearch("");
    setCity("");
    setCategoryId("");
    setSort("oldest");
    setPage(1);
  }

  // ===================================================
  // BOÎTES DE DIALOGUE
  // ===================================================

  function openDialog(
    action: "approve" | "reject",
    shop: Shop
  ) {
    setReason("");
    setDialogError("");

    setDialog({
      action,
      shop,
    });
  }

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setReason("");
    setDialogError("");
  }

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
        setReason("");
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
  // VALIDATION ET REJET
  // ===================================================

  async function handleAction() {
    if (!dialog || processing) return;

    if (
      dialog.action === "reject" &&
      !reason.trim()
    ) {
      setDialogError(
        "Veuillez renseigner le motif du rejet."
      );

      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      const response =
        dialog.action === "approve"
          ? await approveShop(
              dialog.shop.id
            )
          : await rejectShop(
              dialog.shop.id,
              reason.trim()
            );

      // Retirer immédiatement la demande
      // de la liste après confirmation API.

      setShops((previous) =>
        previous.filter(
          (shop) =>
            shop.id !== dialog.shop.id
        )
      );

      setSuccess(
        response.message ||
          (
            dialog.action === "approve"
              ? "Boutique validée avec succès."
              : "Boutique rejetée avec succès."
          )
      );

      setDialog(null);
      setReason("");

      // Synchronisation avec le serveur.

      await loadShops();

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible de traiter la demande."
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

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

        <div>

          <Link
            href="/boutiques"
            className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
          >
            <ArrowLeft size={16} />
            Toutes les boutiques
          </Link>

          <h1 className="text-2xl font-bold text-slate-900">
            Boutiques en attente
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Examinez et traitez les demandes
            de validation des boutiques.
          </p>

        </div>

        <button
          type="button"
          disabled={loading || processing}
          onClick={() => void loadShops()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={
              loading ? "animate-spin" : ""
            }
          />
          Actualiser
        </button>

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
            aria-label="Fermer"
            onClick={() => setSuccess("")}
          >
            <X size={17} />
          </button>

        </div>
      )}

      {/* STATISTIQUES */}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        {[
          {
            label: "En attente",
            value: totalPending,
            icon: Clock,
            color: "bg-amber-50 text-amber-600",
          },
          {
            label: "Dernières 24 heures",
            value: recentRequests,
            icon: CalendarDays,
            color: "bg-blue-50 text-blue-600",
          },
          {
            label: "Depuis 7 jours ou plus",
            value: longWaiting,
            icon: AlertTriangle,
            color: "bg-red-50 text-red-600",
          },
          {
            label: "Sans propriétaire",
            value: withoutOwner,
            icon: UserRound,
            color: "bg-violet-50 text-violet-600",
          },
        ].map((item) => {

          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >

              <div
                className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.color}`}
              >
                <Icon size={21} />
              </div>

              <p className="mt-3 text-2xl font-bold text-slate-900">
                {loading ? "—" : item.value}
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {item.label}
              </p>

            </div>
          );
        })}

      </div>

      {/* INFORMATION */}

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

        <ShieldCheck
          size={21}
          className="shrink-0 text-amber-600"
        />

        <div>

          <p className="text-sm font-semibold text-amber-800">
            Validation administrative obligatoire
          </p>

          <p className="mt-1 text-xs leading-relaxed text-amber-700">
            Les boutiques en attente ne sont
            pas visibles dans l'application.
            Vérifiez les informations du commerce
            avant de le valider.
          </p>

        </div>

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
              aria-label="Rechercher une boutique"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Rechercher une boutique..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
            />

          </div>

          <select
            aria-label="Filtrer par ville"
            value={city}
            onChange={(e) =>
              setCity(e.target.value)
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
          >

            <option value="">
              Toutes les villes
            </option>

            {cities.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}

          </select>

          <select
            aria-label="Filtrer par catégorie"
            value={categoryId}
            onChange={(e) =>
              setCategoryId(e.target.value)
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
          >

            <option value="">
              Toutes les catégories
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

          <select
            aria-label="Trier les demandes"
            value={sort}
            onChange={(e) =>
              setSort(
                e.target.value as SortType
              )
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-blue-500"
          >
            <option value="oldest">
              Plus anciennes d'abord
            </option>

            <option value="recent">
              Plus récentes d'abord
            </option>

            <option value="name">
              Nom de la boutique
            </option>
          </select>

        </div>

        <div className="mt-3 flex items-center justify-between gap-2">

          <p className="text-xs text-slate-500">
            {filteredShops.length} demande(s)
          </p>

          {(search ||
            city ||
            categoryId ||
            sort !== "oldest") && (

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600"
            >
              <X size={14} />
              Réinitialiser les filtres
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
            Chargement des demandes...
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
            Impossible de charger les demandes
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error}
          </p>

          <button
            type="button"
            onClick={() => void loadShops()}
            className="mt-5 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white"
          >
            Réessayer
          </button>

        </div>

      ) : filteredShops.length === 0 ? (

        /* AUCUNE DEMANDE */

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-12 text-center">

          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-50">

            {totalPending === 0 ? (

              <CheckCircle2
                size={38}
                className="text-emerald-500"
              />

            ) : (

              <Inbox
                size={38}
                className="text-slate-400"
              />

            )}

          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">

            {totalPending === 0
              ? "Vous êtes à jour !"
              : "Aucun résultat"}

          </h2>

          <p className="mt-2 max-w-sm text-sm text-slate-500">

            {totalPending === 0
              ? "Aucune boutique n'est actuellement en attente de validation."
              : "Aucune demande ne correspond aux filtres sélectionnés."}

          </p>

          {totalPending > 0 && (

            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-lg bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-600"
            >
              Réinitialiser les filtres
            </button>

          )}

        </div>

      ) : (

        /* LISTE DES DEMANDES */

        <>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">

            {paginatedShops.map((shop) => {

              const waitingDays =
                getWaitingDays(
                  shop.createdAt
                );

              return (
                <article
                  key={shop.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-blue-200"
                >

                  {/* IDENTITÉ */}

                  <div className="p-4">

                    <div className="flex items-start gap-3">

                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-blue-50">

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

                        <Link
                          href={`/boutiques/${shop.id}`}
                          className="block truncate font-bold text-slate-900 hover:text-blue-600"
                        >
                          {shop.name}
                        </Link>

                        <p className="mt-1 truncate text-xs text-slate-500">
                          {shop.category?.name ||
                            "Sans catégorie"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {SHOP_TYPE_LABELS[
                            shop.type
                          ]}
                        </p>

                      </div>

                      <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-700">
                        En attente
                      </span>

                    </div>

                    {/* DESCRIPTION */}

                    {shop.description && (

                      <p className="mt-4 line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {shop.description}
                      </p>

                    )}

                    {/* INFORMATIONS */}

                    <div className="mt-4 space-y-3">

                      <div className="flex items-center gap-2.5 text-xs text-slate-600">

                        <MapPin
                          size={16}
                          className="shrink-0 text-slate-400"
                        />

                        <span className="truncate">
                          {shop.city}

                          {shop.district
                            ? `, ${shop.district}`
                            : ""}
                        </span>

                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-600">

                        <Phone
                          size={16}
                          className="shrink-0 text-slate-400"
                        />

                        <a
                          href={`tel:${shop.phone}`}
                          className="hover:text-blue-600"
                        >
                          {shop.phone}
                        </a>

                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-600">

                        <UserRound
                          size={16}
                          className="shrink-0 text-slate-400"
                        />

                        <span className="truncate">
                          {shop.owner?.fullName ||
                            (
                              shop.ownerId
                                ? "Propriétaire associé"
                                : "Aucun propriétaire associé"
                            )}
                        </span>

                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-600">

                        <CalendarDays
                          size={16}
                          className="shrink-0 text-slate-400"
                        />

                        <span>
                          {formatDate(
                            shop.createdAt
                          )}
                        </span>

                      </div>

                    </div>

                    {/* DURÉE D'ATTENTE */}

                    <div
                      className={`mt-4 flex items-center gap-2 rounded-lg p-2.5 text-xs font-medium ${
                        waitingDays >= 7
                          ? "bg-red-50 text-red-600"
                          : waitingDays >= 3
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-50 text-slate-500"
                      }`}
                    >

                      <Clock size={15} />

                      {getWaitingLabel(
                        shop.createdAt
                      )}

                    </div>

                    {/* CATÉGORIE INACTIVE */}

                    {shop.category?.isActive === false && (

                      <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-600">

                        <AlertTriangle
                          size={16}
                          className="shrink-0"
                        />

                        La catégorie de cette
                        boutique est inactive.

                      </div>

                    )}

                  </div>

                  {/* ACTIONS */}

                  <div className="mt-auto space-y-2 border-t border-slate-100 bg-slate-50/50 p-3">

                    <Link
                      href={`/boutiques/${shop.id}`}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <Eye size={16} />
                      Examiner la boutique
                    </Link>

                    <div className="grid grid-cols-2 gap-2">

                      <button
                        type="button"
                        disabled={processing}
                        onClick={() =>
                          openDialog(
                            "reject",
                            shop
                          )
                        }
                        className="flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle size={16} />
                        Rejeter
                      </button>

                      <button
                        type="button"
                        disabled={
                          processing ||
                          shop.category?.isActive === false
                        }
                        onClick={() =>
                          openDialog(
                            "approve",
                            shop
                          )
                        }
                        className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ShieldCheck size={16} />
                        Valider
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
              {(currentPage - 1) *
                PAGE_SIZE + 1}
              {" à "}
              {Math.min(
                currentPage * PAGE_SIZE,
                filteredShops.length
              )}
              {" sur "}
              {filteredShops.length}
              {" demandes"}
            </p>

            <div className="flex items-center gap-2">

              <button
                type="button"
                aria-label="Page précédente"
                disabled={currentPage <= 1}
                onClick={() =>
                  setPage(
                    Math.max(
                      1,
                      currentPage - 1
                    )
                  )
                }
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="px-2 text-sm font-medium text-slate-600">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                aria-label="Page suivante"
                disabled={
                  currentPage >= totalPages
                }
                onClick={() =>
                  setPage(
                    Math.min(
                      totalPages,
                      currentPage + 1
                    )
                  )
                }
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>

            </div>

          </div>

        </>

      )}

      {/* =========================================== */}
      {/* DIALOGUE DE VALIDATION OU DE REJET */}
      {/* =========================================== */}

      {dialog && (

        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={closeDialog}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pending-dialog-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  dialog.action === "approve"
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-red-50 text-red-600"
                }`}
              >

                {dialog.action === "approve" ? (

                  <ShieldCheck size={26} />

                ) : (

                  <XCircle size={26} />

                )}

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

            <h2
              id="pending-dialog-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >

              {dialog.action === "approve"
                ? "Valider la boutique"
                : "Rejeter la boutique"}

            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">

              {dialog.action === "approve"
                ? "Confirmez que vous avez vérifié les informations de cette boutique. Elle pourra être publiée si elle est active et que sa catégorie est également active."
                : "Cette boutique ne sera pas publiée. Veuillez préciser le motif de votre décision."}

            </p>

            {/* BOUTIQUE CONCERNÉE */}

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-100">

                {dialog.shop.logoUrl ? (

                  <img
                    src={dialog.shop.logoUrl}
                    alt={dialog.shop.name}
                    className="h-full w-full object-cover"
                  />

                ) : (

                  <Store
                    size={23}
                    className="text-blue-600"
                  />

                )}

              </div>

              <div className="min-w-0">

                <p className="truncate text-sm font-semibold text-slate-900">
                  {dialog.shop.name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {dialog.shop.category?.name}
                  {" · "}
                  {dialog.shop.city}
                </p>

              </div>

            </div>

            {/* MOTIF DU REJET */}

            {dialog.action === "reject" && (

              <div className="mt-5">

                <label
                  htmlFor="rejection-reason"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Motif du rejet
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </label>

                <textarea
                  id="rejection-reason"
                  rows={4}
                  maxLength={1000}
                  autoFocus
                  disabled={processing}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDialogError("");
                  }}
                  placeholder="Ex : informations incomplètes, documents incorrects..."
                  className="w-full resize-y rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-red-400"
                />

                <p className="mt-1 text-right text-xs text-slate-400">
                  {reason.length}/1000
                </p>

              </div>

            )}

            {dialogError && (

              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600"
              >

                <AlertTriangle
                  size={17}
                  className="shrink-0"
                />

                {dialogError}

              </div>

            )}

            {/* BOUTONS */}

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
                disabled={
                  processing ||
                  (
                    dialog.action === "reject" &&
                    !reason.trim()
                  )
                }
                onClick={() =>
                  void handleAction()
                }
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  dialog.action === "approve"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >

                {processing ? (

                  <Loader2
                    size={17}
                    className="animate-spin"
                  />

                ) : dialog.action === "approve" ? (

                  <ShieldCheck size={17} />

                ) : (

                  <XCircle size={17} />

                )}

                {processing
                  ? "Traitement..."
                  : dialog.action === "approve"
                    ? "Confirmer la validation"
                    : "Confirmer le rejet"}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
