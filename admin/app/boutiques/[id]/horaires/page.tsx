
"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import Link from "next/link";
import { useParams } from "next/navigation";

import {
  ArrowLeft,
  Clock,
  CalendarDays,
  CalendarCheck,
  CalendarX,
  Store,
  Save,
  RefreshCw,
  RotateCcw,
  Copy,
  Moon,
  Globe,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  Info,
} from "lucide-react";

import {
  getAdminShopById,
  type Shop,
} from "../../../../services/shops.service";

import {
  getManagedShopOpeningHours,
  setShopOpeningHours,
  deleteShopOpeningHours,
  createDefaultOpeningHours,
  createEverydayOpeningHours,
  createClosedOpeningHours,
  openingHoursToForm,
  normalizeOpeningHours,
  validateOpeningHours,
  validateOpeningHour,
  getOpeningHoursStatistics,
  getOpeningDuration,
  formatDuration,
  closesNextDay,
  copyOpeningHours,
  getDayLabel,
  getCurrentDayOfWeek,
  getCurrentShopTime,
  getOpeningStatusLabel,
  getOpeningStatusStyle,
  getOpeningStatusMessage,
  areOpeningHoursEqual,
  DAYS_OF_WEEK,
  type OpeningHourPayload,
  type ShopOpeningHoursResponse,
} from "../../../../services/shop-opening-hours.service";

// =====================================================
// CONSTANTES
// =====================================================

const BUTTON_CLASS =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-50";

// =====================================================
// TYPES
// =====================================================

