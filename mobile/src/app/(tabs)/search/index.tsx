import TirePumpIcon from "../../../components/TirePumpIcon";
// mobile/src/app/(tabs)/search/index.tsx

import * as Icons from "lucide-react-native";
import { matchesVulcanisateurSearch } from "../../../constants/service-category-aliases";
import * as Location from "expo-location";
import { Href, router, useLocalSearchParams } from "expo-router";
import {
  BriefcaseBusiness,
  Code2, Brush, PlugZap, Car, Camera, Hammer, Construction,
  ChevronRight,
  Filter,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import {
  getSearchSuggestions,
  GlobalSuggestion,
} from "../../../services/search.service";

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",

  dark: "#082354",
  text: "#334155",
  muted: "#64748B",
  lightMuted: "#94A3B8",

  border: "#E2E8F0",

  primary: "#005BC4",
  primaryDark: "#0A4DA3",
  primaryLight: "#EFF6FF",

  success: "#16A34A",
  successLight: "#ECFDF5",

  danger: "#DC2626",
  dangerLight: "#FEF2F2",
};

const POPULAR_CATEGORIES = [
  "Développement",
  "Graphisme",
  "Électricité",
  "Plomberie",
  "Vulcanisateur",
  "Mécanique",
  "Photographie",
  "Menuiserie",
  "Maçonnerie",
];

const CATEGORY_VISUALS = [
  { Icon: Code2, color: "#2563EB", bg: "#EFF6FF" },
  { Icon: Brush, color: "#9333EA", bg: "#F3E8FF" },
  { Icon: PlugZap, color: "#A16207", bg: "#FEF9C3" },
  { Icon: Wrench, color: "#0891B2", bg: "#CFFAFE" },
  { Icon: TirePumpIcon, color: "#475569", bg: "#F1F5F9" },
  { Icon: Car, color: "#475569", bg: "#F1F5F9" },
  { Icon: Camera, color: "#DB2777", bg: "#FCE7F3" },
  { Icon: Hammer, color: "#EA580C", bg: "#FFEDD5" },
  { Icon: Construction, color: "#059669", bg: "#D1FAE5" },
];

const POPULAR_CITIES = [
  "Bamako",
  "Sikasso",
  "Ségou",
  "Kayes",
  "Mopti",
  "Koulikoro",
];

const LOCAL_SERVICES = [
  "Développement",
  "Graphisme",
  "Maintenance informatique",
  "Réseaux",
  "Téléphonie",
  "Cybersécurité",
  "Création de sites web",
  "Installation de logiciels",
  "Récupération de données",
  "Assistance informatique",
  "Maçonnerie",
  "Menuiserie",
  "Carrelage",
  "Peinture",
  "Architecture",
  "Plâtrerie",
  "Soudure",
  "Ferronnerie",
  "Étanchéité",
  "Charpente",
  "Électricité",
  "Plomberie",
  "Climatisation",
  "Installation solaire",
  "Vidéosurveillance",
  "Installation satellite",
  "Réparation électroménager",
  "Installation de pompes",
  "Groupes électrogènes",
  "Serrurerie",
  "Transport",
  "Livraison",
  "Déménagement",
  "Chauffeur",
  "Transport de marchandises",
  "Manutention",
  "Location de véhicules",
  "Courses et commissions",
  "Transit et douane",
  "Entreposage",
  "Mécanique",
  "Diagnostic automobile",
  "Électricité automobile",
  "Vulcanisateur",
  "Lavage automobile",
  "Carrosserie",
  "Peinture automobile",
  "Réparation moto",
  "Vidange",
  "Dépannage automobile",
  "Nettoyage",
  "Jardinage",
  "Sécurité",
  "Gardiennage",
  "Blanchisserie",
  "Repassage",
  "Désinsectisation",
  "Entretien de piscine",
  "Aide ménagère",
  "Nettoyage de bureaux",
  "Coiffure",
  "Maquillage",
  "Manucure",
  "Massage bien-être",
  "Barbier",
  "Tresses",
  "Pédicure",
  "Soins esthétiques",
  "Coaching sportif",
  "Conseil en image",
  "Photographie",
  "Vidéographie",
  "Montage vidéo",
  "Sonorisation",
  "Animation DJ",
  "Décoration événementielle",
  "Organisation de mariage",
  "Location de matériel événementiel",
  "Maître de cérémonie",
  "Impression événementielle",
  "Formation",
  "Soutien scolaire",
  "Cours de langues",
  "Formation bureautique",
  "Formation professionnelle",
  "Cours de conduite",
  "Coaching professionnel",
  "Initiation informatique",
  "Cours de musique",
  "Aide à la rédaction",
  "Comptabilité",
  "Secrétariat",
  "Saisie de données",
  "Traduction",
  "Marketing digital",
  "Gestion des réseaux sociaux",
  "Conseil en gestion",
  "Gestion de stock",
  "Assistance administrative",
  "Création de CV",
  "Couture",
  "Broderie",
  "Maroquinerie",
  "Cordonnerie",
  "Bijouterie",
  "Poterie",
  "Tapisserie",
  "Fabrication de meubles",
  "Sérigraphie",
  "Retouche de vêtements",
  "Restaurant",
  "Traiteur",
  "Cuisine à domicile",
  "Pâtisserie",
  "Boulangerie",
  "Fast-food",
  "Grillades",
  "Livraison de repas",
  "Jus naturels",
  "Cuisine traditionnelle",
  "Restauration collective",
  "Service de buffet",
  "Maraîchage",
  "Élevage",
  "Irrigation",
  "Entretien de vergers",
  "Transformation alimentaire",
  "Aviculture",
  "Pisciculture",
  "Apiculture",
  "Production agricole",
  "Matériel agricole"
];

const normalizeSearch = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

type ResultType = "MISSIONS" | "PROVIDERS";

type UserLocation = {
  latitude: number;
  longitude: number;
};

type LocationDialogType =
  | "ASK"
  | "BLOCKED"
  | "GPS_DISABLED"
  | "ERROR"
  | null;

