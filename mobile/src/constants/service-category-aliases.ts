// Recherche locale du métier, y compris l’ancien libellé.
const VULCANISATEUR_TERMS = [
  "vulcanisateur", "vulcanisatrice", "vulcanisation",
  "pneu", "pneus", "crevaison", "reparation de pneus",
];

export function matchesVulcanisateurSearch(value: string): boolean {
  const query = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
  return query.length >= 2 && VULCANISATEUR_TERMS.some(term => term.includes(query));
}
