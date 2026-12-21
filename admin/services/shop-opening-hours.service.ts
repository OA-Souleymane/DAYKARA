
import { API_URL } from "./api.config";

// =====================================================
// TYPES
// =====================================================

export type OpeningStatus =
  | "OPEN"
  | "CLOSED"
  | "UNKNOWN";

export type ShopOpeningHour = {
  id?: string;
  shopId?: string;

  dayOfWeek: number;
  dayLabel?: string;

  opensAt: string | null;
  closesAt: string | null;

  isClosed: boolean | null;
  isConfigured?: boolean;
  closesNextDay?: boolean;
};

export type OpeningHourPayload = {
  dayOfWeek: number;

  opensAt: string | null;
  closesAt: string | null;

  isClosed: boolean;
};

export type SetOpeningHoursPayload = {
  hours: OpeningHourPayload[];
};

export type UpdateOpeningHourPayload = {
  opensAt?: string | null;
  closesAt?: string | null;
  isClosed?: boolean;
};

export type ShopOpeningStatus = {
  shopId?: string;

  status: OpeningStatus;
  isOpen: boolean | null;

  dayOfWeek: number;
  dayLabel: string;

  currentTime: string;
  timezone: string;

  opensAt?: string | null;
  closesAt?: string | null;

  closesNextDay?: boolean;
  closingSoon?: boolean;

  minutesUntilClosing?: number | null;
  minutesUntilOpening?: number | null;

  nextOpeningAt?: string | null;
  nextOpeningDay?: string | null;
  nextOpeningTime?: string | null;

  closingAt?: string | null;

  message: string;
};

export type ShopOpeningHoursResponse = {
  shopId: string;
  shopName?: string;

  timezone: string;
  isConfigured: boolean;

  hours: ShopOpeningHour[];

  openingStatus: ShopOpeningStatus;
};

export type OpeningHoursMutationResponse =
  ShopOpeningHoursResponse & {
    message: string;
  };

export type DeleteOpeningHoursResponse = {
  message: string;
  deletedCount: number;

  shopId?: string;
  openingStatus?: ShopOpeningStatus;
};

// =====================================================
// CONSTANTES
// =====================================================

export const SHOP_TIMEZONE = "Africa/Bamako";

export const DAYS_OF_WEEK = [
  { value: 1, label: "Lundi", short: "Lun" },
  { value: 2, label: "Mardi", short: "Mar" },
  { value: 3, label: "Mercredi", short: "Mer" },
  { value: 4, label: "Jeudi", short: "Jeu" },
  { value: 5, label: "Vendredi", short: "Ven" },
  { value: 6, label: "Samedi", short: "Sam" },
  { value: 7, label: "Dimanche", short: "Dim" },
] as const;

export const OPENING_STATUS_LABELS: Record<
  OpeningStatus,
  string
> = {
  OPEN: "Ouvert actuellement",
  CLOSED: "Fermé actuellement",
  UNKNOWN: "Horaires non renseignés",
};

export const OPENING_STATUS_STYLES: Record<
  OpeningStatus,
  string
> = {
  OPEN:
    "bg-emerald-50 text-emerald-700 border-emerald-100",

  CLOSED:
    "bg-red-50 text-red-600 border-red-100",

  UNKNOWN:
    "bg-slate-100 text-slate-600 border-slate-200",
};

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = 10080;

// =====================================================
// AUTHENTIFICATION
// =====================================================

function getAccessToken(): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Session administrateur indisponible."
    );
  }

  const token =
    localStorage.getItem("access_token");

  if (!token) {
    throw new Error(
      "Veuillez vous connecter."
    );
  }

  return token;
}

// =====================================================
// REQUÊTES API
// =====================================================

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  authenticated = true
): Promise<T> {
  const headers = new Headers(
    options.headers
  );

  headers.set(
    "Accept",
    "application/json"
  );

  if (authenticated) {
    headers.set(
      "Authorization",
      `Bearer ${getAccessToken()}`
    );
  }

  if (options.body) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers,
      cache: "no-store",
    }
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Votre session a expiré. Veuillez vous reconnecter."
      );
    }

    if (response.status === 403) {
      throw new Error(
        "Vous n'avez pas les autorisations nécessaires."
      );
    }

    if (response.status === 404) {
      throw new Error(
        "La boutique est introuvable."
      );
    }

    const message = data?.message;

    throw new Error(
      Array.isArray(message)
        ? message.join("\n")
        : typeof message === "string"
          ? message
          : "Une erreur est survenue."
    );
  }

  return data as T;
}

