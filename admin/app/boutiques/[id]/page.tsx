
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import {
  ArrowLeft,
  Store,
  Pencil,
  Phone,
  Mail,
  Globe,
  MapPin,
  ShieldCheck,
  Clock,
  Ban,
  XCircle,
  Package,
  Wrench,
  Tag,
  ShoppingBag,
  Truck,
  Eye,
  CalendarDays,
  FileText,
  UserRound,
  ChevronRight,
  Loader2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Power,
  X,
  ImageIcon,
  MessageCircle,
  type LucideIcon,
} from "lucide-react";

import {
  getAdminShopById,
  approveShop,
  rejectShop,
  suspendShop,
  resetShopVerification,
  toggleShopStatus,
  deleteShop,
  SHOP_STATUS_LABELS,
  SHOP_TYPE_LABELS,
  type Shop,
  type ShopVerificationStatus,
} from "../../../services/shops.service";

// =====================================================
// TYPES ET CONSTANTES
// =====================================================

type ActionType =
  | "approve"
  | "reject"
  | "suspend"
  | "pending"
  | "toggle"
  | "delete";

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

const DAYS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

function formatDate(value?: string | null) {
  if (!value) return "Non renseignée";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Non renseignée";
  }

  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Bamako",
  });
}

// =====================================================
// COMPOSANTS RÉUTILISABLES
// =====================================================

function InfoCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
        <Icon
          size={19}
          className="text-[#005BC4]"
        />

        <h2 className="font-semibold text-slate-900">
          {title}
        </h2>
      </div>

      <div className="p-5">
        {children}
      </div>
    </section>
  );
}

function InfoItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: React.ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3">

      {Icon && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
          <Icon size={17} />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-400">
          {label}
        </p>

        <div className="mt-1 break-words text-sm font-medium text-slate-800">
          {value ?? "Non renseigné"}
        </div>
      </div>

    </div>
  );
}

