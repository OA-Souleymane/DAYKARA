// Identical copy in mobile/src/services/mission-contact-policy.ts.
// Heuristics only: never log or return matched personal data.
export type ContactKind = "phone" | "email" | "link" | "social";
export type MissionPublicText = {
  title?: string | null; description?: string | null;
  category?: string | null; city?: string | null; district?: string | null;
};

function normalize(value: string): string {
  const digitStarts = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xe50, 0xed0, 0x1040];
  return value.normalize("NFKD").toLowerCase()
    .replace(/[\p{M}\p{Cf}]/gu, "")
    .replace(/\p{Nd}/gu, digit => {
      const n = digit.codePointAt(0)!;
      const base = digitStarts.find(start => n >= start && n < start + 10);
      return base === undefined ? digit : String(n - base);
    })
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[。｡·]/g, ".");
}

// Supports ordinary French digits and pairs (including septante/nonante).
const small: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
  treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
  septante: 70, huitante: 80, octante: 80, nonante: 90,
};
const unit = "un|une|deux|trois|quatre|cinq|six|sept|huit|neuf";
const teen = "dix(?:[ -]+(?:sept|huit|neuf))?|onze|douze|treize|quatorze|quinze|seize";
const tens = "vingt|trente|quarante|cinquante|soixante|septante|huitante|octante|nonante";
const frenchNumbers = new RegExp(
  "\\b(?:quatre[ -]+vingts?(?:[ -]+(?:" + teen + "|" + unit + "))?" +
  "|soixante[ -]+(?:et[ -]+)?(?:" + teen + ")" +
  "|(?:" + tens + ")(?:[ -]+(?:et[ -]+)?(?:" + unit + "))?" +
  "|" + teen + "|zero|" + unit + ")\\b", "g",
);
function wordsAsDigits(text: string): string {
  return text.replace(frenchNumbers, phrase => {
    const words = phrase.split(/[ -]+/).filter(w => w !== "et");
    let result = 0;
    if (words[0] === "quatre" && /^vingts?$/.test(words[1] || "")) {
      result = 80; words.splice(0, 2);
    }
    for (const word of words) result += small[word] ?? 0;
    return String(result) + " ";
  });
}

function hasPhone(text: string): boolean {
  // Preserve common dates and conventional grouped monetary amounts, not arbitrary
  // strings suffixed by a currency. Budgets belong in the dedicated budget field.
  const cleaned = text
    .replace(/\b(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-](?:19|20)\d{2}\b/g, " DATE ")
    .replace(/\b(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])\b/g, " DATE ")
    .replace(/\b\d{1,3}(?:[ .]\d{3}){1,3}\s*(?:f\s*cfa|fcfa|xof|francs?\s+cfa)\b/g, " MONTANT ");
  // Eight digits in Mali; covers prefixes, longer international numbers,
  // separators, line breaks, punctuation and emoji, plus digit words.
  const phone = /\d(?:[\s\p{P}\p{S}]{0,12}\d){7}/u;
  const words = wordsAsDigits(cleaned);
  // A common evasion uses the same letter between pairs of digits.
  const interleaved = /\b\d{2}[a-z]\d{2}[a-z]\d{2}[a-z]\d{2}\b/;
  const explicitPhone = /\b(?:tel|telephone|numero|whats\s*app|watsapp)\s*[:=]?\s*\+?\d/.test(text);
  return phone.test(cleaned) || phone.test(words) || interleaved.test(cleaned) || (explicitPhone && phone.test(text));
}