// =====================================================
// RÉCUPÉRER LES HORAIRES ADMINISTRATIFS
// =====================================================

export async function getManagedShopOpeningHours(
  shopId: string
): Promise<ShopOpeningHoursResponse> {
  return apiRequest<ShopOpeningHoursResponse>(
    `/shops/${encodeURIComponent(shopId)}/opening-hours/manage`
  );
}

// =====================================================
// RÉCUPÉRER LES HORAIRES PUBLICS
// =====================================================

export async function getPublicShopOpeningHours(
  shopId: string
): Promise<ShopOpeningHoursResponse> {
  return apiRequest<ShopOpeningHoursResponse>(
    `/shops/${encodeURIComponent(shopId)}/opening-hours`,
    {},
    false
  );
}

// =====================================================
// RÉCUPÉRER LE STATUT PUBLIC
// =====================================================

export async function getShopOpeningStatus(
  shopId: string
): Promise<ShopOpeningStatus> {
  return apiRequest<ShopOpeningStatus>(
    `/shops/${encodeURIComponent(shopId)}/opening-status`,
    {},
    false
  );
}

// =====================================================
// ENREGISTRER TOUS LES HORAIRES
// =====================================================

export async function setShopOpeningHours(
  shopId: string,
  payload: SetOpeningHoursPayload
): Promise<OpeningHoursMutationResponse> {
  const validationError =
    validateOpeningHours(payload.hours);

  if (validationError) {
    throw new Error(validationError);
  }

  return apiRequest<OpeningHoursMutationResponse>(
    `/shops/${encodeURIComponent(shopId)}/opening-hours`,
    {
      method: "PUT",

      body: JSON.stringify({
        hours: normalizeOpeningHours(
          payload.hours
        ),
      }),
    }
  );
}

// =====================================================
// MODIFIER LES HORAIRES D'UN JOUR
// =====================================================