function ServiceBadge({
  label,
  icon: Icon,
  active,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-lg border p-3 ${
        active
          ? "border-blue-100 bg-blue-50/60 text-blue-700"
          : "border-slate-100 bg-slate-50 text-slate-400"
      }`}
    >
      <Icon size={18} />

      <span className="flex-1 text-xs font-medium">
        {label}
      </span>

      {active ? (
        <CheckCircle2
          size={16}
          className="text-emerald-500"
        />
      ) : (
        <XCircle size={16} />
      )}
    </div>
  );
}

function ManagementCard({
  title,
  description,
  count,
  icon: Icon,
  href,
  color,
}: {
  title: string;
  description: string;
  count?: number;
  icon: LucideIcon;
  href: string;
  color: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-sm"
    >
      <div className="flex items-center justify-between">

        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{
            backgroundColor: `${color}15`,
            color,
          }}
        >
          <Icon size={23} />
        </div>

        {count !== undefined && (
          <span className="text-2xl font-bold text-slate-900">
            {count}
          </span>
        )}

      </div>

      <h3 className="mt-4 font-semibold text-slate-900">
        {title}
      </h3>

      <p className="mt-1 min-h-8 text-xs leading-relaxed text-slate-500">
        {description}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-blue-600">
        Gérer

        <ChevronRight
          size={16}
          className="transition group-hover:translate-x-1"
        />
      </div>

    </Link>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function ShopDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const id = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [dialog, setDialog] =
    useState<ActionType | null>(null);

  const [reason, setReason] =
    useState("");

  const [dialogError, setDialogError] =
    useState("");

  const [selectedImage, setSelectedImage] =
    useState<string | null>(null);

  // ===================================================
  // CHARGEMENT
  // ===================================================

  const loadShop = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const data = await getAdminShopById(id);

      setShop(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger la boutique."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  // ===================================================
  // DIALOGUES
  // ===================================================

  function openDialog(action: ActionType) {
    setReason("");
    setDialogError("");
    setDialog(action);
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
    pending: "Remettre en attente",
    toggle: shop?.isActive
      ? "Désactiver la boutique"
      : "Activer la boutique",
    delete: "Supprimer la boutique",
  };

  const dialogDescriptions: Record<
    ActionType,
    string
  > = {
    approve:
      "La boutique pourra être publiée si elle est active et sa catégorie également.",
    reject:
      "La boutique sera rejetée et retirée de l'espace public.",
    suspend:
      "La boutique et ses offres ne seront plus visibles dans l'application.",
    pending:
      "La boutique devra être validée de nouveau avant sa publication.",
    toggle: shop?.isActive
      ? "La boutique sera masquée dans l'application."
      : "La boutique sera activée. Sa publication dépendra également de sa validation.",
    delete:
      "Cette action est irréversible. Toutes les données associées à cette boutique seront supprimées.",
  };

  // ===================================================
  // ACTIONS ADMINISTRATIVES
  // ===================================================

  async function handleAction() {
    if (!shop || !dialog || processing) return;

    if (
      (dialog === "reject" ||
        dialog === "suspend") &&
      !reason.trim()
    ) {
      setDialogError(
        "Veuillez renseigner le motif."
      );

      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      let response: { message: string };

      switch (dialog) {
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

        case "pending":
          response =
            await resetShopVerification(shop.id);
          break;

        case "toggle":
          response =
            await toggleShopStatus(shop.id);
          break;

        case "delete":
          await deleteShop(shop.id);

          router.replace("/boutiques");
          return;
      }

      setSuccess(
        response.message ||
          "Opération effectuée avec succès."
      );

      setDialog(null);
      setReason("");

      await loadShop();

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
  // CHARGEMENT ET ERREURS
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

  if (error || !shop) {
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
            Boutique indisponible
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error || "Boutique introuvable."}
          </p>

          <button
            type="button"
            onClick={() => void loadShop()}
            className="mt-5 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-medium text-white"
          >
            Réessayer
          </button>

        </div>
      </div>
    );
  }

  const isPublished =
    shop.isActive &&
    shop.verificationStatus === "APPROVED" &&
    shop.category?.isActive === true;

  const hasGps =
    typeof shop.latitude === "number" &&
    typeof shop.longitude === "number";

  const basePath = `/boutiques/${shop.id}`;

  // ===================================================
  // INTERFACE
  // ===================================================

  return (
    <div className="min-w-0 space-y-5 p-4 md:p-6">

      {/* NAVIGATION */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <Link
          href="/boutiques"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
        >
          <ArrowLeft size={17} />
          Retour aux boutiques
        </Link>

        <div className="flex items-center gap-2">

          <button
            type="button"
            title="Actualiser"
            aria-label="Actualiser"
            disabled={processing}
            onClick={() => void loadShop()}
            className="rounded-lg border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={17} />
          </button>

          <Link
            href={`${basePath}/modifier`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#005BC4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Pencil size={16} />
            Modifier
          </Link>

        </div>

      </div>

      {/* NOTIFICATION */}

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

      {/* PROFIL DE LA BOUTIQUE */}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

        {/* COUVERTURE */}

        <div className="relative h-32 overflow-hidden bg-linear-to-r from-[#082354] to-[#005BC4] md:h-44">

          {shop.coverUrl && (
            <img
              src={shop.coverUrl}
              alt="Couverture de la boutique"
              className="h-full w-full object-cover"
            />
          )}

          {!shop.coverUrl && (
            <Store
              size={120}
              className="absolute -right-5 -bottom-8 text-white/10"
            />
          )}

        </div>

        <div className="relative px-5 pb-5">

          <div className="-mt-10 flex flex-col gap-4 md:flex-row md:items-end">

            {/* LOGO */}

            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-blue-50 shadow-sm">

              {shop.logoUrl ? (
                <img
                  src={shop.logoUrl}
                  alt={shop.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Store
                  size={40}
                  className="text-[#005BC4]"
                />
              )}

            </div>

            <div className="min-w-0 flex-1 md:pb-1">

              <div className="flex flex-wrap items-center gap-2">

                <h1 className="text-2xl font-bold text-slate-900">
                  {shop.name}
                </h1>

                {shop.verificationStatus ===
                  "APPROVED" && (
                  <ShieldCheck
                    size={23}
                    className="text-blue-600"
                  />
                )}

              </div>

              <p className="mt-1 text-sm text-slate-500">
                {shop.category?.name ||
                  "Sans catégorie"}

                {" · "}

                {SHOP_TYPE_LABELS[shop.type]}
              </p>

            </div>

            <div className="flex flex-wrap items-center gap-2">

              <span
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                  STATUS_STYLES[
                    shop.verificationStatus
                  ]
                }`}
              >
                {SHOP_STATUS_LABELS[
                  shop.verificationStatus
                ]}
              </span>

              <span
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  isPublished
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {isPublished
                  ? "Publiée"
                  : "Non publiée"}
              </span>

            </div>

          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">

            <span className="inline-flex items-center gap-1.5">
              <MapPin size={15} />

              {shop.city}

              {shop.district
                ? `, ${shop.district}`
                : ""}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Phone size={14} />
              {shop.phone}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} />
              Créée le {formatDate(shop.createdAt)}
            </span>

            <span className="inline-flex items-center gap-1.5">
              <Eye size={15} />
              {shop.viewsCount ?? 0} vue(s)
            </span>

          </div>

        </div>

      </section>

      {/* MODULES DE GESTION */}

      <div>

        <h2 className="mb-3 font-semibold text-slate-900">
          Gestion de la boutique
        </h2>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

          <ManagementCard
            title="Produits"
            description="Gérer les articles et les prix."
            count={shop._count?.products}
            icon={Package}
            color="#005BC4"
            href={`${basePath}/produits`}
          />

          <ManagementCard
            title="Locations"
            description="Gérer les matériels à louer."
            count={shop._count?.rentalEquipments}
            icon={Wrench}
            color="#EA580C"
            href={`${basePath}/locations`}
          />

          <ManagementCard
            title="Promotions"
            description="Gérer les offres et bons plans."
            count={shop._count?.promotions}
            icon={Tag}
            color="#059669"
            href={`${basePath}/promotions`}
          />

          <ManagementCard
            title="Horaires"
            description="Configurer les jours et heures d'ouverture."
            icon={Clock}
            color="#9333EA"
            href={`${basePath}/horaires`}
          />

        </div>

      </div>

      {/* INFORMATIONS ET ADMINISTRATION */}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">

        {/* COLONNE PRINCIPALE */}

        <div className="min-w-0 space-y-5 xl:col-span-2">

          {/* INFORMATIONS GÉNÉRALES */}

          <InfoCard
            title="Informations générales"
            icon={Store}
          >

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <InfoItem
                label="Nom de la boutique"
                value={shop.name}
              />

              <InfoItem
                label="Catégorie"
                value={shop.category?.name}
              />

              <InfoItem
                label="Type de commerce"
                value={SHOP_TYPE_LABELS[shop.type]}
              />

              <InfoItem
                label="Identifiant URL"
                value={shop.slug}
              />

            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">

              <p className="mb-2 text-xs text-slate-400">
                Description
              </p>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {shop.description ||
                  "Aucune description renseignée."}
              </p>

            </div>

          </InfoCard>

          {/* COORDONNÉES */}

          <InfoCard
            title="Coordonnées"
            icon={Phone}
          >

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <InfoItem
                label="Téléphone"
                icon={Phone}
                value={
                  <a
                    href={`tel:${shop.phone}`}
                    className="hover:text-blue-600"
                  >
                    {shop.phone}
                  </a>
                }
              />

              <InfoItem
                label="WhatsApp"
                icon={MessageCircle}
                value={shop.whatsapp || undefined}
              />

              <InfoItem
                label="Adresse e-mail"
                icon={Mail}
                value={
                  shop.email ? (
                    <a
                      href={`mailto:${shop.email}`}
                      className="hover:text-blue-600"
                    >
                      {shop.email}
                    </a>
                  ) : undefined
                }
              />

              <InfoItem
                label="Site internet"
                icon={Globe}
                value={
                  shop.website &&
                  /^https?:\/\//i.test(shop.website) ? (
                    <a
                      href={shop.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-blue-600"
                    >
                      {shop.website}
                    </a>
                  ) : undefined
                }
              />

            </div>

          </InfoCard>

          {/* LOCALISATION */}

          <InfoCard
            title="Localisation"
            icon={MapPin}
          >

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <InfoItem
                label="Pays"
                value={shop.country}
              />

              <InfoItem
                label="Ville"
                value={shop.city}
              />

              <InfoItem
                label="Quartier"
                value={shop.district || undefined}
              />

              <InfoItem
                label="Adresse"
                value={shop.address || undefined}
              />

              <InfoItem
                label="Latitude"
                value={shop.latitude}
              />

              <InfoItem
                label="Longitude"
                value={shop.longitude}
              />

            </div>

            {hasGps && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${shop.latitude},${shop.longitude}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-600"
              >
                <MapPin size={17} />
                Voir sur Google Maps
              </a>
            )}

          </InfoCard>

          {/* SERVICES */}

          <InfoCard
            title="Services proposés"
            icon={ShoppingBag}
          >

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              <ServiceBadge
                label="Vente de produits"
                icon={ShoppingBag}
                active={shop.offersSales}
              />

              <ServiceBadge
                label="Location de matériel"
                icon={Wrench}
                active={shop.offersRental}
              />

              <ServiceBadge
                label="Service de livraison"
                icon={Truck}
                active={shop.offersDelivery}
              />

              <ServiceBadge
                label="Vente en gros"
                icon={Package}
                active={shop.offersWholesale}
              />

            </div>

          </InfoCard>

          {/* GALERIE */}

          <InfoCard
            title="Galerie d'images"
            icon={ImageIcon}
          >

            {shop.images?.length ? (

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">

                {shop.images.map((image, index) => (

                  <button
                    type="button"
                    key={`${image}-${index}`}
                    onClick={() =>
                      setSelectedImage(image)
                    }
                    className="h-32 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={image}
                      alt={`Image ${index + 1}`}
                      className="h-full w-full object-cover transition hover:scale-105"
                    />
                  </button>

                ))}

              </div>

            ) : (

              <div className="flex flex-col items-center py-8 text-slate-400">
                <ImageIcon size={32} />

                <p className="mt-2 text-sm">
                  Aucune image disponible
                </p>
              </div>

            )}

          </InfoCard>

          {/* INFORMATIONS LÉGALES */}

          <InfoCard
            title="Informations administratives"
            icon={FileText}
          >

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              <InfoItem
                label="Numéro RCCM"
                value={
                  shop.registrationNumber ||
                  undefined
                }
              />

              <InfoItem
                label="Numéro NIF"
                value={shop.taxNumber || undefined}
              />

              <InfoItem
                label="Date de création"
                value={formatDate(shop.createdAt)}
              />

              <InfoItem
                label="Dernière modification"
                value={formatDate(shop.updatedAt)}
              />

            </div>

          </InfoCard>

        </div>

        {/* COLONNE LATÉRALE */}

        <div className="min-w-0 space-y-5">

          {/* VALIDATION */}

          <InfoCard
            title="Validation administrative"
            icon={ShieldCheck}
          >

            <div className="space-y-4">

              <div
                className={`rounded-xl border p-4 ${
                  STATUS_STYLES[
                    shop.verificationStatus
                  ]
                }`}
              >

                <div className="flex items-center gap-2">

                  {shop.verificationStatus ===
                    "APPROVED" ? (
                    <ShieldCheck size={20} />
                  ) : shop.verificationStatus ===
                    "PENDING" ? (
                    <Clock size={20} />
                  ) : shop.verificationStatus ===
                    "REJECTED" ? (
                    <XCircle size={20} />
                  ) : (
                    <Ban size={20} />
                  )}

                  <span className="text-sm font-semibold">
                    {SHOP_STATUS_LABELS[
                      shop.verificationStatus
                    ]}
                  </span>

                </div>

                {shop.verifiedAt && (
                  <p className="mt-2 text-xs">
                    Traitée le{" "}
                    {formatDate(shop.verifiedAt)}
                  </p>
                )}

                {shop.rejectionReason && (
                  <div className="mt-3 border-t border-current/10 pt-3">
                    <p className="text-xs font-semibold">
                      Motif
                    </p>

                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed">
                      {shop.rejectionReason}
                    </p>
                  </div>
                )}

              </div>

              {/* VALIDER */}

              {shop.verificationStatus !==
                "APPROVED" && (

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    openDialog("approve")
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck size={18} />
                  Valider la boutique
                </button>

              )}

              {/* REJETER */}

              {shop.verificationStatus ===
                "PENDING" && (

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    openDialog("reject")
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600"
                >
                  <XCircle size={18} />
                  Rejeter la boutique
                </button>

              )}

              {/* SUSPENDRE */}

              {shop.verificationStatus ===
                "APPROVED" && (

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    openDialog("suspend")
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700"
                >
                  <Ban size={18} />
                  Suspendre
                </button>

              )}

              {/* REMETTRE EN ATTENTE */}

              {shop.verificationStatus !==
                "PENDING" && (

                <button
                  type="button"
                  disabled={processing}
                  onClick={() =>
                    openDialog("pending")
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Clock size={17} />
                  Remettre en attente
                </button>

              )}

            </div>

          </InfoCard>

          {/* VISIBILITÉ */}

          <InfoCard
            title="Visibilité"
            icon={Eye}
          >

            <div className="space-y-4">

              <div className="flex items-center justify-between">

                <span className="text-sm text-slate-600">
                  État de la boutique
                </span>

                <span
                  className={`text-xs font-semibold ${
                    shop.isActive
                      ? "text-emerald-600"
                      : "text-slate-400"
                  }`}
                >
                  {shop.isActive
                    ? "Active"
                    : "Inactive"}
                </span>

              </div>

              <div className="flex items-center justify-between">

                <span className="text-sm text-slate-600">
                  Publication
                </span>

                <span
                  className={`text-xs font-semibold ${
                    isPublished
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }`}
                >
                  {isPublished
                    ? "Visible"
                    : "Non visible"}
                </span>

              </div>

              {!isPublished && (
                <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                  La publication nécessite une boutique
                  validée et active, ainsi qu'une
                  catégorie active.
                </p>
              )}

              <button
                type="button"
                disabled={processing}
                onClick={() =>
                  openDialog("toggle")
                }
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <Power size={17} />

                {shop.isActive
                  ? "Désactiver"
                  : "Activer"}
              </button>

            </div>

          </InfoCard>

          {/* PROPRIÉTAIRE */}

          <InfoCard
            title="Propriétaire"
            icon={UserRound}
          >

            {shop.owner ? (

              <div className="space-y-4">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                    <UserRound size={22} />
                  </div>

                  <div className="min-w-0">

                    <p className="truncate text-sm font-semibold text-slate-900">
                      {shop.owner.fullName}
                    </p>

                    <p className="break-all text-xs text-slate-500">
                      {shop.owner.email}
                    </p>

                  </div>

                </div>

                <InfoItem
                  label="Téléphone"
                  value={
                    shop.owner.phone || undefined
                  }
                />

              </div>

            ) : (

              <div className="rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
                {shop.ownerId
                  ? "Un propriétaire est associé à cette boutique, mais ses informations ne sont pas disponibles."
                  : "Aucun compte propriétaire n'est renseigné pour cette boutique."}
              </div>

            )}

          </InfoCard>

          {/* HORAIRES */}

          <InfoCard
            title="Horaires d'ouverture"
            icon={Clock}
          >

            <div className="space-y-3">

              {DAYS.map((day, index) => {
                const hour =
                  shop.openingHours?.find(
                    (item) =>
                      item.dayOfWeek === index + 1
                  );

                return (
                  <div
                    key={day}
                    className="flex items-center justify-between gap-2 text-xs"
                  >

                    <span className="text-slate-600">
                      {day}
                    </span>

                    {!hour ? (

                      <span className="text-slate-400">
                        Non configuré
                      </span>

                    ) : hour.isClosed ? (

                      <span className="text-red-500">
                        Fermé
                      </span>

                    ) : (

                      <span className="font-medium text-slate-700">
                        {hour.opensAt} - {hour.closesAt}

                        {hour.opensAt &&
                          hour.closesAt &&
                          hour.closesAt <
                            hour.opensAt && (
                            <span className="ml-1 text-slate-400">
                              (+1j)
                            </span>
                          )}
                      </span>

                    )}

                  </div>
                );
              })}

            </div>

            <Link
              href={`${basePath}/horaires`}
              className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-semibold text-blue-600"
            >
              <Pencil size={15} />
              Configurer les horaires
            </Link>

          </InfoCard>

          {/* SUPPRESSION */}

          <section className="rounded-xl border border-red-200 bg-white p-5">

            <div className="flex items-center gap-2 text-red-600">

              <AlertTriangle size={19} />

              <h2 className="font-semibold">
                Zone de danger
              </h2>

            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              La suppression entraîne également
              la suppression des produits,
              locations, promotions et horaires
              associés.
            </p>

            <button
              type="button"
              disabled={processing}
              onClick={() =>
                openDialog("delete")
              }
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-100"
            >
              <Trash2 size={17} />
              Supprimer la boutique
            </button>

          </section>

        </div>

      </div>

      {/* DIALOGUE ADMINISTRATIF */}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          onClick={closeDialog}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="shop-action-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  dialog === "approve"
                    ? "bg-emerald-50 text-emerald-600"
                    : dialog === "delete" ||
                        dialog === "reject"
                      ? "bg-red-50 text-red-600"
                      : "bg-amber-50 text-amber-600"
                }`}
              >

                {dialog === "approve" ? (
                  <ShieldCheck size={25} />
                ) : dialog === "delete" ? (
                  <Trash2 size={25} />
                ) : (
                  <AlertTriangle size={25} />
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
              id="shop-action-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >
              {dialogTitles[dialog]}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {dialogDescriptions[dialog]}
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">

              <Store
                size={23}
                className="text-blue-600"
              />

              <div>

                <p className="text-sm font-semibold text-slate-800">
                  {shop.name}
                </p>

                <p className="text-xs text-slate-500">
                  {shop.city}
                </p>

              </div>

            </div>

            {(dialog === "reject" ||
              dialog === "suspend") && (

              <div className="mt-4">

                <label
                  htmlFor="action-reason"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Motif *
                </label>

                <textarea
                  id="action-reason"
                  rows={4}
                  maxLength={1000}
                  disabled={processing}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDialogError("");
                  }}
                  placeholder="Renseignez le motif..."
                  className="w-full resize-none rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-blue-500"
                />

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
                  dialog === "delete" ||
                  dialog === "reject"
                    ? "bg-red-600 hover:bg-red-700"
                    : dialog === "approve"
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

      {/* APERÇU D'UNE IMAGE */}

      {selectedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de l'image"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-5"
          onClick={() =>
            setSelectedImage(null)
          }
        >

          <button
            type="button"
            aria-label="Fermer l'image"
            onClick={() =>
              setSelectedImage(null)
            }
            className="absolute right-5 top-5 rounded-full bg-white/15 p-3 text-white"
          >
            <X size={24} />
          </button>

          <img
            src={selectedImage}
            alt="Image de la boutique"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />

        </div>
      )}

    </div>
  );
}