function buildResultsRoute(parameters: {
  query?: string;
  category?: string;
  city?: string;
  type?: ResultType;

  latitude?: number;
  longitude?: number;
  radiusKm?: number;
}): Href {
  const values: string[] = [];

  if (parameters.query?.trim()) {
    values.push(
      `query=${encodeURIComponent(
        parameters.query.trim(),
      )}`,
    );
  }

  if (parameters.category?.trim()) {
    values.push(
      `category=${encodeURIComponent(
        parameters.category.trim(),
      )}`,
    );
  }

  if (parameters.city?.trim()) {
    values.push(
      `city=${encodeURIComponent(
        parameters.city.trim(),
      )}`,
    );
  }

  if (parameters.type) {
    values.push(
      `type=${encodeURIComponent(
        parameters.type,
      )}`,
    );
  }

  if (
    parameters.latitude !== undefined &&
    parameters.longitude !== undefined
  ) {
    values.push(
      `latitude=${encodeURIComponent(
        String(parameters.latitude),
      )}`,
    );

    values.push(
      `longitude=${encodeURIComponent(
        String(parameters.longitude),
      )}`,
    );
  }

  if (parameters.radiusKm !== undefined) {
    values.push(
      `radiusKm=${encodeURIComponent(
        String(parameters.radiusKm),
      )}`,
    );
  }

  return values.length > 0
    ? (`/(tabs)/search/resultats?${values.join(
        "&",
      )}` as Href)
    : "/(tabs)/search/resultats";
}

