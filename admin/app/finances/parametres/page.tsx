"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import {
  Settings,
  Percent,
  Wallet,
  Gift,
  Calculator,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  ChevronRight,
  ShieldCheck,
  Info,
  X,
  RotateCcw,
  Lock,
  type LucideIcon,
} from "lucide-react";

import {
  getPlatformSettings,
  updatePlatformSettings,
  type PlatformSettings,
  type UpdatePlatformSettings,
} from "../../../services/platform-settings.service";

// =====================================================
// TYPES
// =====================================================

type SettingsForm = {
  commissionRate: string;
  minimumWalletBalance: string;
  freeTrialMaxCommission: string;
};

const MAX_AMOUNT = 2147483647;

const DEFAULT_FORM: SettingsForm = {
  commissionRate: "15",
  minimumWalletBalance: "2000",
  freeTrialMaxCommission: "1000",
};

// =====================================================
// FORMATAGE
// =====================================================

function formatAmount(amount: number): string {
  return `${new Intl.NumberFormat("fr-FR").format(
    amount,
  )} FCFA`;
}

function formatDate(value?: string): string {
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

function settingsToForm(
  settings: PlatformSettings,
): SettingsForm {
  return {
    commissionRate: String(
      settings.commissionRate,
    ),

    minimumWalletBalance: String(
      settings.minimumWalletBalance,
    ),

    freeTrialMaxCommission: String(
      settings.freeTrialMaxCommission,
    ),
  };
}

// =====================================================
// VALIDATION
// =====================================================

function validInteger(value: string): boolean {
  const number = Number(value);

  return (
    /^\d+$/.test(value) &&
    Number.isSafeInteger(number) &&
    number >= 0 &&
    number <= MAX_AMOUNT
  );
}

function validRate(value: string): boolean {
  const number = Number(value);

  return (
    /^\d+(\.\d{1,2})?$/.test(value) &&
    Number.isFinite(number) &&
    number >= 0 &&
    number <= 100
  );
}

// =====================================================
// BLOC DE CONFIGURATION
// =====================================================

function SettingsCard({
  icon: Icon,
  title,
  description,
  color,
  background,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
  background: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">

      <div className="flex items-start gap-3">

        <div
          className={`
            flex h-12 w-12 shrink-0
            items-center justify-center
            rounded-xl ${color} ${background}
          `}
        >
          <Icon size={23} strokeWidth={1.8} />
        </div>

        <div className="min-w-0 flex-1">

          <h2 className="text-base font-bold text-[#082354]">
            {title}
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {description}
          </p>

        </div>

      </div>

      <div className="mt-5">
        {children}
      </div>

    </section>
  );
}

// =====================================================
// CHAMP NUMÉRIQUE
// =====================================================

function NumberField({
  id,
  label,
  value,
  unit,
  onChange,
  invalid = false,
  disabled = false,
  decimal = false,
}: {
  id: string;
  label: string;
  value: string;
  unit: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  decimal?: boolean;
}) {
  return (
    <div>

      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700"
      >
        {label}
      </label>

      <div className="relative">

        <input
          id={id}
          type="text"
          inputMode={
            decimal ? "decimal" : "numeric"
          }
          value={value}
          disabled={disabled}
          aria-invalid={invalid}
          maxLength={decimal ? 6 : 10}
          onChange={(event) => {
            const next = event.target.value;

            const cleaned = decimal
              ? next.replace(",", ".")
              : next.replace(/[^\d]/g, "");

            if (
              !decimal ||
              /^\d*(\.\d{0,2})?$/.test(cleaned)
            ) {
              onChange(cleaned);
            }
          }}
          className={`
            h-12 w-full rounded-xl border
            bg-white pl-4 pr-20
            text-lg font-semibold text-[#082354]
            outline-none transition-colors
            disabled:bg-slate-50
            disabled:opacity-60
            ${
              invalid
                ? "border-red-300 focus:border-red-500"
                : "border-slate-200 focus:border-blue-400"
            }
          `}
        />

        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
          {unit}
        </span>

      </div>

    </div>
  );
}

// =====================================================
// SIMULATION FINANCIÈRE
// =====================================================

function FinancialSimulator({
  form,
  valid,
}: {
  form: SettingsForm;
  valid: boolean;
}) {
  const [amount, setAmount] =
    useState("5000");

  const serviceAmount = Number(amount);

  const commissionRate = Number(
    form.commissionRate,
  );

  const minimumWalletBalance = Number(
    form.minimumWalletBalance,
  );

  const freeTrialMaxCommission = Number(
    form.freeTrialMaxCommission,
  );

  const commissionRateBps = Math.round(
    commissionRate * 100,
  );

  const commission = Math.round(
    serviceAmount * commissionRateBps / 10000,
  );

  const clientTotal =
    serviceAmount + commission;

  const requiredBalance = Math.max(
    minimumWalletBalance,
    commission + 1,
  );

  const validAmount =
    valid &&
    validInteger(amount) &&
    serviceAmount > 0 &&
    clientTotal <= MAX_AMOUNT &&
    requiredBalance <= MAX_AMOUNT;

  const freeTrialEligible =
    validAmount &&
    freeTrialMaxCommission > 0 &&
    commission > 0 &&
    commission <= freeTrialMaxCommission;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">

      <div className="flex items-center gap-3">

        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#005BC4]">

          <Calculator size={24} />

        </div>

        <div>

          <h2 className="text-base font-bold text-[#082354]">
            Simulation financière
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Testez les règles avant de les enregistrer.
          </p>

        </div>

      </div>

      <div className="mt-5">

        <NumberField
          id="simulation-amount"
          label="Montant de la prestation"
          value={amount}
          unit="FCFA"
          onChange={setAmount}
          invalid={!validAmount}
        />

      </div>

      <div className="mt-3 flex flex-wrap gap-2">

        {[5000, 10000, 20000, 50000].map(
          (value) => (
            <button
              key={value}
              type="button"
              onClick={() =>
                setAmount(String(value))
              }
              className={`
                rounded-lg border px-3 py-2
                text-xs font-medium
                ${
                  serviceAmount === value
                    ? "border-blue-200 bg-blue-50 text-[#005BC4]"
                    : "border-slate-200 text-slate-500 hover:bg-slate-50"
                }
              `}
            >
              {value.toLocaleString("fr-FR")} F
            </button>
          ),
        )}

      </div>

      {!validAmount ? (

        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-xs text-amber-700">
          Saisissez un montant et des paramètres valides
          pour afficher la simulation.
        </div>

      ) : (

        <>

          {/* PRESTATION NORMALE */}

          <div className="mt-5 space-y-4 rounded-xl bg-slate-50 p-4">

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-slate-500">
                Montant prestataire
              </span>

              <strong className="text-[#082354]">
                {formatAmount(serviceAmount)}
              </strong>

            </div>

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-slate-500">
                Commission ({commissionRate} %)
              </span>

              <strong className="text-[#005BC4]">
                {formatAmount(commission)}
              </strong>

            </div>

            <div className="border-t border-slate-200 pt-4">

              <p className="text-xs text-slate-500">
                Montant proposé au client
              </p>

              <p className="mt-1 text-2xl font-bold text-[#082354]">
                {formatAmount(clientTotal)}
              </p>

            </div>

          </div>

          {/* SOLDE NÉCESSAIRE */}

          <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-4">

            <div className="flex items-center gap-2 text-[#005BC4]">

              <Lock size={17} />

              <p className="text-xs font-semibold">
                Solde disponible nécessaire
              </p>

            </div>

            <p className="mt-2 text-xl font-bold text-[#005BC4]">
              {formatAmount(requiredBalance)}
            </p>

            <p className="mt-2 text-xs leading-relaxed text-blue-700">
              Hors essai gratuit, le solde disponible doit
              atteindre le minimum configuré et être
              strictement supérieur à la commission.
            </p>

          </div>

          {/* ESSAI GRATUIT */}

          <div
            className={`
              mt-3 rounded-xl border p-4
              ${
                freeTrialEligible
                  ? "border-emerald-100 bg-emerald-50"
                  : "border-slate-200 bg-slate-50"
              }
            `}
          >

            <div
              className={`
                flex items-center gap-2
                ${
                  freeTrialEligible
                    ? "text-emerald-700"
                    : "text-slate-500"
                }
              `}
            >

              <Gift size={19} />

              <p className="text-sm font-semibold">

                {freeTrialEligible
                  ? "Éligible à l'essai gratuit"
                  : "Non éligible à l'essai gratuit"}

              </p>

            </div>

            {freeTrialEligible ? (

              <div className="mt-3 space-y-3">

                <div className="flex justify-between gap-3 text-xs">

                  <span className="text-emerald-700">
                    Commission normale
                  </span>

                  <span className="text-emerald-700 line-through">
                    {formatAmount(commission)}
                  </span>

                </div>

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-emerald-700">
                    Commission avec essai
                  </span>

                  <strong className="text-emerald-700">
                    0 FCFA
                  </strong>

                </div>

                <div className="flex justify-between gap-3 text-sm">

                  <span className="text-emerald-700">
                    Montant client avec essai
                  </span>

                  <strong className="text-emerald-700">
                    {formatAmount(serviceAmount)}
                  </strong>

                </div>

                <p className="border-t border-emerald-100 pt-3 text-xs leading-relaxed text-emerald-700">
                  Applicable uniquement si le prestataire
                  dispose encore de son essai gratuit.
                </p>

              </div>

            ) : (

              <p className="mt-2 text-xs leading-relaxed text-slate-500">

                {freeTrialMaxCommission === 0
                  ? "L'essai gratuit est désactivé."
                  : commission === 0
                    ? "Cette prestation ne génère aucune commission."
                    : "La commission dépasse le plafond autorisé."}

              </p>

            )}

          </div>

        </>

      )}

    </section>
  );
}

