// L'absence du profil est différente d'une panne réseau ou d'un refus d'accès.
import { getMyProviderProfile, type ProviderProfile } from "./provider.service";

export function isProviderProfileComplete(
  profile: Pick<ProviderProfile, "jobTitle" | "category" | "city"> | null | undefined,
): boolean {
  return !!profile && [profile.jobTitle, profile.category, profile.city]
    .every(value => typeof value === "string" && value.trim().length >= 2);
}

export type ProviderApprovalStatus = "incomplete" | "pending" | "rejected" | "hidden" | "approved";

export function getProviderApprovalStatus(profile: ProviderProfile | null | undefined): ProviderApprovalStatus {
  if (!profile || !isProviderProfileComplete(profile)) return "incomplete";
  if (profile.isHidden === true) return "hidden";
  if (profile.verificationStatus === "REJECTED") return "rejected";
  return profile.isVerified === true && profile.verificationStatus === "APPROVED"
    ? "approved" : "pending";
}

export async function getMyProviderProfileOrNull(): Promise<ProviderProfile | null> {
  try {
    const profile = await getMyProviderProfile();
    if (!profile || typeof profile.id !== "string" || !profile.id) {
      throw new Error("Réponse du profil professionnel invalide.");
    }
    return profile;
  } catch (error) {
    // Le service provider.service conserve le statut HTTP de l'API.
    if (error instanceof Error && (error as Error & { status?: number }).status === 404 &&
      /profil prestataire introuvable/i.test(error.message)) {
      return null;
    }
    throw error;
  }
}

export type ProviderProfileForm = {
  jobTitle: string;
  category: string;
  city: string;
  district: string;
  experience: string;
  priceFrom: string;
  description: string;
};

export function emptyProviderForm(): ProviderProfileForm {
  return { jobTitle: "", category: "", city: "", district: "", experience: "", priceFrom: "", description: "" };
}

export function providerFormFromProfile(profile: ProviderProfile | null): ProviderProfileForm {
  if (!profile) return emptyProviderForm();
  return {
    jobTitle: profile.jobTitle ?? "",
    category: profile.category ?? "",
    city: profile.city ?? "",
    district: profile.district ?? "",
    experience: profile.experience == null ? "" : String(profile.experience),
    priceFrom: profile.priceFrom == null ? "" : String(profile.priceFrom),
    description: profile.description ?? "",
  };
}

function optionalInteger(raw: string, label: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > 2147483647) {
    throw new Error(label + " doit être un nombre entier positif ou nul.");
  }
  return Number(value);
}

export function validateProviderForm(form: ProviderProfileForm) {
  const jobTitle = form.jobTitle.trim();
  const category = form.category.trim();
  const city = form.city.trim();
  const district = form.district.trim();
  const description = form.description.trim();
  if (jobTitle.length < 2 || jobTitle.length > 120) throw new Error("Renseignez un métier (2 à 120 caractères).");
  if (category.length < 2 || category.length > 100) throw new Error("Renseignez une catégorie (2 à 100 caractères).");
  if (city.length < 2 || city.length > 100) throw new Error("Renseignez une ville (2 à 100 caractères).");
  if (district.length > 120) throw new Error("Le quartier ne doit pas dépasser 120 caractères.");
  if (description.length > 3000) throw new Error("La présentation ne doit pas dépasser 3 000 caractères.");
  return {
    jobTitle, category, city, district, description,
    experience: optionalInteger(form.experience, "L’expérience"),
    priceFrom: optionalInteger(form.priceFrom, "Le tarif"),
  };
}