export async function updateShopOpeningHour(
  shopId: string,
  dayOfWeek: number,
  payload: UpdateOpeningHourPayload
): Promise<OpeningHoursMutationResponse> {
  if (
    !Number.isInteger(dayOfWeek) ||
    dayOfWeek < 1 ||
    dayOfWeek > 7
  ) {
    throw new Error(
      "Le jour sélectionné est invalide."
    );
  }

  return apiRequest<OpeningHoursMutationResponse>(
    `/shops/${encodeURIComponent(shopId)}/opening-hours/${dayOfWeek}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// =====================================================
// SUPPRIMER TOUS LES HORAIRES
// =====================================================

export async function deleteShopOpeningHours(
  shopId: string
): Promise<DeleteOpeningHoursResponse> {
  return apiRequest<DeleteOpeningHoursResponse>(
    `/shops/${encodeURIComponent(shopId)}/opening-hours`,
    {
      method: "DELETE",
    }
  );
}

// =====================================================
// LIBELLÉ D'UN JOUR
// =====================================================

export function getDayLabel(
  dayOfWeek: number
): string {
  return (
    DAYS_OF_WEEK.find(
      (day) => day.value === dayOfWeek
    )?.label || "Jour inconnu"
  );
}

// =====================================================
// VALIDATION D'UNE HEURE
// =====================================================

export function isValidTime(
  value?: string | null
): value is string {
  if (!value) return false;

  return /^([01]\d|2[0-3]):[0-5]\d$/.test(
    value
  );
}

// =====================================================
// CONVERSION HEURE EN MINUTES
// =====================================================

export function timeToMinutes(
  value: string
): number {
  if (!isValidTime(value)) {
    throw new Error(
      "Le format de l'heure est invalide."
    );
  }

  const [hours, minutes] =
    value.split(":").map(Number);

  return hours * 60 + minutes;
}

// =====================================================
// HORAIRES DE NUIT
// =====================================================

export function closesNextDay(
  opensAt?: string | null,
  closesAt?: string | null
): boolean {
  if (
    !isValidTime(opensAt) ||
    !isValidTime(closesAt)
  ) {
    return false;
  }

  return (
    timeToMinutes(closesAt) <
    timeToMinutes(opensAt)
  );
}

// =====================================================
// FORMATAGE DES HEURES
// =====================================================

export function formatOpeningTime(
  value?: string | null
): string {
  if (!isValidTime(value)) {
    return "—";
  }

  const [hours, minutes] =
    value.split(":");

  return `${hours}h${minutes}`;
}

export function formatOpeningHourRange(
  hour: ShopOpeningHour
): string {
  if (
    hour.isConfigured === false ||
    hour.isClosed == null
  ) {
    return "Non renseigné";
  }

  if (hour.isClosed) {
    return "Fermé";
  }

  if (
    !isValidTime(hour.opensAt) ||
    !isValidTime(hour.closesAt)
  ) {
    return "Non renseigné";
  }

  const nextDay = closesNextDay(
    hour.opensAt,
    hour.closesAt
  );

  return (
    `${formatOpeningTime(hour.opensAt)} - ` +
    `${formatOpeningTime(hour.closesAt)}` +
    (nextDay ? " (+1 jour)" : "")
  );
}

// =====================================================
// HORAIRES PAR DÉFAUT
// =====================================================

export function createDefaultOpeningHours():
  OpeningHourPayload[] {
  return DAYS_OF_WEEK.map((day) => ({
    dayOfWeek: day.value,

    opensAt:
      day.value === 7
        ? null
        : "08:00",

    closesAt:
      day.value === 7
        ? null
        : day.value === 6
          ? "13:00"
          : "18:00",

    isClosed: day.value === 7,
  }));
}

// =====================================================
// HORAIRES TOUS LES JOURS
// =====================================================

export function createEverydayOpeningHours(
  opensAt = "08:00",
  closesAt = "18:00"
): OpeningHourPayload[] {
  return DAYS_OF_WEEK.map((day) => ({
    dayOfWeek: day.value,
    opensAt,
    closesAt,
    isClosed: false,
  }));
}

// =====================================================
// FERMER TOUS LES JOURS
// =====================================================

export function createClosedOpeningHours():
  OpeningHourPayload[] {
  return DAYS_OF_WEEK.map((day) => ({
    dayOfWeek: day.value,
    opensAt: null,
    closesAt: null,
    isClosed: true,
  }));
}

// =====================================================
// CONVERTIR LA RÉPONSE API EN FORMULAIRE
// =====================================================

export function openingHoursToForm(
  hours: ShopOpeningHour[]
): OpeningHourPayload[] {
  return DAYS_OF_WEEK.map((day) => {
    const existing = hours.find(
      (hour) =>
        hour.dayOfWeek === day.value
    );

    if (
      !existing ||
      existing.isConfigured === false ||
      existing.isClosed == null
    ) {
      return {
        dayOfWeek: day.value,
        opensAt: null,
        closesAt: null,
        isClosed: true,
      };
    }

    return {
      dayOfWeek: day.value,

      opensAt: existing.isClosed
        ? null
        : existing.opensAt,

      closesAt: existing.isClosed
        ? null
        : existing.closesAt,

      isClosed: existing.isClosed,
    };
  });
}

// =====================================================
// NORMALISATION
// =====================================================

export function normalizeOpeningHours(
  hours: OpeningHourPayload[]
): OpeningHourPayload[] {
  return hours
    .map((hour) => ({
      dayOfWeek: hour.dayOfWeek,

      opensAt: hour.isClosed
        ? null
        : hour.opensAt,

      closesAt: hour.isClosed
        ? null
        : hour.closesAt,

      isClosed: hour.isClosed,
    }))
    .sort(
      (a, b) =>
        a.dayOfWeek - b.dayOfWeek
    );
}

// =====================================================
// DUPLIQUER LES HORAIRES
// =====================================================

export function copyOpeningHours(
  hours: OpeningHourPayload[],
  sourceDay: number,
  targetDays: number[]
): OpeningHourPayload[] {
  const source = hours.find(
    (hour) =>
      hour.dayOfWeek === sourceDay
  );

  if (!source) {
    throw new Error(
      "Le jour source est introuvable."
    );
  }

  return hours.map((hour) => {
    if (
      !targetDays.includes(
        hour.dayOfWeek
      )
    ) {
      return { ...hour };
    }

    return {
      dayOfWeek: hour.dayOfWeek,

      opensAt: source.isClosed
        ? null
        : source.opensAt,

      closesAt: source.isClosed
        ? null
        : source.closesAt,

      isClosed: source.isClosed,
    };
  });
}

// =====================================================
// DURÉE D'OUVERTURE D'UN JOUR
// =====================================================

export function getOpeningDuration(
  hour: OpeningHourPayload
): number {
  if (
    hour.isClosed ||
    !isValidTime(hour.opensAt) ||
    !isValidTime(hour.closesAt)
  ) {
    return 0;
  }

  const start =
    timeToMinutes(hour.opensAt);

  const end =
    timeToMinutes(hour.closesAt);

  if (start === end) {
    return 0;
  }

  return end < start
    ? MINUTES_PER_DAY - start + end
    : end - start;
}

// =====================================================
// FORMATAGE D'UNE DURÉE
// =====================================================

export function formatDuration(
  minutes: number
): string {
  const total = Math.max(
    0,
    Math.floor(minutes)
  );

  const hours = Math.floor(
    total / 60
  );

  const remainingMinutes =
    total % 60;

  if (hours === 0) {
    return `${remainingMinutes} min`;
  }

  if (remainingMinutes === 0) {
    return `${hours} h`;
  }

  return (
    `${hours} h ` +
    `${remainingMinutes} min`
  );
}

// =====================================================
// STATISTIQUES HEBDOMADAIRES
// =====================================================

export function getOpeningHoursStatistics(
  hours: OpeningHourPayload[]
) {
  const openDays = hours.filter(
    (hour) => !hour.isClosed
  ).length;

  const closedDays = hours.filter(
    (hour) => hour.isClosed
  ).length;

  const nightDays = hours.filter(
    (hour) =>
      !hour.isClosed &&
      closesNextDay(
        hour.opensAt,
        hour.closesAt
      )
  ).length;

  const totalMinutes = hours.reduce(
    (total, hour) =>
      total + getOpeningDuration(hour),
    0
  );

  return {
    openDays,
    closedDays,
    nightDays,

    totalMinutes,

    totalHours:
      totalMinutes / 60,

    formattedDuration:
      formatDuration(totalMinutes),
  };
}

// =====================================================
// VALIDATION D'UN JOUR
// =====================================================

export function validateOpeningHour(
  hour: OpeningHourPayload
): string | null {
  if (
    !Number.isInteger(hour.dayOfWeek) ||
    hour.dayOfWeek < 1 ||
    hour.dayOfWeek > 7
  ) {
    return "Le jour est invalide.";
  }

  const day = getDayLabel(
    hour.dayOfWeek
  );

  if (
    typeof hour.isClosed !== "boolean"
  ) {
    return `${day} : statut invalide.`;
  }

  if (hour.isClosed) {
    return null;
  }

  if (!isValidTime(hour.opensAt)) {
    return (
      `${day} : veuillez renseigner ` +
      "une heure d'ouverture valide."
    );
  }

  if (!isValidTime(hour.closesAt)) {
    return (
      `${day} : veuillez renseigner ` +
      "une heure de fermeture valide."
    );
  }

  if (
    hour.opensAt === hour.closesAt
  ) {
    return (
      `${day} : les heures d'ouverture ` +
      "et de fermeture doivent être différentes."
    );
  }

  return null;
}