const SUGGESTION_GROUPS = [
  { title: 'Informatique et numérique', color: '#2563EB', bg: '#EFF6FF', items: [['Développement',Icons.Code2],['Graphisme',Icons.Brush],['Maintenance informatique',Icons.Laptop],['Réseaux',Icons.Network],['Téléphonie',Icons.Smartphone],['Cybersécurité',Icons.ShieldCheck],['Création de sites web',Icons.Globe],['Installation de logiciels',Icons.Download],['Récupération de données',Icons.HardDrive],['Assistance informatique',Icons.Headphones]] },
  { title: 'Bâtiment et construction', color: '#EA580C', bg: '#FFF7ED', items: [['Maçonnerie',Icons.Construction],['Menuiserie',Icons.Hammer],['Carrelage',Icons.Grid2X2],['Peinture',Icons.PaintRoller],['Architecture',Icons.Building2],['Plâtrerie',Icons.Layers],['Soudure',Icons.Flame],['Ferronnerie',Icons.Hammer],['Étanchéité',Icons.Droplets],['Charpente',Icons.House]] },
  { title: 'Installation et dépannage', color: '#0891B2', bg: '#ECFEFF', items: [['Électricité',Icons.PlugZap],['Plomberie',Icons.Wrench],['Climatisation',Icons.Snowflake],['Installation solaire',Icons.Sun],['Vidéosurveillance',Icons.Camera],['Installation satellite',Icons.Satellite],['Réparation électroménager',Icons.Wrench],['Installation de pompes',Icons.Droplets],['Groupes électrogènes',Icons.Zap],['Serrurerie',Icons.KeyRound]] },
  { title: 'Transport et logistique', color: '#059669', bg: '#ECFDF5', items: [['Transport',Icons.Truck],['Livraison',Icons.Package],['Déménagement',Icons.Boxes],['Chauffeur',Icons.Car],['Transport de marchandises',Icons.Truck],['Manutention',Icons.Package],['Location de véhicules',Icons.Car],['Courses et commissions',Icons.ShoppingBag],['Transit et douane',Icons.ClipboardList],['Entreposage',Icons.Warehouse]] },
  { title: 'Automobile et mécanique', color: '#475569', bg: '#F1F5F9', items: [['Mécanique',Icons.Wrench],['Diagnostic automobile',Icons.Gauge],['Électricité automobile',Icons.Zap],['Vulcanisateur',TirePumpIcon],['Lavage automobile',Icons.Droplets],['Carrosserie',Icons.Car],['Peinture automobile',Icons.PaintRoller],['Réparation moto',Icons.Bike],['Vidange',Icons.Droplets],['Dépannage automobile',Icons.Truck]] },
  { title: 'Entretien et services à domicile', color: '#0D9488', bg: '#F0FDFA', items: [['Nettoyage',Icons.Sparkles],['Jardinage',Icons.Sprout],['Sécurité',Icons.ShieldCheck],['Gardiennage',Icons.Shield],['Blanchisserie',Icons.Shirt],['Repassage',Icons.Shirt],['Désinsectisation',Icons.Bug],['Entretien de piscine',Icons.Waves],['Aide ménagère',Icons.House],['Nettoyage de bureaux',Icons.Building2]] },
  { title: 'Beauté et bien-être', color: '#DB2777', bg: '#FDF2F8', items: [['Coiffure',Icons.Scissors],['Maquillage',Icons.Brush],['Manucure',Icons.Hand],['Massage bien-être',Icons.HeartHandshake],['Barbier',Icons.Scissors],['Tresses',Icons.Scissors],['Pédicure',Icons.Footprints],['Soins esthétiques',Icons.Sparkles],['Coaching sportif',Icons.Dumbbell],['Conseil en image',Icons.UserRound]] },
  { title: 'Événementiel et audiovisuel', color: '#7C3AED', bg: '#F5F3FF', items: [['Photographie',Icons.Camera],['Vidéographie',Icons.Video],['Montage vidéo',Icons.Film],['Sonorisation',Icons.Speaker],['Animation DJ',Icons.Music],['Décoration événementielle',Icons.PartyPopper],['Organisation de mariage',Icons.Heart],['Location de matériel événementiel',Icons.Package],['Maître de cérémonie',Icons.Mic],['Impression événementielle',Icons.Printer]] },
  { title: 'Formation et accompagnement', color: '#4F46E5', bg: '#EEF2FF', items: [['Formation',Icons.GraduationCap],['Soutien scolaire',Icons.BookOpen],['Cours de langues',Icons.Languages],['Formation bureautique',Icons.Laptop],['Formation professionnelle',Icons.BriefcaseBusiness],['Cours de conduite',Icons.Car],['Coaching professionnel',Icons.Users],['Initiation informatique',Icons.Monitor],['Cours de musique',Icons.Music],['Aide à la rédaction',Icons.PenLine]] },
  { title: 'Commerce et administration', color: '#B45309', bg: '#FFFBEB', items: [['Comptabilité',Icons.Calculator],['Secrétariat',Icons.FileText],['Saisie de données',Icons.Keyboard],['Traduction',Icons.Languages],['Marketing digital',Icons.Megaphone],['Gestion des réseaux sociaux',Icons.Share2],['Conseil en gestion',Icons.BriefcaseBusiness],['Gestion de stock',Icons.Boxes],['Assistance administrative',Icons.ClipboardList],['Création de CV',Icons.FileText]] },
  { title: 'Artisanat et confection', color: '#9333EA', bg: '#FAF5FF', items: [['Couture',Icons.Scissors],['Broderie',Icons.Shirt],['Maroquinerie',Icons.ShoppingBag],['Cordonnerie',Icons.Footprints],['Bijouterie',Icons.Gem],['Poterie',Icons.Brush],['Tapisserie',Icons.Armchair],['Fabrication de meubles',Icons.Hammer],['Sérigraphie',Icons.Printer],['Retouche de vêtements',Icons.Shirt]] },
  { title: 'Restauration et alimentation', color: '#C2410C', bg: '#FFEDD5', items: [['Restaurant',Icons.Utensils],['Traiteur',Icons.ChefHat],['Cuisine à domicile',Icons.CookingPot],['Pâtisserie',Icons.Cake],['Boulangerie',Icons.Sandwich],['Fast-food',Icons.Pizza],['Grillades',Icons.Flame],['Livraison de repas',Icons.Bike],['Jus naturels',Icons.GlassWater],['Cuisine traditionnelle',Icons.Soup],['Restauration collective',Icons.UtensilsCrossed],['Service de buffet',Icons.ConciergeBell]] },
  { title: 'Agriculture et élevage', color: '#65A30D', bg: '#F7FEE7', items: [['Maraîchage',Icons.Sprout],['Élevage',Icons.Leaf],['Irrigation',Icons.Droplets],['Entretien de vergers',Icons.Trees],['Transformation alimentaire',Icons.Package],['Aviculture',Icons.Bird],['Pisciculture',Icons.Fish],['Apiculture',Icons.Flower],['Production agricole',Icons.Wheat],['Matériel agricole',Icons.Tractor]] },
] as const;
type SuggestionVisual = { Icon: typeof Icons.BriefcaseBusiness | typeof TirePumpIcon; color: string; bg: string };
const suggestionVisuals = new Map<string, SuggestionVisual>();
for (const group of SUGGESTION_GROUPS) {
  for (const [name, Icon] of group.items) {
    suggestionVisuals.set(normalizeSearch(name), { Icon, color: group.color, bg: group.bg });
  }
}
const aliases = [
  ["electric", "Électricité"], ["plomb", "Plomberie"],
  ["developp|programmeur|informatic", "Développement"],
  ["vulcanis|pneu|crevaison", "Vulcanisateur"],
  ["mecan|garagiste", "Mécanique"], ["coiff", "Coiffure"],
  ["cuisin", "Cuisine à domicile"], ["restaur", "Restaurant"],
  ["menuis", "Menuiserie"], ["macon", "Maçonnerie"],
  ["photograph", "Photographie"], ["graph|designer", "Graphisme"],
  ["chauffeur|conducteur", "Chauffeur"], ["coutur|tailleur", "Couture"],
  ["comptab", "Comptabilité"], ["peintr", "Peinture"],
  ["jardin", "Jardinage"], ["nettoy", "Nettoyage"],
  ["boulanger", "Boulangerie"], ["patissi", "Pâtisserie"],
  ["climatis|frigorist", "Climatisation"], ["livreur", "Livraison"],
  ["soudeur", "Soudure"], ["serrurier", "Serrurerie"],
  ["formateur", "Formation"], ["traducteur", "Traduction"],
];
function findSuggestionVisual(raw: string): SuggestionVisual | undefined {
  const label = normalizeSearch(raw);
  const exact = suggestionVisuals.get(label);
  if (exact) return exact;
  // Prefer the most specific catalogue label (e.g. electricite automobile).
  const match = [...suggestionVisuals.entries()]
    .filter(([name]) => label.includes(name))
    .sort((a, b) => b[0].length - a[0].length)[0];
  if (match) return match[1];
  for (const [pattern, name] of aliases) {
    if (new RegExp("(?:^|\\s)(?:" + pattern + ")").test(label)) {
      return suggestionVisuals.get(normalizeSearch(name));
    }
  }
  return undefined;
}
function getSuggestionVisual(suggestion: GlobalSuggestion): SuggestionVisual {
  const fallback = { Icon: Icons.BriefcaseBusiness, color: COLORS.primary, bg: COLORS.primaryLight };
  if (suggestion.type === "PROVIDER") return { ...fallback, Icon: Icons.UserRound };
  if (suggestion.type === "CITY") return { ...fallback, Icon: Icons.MapPin };
  return findSuggestionVisual(suggestion.label || "") ?? fallback;
}
function getSuggestionIcon(suggestion: GlobalSuggestion) {
  const { Icon, color } = getSuggestionVisual(suggestion);
  return <Icon size={22} color={color} strokeWidth={1.8} />;
}