type DialogType =
  | "save"
  | "delete"
  | "reset"
  | "copy"
  | null;

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function ShopOpeningHoursPage() {
  const params = useParams<{ id: string }>();

  const shopId = params.id;

  const [shop, setShop] =
    useState<Shop | null>(null);

  const [data, setData] =
    useState<ShopOpeningHoursResponse | null>(
      null
    );

  const [hours, setHours] =
    useState<OpeningHourPayload[]>(
      createClosedOpeningHours
    );

  const [originalHours, setOriginalHours] =
    useState<OpeningHourPayload[]>(
      createClosedOpeningHours
    );

  const [loading, setLoading] =
    useState(true);

  const [processing, setProcessing] =
    useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] =
    useState("");

  const [dialogError, setDialogError] =
    useState("");

  const [dialog, setDialog] =
    useState<DialogType>(null);

  const [now, setNow] =
    useState(() => new Date());

  const [copySource, setCopySource] =
    useState(1);

  const [copyTargets, setCopyTargets] =
    useState<number[]>([2, 3, 4, 5]);

  // ===================================================
  // CHARGEMENT DES DONNÉES
  // ===================================================

  const loadData = useCallback(async () => {
    if (!shopId) return;

    setLoading(true);
    setError("");

    try {
      const [shopData, hoursData] =
        await Promise.all([
          getAdminShopById(shopId),

          getManagedShopOpeningHours(
            shopId
          ),
        ]);

      const formattedHours =
        openingHoursToForm(
          hoursData.hours
        );

      setShop(shopData);

      setData(hoursData);

      setHours(formattedHours);

      setOriginalHours(
        formattedHours.map((hour) => ({
          ...hour,
        }))
      );

      setNow(new Date());

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les horaires."
      );
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ===================================================
  // ACTUALISATION DE L'HEURE LOCALE
  // ===================================================

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Actualiser uniquement le statut enregistré,
  // sans écraser les modifications du formulaire.

  useEffect(() => {
    if (!shopId || loading || processing) {
      return;
    }

    let cancelled = false;

    const timer = setInterval(async () => {
      try {
        const response =
          await getManagedShopOpeningHours(
            shopId
          );

        if (!cancelled) {
          setData(response);
        }
      } catch {
        // Conserver le dernier statut connu
        // en cas d'erreur temporaire.
      }
    }, 30000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [shopId, loading, processing]);

  // ===================================================
  // MESSAGE DE SUCCÈS
  // ===================================================

  useEffect(() => {
    if (!success) return;

    const timer = setTimeout(() => {
      setSuccess("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [success]);

  // ===================================================
  // MODIFICATIONS NON ENREGISTRÉES
  // ===================================================

  const hasChanges =
    !areOpeningHoursEqual(
      hours,
      originalHours
    );

  useEffect(() => {
    if (!hasChanges) return;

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
  }, [hasChanges]);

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

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [dialog, processing]);

  function openDialog(
    type: DialogType
  ) {
    setDialogError("");
    setDialog(type);
  }

  function closeDialog() {
    if (processing) return;

    setDialog(null);
    setDialogError("");
  }

  // ===================================================
  // MODIFIER UN JOUR
  // ===================================================

  function updateHour(
    dayOfWeek: number,
    values: Partial<
      Omit<OpeningHourPayload, "dayOfWeek">
    >
  ) {
    setHours((previous) =>
      previous.map((hour) =>
        hour.dayOfWeek === dayOfWeek
          ? {
              ...hour,
              ...values,
            }
          : hour
      )
    );
  }

  // ===================================================
  // OUVRIR OU FERMER UN JOUR
  // ===================================================

  function toggleDay(
    dayOfWeek: number
  ) {
    setHours((previous) =>
      previous.map((hour) => {
        if (
          hour.dayOfWeek !== dayOfWeek
        ) {
          return hour;
        }

        if (hour.isClosed) {
          return {
            ...hour,

            isClosed: false,

            opensAt:
              hour.opensAt || "08:00",

            closesAt:
              hour.closesAt || "18:00",
          };
        }

        return {
          ...hour,

          isClosed: true,

          opensAt: null,

          closesAt: null,
        };
      })
    );
  }

  // ===================================================
  // MODÈLES D'HORAIRES
  // ===================================================

  function applyStandardHours() {
    setHours(
      createDefaultOpeningHours()
    );
  }

  function applyEverydayHours() {
    setHours(
      createEverydayOpeningHours(
        "08:00",
        "18:00"
      )
    );
  }

  function closeEveryday() {
    setHours(
      createClosedOpeningHours()
    );
  }

  // ===================================================
  // DUPLICATION DES HORAIRES
  // ===================================================

  function openCopyDialog(
    sourceDay = 1
  ) {
    setCopySource(sourceDay);

    setCopyTargets(
      [1, 2, 3, 4, 5].filter(
        (day) => day !== sourceDay
      )
    );

    openDialog("copy");
  }

  function toggleCopyTarget(
    dayOfWeek: number
  ) {
    if (dayOfWeek === copySource) {
      return;
    }

    setCopyTargets((previous) =>
      previous.includes(dayOfWeek)
        ? previous.filter(
            (day) => day !== dayOfWeek
          )
        : [...previous, dayOfWeek]
    );
  }

  function handleCopyHours() {
    if (copyTargets.length === 0) {
      setDialogError(
        "Sélectionnez au moins un jour."
      );

      return;
    }

    try {
      const source = hours.find(
        (hour) =>
          hour.dayOfWeek === copySource
      );

      if (!source) {
        throw new Error(
          "Jour source introuvable."
        );
      }

      const validation =
        validateOpeningHour(source);

      if (validation) {
        throw new Error(validation);
      }

      const copiedHours =
        copyOpeningHours(
          hours,
          copySource,
          copyTargets
        );

      setHours(copiedHours);

      setDialog(null);

      setSuccess(
        "Horaires copiés. Enregistrez les modifications pour les appliquer."
      );

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible de copier les horaires."
      );
    }
  }

  // ===================================================
  // VALIDATION
  // ===================================================

  const validationError =
    validateOpeningHours(hours);

  function prepareSave() {
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");

    openDialog("save");
  }

  // ===================================================
  // ENREGISTREMENT
  // ===================================================

  async function handleSave() {
    if (processing) return;

    const validation =
      validateOpeningHours(hours);

    if (validation) {
      setDialogError(validation);
      return;
    }

    setProcessing(true);
    setDialogError("");
    setSuccess("");
    setError("");

    try {
      const response =
        await setShopOpeningHours(
          shopId,
          {
            hours:
              normalizeOpeningHours(
                hours
              ),
          }
        );

      const savedHours =
        openingHoursToForm(
          response.hours
        );

      setData(response);

      setHours(savedHours);

      setOriginalHours(
        savedHours.map((hour) => ({
          ...hour,
        }))
      );

      setDialog(null);

      setSuccess(
        response.message ||
        "Horaires enregistrés avec succès."
      );

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer les horaires."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // SUPPRESSION DES HORAIRES
  // ===================================================

  async function handleDelete() {
    if (processing) return;

    setProcessing(true);
    setDialogError("");
    setSuccess("");

    try {
      const response =
        await deleteShopOpeningHours(
          shopId
        );

      setDialog(null);

      setSuccess(
        response.message ||
        "Horaires réinitialisés avec succès."
      );

      await loadData();

    } catch (err) {
      setDialogError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer les horaires."
      );
    } finally {
      setProcessing(false);
    }
  }

  // ===================================================
  // ANNULER LES MODIFICATIONS
  // ===================================================

  function handleReset() {
    setHours(
      originalHours.map((hour) => ({
        ...hour,
      }))
    );

    setDialog(null);

    setError("");

    setSuccess(
      "Modifications annulées."
    );
  }

  // ===================================================
  // CONFIRMATION DES ACTIONS
  // ===================================================

  async function handleConfirm() {
    switch (dialog) {
      case "save":
        await handleSave();
        break;

      case "delete":
        await handleDelete();
        break;

      case "reset":
        handleReset();
        break;

      case "copy":
        handleCopyHours();
        break;
    }
  }

  // ===================================================
  // STATISTIQUES
  // ===================================================

  const statistics =
    getOpeningHoursStatistics(hours);

  const currentDay =
    getCurrentDayOfWeek(now);

  const currentTime =
    getCurrentShopTime(now);

  const openingStatus =
    data?.openingStatus;

  const configuredDays =
    data?.hours.filter(
      (hour) =>
        hour.isConfigured !== false &&
        hour.isClosed != null
    ).length ?? 0;

  const shopIsPublic =
    shop?.verificationStatus ===
      "APPROVED" &&
    shop.isActive &&
    shop.category?.isActive === true;

  const sourceHour = hours.find(
    (hour) =>
      hour.dayOfWeek === copySource
  );

  const canEdit =
    !loading &&
    !processing &&
    !!shop &&
    !!data;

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
            Horaires d'ouverture
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Configurez les jours et heures
            d'ouverture de la boutique.
          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <button
            type="button"
            disabled={
              loading ||
              processing ||
              hasChanges
            }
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
              !canEdit ||
              !!validationError ||
              (!hasChanges && data?.isConfigured)
            }
            onClick={prepareSave}
            className={`${BUTTON_CLASS} bg-[#005BC4] text-white hover:bg-blue-700`}
          >
            <Save size={17} />
            Enregistrer
          </button>

        </div>

      </div>

      {/* BOUTIQUE */}

      {shop && (

        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">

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

        </section>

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

      {/* ERREUR */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          <div className="flex-1">

            <p>{error}</p>

            {!data && (

              <button
                type="button"
                onClick={() =>
                  void loadData()
                }
                className="mt-2 font-semibold underline"
              >
                Réessayer
              </button>

            )}

          </div>

          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setError("")}
          >
            <X size={17} />
          </button>

        </div>

      )}

      {loading ? (

        <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white">

          <Loader2
            size={32}
            className="animate-spin text-[#005BC4]"
          />

          <p className="text-sm text-slate-500">
            Chargement des horaires...
          </p>

        </div>

      ) : shop && data ? (

        <>

          {/* STATUT ACTUEL */}

          <section className="rounded-xl border border-slate-200 bg-white p-5">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div className="flex items-center gap-4">

                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#005BC4]">

                  <Clock size={28} />

                </div>

                <div>

                  <p className="text-xs text-slate-500">
                    Statut actuel enregistré
                  </p>

                  <div className="mt-2">

                    <span
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${getOpeningStatusStyle(
                        openingStatus
                      )}`}
                    >

                      <span className="h-2 w-2 rounded-full bg-current" />

                      {getOpeningStatusLabel(
                        openingStatus
                      )}

                    </span>

                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {getOpeningStatusMessage(
                      openingStatus
                    )}
                  </p>

                </div>

              </div>

              <div className="rounded-xl bg-slate-50 px-5 py-3 text-center">

                <p className="text-xs text-slate-500">
                  {getDayLabel(currentDay)}
                </p>

                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                  {currentTime}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Heure du Mali
                </p>

              </div>

            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">

              <p className="flex items-center gap-2 text-xs text-slate-500">

                <Globe size={15} />

                Africa/Bamako (UTC+0)

              </p>

              <p className="text-xs text-slate-400">
                Statut actualisé toutes les 30 secondes
              </p>

            </div>

          </section>

          {/* AVERTISSEMENT CONFIGURATION */}

          {!data.isConfigured && (

            <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-700">

              <Info
                size={20}
                className="shrink-0"
              />

              <div>

                <p className="font-semibold">
                  Horaires incomplets ou non configurés
                </p>

                <p className="mt-1 text-xs leading-relaxed">
                  {configuredDays} jour(s) sur 7
                  sont renseignés dans la base
                  de données. Les jours manquants
                  sont présentés comme fermés
                  dans le formulaire. Vérifiez-les
                  avant l'enregistrement.
                </p>

              </div>

            </div>

          )}

          {!shopIsPublic && (

            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

              <AlertTriangle
                size={20}
                className="shrink-0"
              />

              <p>
                Les horaires pourront être
                consultés par le public lorsque
                la boutique sera validée, active
                et rattachée à une catégorie active.
              </p>

            </div>

          )}

          {/* STATISTIQUES */}

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">

            {[
              {
                label: "Jours ouverts",
                value: `${statistics.openDays}/7`,
                icon: CalendarCheck,
                style:
                  "bg-emerald-50 text-emerald-600",
              },
              {
                label: "Jours fermés",
                value: statistics.closedDays,
                icon: CalendarX,
                style:
                  "bg-red-50 text-red-600",
              },
              {
                label: "Durée hebdomadaire",
                value:
                  statistics.formattedDuration,
                icon: Clock,
                style:
                  "bg-blue-50 text-blue-600",
              },
              {
                label: "Horaires de nuit",
                value: statistics.nightDays,
                icon: Moon,
                style:
                  "bg-indigo-50 text-indigo-600",
              },
            ].map((item) => {

              const Icon = item.icon;

              return (

                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >

                  <div className="flex items-center justify-between gap-2">

                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.style}`}
                    >
                      <Icon size={21} />
                    </div>

                    <span className="text-lg font-bold text-slate-900 sm:text-xl">
                      {item.value}
                    </span>

                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {item.label}
                  </p>

                </div>

              );

            })}

          </div>

          {/* CONFIGURATION HEBDOMADAIRE */}

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

            <div className="border-b border-slate-100 p-5">

              <div className="flex items-center gap-3">

                <CalendarDays
                  size={22}
                  className="text-[#005BC4]"
                />

                <div>

                  <h2 className="font-bold text-slate-900">
                    Configuration hebdomadaire
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Définissez les horaires pour
                    chaque jour de la semaine.
                  </p>

                </div>

              </div>

              {/* MODÈLES RAPIDES */}

              <div className="mt-4 flex flex-wrap gap-2">

                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={applyStandardHours}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
                >
                  Horaires standards
                </button>

                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={applyEverydayHours}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
                >
                  Ouvert 7j/7
                </button>

                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={closeEveryday}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  Tout fermer
                </button>

                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    openCopyDialog()
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-600"
                >
                  <Copy size={14} />
                  Copier les horaires
                </button>

              </div>

            </div>

            {/* TITRES DES COLONNES */}

            <div className="hidden grid-cols-[1.2fr_1fr_1fr_1fr_0.8fr_40px] items-center gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-500 lg:grid">

              <span>Jour</span>

              <span>Statut</span>

              <span>Ouverture</span>

              <span>Fermeture</span>

              <span>Durée</span>

              <span />

            </div>

            {/* LISTE DES JOURS */}

            <div className="divide-y divide-slate-100">

              {hours.map((hour) => {

                const isToday =
                  hour.dayOfWeek ===
                  currentDay;

                const night =
                  !hour.isClosed &&
                  closesNextDay(
                    hour.opensAt,
                    hour.closesAt
                  );

                const dayError =
                  validateOpeningHour(
                    hour
                  );

                const originalDay =
                  data.hours.find(
                    (item) =>
                      item.dayOfWeek ===
                      hour.dayOfWeek
                  );

                const wasConfigured =
                  !!originalDay &&
                  originalDay.isConfigured !== false &&
                  originalDay.isClosed != null;

                return (

                  <div
                    key={hour.dayOfWeek}
                    className={`p-4 md:px-5 ${
                      isToday
                        ? "bg-blue-50/30"
                        : ""
                    }`}
                  >

                    <div className="grid grid-cols-2 items-center gap-3 lg:grid-cols-[1.2fr_1fr_1fr_1fr_0.8fr_40px] lg:gap-4">

                      {/* JOUR */}

                      <div className="min-w-0">

                        <p className="text-sm font-semibold text-slate-800">
                          {getDayLabel(
                            hour.dayOfWeek
                          )}
                        </p>

                        {isToday && (

                          <span className="mt-1 inline-block rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                            Aujourd'hui
                          </span>

                        )}

                        {!wasConfigured && (

                          <p className="mt-1 text-[10px] text-slate-400">
                            Non enregistré
                          </p>

                        )}

                      </div>

                      {/* SWITCH */}

                      <button
                        type="button"
                        role="switch"
                        aria-label={`Ouverture du ${getDayLabel(
                          hour.dayOfWeek
                        )}`}
                        aria-checked={
                          !hour.isClosed
                        }
                        disabled={!canEdit}
                        onClick={() =>
                          toggleDay(
                            hour.dayOfWeek
                          )
                        }
                        className="flex items-center gap-2"
                      >

                        <div
                          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                            hour.isClosed
                              ? "bg-slate-300"
                              : "bg-emerald-500"
                          }`}
                        >

                          <span
                            className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                              hour.isClosed
                                ? "left-1"
                                : "left-6"
                            }`}
                          />

                        </div>

                        <span
                          className={`text-xs font-medium ${
                            hour.isClosed
                              ? "text-slate-500"
                              : "text-emerald-600"
                          }`}
                        >
                          {hour.isClosed
                            ? "Fermé"
                            : "Ouvert"}
                        </span>

                      </button>

                      {/* HEURE D'OUVERTURE */}

                      <div>

                        <label className="mb-1 block text-xs text-slate-500 lg:hidden">
                          Ouverture
                        </label>

                        <input
                          type="time"
                          aria-label={`Heure d'ouverture du ${getDayLabel(
                            hour.dayOfWeek
                          )}`}
                          disabled={
                            hour.isClosed ||
                            !canEdit
                          }
                          value={
                            hour.opensAt || ""
                          }
                          onChange={(e) =>
                            updateHour(
                              hour.dayOfWeek,
                              {
                                opensAt:
                                  e.target.value ||
                                  null,
                              }
                            )
                          }
                          className={`${INPUT_CLASS} disabled:bg-slate-50 disabled:text-slate-300`}
                        />

                      </div>

                      {/* HEURE DE FERMETURE */}

                      <div>

                        <label className="mb-1 block text-xs text-slate-500 lg:hidden">
                          Fermeture
                        </label>

                        <input
                          type="time"
                          aria-label={`Heure de fermeture du ${getDayLabel(
                            hour.dayOfWeek
                          )}`}
                          disabled={
                            hour.isClosed ||
                            !canEdit
                          }
                          value={
                            hour.closesAt || ""
                          }
                          onChange={(e) =>
                            updateHour(
                              hour.dayOfWeek,
                              {
                                closesAt:
                                  e.target.value ||
                                  null,
                              }
                            )
                          }
                          className={`${INPUT_CLASS} disabled:bg-slate-50 disabled:text-slate-300`}
                        />

                      </div>

                      {/* DURÉE */}

                      <div>

                        {hour.isClosed ? (

                          <span className="text-xs text-slate-400">
                            —
                          </span>

                        ) : (

                          <span className="text-sm font-medium text-slate-700">
                            {formatDuration(
                              getOpeningDuration(
                                hour
                              )
                            )}
                          </span>

                        )}

                      </div>

                      {/* COPIER */}

                      <div className="flex justify-end">

                        <button
                          type="button"
                          disabled={!canEdit}
                          title="Copier les horaires de ce jour"
                          aria-label={`Copier les horaires du ${getDayLabel(
                            hour.dayOfWeek
                          )}`}
                          onClick={() =>
                            openCopyDialog(
                              hour.dayOfWeek
                            )
                          }
                          className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        >
                          <Copy size={17} />
                        </button>

                      </div>

                    </div>

                    {/* HORAIRE DE NUIT */}

                    {night && (

                      <div className="mt-3 flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-600">

                        <Moon size={15} />

                        Fermeture le lendemain
                        à {hour.closesAt}

                      </div>

                    )}

                    {/* ERREUR DU JOUR */}

                    {dayError && (

                      <p className="mt-2 flex items-center gap-2 text-xs text-red-600">

                        <AlertTriangle size={14} />

                        {dayError}

                      </p>

                    )}

                  </div>

                );

              })}

            </div>

            {/* VALIDATION GLOBALE */}

            {validationError && (

              <div className="mx-4 mb-4 flex items-start gap-2 rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-600">

                <AlertTriangle
                  size={17}
                  className="shrink-0"
                />

                {validationError}

              </div>

            )}

            {/* PIED DE PAGE */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 p-4">

              <div>

                {hasChanges ? (

                  <p className="flex items-center gap-2 text-xs font-medium text-amber-600">

                    <span className="h-2 w-2 rounded-full bg-amber-500" />

                    Modifications non enregistrées

                  </p>

                ) : data.isConfigured ? (

                  <p className="flex items-center gap-2 text-xs text-emerald-600">

                    <CheckCircle2 size={15} />

                    Horaires enregistrés

                  </p>

                ) : (

                  <p className="text-xs text-slate-500">
                    Configuration à compléter
                  </p>

                )}

              </div>

              <div className="flex flex-wrap gap-2">

                <button
                  type="button"
                  disabled={
                    !hasChanges ||
                    !canEdit
                  }
                  onClick={() =>
                    openDialog("reset")
                  }
                  className={`${BUTTON_CLASS} border border-slate-200 bg-white text-slate-600`}
                >
                  <RotateCcw size={16} />
                  Annuler
                </button>

                <button
                  type="button"
                  disabled={
                    !canEdit ||
                    !!validationError ||
                    (
                      !hasChanges &&
                      data.isConfigured
                    )
                  }
                  onClick={prepareSave}
                  className={`${BUTTON_CLASS} bg-[#005BC4] text-white hover:bg-blue-700`}
                >
                  <Save size={16} />
                  Enregistrer les horaires
                </button>

              </div>

            </div>

          </section>

          {/* APERÇU HEBDOMADAIRE */}

          <section className="rounded-xl border border-slate-200 bg-white p-5">

            <h2 className="font-bold text-slate-900">
              Aperçu des horaires
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Résumé de la configuration
              actuellement saisie.
            </p>

            <div className="mt-4 divide-y divide-slate-100">

              {hours.map((hour) => (

                <div
                  key={hour.dayOfWeek}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >

                  <span className="font-medium text-slate-700">
                    {getDayLabel(
                      hour.dayOfWeek
                    )}
                  </span>

                  {hour.isClosed ? (

                    <span className="text-red-500">
                      Fermé
                    </span>

                  ) : validateOpeningHour(
                    hour
                  ) ? (

                    <span className="text-amber-600">
                      Horaire invalide
                    </span>

                  ) : (

                    <span className="text-slate-600">

                      {hour.opensAt}
                      {" - "}
                      {hour.closesAt}

                      {closesNextDay(
                        hour.opensAt,
                        hour.closesAt
                      ) && (

                        <span className="ml-2 text-xs text-indigo-600">
                          (+1 jour)
                        </span>

                      )}

                    </span>

                  )}

                </div>

              ))}

            </div>

            <p className="mt-3 text-xs text-slate-400">
              Un jour fermé peut rester ouvert
              après minuit si les horaires de
              la veille se prolongent.
            </p>

          </section>

          {/* ZONE DE RÉINITIALISATION */}

          <section className="rounded-xl border border-red-100 bg-white p-5">

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

              <div className="flex items-start gap-3">

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-500">

                  <Trash2 size={20} />

                </div>

                <div>

                  <h2 className="text-sm font-bold text-slate-900">
                    Réinitialiser les horaires
                  </h2>

                  <p className="mt-1 max-w-lg text-xs leading-relaxed text-slate-500">
                    Supprime définitivement les
                    horaires enregistrés. Les
                    utilisateurs verront alors
                    « Horaires non renseignés ».
                  </p>

                </div>

              </div>

              <button
                type="button"
                disabled={
                  !canEdit ||
                  configuredDays === 0
                }
                onClick={() =>
                  openDialog("delete")
                }
                className={`${BUTTON_CLASS} shrink-0 border border-red-200 text-red-600 hover:bg-red-50`}
              >
                <Trash2 size={16} />
                Réinitialiser
              </button>

            </div>

          </section>

        </>

      ) : null}

      {/* =========================================== */}
      {/* BOÎTE DE DIALOGUE */}
      {/* =========================================== */}

      {dialog && (

        <div
          onClick={closeDialog}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hours-dialog-title"
            onClick={(e) =>
              e.stopPropagation()
            }
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >

            {/* EN-TÊTE DU DIALOGUE */}

            <div className="flex items-start justify-between">

              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                  dialog === "delete"
                    ? "bg-red-50 text-red-600"
                    : "bg-blue-50 text-blue-600"
                }`}
              >

                {dialog === "save" ? (

                  <Save size={24} />

                ) : dialog === "delete" ? (

                  <Trash2 size={24} />

                ) : dialog === "copy" ? (

                  <Copy size={24} />

                ) : (

                  <RotateCcw size={24} />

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
              id="hours-dialog-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >

              {dialog === "save"
                ? "Enregistrer les horaires ?"
                : dialog === "delete"
                  ? "Réinitialiser les horaires ?"
                  : dialog === "copy"
                    ? "Copier les horaires"
                    : "Annuler les modifications ?"}

            </h2>

            <p className="mt-2 text-sm leading-relaxed text-slate-500">

              {dialog === "save"
                ? "Les nouveaux horaires remplaceront la configuration actuelle de cette boutique."
                : dialog === "delete"
                  ? "Tous les horaires enregistrés seront supprimés. Cette action est définitive."
                  : dialog === "copy"
                    ? "Sélectionnez un jour source et les jours auxquels vous souhaitez appliquer ses horaires."
                    : "Les modifications non enregistrées seront perdues."}

            </p>

            {/* RÉSUMÉ ENREGISTREMENT */}

            {dialog === "save" && (

              <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">

                <div className="flex justify-between text-sm">

                  <span className="text-slate-500">
                    Boutique
                  </span>

                  <span className="font-semibold text-slate-800">
                    {shop?.name}
                  </span>

                </div>

                <div className="flex justify-between text-sm">

                  <span className="text-slate-500">
                    Jours ouverts
                  </span>

                  <span className="font-semibold text-emerald-600">
                    {statistics.openDays}
                  </span>

                </div>

                <div className="flex justify-between text-sm">

                  <span className="text-slate-500">
                    Jours fermés
                  </span>

                  <span className="font-semibold text-red-500">
                    {statistics.closedDays}
                  </span>

                </div>

                <div className="flex justify-between border-t border-slate-200 pt-3 text-sm">

                  <span className="text-slate-500">
                    Durée hebdomadaire
                  </span>

                  <span className="font-bold text-[#005BC4]">
                    {statistics.formattedDuration}
                  </span>

                </div>

              </div>

            )}

            {/* DIALOGUE DE DUPLICATION */}

            {dialog === "copy" && (

              <div className="mt-5 space-y-4">

                <div>

                  <label
                    htmlFor="copy-source"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Copier depuis
                  </label>

                  <select
                    id="copy-source"
                    value={copySource}
                    onChange={(e) => {
                      const day =
                        Number(
                          e.target.value
                        );

                      setCopySource(day);

                      setCopyTargets(
                        (previous) =>
                          previous.filter(
                            (item) =>
                              item !== day
                          )
                      );

                      setDialogError("");
                    }}
                    className={INPUT_CLASS}
                  >

                    {DAYS_OF_WEEK.map(
                      (day) => (

                        <option
                          key={day.value}
                          value={day.value}
                        >
                          {day.label}
                        </option>

                      )
                    )}

                  </select>

                </div>

                {sourceHour && (

                  <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700">

                    <span className="font-semibold">
                      {getDayLabel(
                        copySource
                      )}
                      {" : "}
                    </span>

                    {sourceHour.isClosed
                      ? "Fermé"
                      : `${
                          sourceHour.opensAt ||
                          "—"
                        } - ${
                          sourceHour.closesAt ||
                          "—"
                        }`}

                  </div>

                )}

                <div>

                  <div className="mb-3 flex items-center justify-between gap-2">

                    <p className="text-sm font-medium text-slate-700">
                      Appliquer aux jours
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        setCopyTargets(
                          DAYS_OF_WEEK
                            .map(
                              (day) =>
                                day.value
                            )
                            .filter(
                              (day) =>
                                day !==
                                copySource
                            )
                        )
                      }
                      className="text-xs font-medium text-blue-600"
                    >
                      Tout sélectionner
                    </button>

                  </div>

                  <div className="grid grid-cols-2 gap-2">

                    {DAYS_OF_WEEK.filter(
                      (day) =>
                        day.value !==
                        copySource
                    ).map((day) => (

                      <label
                        key={day.value}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                          copyTargets.includes(
                            day.value
                          )
                            ? "border-blue-300 bg-blue-50 text-blue-700"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >

                        <input
                          type="checkbox"
                          checked={
                            copyTargets.includes(
                              day.value
                            )
                          }
                          onChange={() =>
                            toggleCopyTarget(
                              day.value
                            )
                          }
                          className="h-4 w-4 accent-[#005BC4]"
                        />

                        {day.label}

                      </label>

                    ))}

                  </div>

                  <p className="mt-3 text-xs text-slate-500">
                    {copyTargets.length}
                    {" jour(s) sélectionné(s)"}
                  </p>

                </div>

              </div>

            )}

            {/* ERREUR DU DIALOGUE */}

            {dialogError && (

              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600"
              >
                {dialogError}
              </div>

            )}

            {/* BOUTONS DU DIALOGUE */}

            <div className="mt-6 flex justify-end gap-3">

              <button
                type="button"
                disabled={processing}
                onClick={closeDialog}
                className={`${BUTTON_CLASS} border border-slate-200 text-slate-600 hover:bg-slate-50`}
              >
                Annuler
              </button>

              <button
                type="button"
                disabled={
                  processing ||
                  (
                    dialog === "copy" &&
                    copyTargets.length === 0
                  )
                }
                onClick={() =>
                  void handleConfirm()
                }
                className={`${BUTTON_CLASS} text-white ${
                  dialog === "delete"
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
                  : dialog === "save"
                    ? "Enregistrer"
                    : dialog === "delete"
                      ? "Réinitialiser"
                      : dialog === "copy"
                        ? "Appliquer"
                        : "Confirmer"}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}
