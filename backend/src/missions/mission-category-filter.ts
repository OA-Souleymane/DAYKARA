import type { Prisma } from "@prisma/client";
import type { PrismaService } from "../prisma/prisma.service";
import { isVulcanisateurTerm } from "../search/category-aliases";

// Comparaison fonctionnelle des libellés historiques et saisis librement.
// Aucune modification des catégories enregistrées, aucune extension Postgres.
export function normalizeMissionCategory(value: string): string {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function missionCategoryFilter(
  value: string | undefined,
  categories: readonly string[],
): Prisma.MissionWhereInput {
  const raw = value?.trim();
  const normalized = normalizeMissionCategory(raw ?? "");
  if (!raw || !normalized) return {};
  const isVulcanisateur = isVulcanisateurTerm(raw);
  const matches = categories.filter(category =>
    normalizeMissionCategory(category).includes(normalized) ||
    (isVulcanisateur && (
      normalizeMissionCategory(category).includes("vulcanis") ||
      isVulcanisateurTerm(category)
    )),
  );
  // Le contains d'origine reste utile pour les nouvelles catégories créées
  // entre la lecture des libellés et la requête finale.
  return {
    OR: [
      { category: { contains: raw, mode: "insensitive" } },
      ...(isVulcanisateur ? [{ category: { contains: "vulcanis", mode: "insensitive" as const } }] : []),
      ...(matches.length ? [{ category: { in: matches } }] : []),
    ],
  };
}

export async function getMissionCategoryFilters(
  prisma: PrismaService,
  query: string | undefined,
  category: string | undefined,
  scope: Prisma.MissionWhereInput,
) {
  if (!query?.trim() && !category?.trim()) {
    return { queryCategory: {}, selectedCategory: {} };
  }

  // GROUP BY sélectionne uniquement les libellés distincts en base.
  // Le filtrage métier reste appliqué avant le count et la pagination.
  const rows = await prisma.mission.groupBy({
    by: ["category"],
    where: scope,
  });
  const labels = rows.map(row => row.category);

  return {
    queryCategory: missionCategoryFilter(query, labels),
    selectedCategory: missionCategoryFilter(category, labels),
  };
}