// =====================================================
// DÉTECTION DES CHEVAUCHEMENTS
// =====================================================

type OpeningInterval = {
  dayOfWeek: number;
  start: number;
  end: number;
};

export function validateOpeningOverlaps(
  hours: OpeningHourPayload[]
): string | null {
  const intervals: OpeningInterval[] =
    [];

  for (const hour of hours) {
    if (
      hour.isClosed ||
      !isValidTime(hour.opensAt) ||
      !isValidTime(hour.closesAt)
    ) {
      continue;
    }

    const offset =
      (hour.dayOfWeek - 1) *
      MINUTES_PER_DAY;

    const start =
      timeToMinutes(hour.opensAt);

    const end =
      timeToMinutes(hour.closesAt);

    intervals.push({
      dayOfWeek: hour.dayOfWeek,

      start: offset + start,

      end:
        offset +
        end +
        (
          end < start
            ? MINUTES_PER_DAY
            : 0
        ),
    });
  }

  // Ajouter la semaine suivante pour
  // vérifier le passage dimanche-lundi.

  const extendedIntervals = [
    ...intervals,

    ...intervals.map((interval) => ({
      ...interval,

      start:
        interval.start +
        MINUTES_PER_WEEK,

      end:
        interval.end +
        MINUTES_PER_WEEK,
    })),
  ].sort(
    (a, b) => a.start - b.start
  );

  for (
    let i = 1;
    i < extendedIntervals.length;
    i++
  ) {
    const previous =
      extendedIntervals[i - 1];

    const current =
      extendedIntervals[i];

    if (
      current.start < previous.end
    ) {
      return (
        "Les horaires du " +
        getDayLabel(previous.dayOfWeek) +
        " chevauchent ceux du " +
        getDayLabel(current.dayOfWeek) +
        "."
      );
    }
  }

  return null;
}

