import { API_URL } from "../config/api.config";

// =====================================================
// TYPES
// =====================================================

export type PlatformSettings = {
  commissionRate: number;

  minimumWalletBalance: number;

  freeTrialMaxCommission: number;

  freeTrialEnabled: boolean;

  currency: string;

  updatedAt: string;
};

export type MissionPricing = {
  serviceAmount: number;

  commissionRate: number;

  nominalCommission: number;

  commissionAmount: number;

  clientTotalAmount: number;

  freeTrialAvailable: boolean;

  freeTrialEligible: boolean;

  usesFreeTrial: boolean;

  requiredBalance: number;

  currency: string;
};

// =====================================================
// RÉCUPÉRATION DES PARAMÈTRES PUBLICS
// =====================================================

export async function getPlatformSettings(
  signal?: AbortSignal,
): Promise<PlatformSettings> {
  const response = await fetch(
    `${API_URL.replace(/\/+$/, "")}/platform-settings`,
    {
      method: "GET",

      headers: {
        Accept: "application/json",
      },

      signal,
    },
  );

  const result = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new Error(
      Array.isArray(result?.message)
        ? result.message.join("\n")
        : typeof result?.message === "string"
          ? result.message
          : "Impossible de récupérer les paramètres financiers.",
    );
  }

  if (
    !result ||
    typeof result.commissionRate !== "number" ||
    !Number.isFinite(result.commissionRate) ||
    result.commissionRate < 0 ||
    result.commissionRate > 100 ||
    !Number.isSafeInteger(
      result.minimumWalletBalance,
    ) ||
    result.minimumWalletBalance < 0 ||
    !Number.isSafeInteger(
      result.freeTrialMaxCommission,
    ) ||
    result.freeTrialMaxCommission < 0 ||
    typeof result.freeTrialEnabled !== "boolean" ||
    result.currency !== "XOF"
  ) {
    throw new Error(
      "Les paramètres financiers reçus sont invalides.",
    );
  }

  return result as PlatformSettings;
}

// =====================================================
// CALCUL DE LA COMMISSION NORMALE
// =====================================================

export function calculateCommission(
  serviceAmount: number,
  commissionRate: number,
): number {
  if (
    !Number.isSafeInteger(serviceAmount) ||
    serviceAmount <= 0 ||
    serviceAmount > 2147483647
  ) {
    throw new Error(
      "Le montant de la prestation est invalide.",
    );
  }

  if (
    !Number.isFinite(commissionRate) ||
    commissionRate < 0 ||
    commissionRate > 100
  ) {
    throw new Error(
      "Le taux de commission est invalide.",
    );
  }

  const commissionRateBps = Math.round(
    commissionRate * 100,
  );

  return Math.round(
    (serviceAmount * commissionRateBps) / 10000,
  );
}

// =====================================================
// VÉRIFICATION DE L'ESSAI GRATUIT
// =====================================================

export function isFreeTrialEligible(
  serviceAmount: number,
  settings: PlatformSettings,
  freeTrialAvailable: boolean,
): boolean {
  if (
    !freeTrialAvailable ||
    !settings.freeTrialEnabled ||
    settings.freeTrialMaxCommission <= 0
  ) {
    return false;
  }

  const commission = calculateCommission(
    serviceAmount,
    settings.commissionRate,
  );

  return (
    commission > 0 &&
    commission <= settings.freeTrialMaxCommission
  );
}

// =====================================================
// SIMULATION FINANCIÈRE D'UNE PRESTATION
// =====================================================

export function calculateMissionPricing(
  serviceAmount: number,
  settings: PlatformSettings,
  freeTrialAvailable = false,
): MissionPricing {
  const nominalCommission =
    calculateCommission(
      serviceAmount,
      settings.commissionRate,
    );

  const freeTrialEligible =
    isFreeTrialEligible(
      serviceAmount,
      settings,
      freeTrialAvailable,
    );

  const usesFreeTrial =
    freeTrialEligible;

  const commissionAmount =
    usesFreeTrial
      ? 0
      : nominalCommission;

  const clientTotalAmount =
    serviceAmount + commissionAmount;

  const requiredBalance =
    usesFreeTrial
      ? 0
      : Math.max(
          settings.minimumWalletBalance,
          commissionAmount + 1,
        );

  if (
    clientTotalAmount > 2147483647 ||
    requiredBalance > 2147483647
  ) {
    throw new Error(
      "Le montant de la prestation dépasse la limite autorisée.",
    );
  }

  return {
    serviceAmount,

    commissionRate:
      settings.commissionRate,

    nominalCommission,

    commissionAmount,

    clientTotalAmount,

    freeTrialAvailable,

    freeTrialEligible,

    usesFreeTrial,

    requiredBalance,

    currency: settings.currency,
  };
}

// =====================================================
// MONTANT MANQUANT DANS LE PORTEFEUILLE
// =====================================================

export function calculateMissingBalance(
  availableBalance: number,
  requiredBalance: number,
): number {
  if (
    !Number.isSafeInteger(availableBalance) ||
    availableBalance < 0 ||
    !Number.isSafeInteger(requiredBalance) ||
    requiredBalance < 0
  ) {
    throw new Error(
      "Les informations du portefeuille sont invalides.",
    );
  }

  return Math.max(
    0,
    requiredBalance - availableBalance,
  );
}

// =====================================================
// EXPORT DU SERVICE
// =====================================================

export const platformSettingsService = {
  getPlatformSettings,

  calculateCommission,

  isFreeTrialEligible,

  calculateMissionPricing,

  calculateMissingBalance,
};

export default platformSettingsService;