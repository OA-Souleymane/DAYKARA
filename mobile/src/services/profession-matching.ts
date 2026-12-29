const categoryGroups = [
  ["electricite", "electricien", "electricienne"],
  ["plomberie", "plombier", "plombiere"],
  ["maconnerie", "macon", "maconne"],
  ["menuiserie", "menuisier", "menuisiere"],
  ["mecanique", "mecanicien", "mecanicienne"],
  ["vulcanisateur", "vulcanisation", "pneumatique", "reparation pneu"],
  ["photographie", "photographe"],
  ["developpement", "developpeur", "developpeuse", "programmation"],
  ["graphisme", "graphiste"],
  ["peinture", "peintre"], ["nettoyage", "agent de nettoyage"],
  ["climatisation", "climaticien"], ["jardinage", "jardinier"], ["transport", "transporteur"],
  ["couture", "couturier", "couturiere"], ["demenagement", "demenageur"],
];
function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function categoryKey(value: string) {
  const norm = normalized(value);
  const group = categoryGroups.find(items => items.some(item => norm === item || norm.startsWith(item + " ")));
  return group?.[0] ?? norm;
}
export function matchesProfession(category: string, provider: { category: string; jobTitle: string }) {
  const key = categoryKey(category);
  if (!key || ["autre", "autres", "services", "coordonnees masquees"].includes(key)) return false;
  // La catégorie professionnelle validée prévaut sur le titre libre.
  // Les anciennes fiches génériques utilisent le métier validé comme repli.
  const approvedCategory = categoryKey(provider.category);
  if (approvedCategory && !["autre", "autres", "services"].includes(approvedCategory)) return approvedCategory === key;
  return categoryKey(provider.jobTitle) === key;
}