// =====================================================
// VALIDATION DE LA SEMAINE
// =====================================================

export function validateOpeningHours(
  hours: OpeningHourPayload[]
): string | null {
  if (
    !Array.isArray(hours) ||
    hours.length !== 7
  ) {
    return (
      "Les horaires des sept jours " +
      "doivent être renseignés."
    );
  }

  const uniqueDays = new Set(
    hours.map(
      (hour) => hour.dayOfWeek
    )
  );

  if (uniqueDays.size !== 7) {
    return (
      "Chaque jour doit être " +
      "renseigné une seule fois."
    );
  }

  for (const hour of hours) {
    const error =
      validateOpeningHour(hour);

    if (error) {
      return error;
    }
  }

  return validateOpeningOverlaps(
    hours
  );
}

// =====================================================
// JOUR ACTUEL AU MALI
// =====================================================

export function getCurrentDayOfWeek(
  now = new Date()
): number {
  const weekday =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        weekday: "long",
        timeZone: SHOP_TIMEZONE,
      }
    ).format(now);

  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  return days.indexOf(weekday) + 1;
}

// =====================================================
// HEURE ACTUELLE AU MALI
// =====================================================

export function getCurrentShopTime(
  now = new Date()
): string {
  return new Intl.DateTimeFormat(
    "en-GB",
    {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: SHOP_TIMEZONE,
    }
  ).format(now);
}

// =====================================================
// LIBELLÉ DU STATUT
// =====================================================

export function getOpeningStatusLabel(
  openingStatus?: ShopOpeningStatus | null
): string {
  if (
    !openingStatus ||
    openingStatus.status === "UNKNOWN"
  ) {
    return "Horaires non renseignés";
  }

  if (
    openingStatus.status === "OPEN" &&
    openingStatus.closingSoon
  ) {
    return "Ferme bientôt";
  }

  return (
    OPENING_STATUS_LABELS[
      openingStatus.status
    ]
  );
}

// =====================================================
// STYLE DU STATUT
// =====================================================

export function getOpeningStatusStyle(
  openingStatus?: ShopOpeningStatus | null
): string {
  if (!openingStatus) {
    return OPENING_STATUS_STYLES.UNKNOWN;
  }

  if (
    openingStatus.status === "OPEN" &&
    openingStatus.closingSoon
  ) {
    return (
      "bg-amber-50 text-amber-700 " +
      "border-amber-100"
    );
  }

  return (
    OPENING_STATUS_STYLES[
      openingStatus.status
    ] ||
    OPENING_STATUS_STYLES.UNKNOWN
  );
}

// =====================================================
// MESSAGE D'OUVERTURE
// =====================================================

export function getOpeningStatusMessage(
  openingStatus?: ShopOpeningStatus | null
): string {
  if (!openingStatus) {
    return (
      "Les horaires d'ouverture " +
      "ne sont pas renseignés."
    );
  }

  if (
    openingStatus.status === "UNKNOWN"
  ) {
    return (
      openingStatus.message ||
      "Horaires non renseignés."
    );
  }

  if (
    openingStatus.status === "OPEN"
  ) {
    if (
      openingStatus.closingSoon &&
      openingStatus.minutesUntilClosing != null
    ) {
      return (
        "Ferme dans " +
        formatDuration(
          openingStatus.minutesUntilClosing
        )
      );
    }

    if (openingStatus.closesAt) {
      return (
        "Ferme à " +
        formatOpeningTime(
          openingStatus.closesAt
        ) +
        (
          openingStatus.closesNextDay
            ? " demain"
            : ""
        )
      );
    }

    return "La boutique est ouverte.";
  }

  if (
    openingStatus.nextOpeningDay &&
    openingStatus.nextOpeningTime
  ) {
    return (
      "Prochaine ouverture : " +
      openingStatus.nextOpeningDay +
      " à " +
      formatOpeningTime(
        openingStatus.nextOpeningTime
      )
    );
  }

  return (
    openingStatus.message ||
    "La boutique est actuellement fermée."
  );
}

// =====================================================
// COMPARER DEUX CONFIGURATIONS
// =====================================================

export function areOpeningHoursEqual(
  first: OpeningHourPayload[],
  second: OpeningHourPayload[]
): boolean {
  return (
    JSON.stringify(
      normalizeOpeningHours(first)
    ) ===
    JSON.stringify(
      normalizeOpeningHours(second)
    )
  );
}
