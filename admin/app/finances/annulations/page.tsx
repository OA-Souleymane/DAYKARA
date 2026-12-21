"use client";

import {
  useEffect,
  useState,
  useRef,
} from "react";

import Link from "next/link";

import {
  Clock,
  CheckCircle2,
  XCircle,
  Wallet,
  Search,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CalendarDays,
  UserRound,
  BriefcaseBusiness,
  Gift,
  ChevronRight,
  ChevronLeft,
  X,
  FileText,
  type LucideIcon,
} from "lucide-react";

import {
  getCancellations,
  reviewCancellation,
  type CancellationRequest,
  type CancellationStatus,
  type CancellationType,
  type CancellationsResponse,
} from "../../../services/admin-cancellations.service";

// =====================================================
// CONSTANTES
// =====================================================

const PAGE_SIZE = 10;

const STATUS_LABELS: Record<
  CancellationStatus,
  string
> = {
  PENDING: "En attente",
  APPROVED: "Approuvée",
  REJECTED: "Refusée",
};

const STATUS_STYLES: Record<
  CancellationStatus,
  string
> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
};

// =====================================================
// FORMATAGE
// =====================================================

function formatAmount(
  amount: number | null,
): string {
  if (amount === null) {
    return "Non renseigné";
  }

  return `${new Intl.NumberFormat(
    "fr-FR",
  ).format(amount)} FCFA`;
}

