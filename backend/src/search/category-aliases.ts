import type { Prisma } from "@prisma/client";

// Vulcanisateur est le nouveau libellé ; Vulcanisation reste reconnu.
export function isVulcanisateurTerm(value: string | undefined): boolean {
  const normalized = (value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return /^vulcanis(?:ation|ateur|atrice)s?$/.test(normalized)
    || /^(?:pneus?|crevaisons?|reparation de pneus?)$/.test(normalized);
}

export function vulcanisateurProviderMatches(
  value: string | undefined,
): Prisma.ProviderProfileWhereInput[] {
  if (!isVulcanisateurTerm(value)) return [];
  return [
    { category: { contains: "vulcanis", mode: "insensitive" } },
    { jobTitle: { contains: "vulcanis", mode: "insensitive" } },
  ];
}