// =====================================================
// DIALOGUE DE CONFIRMATION
// =====================================================

function ConfirmationDialog({
  previous,
  next,
  saving,
  error,
  onClose,
  onConfirm,
}: {
  previous: PlatformSettings;
  next: SettingsForm;
  saving: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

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

  const changes = [
    {
      label: "Taux de commission",
      oldValue: `${previous.commissionRate} %`,
      newValue: `${Number(next.commissionRate)} %`,
      changed:
        previous.commissionRate !==
        Number(next.commissionRate),
    },

    {
      label: "Solde minimum",
      oldValue: formatAmount(
        previous.minimumWalletBalance,
      ),
      newValue: formatAmount(
        Number(next.minimumWalletBalance),
      ),
      changed:
        previous.minimumWalletBalance !==
        Number(next.minimumWalletBalance),
    },

    {
      label: "Plafond de l'essai gratuit",
      oldValue: formatAmount(
        previous.freeTrialMaxCommission,
      ),
      newValue: formatAmount(
        Number(next.freeTrialMaxCommission),
      ),
      changed:
        previous.freeTrialMaxCommission !==
        Number(next.freeTrialMaxCommission),
    },
  ].filter((item) => item.changed);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="settings-confirmation-title"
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

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">

            <AlertCircle size={25} />

          </div>

          <div className="flex-1">

            <h2
              id="settings-confirmation-title"
              className="text-lg font-bold text-[#082354]"
            >
              Confirmer les modifications
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Ces paramètres affectent toute la plateforme.
            </p>

          </div>

          <button
            type="button"
            disabled={saving}
            aria-label="Fermer"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
          >
            <X size={20} />
          </button>

        </div>

        <div className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200">

          {changes.map((change) => (

            <div
              key={change.label}
              className="p-4"
            >

              <p className="text-xs text-slate-500">
                {change.label}
              </p>

              <div className="mt-2 flex items-center gap-3">

                <span className="text-sm text-slate-400 line-through">
                  {change.oldValue}
                </span>

                <ChevronRight
                  size={16}
                  className="text-slate-400"
                />

                <strong className="text-sm text-[#005BC4]">
                  {change.newValue}
                </strong>

              </div>

            </div>

          ))}

        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3">

          <Info
            size={17}
            className="shrink-0 text-amber-600"
          />

          <p className="text-xs leading-relaxed text-amber-700">
            Les nouvelles règles seront utilisées pour
            les prochaines acceptations. Les commissions
            déjà réservées ne doivent pas être recalculées.
            La visibilité des prestataires pourra changer.
          </p>

        </div>

        {error && (

          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-600"
          >
            {error}
          </p>

        )}

        <div className="mt-5 grid grid-cols-2 gap-3">

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Annuler
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#005BC4] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >

            {saving ? (

              <LoaderCircle
                size={17}
                className="animate-spin"
              />

            ) : (

              <CheckCircle2 size={17} />

            )}

            {saving
              ? "Enregistrement..."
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

export default function FinancialSettingsPage() {
  const [settings, setSettings] =
    useState<PlatformSettings | null>(null);

  const [form, setForm] =
    useState<SettingsForm>({
      ...DEFAULT_FORM,
    });

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [saveError, setSaveError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [confirmation, setConfirmation] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const savingRef = useRef(false);

  const commissionValid = validRate(
    form.commissionRate,
  );

  const minimumValid = validInteger(
    form.minimumWalletBalance,
  );

  const freeTrialValid = validInteger(
    form.freeTrialMaxCommission,
  );

  const formValid =
    commissionValid &&
    minimumValid &&
    freeTrialValid;

  const hasChanges =
    settings !== null &&
    (
      Number(form.commissionRate) !==
        settings.commissionRate ||

      Number(form.minimumWalletBalance) !==
        settings.minimumWalletBalance ||

      Number(form.freeTrialMaxCommission) !==
        settings.freeTrialMaxCommission
    );

  // ===================================================
  // CHARGEMENT DES PARAMÈTRES
  // ===================================================

  useEffect(() => {
    const controller =
      new AbortController();

    async function loadSettings() {
      setLoading(true);
      setError("");

      try {
        const result =
          await getPlatformSettings(
            controller.signal,
          );

        if (!controller.signal.aborted) {
          setSettings(result);
          setForm(settingsToForm(result));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(
            error instanceof Error
              ? error.message
              : "Impossible de charger les paramètres.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      controller.abort();
    };
  }, [refreshKey]);

  // ===================================================
  // MODIFICATION DU FORMULAIRE
  // ===================================================

  function updateField(
    field: keyof SettingsForm,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSuccess("");
    setSaveError("");
  }

  // ===================================================
  // ANNULER LES MODIFICATIONS
  // ===================================================

  function resetForm() {
    if (!settings || saving) {
      return;
    }

    setForm(settingsToForm(settings));
    setSuccess("");
    setSaveError("");
  }

  // ===================================================
  // VALEURS INITIALES DAYKARA
  // ===================================================

  function restoreDefaults() {
    if (saving) {
      return;
    }

    setForm({
      ...DEFAULT_FORM,
    });

    setSuccess("");
    setSaveError("");
  }

  // ===================================================
  // ACTUALISER
  // ===================================================

  function refresh() {
    if (saving || hasChanges) {
      return;
    }

    setSuccess("");
    setRefreshKey((previous) => previous + 1);
  }

  // ===================================================
  // ENREGISTREMENT
  // ===================================================

  async function saveSettings() {
    if (
      !settings ||
      !formValid ||
      !hasChanges ||
      savingRef.current
    ) {
      return;
    }

    savingRef.current = true;

    setSaving(true);
    setSaveError("");
    setSuccess("");

    const payload: UpdatePlatformSettings = {};

    if (
      Number(form.commissionRate) !==
      settings.commissionRate
    ) {
      payload.commissionRate =
        Number(form.commissionRate);
    }

    if (
      Number(form.minimumWalletBalance) !==
      settings.minimumWalletBalance
    ) {
      payload.minimumWalletBalance =
        Number(form.minimumWalletBalance);
    }

    if (
      Number(form.freeTrialMaxCommission) !==
      settings.freeTrialMaxCommission
    ) {
      payload.freeTrialMaxCommission =
        Number(form.freeTrialMaxCommission);
    }

    try {
      const response =
        await updatePlatformSettings(payload);

      // Relecture pour obtenir les valeurs réellement
      // enregistrées et leur date de modification.

      const updated =
        await getPlatformSettings();

      setSettings(updated);

      setForm(settingsToForm(updated));

      setConfirmation(false);

      setSuccess(
        response.message ||
          "Paramètres financiers enregistrés.",
      );
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Impossible de confirmer l'enregistrement.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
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
              Paramètres
            </span>

          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#082354] sm:text-[28px]">
            Paramètres financiers
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Configurez les règles financières de DAYKARA.
          </p>

        </div>

        <button
          type="button"
          disabled={loading || saving || hasChanges}
          onClick={refresh}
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

      {/* SUCCÈS */}

      {success && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4"
        >

          <CheckCircle2
            size={21}
            className="shrink-0 text-emerald-600"
          />

          <p className="flex-1 text-sm font-medium text-emerald-700">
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
            Chargement des paramètres...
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

      {/* CONFIGURATION */}

      {!loading && !error && settings && (

        <>

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.2fr_1fr]">

            <div className="min-w-0 space-y-4">

              {/* COMMISSION */}

              <SettingsCard
                icon={Percent}
                title="Commission DAYKARA"
                description="Définissez le pourcentage ajouté au montant de la prestation."
                color="text-[#005BC4]"
                background="bg-blue-50"
              >

                <NumberField
                  id="commission-rate"
                  label="Taux de commission"
                  value={form.commissionRate}
                  unit="%"
                  decimal
                  disabled={saving}
                  invalid={!commissionValid}
                  onChange={(value) =>
                    updateField(
                      "commissionRate",
                      value,
                    )
                  }
                />

                <p className="mt-2 text-xs text-slate-400">
                  Valeur actuellement enregistrée :{" "}
                  {settings.commissionRate} %
                </p>

                {!commissionValid && (

                  <p className="mt-2 text-xs text-red-600">
                    Le taux doit être compris entre
                    0 et 100 %, avec deux décimales maximum.
                  </p>

                )}

                <div className="mt-4 rounded-xl bg-blue-50 p-3">

                  <p className="text-xs leading-relaxed text-blue-700">
                    La commission est réservée lors de
                    l&apos;acceptation et débitée lorsque
                    le prestataire termine la prestation.
                  </p>

                </div>

              </SettingsCard>

              {/* SOLDE MINIMUM */}

              <SettingsCard
                icon={Wallet}
                title="Solde minimum du portefeuille"
                description="Définissez le seuil financier nécessaire à la visibilité des prestataires."
                color="text-emerald-600"
                background="bg-emerald-50"
              >

                <NumberField
                  id="minimum-wallet-balance"
                  label="Solde minimum"
                  value={form.minimumWalletBalance}
                  unit="FCFA"
                  disabled={saving}
                  invalid={!minimumValid}
                  onChange={(value) =>
                    updateField(
                      "minimumWalletBalance",
                      value,
                    )
                  }
                />

                <p className="mt-2 text-xs text-slate-400">
                  Valeur actuellement enregistrée :{" "}
                  {formatAmount(
                    settings.minimumWalletBalance,
                  )}
                </p>

                {!minimumValid && (

                  <p className="mt-2 text-xs text-red-600">
                    Saisissez un montant entier positif
                    ou nul.
                  </p>

                )}

                <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3">

                  <Info
                    size={17}
                    className="shrink-0 text-amber-600"
                  />

                  <p className="text-xs leading-relaxed text-amber-700">
                    Un prestataire non vérifié ou dont
                    le solde disponible est insuffisant
                    ne sera pas visible dans la recherche.
                    Un portefeuille vide reste masqué,
                    même si le seuil est fixé à zéro.
                  </p>

                </div>

              </SettingsCard>

              {/* ESSAI GRATUIT */}

              <SettingsCard
                icon={Gift}
                title="Essai gratuit"
                description="Offrez une première prestation sans commission aux nouveaux prestataires éligibles."
                color="text-violet-600"
                background="bg-violet-50"
              >

                <NumberField
                  id="free-trial-max-commission"
                  label="Commission maximale autorisée"
                  value={form.freeTrialMaxCommission}
                  unit="FCFA"
                  disabled={saving}
                  invalid={!freeTrialValid}
                  onChange={(value) =>
                    updateField(
                      "freeTrialMaxCommission",
                      value,
                    )
                  }
                />

                <p className="mt-2 text-xs text-slate-400">
                  Valeur actuellement enregistrée :{" "}
                  {formatAmount(
                    settings.freeTrialMaxCommission,
                  )}
                </p>

                {!freeTrialValid && (

                  <p className="mt-2 text-xs text-red-600">
                    Saisissez un montant entier positif
                    ou nul.
                  </p>

                )}

                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">

                  <div>

                    <p className="text-sm font-semibold text-[#082354]">
                      Activer l&apos;essai gratuit
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Un seul essai par prestataire.
                    </p>

                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-label="Activer l'essai gratuit"
                    aria-checked={
                      Number(
                        form.freeTrialMaxCommission,
                      ) > 0
                    }
                    disabled={saving}
                    onClick={() =>
                      updateField(
                        "freeTrialMaxCommission",

                        Number(
                          form.freeTrialMaxCommission,
                        ) > 0

                          ? "0"

                          : String(
                              settings.freeTrialMaxCommission > 0
                                ? settings.freeTrialMaxCommission
                                : 1000,
                            ),
                      )
                    }
                    className={`
                      relative h-7 w-12 shrink-0
                      rounded-full transition-colors
                      disabled:opacity-50
                      ${
                        Number(
                          form.freeTrialMaxCommission,
                        ) > 0

                          ? "bg-[#005BC4]"

                          : "bg-slate-300"
                      }
                    `}
                  >

                    <span
                      className={`
                        absolute left-1 top-1
                        h-5 w-5 rounded-full bg-white
                        shadow-sm transition-transform
                        ${
                          Number(
                            form.freeTrialMaxCommission,
                          ) > 0

                            ? "translate-x-5"

                            : "translate-x-0"
                        }
                      `}
                    />

                  </button>

                </div>

                <div className="mt-4 rounded-xl bg-violet-50 p-3">

                  <p className="text-xs leading-relaxed text-violet-700">
                    L&apos;essai gratuit est proposé uniquement
                    lorsque la commission normale est
                    inférieure ou égale au plafond configuré.
                    Il est consommé à la fin de la prestation.
                  </p>

                </div>

              </SettingsCard>

              {/* ACTIONS */}

              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">

                {hasChanges && (

                  <div className="mb-4 flex items-center gap-2 text-xs text-amber-600">

                    <AlertCircle size={16} />

                    Vous avez des modifications non enregistrées.

                  </div>

                )}

                <div className="flex flex-col gap-3 sm:flex-row">

                  <button
                    type="button"
                    disabled={
                      !hasChanges || saving
                    }
                    onClick={resetForm}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Annuler
                  </button>

                  <button
                    type="button"
                    disabled={
                      !formValid ||
                      !hasChanges ||
                      saving
                    }
                    onClick={() => {
                      setSaveError("");
                      setConfirmation(true);
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#005BC4] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >

                    <Save size={18} />

                    Enregistrer

                  </button>

                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={restoreDefaults}
                  className="mx-auto mt-4 flex items-center justify-center gap-2 text-xs font-medium text-slate-500 hover:text-[#005BC4] disabled:opacity-40"
                >

                  <RotateCcw size={14} />

                  Restaurer les valeurs initiales

                </button>

              </section>

            </div>

            {/* COLONNE DROITE */}

            <div className="min-w-0 space-y-4">

              <FinancialSimulator
                form={form}
                valid={formValid}
              />

              {/* RÈGLES DE FONCTIONNEMENT */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#005BC4]">

                    <ShieldCheck size={23} />

                  </div>

                  <h2 className="text-sm font-bold text-[#082354]">
                    Règles de fonctionnement
                  </h2>

                </div>

                <div className="mt-5 space-y-4">

                  {[
                    "Un prestataire ne peut avoir qu'une seule prestation en cours.",

                    "La commission est réservée dès l'acceptation.",

                    "La commission est débitée à la fin de la prestation.",

                    "Le solde disponible doit être strictement supérieur à la commission hors essai gratuit.",

                    "L'essai gratuit est utilisable une seule fois.",

                    "Les commissions déjà réservées conservent leur montant initial.",
                  ].map((rule) => (

                    <div
                      key={rule}
                      className="flex items-start gap-2.5"
                    >

                      <CheckCircle2
                        size={16}
                        className="mt-0.5 shrink-0 text-emerald-600"
                      />

                      <p className="text-xs leading-relaxed text-slate-600">
                        {rule}
                      </p>

                    </div>

                  ))}

                </div>

              </section>

              {/* INFORMATIONS SYSTÈME */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5">

                <div className="flex items-center gap-2">

                  <Settings
                    size={18}
                    className="text-[#005BC4]"
                  />

                  <h2 className="text-sm font-bold text-[#082354]">
                    Informations système
                  </h2>

                </div>

                <div className="mt-4 space-y-3">

                  <div className="flex justify-between gap-3 text-xs">

                    <span className="text-slate-500">
                      Devise
                    </span>

                    <strong className="text-slate-700">
                      XOF — FCFA
                    </strong>

                  </div>

                  <div className="flex justify-between gap-3 text-xs">

                    <span className="text-slate-500">
                      Dernière modification
                    </span>

                    <strong className="text-right text-slate-700">
                      {formatDate(
                        settings.updatedAt,
                      )}
                    </strong>

                  </div>

                </div>

              </section>

            </div>

          </div>

          {/* CONFIRMATION */}

          {confirmation && (

            <ConfirmationDialog
              previous={settings}
              next={form}
              saving={saving}
              error={saveError}
              onClose={() => {
                if (!saving) {
                  setConfirmation(false);
                  setSaveError("");
                }
              }}
              onConfirm={() =>
                void saveSettings()
              }
            />

          )}

        </>

      )}

    </div>
  );
}