function formatDate(
  value: string | null,
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("fr-FR", {
    timeZone: "Africa/Bamako",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// =====================================================
// CARTE STATISTIQUE
// =====================================================

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
  background: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">

      <div className="flex items-center gap-3">

        <div
          className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl ${color} ${background}
          `}
        >
          <Icon size={21} strokeWidth={1.8} />
        </div>

        <div className="min-w-0">

          <p className="text-xs text-slate-500">
            {label}
          </p>

          <p className="mt-1 break-words text-xl font-bold text-[#082354]">
            {value}
          </p>

        </div>

      </div>

    </div>
  );
}

// =====================================================
// BADGE
// =====================================================

function StatusBadge({
  status,
}: {
  status: CancellationStatus;
}) {
  return (
    <span
      className={`
        inline-flex shrink-0 rounded-full
        px-2.5 py-1 text-[11px] font-semibold
        ${STATUS_STYLES[status]}
      `}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

// =====================================================
// CARTE D'ANNULATION
// =====================================================

function CancellationCard({
  item,
  onReview,
}: {
  item: CancellationRequest;

  onReview: (
    item: CancellationRequest,
    approved: boolean,
  ) => void;
}) {
  const pending =
    item.cancellationStatus === "PENDING";

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">

      {/* EN-TÊTE */}

      <div className="flex items-start justify-between gap-3">

        <div className="min-w-0">

          <h2 className="break-words text-base font-bold text-[#082354]">
            {item.title}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">

            <BriefcaseBusiness size={14} />

            <span>
              {item.type === "MISSION"
                ? "Mission publique"
                : "Demande directe"}
            </span>

            <span>·</span>

            <span>
              {item.city || "Ville non renseignée"}
            </span>

          </div>

        </div>

        <StatusBadge
          status={item.cancellationStatus}
        />

      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">

        <CalendarDays size={14} />

        {formatDate(
          item.cancellationRequestedAt,
        )}

      </div>

      {/* CLIENT ET PRESTATAIRE */}

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">

        <div className="min-w-0 rounded-xl bg-slate-50 p-3">

          <div className="flex items-center gap-2 text-xs text-slate-500">

            <UserRound size={14} />

            Client

          </div>

          <p className="mt-2 break-words text-sm font-semibold text-[#082354]">

            {item.client?.fullName || "—"}

          </p>

          <p className="mt-1 text-xs text-slate-500">

            {item.client?.phone || "—"}

          </p>

        </div>

        <div className="min-w-0 rounded-xl bg-slate-50 p-3">

          <div className="flex items-center gap-2 text-xs text-slate-500">

            <BriefcaseBusiness size={14} />

            Prestataire

          </div>

          <p className="mt-2 break-words text-sm font-semibold text-[#082354]">

            {item.provider?.fullName || "—"}

          </p>

          <p className="mt-1 text-xs text-slate-500">

            {item.provider?.jobTitle || "—"}

          </p>

          {item.provider && (

            <Link
              href={`/finances/portefeuilles/${encodeURIComponent(
                item.provider.id,
              )}`}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#005BC4]"
            >
              Voir le portefeuille

              <ChevronRight size={13} />
            </Link>

          )}

        </div>

      </div>

      {/* INFORMATIONS FINANCIÈRES */}

      <div className="mt-4 grid grid-cols-2 gap-3">

        <div className="rounded-xl border border-slate-100 p-3">

          <p className="text-xs text-slate-500">
            Montant prestation
          </p>

          <p className="mt-2 text-sm font-bold text-[#082354]">

            {formatAmount(item.serviceAmount)}

          </p>

        </div>

        <div className="rounded-xl bg-blue-50 p-3">

          <p className="text-xs text-blue-600">
            Commission réservée
          </p>

          <p className="mt-2 text-sm font-bold text-[#005BC4]">

            {formatAmount(
              item.reservedCommission,
            )}

          </p>

        </div>

      </div>

      {item.usesFreeTrial && (

        <div className="mt-3 flex items-center gap-2 rounded-xl bg-violet-50 p-3 text-xs font-medium text-violet-700">

          <Gift size={17} />

          Prestation bénéficiant de l&apos;essai gratuit.

        </div>

      )}

      {/* MOTIF */}

      <div className="mt-4">

        <p className="text-xs font-semibold text-slate-600">
          Motif d&apos;annulation
        </p>

        <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">

          {item.cancellationReason ||
            "Aucun motif renseigné."}

        </p>

      </div>

      {/* DÉCISION ADMINISTRATIVE */}

      {!pending && (

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 p-3">

          <p className="text-xs font-semibold text-[#082354]">
            Décision administrative
          </p>

          <p className="text-xs text-slate-500">

            Traité par :{" "}

            {item.reviewedBy?.fullName ||
              "Administrateur non renseigné"}

          </p>

          <p className="text-xs text-slate-500">

            {formatDate(
              item.cancellationReviewedAt,
            )}

          </p>

          <p className="whitespace-pre-wrap break-words text-sm text-slate-600">

            {item.cancellationReviewNote || "—"}

          </p>

        </div>

      )}

      {/* ACTIONS */}

      {pending && (

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">

          <button
            type="button"
            onClick={() =>
              onReview(item, false)
            }
            className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-3 text-xs font-semibold text-red-600 hover:bg-red-50"
          >

            <XCircle size={17} />

            Refuser

          </button>

          <button
            type="button"
            onClick={() =>
              onReview(item, true)
            }
            className="flex items-center justify-center gap-2 rounded-xl bg-[#005BC4] px-3 py-3 text-xs font-semibold text-white hover:bg-blue-700"
          >

            <CheckCircle2 size={17} />

            Approuver

          </button>

        </div>

      )}

    </article>
  );
}

// =====================================================
// BOÎTE DE DIALOGUE
// =====================================================

function ReviewDialog({
  item,
  approved,
  onClose,
  onSuccess,
}: {
  item: CancellationRequest;

  approved: boolean;

  onClose: () => void;

  onSuccess: (message: string) => void;
}) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const submittingRef = useRef(false);

  const [note, setNote] = useState("");

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  async function submit() {
    const cleanNote = note.trim();

    if (
      cleanNote.length < 5 ||
      cleanNote.length > 1000 ||
      submittingRef.current
    ) {
      return;
    }

    submittingRef.current = true;

    setSaving(true);
    setError("");

    try {
      await reviewCancellation(
        item.id,
        item.type,
        approved,
        cleanNote,
      );

      onSuccess(
        approved
          ? "Annulation approuvée avec succès."
          : "Demande d'annulation refusée.",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de traiter la demande.",
      );
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="review-dialog-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!saving) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh] w-[calc(100%-2rem)]
        max-w-[480px] overflow-y-auto
        rounded-2xl border border-slate-200
        bg-white p-0 shadow-2xl
        backdrop:bg-slate-950/50
      "
    >

      <div className="p-5 sm:p-6">

        <div className="flex items-start gap-3">

          <div
            className={`
              flex h-12 w-12 shrink-0
              items-center justify-center rounded-xl
              ${
                approved
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-red-50 text-red-600"
              }
            `}
          >

            {approved
              ? <CheckCircle2 size={25} />
              : <XCircle size={25} />}

          </div>

          <div className="min-w-0 flex-1">

            <h2
              id="review-dialog-title"
              className="text-lg font-bold text-[#082354]"
            >

              {approved
                ? "Approuver l'annulation"
                : "Refuser l'annulation"}

            </h2>

            <p className="mt-1 break-words text-xs text-slate-500">

              {item.title}

            </p>

          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >

            <X size={20} />

          </button>

        </div>

        {/* CONSÉQUENCES */}

        <div
          className={`
            mt-5 space-y-2 rounded-xl p-4
            text-xs leading-relaxed
            ${
              approved
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }
          `}
        >

          {approved ? (

            <>

              <p>
                La prestation sera annulée.
              </p>

              <p>
                Le prestataire pourra accepter
                une nouvelle prestation.
              </p>

              <p>
                Commission à libérer :{" "}

                <strong>
                  {formatAmount(
                    item.reservedCommission,
                  )}
                </strong>

              </p>

              <p>
                Le solde total du portefeuille
                restera inchangé.
              </p>

              {item.usesFreeTrial && (

                <p>
                  L&apos;essai gratuit sera conservé.
                </p>

              )}

            </>

          ) : (

            <>

              <p>
                La prestation restera en cours.
              </p>

              <p>
                La commission restera réservée.
              </p>

              <p>
                Le prestataire devra terminer
                la prestation avant d&apos;en
                accepter une autre.
              </p>

            </>

          )}

        </div>

        {/* MOTIF ADMINISTRATIF */}

        <div className="mt-5">

          <label
            htmlFor="review-note"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Motif de votre décision *
          </label>

          <textarea
            id="review-note"
            value={note}
            disabled={saving}
            maxLength={1000}
            rows={4}
            onChange={(event) => {
              setNote(event.target.value);
              setError("");
            }}
            placeholder="Expliquez votre décision..."
            className="w-full resize-y rounded-xl border border-slate-200 p-3 text-sm text-slate-700 outline-none focus:border-blue-400"
          />

          <div className="mt-1 flex justify-between text-[11px] text-slate-400">

            <span>5 caractères minimum</span>

            <span>{note.length}/1000</span>

          </div>

        </div>

        {error && (

          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-600"
          >

            {error}

          </div>

        )}

        {/* BOUTONS */}

        <div className="mt-5 grid grid-cols-2 gap-3">

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Retour
          </button>

          <button
            type="button"
            disabled={
              saving ||
              note.trim().length < 5
            }
            onClick={() => void submit()}
            className={`
              flex items-center justify-center
              gap-2 rounded-xl px-3 py-3
              text-sm font-semibold text-white
              disabled:opacity-40
              ${
                approved
                  ? "bg-[#005BC4] hover:bg-blue-700"
                  : "bg-red-600 hover:bg-red-700"
              }
            `}
          >

            {saving && (

              <LoaderCircle
                size={17}
                className="animate-spin"
              />

            )}

            {saving
              ? "Traitement..."
              : "Confirmer"}

          </button>

        </div>

      </div>

    </dialog>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function CancellationsPage() {
  const [result, setResult] =
    useState<CancellationsResponse | null>(
      null,
    );

  const [status, setStatus] =
    useState<CancellationStatus | "ALL">(
      "PENDING",
    );

  const [type, setType] =
    useState<CancellationType | "ALL">(
      "ALL",
    );

  const [search, setSearch] =
    useState("");

  const [page, setPage] = useState(1);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [decision, setDecision] =
    useState<{
      item: CancellationRequest;
      approved: boolean;
    } | null>(null);

  // ===================================================
  // CHARGEMENT
  // ===================================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response =
          await getCancellations(
            controller.signal,
          );

        if (!controller.signal.aborted) {
          setResult(response);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult(null);

          setError(
            error instanceof Error
              ? error.message
              : "Impossible de charger les demandes.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      controller.abort();
    };
  }, [refreshKey]);

  // ===================================================
  // FILTRAGE
  // ===================================================

  const query = normalize(search);

  const filtered = (
    result?.data ?? []
  ).filter((item) => {
    if (
      status !== "ALL" &&
      item.cancellationStatus !== status
    ) {
      return false;
    }

    if (
      type !== "ALL" &&
      item.type !== type
    ) {
      return false;
    }

    const searchable = normalize(
      [
        item.title,
        item.client?.fullName,
        item.client?.phone,
        item.provider?.fullName,
        item.provider?.phone,
        item.cancellationReason,
        item.city,
        item.id,
      ]
        .filter(Boolean)
        .join(" "),
    );

    return searchable.includes(query);
  });

  const totalPages = Math.max(
    1,
    Math.ceil(
      filtered.length / PAGE_SIZE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const items = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const summary = result?.summary;

  // ===================================================
  // ACTUALISATION APRÈS DÉCISION
  // ===================================================

  function handleSuccess(message: string) {
    setDecision(null);
    setSuccess(message);
    setPage(1);

    setRefreshKey(
      (previous) => previous + 1,
    );
  }

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* EN-TÊTE */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div>

          <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-400">

            <Link
              href="/finances"
              className="hover:text-[#005BC4]"
            >
              Finances
            </Link>

            <ChevronRight size={13} />

            <span className="font-medium text-[#005BC4]">
              Annulations
            </span>

          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#082354] sm:text-[28px]">
            Demandes d&apos;annulation
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Consultez et traitez les demandes
            d&apos;annulation des prestations.
          </p>

        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() =>
            setRefreshKey(
              (previous) => previous + 1,
            )
          }
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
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

      {/* MESSAGE DE SUCCÈS */}

      {success && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4"
        >

          <CheckCircle2
            size={20}
            className="shrink-0 text-emerald-600"
          />

          <p className="flex-1 text-sm text-emerald-700">

            {success}

          </p>

          <button
            type="button"
            aria-label="Fermer le message"
            onClick={() => setSuccess("")}
            className="text-emerald-600"
          >

            <X size={17} />

          </button>

        </div>

      )}

      {/* STATISTIQUES */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="En attente"
          value={loading ? "—" : summary?.pending ?? "—"}
          icon={Clock}
          color="text-amber-600"
          background="bg-amber-50"
        />

        <StatCard
          label="Approuvées"
          value={loading ? "—" : summary?.approved ?? "—"}
          icon={CheckCircle2}
          color="text-emerald-600"
          background="bg-emerald-50"
        />

        <StatCard
          label="Refusées"
          value={loading ? "—" : summary?.rejected ?? "—"}
          icon={XCircle}
          color="text-red-600"
          background="bg-red-50"
        />

        <StatCard
          label="Commissions en attente de décision"
          value={
            loading || !summary
              ? "—"
              : formatAmount(
                  summary.totalReservedCommission,
                )
          }
          icon={Wallet}
          color="text-blue-600"
          background="bg-blue-50"
        />

      </div>

      {/* FILTRES */}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">

        <div className="flex flex-wrap gap-2">

          {(
            [
              {
                value: "PENDING",
                label: "En attente",
              },
              {
                value: "APPROVED",
                label: "Approuvées",
              },
              {
                value: "REJECTED",
                label: "Refusées",
              },
              {
                value: "ALL",
                label: "Toutes",
              },
            ] as const
          ).map((filter) => (

            <button
              key={filter.value}
              type="button"
              aria-pressed={
                status === filter.value
              }
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
              className={`
                rounded-xl px-4 py-2.5
                text-xs font-semibold
                ${
                  status === filter.value
                    ? "bg-[#005BC4] text-white"
                    : "bg-slate-50 text-slate-500 hover:bg-slate-100"
                }
              `}
            >

              {filter.label}

            </button>

          ))}

        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_240px]">

          <div className="relative min-w-0">

            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              aria-label="Rechercher une demande"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Client, prestataire, prestation..."
              className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400"
            />

          </div>

          <select
            aria-label="Type de prestation"
            value={type}
            onChange={(event) => {
              setType(
                event.target.value as
                  CancellationType | "ALL",
              );

              setPage(1);
            }}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-600 outline-none focus:border-blue-400"
          >

            <option value="ALL">
              Toutes les prestations
            </option>

            <option value="MISSION">
              Missions publiques
            </option>

            <option value="CONTACT_REQUEST">
              Demandes directes
            </option>

          </select>

        </div>

      </section>

      {/* CHARGEMENT */}

      {loading && (

        <div
          role="status"
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white"
        >

          <LoaderCircle
            size={30}
            className="animate-spin text-[#005BC4]"
          />

          <p className="text-sm text-slate-500">
            Chargement des demandes...
          </p>

        </div>

      )}

      {/* ERREUR */}

      {!loading && error && (

        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-red-100 bg-red-50 p-4"
        >

          <AlertCircle
            size={21}
            className="text-red-600"
          />

          <p className="flex-1 text-sm text-red-600">

            {error}

          </p>

          <button
            type="button"
            onClick={() =>
              setRefreshKey(
                (previous) => previous + 1,
              )
            }
            className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-red-600"
          >
            Réessayer
          </button>

        </div>

      )}

      {/* AUCUN RÉSULTAT */}

      {!loading &&
        !error &&
        items.length === 0 && (

          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-4 py-16 text-center">

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">

              <FileText
                size={28}
                strokeWidth={1.5}
              />

            </div>

            <h2 className="mt-4 text-base font-bold text-[#082354]">
              Aucune demande trouvée
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Aucune demande ne correspond
              aux filtres sélectionnés.
            </p>

          </div>

        )}

      {/* LISTE DES DEMANDES */}

      {!loading &&
        !error &&
        items.length > 0 && (

          <>

            <p className="text-xs text-slate-500">

              {filtered.length} demande(s)

            </p>

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">

              {items.map((item) => (

                <CancellationCard
                  key={`${item.type}-${item.id}`}
                  item={item}
                  onReview={(
                    item,
                    approved,
                  ) =>
                    setDecision({
                      item,
                      approved,
                    })
                  }
                />

              ))}

            </div>

            {/* PAGINATION */}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">

              <p className="text-xs text-slate-500">

                {(currentPage - 1) * PAGE_SIZE + 1}

                {" à "}

                {Math.min(
                  currentPage * PAGE_SIZE,
                  filtered.length,
                )}

                {" sur "}

                {filtered.length}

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

                  <ChevronLeft size={17} />

                </button>

                <span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-[#005BC4]">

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
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                >

                  <ChevronRight size={17} />

                </button>

              </div>

            </div>

          </>

        )}

      {/* DIALOGUE DE DÉCISION */}

      {decision && (

        <ReviewDialog
          item={decision.item}
          approved={decision.approved}
          onClose={() => setDecision(null)}
          onSuccess={handleSuccess}
        />

      )}

    </div>
  );
}