export default function SearchScreen() {
  const params = useLocalSearchParams<{
    type?: string;
    query?: string;
    category?: string;
    city?: string;
    filters?: string;
    latitude?: string;
    longitude?: string;
  }>();

  const [activeType, setActiveType] = useState<ResultType>(
    params.type === "PROVIDERS" ? "PROVIDERS" : "MISSIONS",
  );

  const [search, setSearch] =
    useState(params.query ?? "");

  const [
    suggestions,
    setSuggestions,
  ] = useState<
    GlobalSuggestion[]
  >([]);

  const [
    loadingSuggestions,
    setLoadingSuggestions,
  ] = useState(false);

  const [
    showSuggestions,
    setShowSuggestions,
  ] = useState(false);

  const [
    showFilters,
    setShowFilters,
  ] = useState(params.filters === "1");

  const [
    selectedCategory,
    setSelectedCategory,
  ] = useState(params.category ?? "");

  const [
    selectedCity,
    setSelectedCity,
  ] = useState(params.city ?? "");

  const [
    location,
    setLocation,
  ] =
    useState<UserLocation | null>(() => {
      if (!params.latitude?.trim() || !params.longitude?.trim()) return null;
      const latitude = Number(params.latitude);
      const longitude = Number(params.longitude);
      return Number.isFinite(latitude) && Number.isFinite(longitude) &&
        Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
        ? { latitude, longitude }
        : null;
    });

  const [
    loadingLocation,
    setLoadingLocation,
  ] = useState(false);

  /*
   * Boîte de dialogue localisation
   */
  const [
    locationDialog,
    setLocationDialog,
  ] =
    useState<LocationDialogType>(
      null,
    );

  /*
   * ============================================================
   * SUGGESTIONS
   * ============================================================
   */

  useEffect(() => {
    const value = search.trim();
    if (!value) {
      setSuggestions([]);
      setLoadingSuggestions(false);
      return;
    }
    const q = normalizeSearch(value);
    const local: GlobalSuggestion[] = LOCAL_SERVICES
      .filter(name => normalizeSearch(name).includes(q) || (name === "Vulcanisateur" && matchesVulcanisateurSearch(value)))
      .slice(0, 8)
      .map(name => ({ type: "PROFESSION", value: name, label: name, subtitle: "Service" }));
    setSuggestions(local);
    setLoadingSuggestions(value.length >= 2);
    if (value.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await getSearchSuggestions(value);
        if (cancelled) return;
        const remote = Array.isArray(response) ? response : [];
        const merged = [...remote, ...local.filter(item => !remote.some(r => r.type === item.type && normalizeSearch(r.value) === normalizeSearch(item.value)))];
        setSuggestions(merged);
      } catch (error) {
        if (!cancelled) console.warn("Suggestions API :", error);
      } finally {
        if (!cancelled) setLoadingSuggestions(false);
      }
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [search]);

  const visibleSuggestions = useMemo(
    () => suggestions.filter(suggestion =>
      (suggestion.type !== "PROVIDER" || activeType === "PROVIDERS") &&
      (suggestion.type !== "MISSION" || activeType === "MISSIONS"),
    ).slice(0, 12),
    [suggestions, activeType],
  );

  const activeFilterCount =
    useMemo(
      () =>
        Number(
          Boolean(
            selectedCategory,
          ),
        ) +
        Number(
          Boolean(
            selectedCity,
          ),
        ),
      [
        selectedCategory,
        selectedCity,
      ],
    );

  /*
   * ============================================================
   * OUVERTURE DES RÉSULTATS
   * ============================================================
   */

  function openResultsWithLocation(
    newLocation: UserLocation,
    forcedValue?: string,
    type: ResultType = activeType,
  ) {
    Keyboard.dismiss();

    setShowSuggestions(false);

    router.push(
      buildResultsRoute({
        query:
          forcedValue ??
          search,

        category:
          selectedCategory,

        city:
          selectedCity,

        type,

        latitude:
          newLocation.latitude,

        longitude:
          newLocation.longitude,

        radiusKm: 25,
      }),
    );
  }

  function openResultsWithoutLocation(
    forcedValue?: string,
    type: ResultType = activeType,
  ) {
    Keyboard.dismiss();

    setShowSuggestions(false);

    router.push(
      buildResultsRoute({
        query:
          forcedValue ??
          search,

        category:
          selectedCategory,

        city:
          selectedCity,

        type,
      }),
    );
  }

  function openResults(
    forcedValue?: string,
    type: ResultType = activeType,
  ) {
    Keyboard.dismiss();

    setShowSuggestions(false);

    router.push(
      buildResultsRoute({
        query:
          forcedValue ??
          search,

        category:
          selectedCategory,

        city:
          selectedCity,

        type,

        ...(location
          ? {
              latitude:
                location.latitude,

              longitude:
                location.longitude,

              radiusKm: 25,
            }
          : {}),
      }),
    );
  }

  /*
   * ============================================================
   * RECHERCHE DEPUIS LE CLAVIER
   * ============================================================
   *
   * Si la localisation est déjà disponible :
   * → recherche directe.
   *
   * Sinon :
   * → vraie boîte de dialogue.
   */

  function handleKeyboardSearch() {
    Keyboard.dismiss();

    setShowSuggestions(false);

    if (location) {
      openResultsWithLocation(
        location,
      );

      return;
    }

    setLocationDialog(
      "ASK",
    );
  }

  /*
   * ============================================================
   * CONTINUER SANS LOCALISATION
   * ============================================================
   */

  function continueWithoutLocation() {
    setLocationDialog(
      null,
    );

    openResultsWithoutLocation();
  }

  /*
   * ============================================================
   * ACTIVER LA LOCALISATION
   * ============================================================
   */

  async function activateLocationAndSearch() {
    try {
      setLoadingLocation(
        true,
      );

      /*
       * Fermer la première boîte.
       */
      setLocationDialog(
        null,
      );

      const currentPermission =
        await Location.getForegroundPermissionsAsync();

      let finalStatus =
        currentPermission.status;

      /*
       * Permission bloquée définitivement.
       */
      if (
        finalStatus !== "granted" &&
        currentPermission.canAskAgain ===
          false
      ) {
        setLocationDialog(
          "BLOCKED",
        );

        return;
      }

      /*
       * Demander la permission.
       */
      if (
        finalStatus !== "granted"
      ) {
        const permission =
          await Location.requestForegroundPermissionsAsync();

        finalStatus =
          permission.status;
      }

      /*
       * Le client refuse.
       *
       * On réouvre notre propre boîte,
       * aucune Alert JS.
       */
      if (
        finalStatus !== "granted"
      ) {
        setLocationDialog(
          "BLOCKED",
        );

        return;
      }

      /*
       * Vérification du GPS.
       */
      let servicesEnabled =
        await Location.hasServicesEnabledAsync();

      /*
       * Android :
       * proposer le mode haute précision.
       */
      if (
        Platform.OS === "android"
      ) {
        try {
          await Location.enableNetworkProviderAsync();

          servicesEnabled =
            await Location.hasServicesEnabledAsync();
        } catch {
          /*
           * On continue.
           */
        }
      }

      if (!servicesEnabled) {
        setLocationDialog(
          "GPS_DISABLED",
        );

        return;
      }

      /*
       * Essayer une position récente.
       */
      let newLocation:
        | UserLocation
        | null = null;

      try {
        const lastPosition =
          await Location.getLastKnownPositionAsync({
            maxAge:
              5 * 60 * 1000,

            requiredAccuracy:
              1000,
          });

        if (lastPosition) {
          newLocation = {
            latitude:
              lastPosition.coords
                .latitude,

            longitude:
              lastPosition.coords
                .longitude,
          };
        }
      } catch {
        /*
         * On essayera la position actuelle.
         */
      }

      /*
       * Pas de dernière position connue :
       * demander la position actuelle.
       */
      if (!newLocation) {
        const currentPosition =
          await Location.getCurrentPositionAsync({
            accuracy:
              Location.Accuracy.Balanced,
          });

        newLocation = {
          latitude:
            currentPosition.coords
              .latitude,

          longitude:
            currentPosition.coords
              .longitude,
        };
      }

      /*
       * Mémoriser la position.
       */
      setLocation(
        newLocation,
      );

      /*
       * Ouvrir immédiatement les résultats.
       *
       * On utilise directement newLocation
       * plutôt que d'attendre setLocation().
       */
      openResultsWithLocation(
        newLocation,
      );
    } catch (error) {
      console.error(
        "Erreur localisation :",
        error,
      );

      setLocationDialog(
        "ERROR",
      );
    } finally {
      setLoadingLocation(
        false,
      );
    }
  }

  /*
   * ============================================================
   * SUGGESTIONS
   * ============================================================
   */

  const selectSuggestion = (
    suggestion: GlobalSuggestion,
  ) => {
    Keyboard.dismiss();

    setShowSuggestions(
      false,
    );

    if (
      suggestion.type ===
        "PROVIDER" &&
      suggestion.id
    ) {
      router.push(
        `/(tabs)/provider/${suggestion.id}` as Href,
      );

      return;
    }

    if (suggestion.type === "MISSION" && suggestion.id) {
      router.push(`/(tabs)/mission/${suggestion.id}` as Href);
      return;
    }

    if (
      suggestion.type ===
      "CITY"
    ) {
      setSelectedCity(
        suggestion.value,
      );

      router.push(
        buildResultsRoute({
          city:
            suggestion.value,

          type: activeType,

          ...(location
            ? {
                latitude:
                  location.latitude,

                longitude:
                  location.longitude,

                radiusKm: 25,
              }
            : {}),
        }),
      );

      return;
    }

    router.push(buildResultsRoute({
      ...(suggestion.type === "CATEGORY" || POPULAR_CATEGORIES.some(category => normalizeSearch(category) === normalizeSearch(suggestion.value))
        ? { category: suggestion.value }
        : { query: suggestion.value }),
      city: selectedCity,
      type: activeType,
      ...(location ? { ...location, radiusKm: 25 } : {}),
    }));
  };

  /*
   * ============================================================
   * UI
   * ============================================================
   */

  return (
    <View style={styles.page}>
      <ScrollView
        contentContainerStyle={
          styles.content
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={
          false
        }
      >
        <View style={styles.hero}>
          <View style={styles.heroHeading}>
            <Text style={styles.title}>Que recherchez-vous ?</Text>
            <Search size={30} color="#93C5FD" />
          </View>
        {/* RECHERCHE */}

        <View
          style={styles.searchRow}
        >
          <View
            style={styles.searchBox}
          >
            <Search
              size={19}
              color={COLORS.muted}
            />

            <TextInput
              value={search}
              onChangeText={(
                value,
              ) => {
                setSearch(value);

                setShowSuggestions(
                  value.trim()
                    .length > 0,
                );
              }}
              style={
                styles.searchInput
              }
              placeholder={activeType === "MISSIONS" ? "Rechercher une mission..." : "Rechercher un prestataire..."}
              placeholderTextColor={
                COLORS.lightMuted
              }
              onFocus={() => setShowSuggestions(Boolean(search.trim()))}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              enterKeyHint="search"
              onSubmitEditing={
                handleKeyboardSearch
              }
            />

            {search.length >
              0 && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setSearch("");

                  setSuggestions(
                    [],
                  );

                  setShowSuggestions(
                    false,
                  );
                }}
              >
                <X
                  size={16}
                  color={
                    COLORS.muted
                  }
                />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.filterButton,

              activeFilterCount >
                0 &&
                styles.filterButtonActive,
            ]}
            onPress={() => {
              Keyboard.dismiss();
              setShowSuggestions(false);
              setShowFilters(true);
            }}
          >
            <SlidersHorizontal
              size={20}
              color={
                activeFilterCount >
                0
                  ? COLORS.white
                  : COLORS.primary
              }
            />
          </TouchableOpacity>
        </View>

        </View>

        {/* Le type est disponible avant toute recherche. */}
        <View style={styles.typeTabs}>
          {([
            { value: "MISSIONS", label: "Missions" },
            { value: "PROVIDERS", label: "Prestataires" },
          ] as const).map(({ value, label }) => (
            <TouchableOpacity
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeType === value }}
              activeOpacity={0.82}
              style={[styles.typeTab, activeType === value && styles.typeTabActive]}
              onPress={() => setActiveType(value)}
            >
              <Text style={[styles.typeTabText, activeType === value && styles.typeTabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.browseButton}
          activeOpacity={0.8}
          accessibilityRole="button"
          onPress={() => openResults()}
        >
          <Text style={styles.browseButtonText}>
            {activeType === "MISSIONS" ? "Afficher les missions" : "Afficher les prestataires"}
          </Text>
          <ChevronRight size={18} color={COLORS.primary} />
        </TouchableOpacity>

        {/* SUGGESTIONS */}

        {showSuggestions &&
          Boolean(
            search.trim(),
          ) && (
            <View
              style={
                styles.suggestionsBox
              }
            >
              {loadingSuggestions && visibleSuggestions.length === 0 ? (
                <View
                  style={
                    styles.loadingSuggestion
                  }
                >
                  <ActivityIndicator
                    size="small"
                    color={
                      COLORS.primary
                    }
                  />

                  <Text
                    style={
                      styles.smallText
                    }
                  >
                    Recherche...
                  </Text>
                </View>
              ) : visibleSuggestions.length >
                0 ? (
                visibleSuggestions.map(
                  (
                    suggestion,
                    index,
                  ) => (
                    <TouchableOpacity
                      key={`${suggestion.type}-${suggestion.id ?? suggestion.value}-${index}`}
                      activeOpacity={
                        0.84
                      }
                      style={
                        styles.suggestion
                      }
                      onPress={() =>
                        selectSuggestion(
                          suggestion,
                        )
                      }
                    >
                      <View
                        style={
                          [styles.suggestionIcon, { backgroundColor: getSuggestionVisual(suggestion).bg }]
                        }
                      >
                        {getSuggestionIcon(
                          suggestion,
                        )}
                      </View>

                      <View
                        style={
                          styles.suggestionTextBox
                        }
                      >
                        <Text
                          style={
                            styles.suggestionTitle
                          }
                          numberOfLines={
                            1
                          }
                        >
                          {
                            suggestion.label
                          }
                        </Text>

                        <Text
                          style={
                            styles.smallText
                          }
                          numberOfLines={
                            1
                          }
                        >
                          {
                            suggestion.subtitle
                          }
                        </Text>
                      </View>

                      <ChevronRight
                        size={17}
                        color="#CBD5E1"
                      />
                    </TouchableOpacity>
                  ),
                )
              ) : (
                <View
                  style={
                    styles.loadingSuggestion
                  }
                >
                  <Text
                    style={
                      styles.smallText
                    }
                  >
                    Aucune suggestion trouvée.
                  </Text>
                </View>
              )}
            </View>
          )}

        <TouchableOpacity style={styles.nearby} activeOpacity={0.8}
          disabled={loadingLocation}
          onPress={() => location ? openResultsWithLocation(location) : setLocationDialog("ASK")}>
          {loadingLocation ? <ActivityIndicator color={COLORS.primary} /> : <LocateFixed size={23} color={COLORS.primary} />}
          <Text style={styles.nearbyText}>Près de moi</Text>
          <ChevronRight size={19} color={COLORS.primary} />
        </TouchableOpacity>

        {/* CATEGORIES */}

        <View
          style={
            styles.sectionHeader
          }
        >
          <Text
            style={
              styles.sectionTitle
            }
          >
            Services populaires
          </Text>
          <TouchableOpacity onPress={() => router.push("/services" as Href)}>
            <Text style={styles.sectionLink}>Voir plus</Text>
          </TouchableOpacity>
        </View>

        <View
          style={styles.catalogGrid}
        >
          {POPULAR_CATEGORIES.map(
            (category, index) => {
              const { Icon, color, bg } = CATEGORY_VISUALS[index];
              return (
              <TouchableOpacity
                key={category}
                activeOpacity={0.82}
                style={
                  styles.serviceTile
                }
                onPress={() => {
                  if (location) {
                    router.push(
                      buildResultsRoute({
                        category,

                        type: activeType,

                        latitude:
                          location.latitude,

                        longitude:
                          location.longitude,

                        radiusKm: 25,
                      }),
                    );
                  } else {
                    router.push(
                      buildResultsRoute({
                        category,

                        type: activeType,
                      }),
                    );
                  }
                }}
              >
                <View style={[styles.tileIcon, { backgroundColor: bg }]}>
                  <Icon size={25} color={color} strokeWidth={1.8} />
                </View>

                <Text
                  style={
                    styles.tileText
                  }
                >
                  {category}
                </Text>
              </TouchableOpacity>
            ); },
          )}
        </View>

        {/* VILLES */}

        <View
          style={
            styles.sectionHeader
          }
        >
          <Text
            style={
              styles.sectionTitle
            }
          >
            Explorer par ville
          </Text>
        </View>

        <View
          style={styles.catalogGrid}
        >
          {POPULAR_CITIES.map(
            (city) => (
              <TouchableOpacity
                key={city}
                activeOpacity={0.82}
                style={
                  styles.cityTile
                }
                onPress={() =>
                  router.push(
                    buildResultsRoute({
                      city,

                      type: activeType,
                    }),
                  )
                }
              >
                <MapPin
                  size={23}
                  color={
                    COLORS.primary
                  }
                />

                <Text
                  style={
                    styles.tileText
                  }
                >
                  {city}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </View>
      </ScrollView>

      {/* ====================================================== */}
      {/* BOÎTE DE DIALOGUE LOCALISATION */}
      {/* ====================================================== */}

      <Modal
        visible={
          locationDialog !==
          null
        }
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() =>
          setLocationDialog(
            null,
          )
        }
      >
        <View
          style={
            styles.dialogOverlay
          }
        >
          <TouchableOpacity
            activeOpacity={1}
            style={
              styles.dialogBackdrop
            }
            onPress={() =>
              setLocationDialog(
                null,
              )
            }
          />

          <View
            style={
              styles.dialogCard
            }
          >
            <TouchableOpacity
              activeOpacity={0.8}
              style={
                styles.dialogClose
              }
              onPress={() =>
                setLocationDialog(
                  null,
                )
              }
            >
              <X
                size={19}
                color={COLORS.dark}
              />
            </TouchableOpacity>

            <View
              style={
                styles.dialogIcon
              }
            >
              <LocateFixed
                size={29}
                color={
                  locationDialog ===
                  "ERROR"
                    ? COLORS.danger
                    : COLORS.primary
                }
              />
            </View>

            {locationDialog ===
              "ASK" && (
              <>
                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Prestataires à proximité
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  Activez le GPS pour trouver les prestataires proches.
                </Text>

                <View
                  style={
                    styles.dialogInfoBox
                  }
                >
                  <MapPin
                    size={17}
                    color={
                      COLORS.primary
                    }
                  />

                  <Text
                    style={
                      styles.dialogInfoText
                    }
                  >
                    Votre position améliore les résultats.
                  </Text>
                </View>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={
                      0.84
                    }
                    style={
                      styles.secondaryButton
                    }
                    onPress={
                      continueWithoutLocation
                    }
                  >
                    <Text
                      style={
                        styles.secondaryButtonText
                      }
                    >
                      Plus tard
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={
                      0.86
                    }
                    style={
                      styles.primaryButton
                    }
                    onPress={() =>
                      void activateLocationAndSearch()
                    }
                    disabled={
                      loadingLocation
                    }
                  >
                    {loadingLocation ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          COLORS.white
                        }
                      />
                    ) : (
                      <>
                        <LocateFixed
                          size={17}
                          color={
                            COLORS.white
                          }
                        />

                        <Text
                          style={
                            styles.primaryButtonText
                          }
                        >
                          Activer
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            {locationDialog ===
              "BLOCKED" && (
              <>
                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Autorisation nécessaire
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  Autorisez la localisation dans les paramètres.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={
                      0.84
                    }
                    style={
                      styles.secondaryButton
                    }
                    onPress={
                      continueWithoutLocation
                    }
                  >
                    <Text
                      style={
                        styles.secondaryButtonText
                      }
                    >
                      Continuer sans
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={
                      0.86
                    }
                    style={
                      styles.primaryButton
                    }
                    onPress={async () => {
                      try {
                        await Linking.openSettings();

                        setLocationDialog(
                          null,
                        );
                      } catch {
                        setLocationDialog(
                          "ERROR",
                        );
                      }
                    }}
                  >
                    <Text
                      style={
                        styles.primaryButtonText
                      }
                    >
                      Paramètres
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {locationDialog ===
              "GPS_DISABLED" && (
              <>
                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Activez le GPS
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  Activez le GPS puis réessayez.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={
                      0.84
                    }
                    style={
                      styles.secondaryButton
                    }
                    onPress={
                      continueWithoutLocation
                    }
                  >
                    <Text
                      style={
                        styles.secondaryButtonText
                      }
                    >
                      Continuer sans
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={
                      0.86
                    }
                    style={
                      styles.primaryButton
                    }
                    onPress={async () => {
                      setLocationDialog(
                        null,
                      );

                      await activateLocationAndSearch();
                    }}
                  >
                    <Text
                      style={
                        styles.primaryButtonText
                      }
                    >
                      Réessayer
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {locationDialog ===
              "ERROR" && (
              <>
                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Localisation indisponible
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  Vous pouvez continuer sans localisation.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={
                      0.84
                    }
                    style={
                      styles.secondaryButton
                    }
                    onPress={() =>
                      setLocationDialog(
                        null,
                      )
                    }
                  >
                    <Text
                      style={
                        styles.secondaryButtonText
                      }
                    >
                      Fermer
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={
                      0.86
                    }
                    style={
                      styles.primaryButton
                    }
                    onPress={
                      continueWithoutLocation
                    }
                  >
                    <Text
                      style={
                        styles.primaryButtonText
                      }
                    >
                      Continuer
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ====================================================== */}
      {/* FILTRES */}
      {/* ====================================================== */}

      <Modal
        visible={
          showFilters
        }
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() =>
          setShowFilters(
            false,
          )
        }
      >
        <SafeAreaProvider style={styles.modalSafeAreaProvider}>
          <SafeAreaView style={styles.modalOverlay} edges={["top", "bottom", "left", "right"]}>
            <View style={styles.modalViewport}>
          <TouchableOpacity
            activeOpacity={1}
            style={
              styles.modalBackdrop
            }
            onPress={() =>
              setShowFilters(
                false,
              )
            }
          />

          <View
            style={styles.modal}
          >
            <View
              style={
                styles.filterHeader
              }
            >
              <Text
                style={
                  styles.modalTitle
                }
              >
                Filtres
              </Text>

              <TouchableOpacity
                style={
                  styles.filterClose
                }
                onPress={() =>
                  setShowFilters(
                    false,
                  )
                }
              >
                <X
                  size={19}
                  color={
                    COLORS.dark
                  }
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.filterBody}
              contentContainerStyle={styles.filterBodyContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
            <Text
              style={
                styles.filterTitle
              }
            >
              Catégorie
            </Text>

            <View
              style={styles.grid}
            >
              {POPULAR_CATEGORIES.map(
                (value) => (
                  <TouchableOpacity
                    key={value}
                    style={[
                      styles.filterChip,

                      selectedCategory ===
                        value &&
                        styles.selectedChip,
                    ]}
                    onPress={() =>
                      setSelectedCategory(
                        selectedCategory ===
                          value
                          ? ""
                          : value,
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.filterChipText,

                        selectedCategory ===
                          value &&
                          styles.selectedChipText,
                      ]}
                    >
                      {value}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>

            <Text
              style={
                styles.filterTitle
              }
            >
              Ville
            </Text>

            <View
              style={styles.grid}
            >
              {POPULAR_CITIES.map(
                (value) => (
                  <TouchableOpacity
                    key={value}
                    style={[
                      styles.filterChip,

                      selectedCity ===
                        value &&
                        styles.selectedChip,
                    ]}
                    onPress={() =>
                      setSelectedCity(
                        selectedCity ===
                          value
                          ? ""
                          : value,
                      )
                    }
                  >
                    <Text
                      style={[
                        styles.filterChipText,

                        selectedCity ===
                          value &&
                          styles.selectedChipText,
                      ]}
                    >
                      {value}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>

            </ScrollView>

            <View
              style={
                styles.modalFooter
              }
            >
              <TouchableOpacity
                style={
                  styles.resetButton
                }
                onPress={() => {
                  setSelectedCategory(
                    "",
                  );

                  setSelectedCity(
                    "",
                  );
                }}
              >
                <Text
                  style={
                    styles.resetText
                  }
                >
                  Réinitialiser
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={
                  styles.applyButton
                }
                onPress={() => {
                  setShowFilters(
                    false,
                  );

                  if (location) {
                    openResults();
                  } else {
                    setLocationDialog(
                      "ASK",
                    );
                  }
                }}
              >
                <Filter
                  size={17}
                  color={
                    COLORS.white
                  }
                />

                <Text
                  style={
                    styles.applyText
                  }
                >
                  Afficher
                </Text>
              </TouchableOpacity>
            </View>
          </View>
            </View>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: "#082354", borderRadius: 22, padding: 14 },
  heroHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  nearby: { marginTop: 12, backgroundColor: "#EAF3FC", borderRadius: 15, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  nearbyText: { flex: 1, color: COLORS.primary, fontSize: 14, fontWeight: "800" },
  sectionLink: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
  catalogGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  serviceTile: { width: "25%", alignItems: "center", paddingHorizontal: 3, minHeight: 82 },
  tileIcon: { width: 54, height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  tileText: { color: COLORS.dark, fontSize: 11, fontWeight: "600", textAlign: "center", marginTop: 6 },
  cityTile: { width: "33.33%", alignItems: "center", paddingVertical: 13, borderRadius: 12, backgroundColor: "#FFFFFF", borderWidth: 3, borderColor: COLORS.background },

  page: {
    flex: 1,
    backgroundColor:
      COLORS.background,
  },

  content: {
    paddingHorizontal: 17,
    paddingTop: 18,
    paddingBottom: 120,
  },

  title: {
    flex: 1,
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "900",
  },

  subtitle: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
  },

  searchRow: {
    marginTop: 14,
    flexDirection: "row",
    gap: 8,
  },

  searchBox: {
    flex: 1,
    minWidth: 0,
    height: 58,
    paddingHorizontal: 15,
    borderRadius: 15,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: COLORS.dark,
    fontWeight: "500",
    paddingVertical: 12,
  },

  filterButton: {
    width: 58,
    height: 58,
    borderRadius: 15,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  filterButtonActive: {
    backgroundColor:
      COLORS.primary,
  },

  typeTabs: {
    marginTop: 14,
    padding: 4,
    borderRadius: 16,
    backgroundColor: "#E9EEF8",
    flexDirection: "row",
    gap: 4,
  },
  typeTab: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  typeTabActive: {
    backgroundColor: COLORS.primary,
  },
  typeTabText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  typeTabTextActive: {
    color: COLORS.white,
  },
  browseButton: {
    minHeight: 44,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  browseButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
  },

  suggestionsBox: {
    marginTop: 10,
    borderRadius: 16,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    overflow: "hidden",
  },

  suggestion: {
    minHeight: 68,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor:
      "#F1F5F9",
    paddingVertical: 10,
  },

  suggestionIcon: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 13,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  suggestionTextBox: {
    flex: 1,
    minWidth: 0,
  },

  suggestionTitle: {
    color: COLORS.dark,
    fontSize: 15,
    fontWeight: "700",
  },

  loadingSuggestion: {
    minHeight: 68,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  smallText: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 12,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 12,
  },

  sectionTitle: {
    color: COLORS.dark,
    fontSize: 16,
    fontWeight: "900",
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  chip: {
    minHeight: 41,
    paddingHorizontal: 11,
    borderRadius: 13,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  chipText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "800",
  },

  /*
   * ==========================================================
   * DIALOGUE LOCALISATION
   * ==========================================================
   */

  dialogOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor:
      "rgba(15,23,42,0.55)",
  },

  dialogBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },

  dialogCard: {
    width: "100%",
    maxWidth: 390,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    borderRadius: 28,
    backgroundColor:
      COLORS.white,

    elevation: 14,

    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.2,
    shadowRadius: 24,
  },

  dialogClose: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },

  dialogIcon: {
    width: 62,
    height: 62,
    marginBottom: 17,
    borderRadius: 20,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  dialogTitle: {
    paddingRight: 30,
    color: COLORS.dark,
    fontSize: 20,
    lineHeight: 27,
    fontWeight: "900",
  },

  dialogDescription: {
    marginTop: 9,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    fontWeight: "600",
  },

  dialogInfoBox: {
    marginTop: 17,
    padding: 12,
    borderRadius: 15,
    backgroundColor:
      COLORS.primaryLight,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },

  dialogInfoText: {
    flex: 1,
    color:
      COLORS.primaryDark,
    fontSize: 10,
    lineHeight: 16,
    fontWeight: "700",
  },

  dialogButtons: {
    marginTop: 22,
    flexDirection: "row",
    gap: 9,
  },

  secondaryButton: {
    flex: 1,
    minHeight: 47,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "900",
    textAlign: "center",
  },

  primaryButton: {
    flex: 1.2,
    minHeight: 47,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor:
      COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "900",
    textAlign: "center",
  },

  /*
   * ==========================================================
   * FILTRES
   * ==========================================================
   */

  modalSafeAreaProvider: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.4)",
  },
  modalViewport: {
    flex: 1,
    minHeight: 0,
    justifyContent: "flex-end",
  },

  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },

  modal: {
    maxHeight: "100%",
    minHeight: 0,
    flexShrink: 1,
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor:
      COLORS.white,
  },

  filterHeader: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent:
      "space-between",
  },

  filterClose: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    color: COLORS.dark,
    fontSize: 19,
    fontWeight: "900",
  },

  filterBody: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  filterBodyContent: {
    paddingBottom: 4,
  },
  filterTitle: {
    marginTop: 20,
    marginBottom: 10,
    color: COLORS.dark,
    fontSize: 12,
    fontWeight: "900",
  },

  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor:
      COLORS.border,
  },

  selectedChip: {
    backgroundColor:
      COLORS.primary,
    borderColor:
      COLORS.primary,
  },

  filterChipText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "800",
  },

  selectedChipText: {
    color: COLORS.white,
  },

  modalFooter: {
    flexShrink: 0,
    marginTop: 16,
    flexDirection: "row",
    gap: 10,
  },

  resetButton: {
    flex: 1,
    minHeight: 47,
    borderRadius: 14,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  resetText: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "900",
  },

  applyButton: {
    flex: 1.4,
    minHeight: 47,
    borderRadius: 14,
    backgroundColor:
      COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  applyText: {
    color: COLORS.white,
    fontWeight: "900",
    fontSize: 11,
  },
});