function scan(value: string): ContactKind | null {
  const text = normalize(value);
  // E-mail addresses with spaces and common obfuscations such as [at], (arobase), [dot].
  const mail = text.replace(/\s*(?:\[\s*(?:at|arobase|arrobase)\s*\]|\(\s*(?:at|arobase|arrobase)\s*\)|\b(?:arobase|arrobase)\b)\s*/g, "@")
    .replace(/\s*(?:\[\s*(?:dot|point)\s*\]|\(\s*(?:dot|point)\s*\)|\b(?:dot|point)\b)\s*/g, ".");
  if (/[\p{L}\p{N}._%+-]\s*@\s*[\p{L}\p{N}-]/u.test(mail)
      || /[a-z0-9._%+-]\s+(?:at|chez)\s+[a-z0-9-]+\s*\.\s*[a-z]{2,24}\b/.test(mail)) return "email";
  if (/\b(?:https?|ftp|hxxps?)\s*:\s*[/\\]|\bwww\s*\.|\b(?:wa\s*\.\s*me|t\s*\.\s*me|bit\s*\.\s*ly|linktr\s*\.\s*ee)\b/.test(text)
      || /\b[a-z0-9][a-z0-9-]{0,62}\s*\.\s*(?:com|net|org|ml|fr|info|io|me|co|app|biz|dev|africa|link|online|site)\b/.test(text)) return "link";
  if (/(?:^|[\s(])@[a-z0-9_.-]{2,}/.test(text)
      || /\b(?:whats\s*app|watsapp|telegram|facebook|instagram|snapchat|tiktok|messenger|signal|viber)\s*[:=@]\s*\S/.test(text)
      || /\b(?:contactez|appelez|ecrivez|joignez|rejoignez|retrouvez|envoyez|mon|ma|mes)\b[^.!?\n]{0,65}\b(?:whats\s*app|watsapp|telegram|facebook|instagram|snapchat|tiktok|messenger|signal|viber)\b/.test(text)
      || /\b(?:whats\s*app|watsapp|telegram|facebook|instagram|snapchat|tiktok|messenger|signal|viber)\b[^.!?\n]{0,35}\b(?:contactez|appelez|ecrivez|joignez|mon compte|mon pseudo)\b/.test(text)) return "social";
  return hasPhone(text) ? "phone" : null;
}

export function missionContactError(fields: MissionPublicText): string | null {
  const entries = [
    ["titre", fields.title], ["description", fields.description],
    ["catégorie", fields.category], ["ville", fields.city], ["quartier", fields.district],
  ] as const;
  const labels: Record<ContactKind, string> = {
    phone: "un numéro de téléphone", email: "une adresse email",
    link: "un lien externe", social: "un identifiant ou une invitation à contacter hors DAYKARA",
  };
  for (const [label, value] of entries) {
    const kind = scan(value ?? "");
    if (kind) return `Le champ « ${label} » contient probablement ${labels[kind]}. Retirez les coordonnées et utilisez les moyens de contact DAYKARA.`;
  }
  // Catch values deliberately distributed across fields. Do not include the
  // private guestPhone/guestEmail, which are required by the existing flow.
  const kind = scan(entries.map(([, value]) => value ?? "").join(" "));
  return kind ? `Les champs publics contiennent probablement ${labels[kind]}. Retirez les coordonnées et utilisez les moyens de contact DAYKARA.` : null;
}

export const PRIVATE_CONTACT_MARKER = "[Coordonnées masquées]";
const fields = ["title", "description", "category", "city", "district"] as const;
type Field = typeof fields[number];
export type PrivateWorkText = Partial<Record<Field, string>>;

// The exact original is isolated in a separate relation, not in public columns.
export function protectMissionText<T extends MissionPublicText>(input: T): { publicText: T; original: PrivateWorkText | null } {
  const publicText: MissionPublicText = { ...input };
  const original: PrivateWorkText = {};
  for (const key of fields) {
    const value = input[key];
    if (!value || !scan(value)) continue;
    original[key] = value;
    // Keep readable content around straightforward contacts; for ambiguous or
    // obfuscated forms fail closed for the field instead of exposing fragments.
    let masked = value
      .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu, PRIVATE_CONTACT_MARKER)
      .replace(/\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>]+/gi, PRIVATE_CONTACT_MARKER)
      .replace(/(?:^|(?<=[\s(]))@[a-z0-9_.-]{2,}/gi, PRIVATE_CONTACT_MARKER)
      .replace(/\+?\p{Nd}(?:[\s().\-/\p{Cf}\p{M}]{0,12}\p{Nd}){7,}/gu, match => scan(match) === "phone" ? PRIVATE_CONTACT_MARKER : match);
    if (masked === value || scan(masked)) masked = PRIVATE_CONTACT_MARKER;
    publicText[key] = masked;
  }
  // Detect a contact split between otherwise innocent-looking fields.
  for (let i = 0; i < fields.length; i++) {
    for (let j = i + 1; j < fields.length; j++) {
      const span = fields.slice(i, j + 1);
      if (!scan(span.map(key => publicText[key] ?? "").join(" "))) continue;
      for (const key of span) {
        if (input[key]) { original[key] = input[key]!; publicText[key] = PRIVATE_CONTACT_MARKER; }
      }
    }
  }
  // Never return a detected contact even in an unexpected combination.
  if (missionContactError(publicText)) for (const key of fields) {
    if (input[key]) { original[key] = input[key]!; publicText[key] = PRIVATE_CONTACT_MARKER; }
  }
  return { publicText: publicText as T, original: Object.keys(original).length ? original : null };
}

export function readPrivateWorkText(value: unknown): PrivateWorkText | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result: PrivateWorkText = {};
  for (const key of fields) {
    const item = (value as Record<string, unknown>)[key];
    if (typeof item === "string") result[key] = item;
  }
  return Object.keys(result).length ? result : null;
}

export function mergePrivateWorkText<T extends MissionPublicText>(
  publicFields: T, old: unknown, changed: MissionPublicText,
): T {
  const original = readPrivateWorkText(old) ?? {};
  const result: MissionPublicText = { ...publicFields };
  for (const key of fields) {
    // Preserve the private original on unrelated updates, or if a client
    // submits the already masked value from its existing form.
    result[key] = changed[key] === undefined || changed[key] === publicFields[key]
      ? original[key] ?? publicFields[key] : changed[key];
  }
  return result as T;
}
