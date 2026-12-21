import TirePumpIcon from "../../components/TirePumpIcon";
import MissionPhoto from "../../components/MissionPhoto";
// mobile/src/app/(tabs)/index.tsx

import * as Location from "expo-location";
import { Href, router } from "expo-router";
import {
  BriefcaseBusiness,
  Brush,
  CalendarDays,
  Camera,
  Car,
  ChevronRight,
  CircleDollarSign,
  Plus,
  Code2,
  Construction,
  Hammer,
  LocateFixed,
  MapPin,
  PlugZap,
  Star,
  UserRound,
  Wrench,
  Truck,
  Sparkles,
  Snowflake,
  PaintRoller,
  Sprout,
  ShieldCheck,
  Package,
  GraduationCap,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  useWindowDimensions,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../../context/AuthContext";

import type { Mission } from "../../services/missions.service";

import {
  globalSearch,
  SearchProviderProfile,
} from "../../services/search.service";

const COLORS = {
  background: "#FFFFFF",
  white: "#FFFFFF",

  dark: "#082354",
  text: "#334155",
  muted: "#64748B",
  lightMuted: "#94A3B8",

  border: "#E2E8F0",

  primary: "#005BC4",
  primaryDark: "#0A4DA3",
  primaryLight: "#EFF6FF",

  hero: "#F0FDF4",
  heroBorder: "#DCFCE7",
  heroText: "#166534",

  mission: "#0A4DA3",

  success: "#22C55E",
  successLight: "#ECFDF5",

  warning: "#F59E0B",
  warningLight: "#FFFBEB",

  danger: "#EF4444",
  dangerLight: "#FEF2F2",
};

const HERO_IMAGES = [
  { source: require("../../../assets/images/hero-technician.png"), label: "Technicien DAYKARA" },
  { source: require("../../../assets/images/hero-electrician.png"), label: "Électricien DAYKARA" },
  { source: require("../../../assets/images/hero-chef.png"), label: "Cuisinière DAYKARA" },
  { source: require("../../../assets/images/hero-seamstress.png"), label: "Couturière DAYKARA" },
  { source: require("../../../assets/images/hero-shop.png"), label: "Boutique DAYKARA" },
  { source: require("../../../assets/images/hero-electrician-2.png"), label: "Électricien DAYKARA" },
];

const POPULAR_CATEGORIES = [
  "Nettoyage",
  "Climatisation",
  "Électricité",
  "Plomberie",
  "Vulcanisateur",
  "Mécanique",
  "Photographie",
  "Menuiserie",
];


const OTHER_CATEGORIES = [
  "Maçonnerie", "Jardinage", "Peinture", "Développement",
  "Graphisme", "Transport", "Photographie", "Déménagement",
  "Formation",
];

type ResultType =
  | "ALL"
  | "PROVIDERS"
  | "MISSIONS";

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

  if (
    parameters.type &&
    parameters.type !== "ALL"
  ) {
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

  if (values.length === 0) {
    return "/(tabs)/search/resultats";
  }

  return `/(tabs)/search/resultats?${values.join(
    "&",
  )}` as Href;
}

function formatProviderPrice(
  price?: number | null,
): string {
  if (
    price === undefined ||
    price === null ||
    Number.isNaN(Number(price))
  ) {
    return "Sur devis";
  }

  return `${Number(price).toLocaleString(
    "fr-FR",
  )} F`;
}

function formatMissionBudget(
  budget?: number | null,
): string {
  if (
    budget === undefined ||
    budget === null ||
    Number.isNaN(Number(budget))
  ) {
    return "À discuter";
  }

  return `${Number(budget).toLocaleString(
    "fr-FR",
  )} F`;
}

function formatRating(
  rating?: number | null,
): string {
  const value = Number(
    rating ?? 0,
  );

  if (
    Number.isNaN(value) ||
    value <= 0
  ) {
    return "Nouveau";
  }

  return value.toFixed(1);
}

function formatDate(
  value: string,
): string {
  const date = new Date(value);

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return "";
  }

  return new Intl.DateTimeFormat(
    "fr-FR",
    {
      day: "2-digit",
      month: "short",
    },
  ).format(date);
}

function formatDistance(
  distanceKm?: number | null,
): string | null {
  if (
    distanceKm === undefined ||
    distanceKm === null ||
    Number.isNaN(
      Number(distanceKm),
    )
  ) {
    return null;
  }

  const distance =
    Number(distanceKm);

  if (distance < 1) {
    return `${Math.max(
      1,
      Math.round(
        distance * 1000,
      ),
    )} m`;
  }

  if (distance < 10) {
    return `${distance
      .toFixed(1)
      .replace(".", ",")} km`;
  }

  return `${Math.round(
    distance,
  )} km`;
}

function getProviderLocation(
  provider: SearchProviderProfile,
): string {
  const city =
    provider.city?.trim() || "";

  const district =
    provider.district?.trim() || "";

  if (city && district) {
    return `${city}, ${district}`;
  }

  return (
    city ||
    district ||
    "Mali"
  );
}

function getMissionLocation(
  mission: Mission,
): string {
  if (
    mission.district?.trim()
  ) {
    return `${mission.city}, ${mission.district}`;
  }

  return (
    mission.city ||
    "Mali"
  );
}

const CATEGORY_VISUALS = {
  "Transport": { icon: Truck, color: "#005BC4", background: "#EAF3FC" },
  "Nettoyage": { icon: Sparkles, color: "#059669", background: "#ECFDF5" },
  "Climatisation": { icon: Snowflake, color: "#0891B2", background: "#ECFEFF" },
  "Peinture": { icon: PaintRoller, color: "#EA580C", background: "#FFF7ED" },
  "Jardinage": { icon: Sprout, color: "#16A34A", background: "#F0FDF4" },
  "Sécurité": { icon: ShieldCheck, color: "#475569", background: "#F1F5F9" },
  "Déménagement": { icon: Package, color: "#B45309", background: "#FEF3C7" },
  "Formation": { icon: GraduationCap, color: "#7C3AED", background: "#F5F3FF" },
  "Développement": { icon: Code2, color: "#0079E8", background: "#E3F2FF" },
  "Graphisme": { icon: Brush, color: "#A12DB4", background: "#F4E8FA" },
  "Électricité": { icon: PlugZap, color: "#E99A00", background: "#FFF4D9" },
  "Plomberie": { icon: Wrench, color: "#008BB9", background: "#E3F4FA" },
  "Mécanique": { icon: Car, color: "#F36B20", background: "#FFF0E6" },
  "Vulcanisateur": { icon: TirePumpIcon, color: "#475569", background: "#F1F5F9" },
  "Vulcanisation": { icon: TirePumpIcon, color: "#475569", background: "#F1F5F9" },
  "Photographie": { icon: Camera, color: "#5145CD", background: "#EEEBFF" },
  "Menuiserie": { icon: Hammer, color: "#A36B35", background: "#F8EFE5" },
  "Maçonnerie": { icon: Construction, color: "#009B70", background: "#E2F7EF" },
};

function categoryVisual(category: string) {
  return CATEGORY_VISUALS[category as keyof typeof CATEGORY_VISUALS] ??
    { icon: BriefcaseBusiness, color: COLORS.primary, background: COLORS.primaryLight };
}

function getCategoryIcon(category: string, size = 25) {
  const { icon: Icon, color } = categoryVisual(category);
  return <Icon size={size} color={color} strokeWidth={2} />;
}

export default function HomeScreen() {
  const { user, isLoggedIn } = useAuth();
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const [heroIndex, setHeroIndex] = useState(
    () => Math.floor(Math.random() * HERO_IMAGES.length),
  );
  const heroImage = HERO_IMAGES[heroIndex];

  const [
    providers,
    setProviders,
  ] = useState<
    SearchProviderProfile[]
  >([]);

  const [
    missions,
    setMissions,
  ] = useState<Mission[]>([]);


  const [loading, setLoading] =
    useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);


  const [
    loadingLocation,
    setLoadingLocation,
  ] = useState(false);

  const [
    location,
    setLocation,
  ] =
    useState<UserLocation | null>(
      null,
    );

  const [error, setError] =
    useState<string | null>(
      null,
    );





  const [
    locationDialog,
    setLocationDialog,
  ] =
    useState<LocationDialogType>(
      null,
    );

  const loadHomeData = async (
    refresh = false,
    forcedLocation?:
      | UserLocation
      | null,
  ) => {
    try {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      const activeLocation =
        forcedLocation !== undefined
          ? forcedLocation
          : location;

      const response =
        await globalSearch({
          limit: 8,

          ...(activeLocation
            ? {
                latitude:
                  activeLocation.latitude,

                longitude:
                  activeLocation.longitude,

                radiusKm: 25,
              }
            : {}),
        });

      const recommendedProviders =
        response.providers
          .filter(
            (provider) =>
              provider.isVerified ===
                true &&
              provider.verificationStatus ===
                "APPROVED",
          )
          .slice(0, 5);

      setProviders(
        recommendedProviders,
      );

      setMissions(
        response.missions.slice(
          0,
          4,
        ),
      );
    } catch (loadError) {
      console.error(
        "Erreur chargement accueil :",
        loadError,
      );

      setProviders([]);
      setMissions([]);

      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les données de l’accueil.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadHomeData(
      false,
      null,
    );
  }, []);





  /*
   * ============================================================
   * NAVIGATION
   * ============================================================
   */

  const openProviders = (
    withLocation = false,
  ) => {
    router.push(
      buildResultsRoute({
        type: "PROVIDERS",

        ...(withLocation && location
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
  };

  const openMissions = () => {
    router.push(
      buildResultsRoute({
        type: "MISSIONS",
      }),
    );
  };

  const openProvider = (
    providerId: string,
  ) => {
    router.push(
      `/(tabs)/provider/${providerId}` as Href,
    );
  };

  const openMissionDetails = (
    mission: Mission,
  ) => {
    router.push(
      `/(tabs)/mission/${mission.id}` as Href,
    );
  };

  const openCategory = (
    category: string,
  ) => {
    router.push(
      buildResultsRoute({
        category,
        type: "ALL",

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
  };

  const continueWithoutLocation =
    () => {
      setLocationDialog(
        null,
      );

      openProviders(false);
    };

  const activateLocationAndSearch =
    async () => {
      try {
        setLoadingLocation(
          true,
        );

        setLocationDialog(
          null,
        );

        const currentPermission =
          await Location.getForegroundPermissionsAsync();

        let permissionStatus =
          currentPermission.status;

        if (
          permissionStatus !==
            "granted" &&
          currentPermission.canAskAgain ===
            false
        ) {
          setLocationDialog(
            "BLOCKED",
          );

          return;
        }

        if (
          permissionStatus !==
          "granted"
        ) {
          const requestedPermission =
            await Location.requestForegroundPermissionsAsync();

          permissionStatus =
            requestedPermission.status;
        }

        if (
          permissionStatus !==
          "granted"
        ) {
          setLocationDialog(
            "BLOCKED",
          );

          return;
        }

        let servicesEnabled =
          await Location.hasServicesEnabledAsync();

        if (
          Platform.OS ===
          "android"
        ) {
          try {
            await Location.enableNetworkProviderAsync();

            servicesEnabled =
              await Location.hasServicesEnabledAsync();
          } catch {
            // On continue.
          }
        }

        if (
          !servicesEnabled
        ) {
          setLocationDialog(
            "GPS_DISABLED",
          );

          return;
        }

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

          if (
            lastPosition
          ) {
            newLocation = {
              latitude:
                lastPosition.coords.latitude,

              longitude:
                lastPosition.coords.longitude,
            };
          }
        } catch {
          // On passe à la position actuelle.
        }

        if (!newLocation) {
          const current =
            await Location.getCurrentPositionAsync({
              accuracy:
                Location.Accuracy.Balanced,
            });

          newLocation = {
            latitude:
              current.coords.latitude,

            longitude:
              current.coords.longitude,
          };
        }

        setLocation(
          newLocation,
        );

        await loadHomeData(
          false,
          newLocation,
        );

        router.push(
          buildResultsRoute({
            type: "PROVIDERS",

            latitude:
              newLocation.latitude,

            longitude:
              newLocation.longitude,

            radiusKm: 25,
          }),
        );
      } catch (
        locationError
      ) {
        console.error(
          "Erreur localisation accueil :",
          locationError,
        );

        setLocationDialog(
          "ERROR",
        );
      } finally {
        setLoadingLocation(
          false,
        );
      }
    };

  const handleNearby = () => {
    if (location) {
      openProviders(true);
      return;
    }

    setLocationDialog(
      "ASK",
    );
  };

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={
          false
        }
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={
              refreshing
            }
            onRefresh={() => {
              const offset = 1 + Math.floor(Math.random() * (HERO_IMAGES.length - 1));
              setHeroIndex((previous) => (previous + offset) % HERO_IMAGES.length);
              void loadHomeData(true);
            }}
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        {/* BANNIÈRE DAYKARA */}
        <View style={styles.heroBanner}>
          <View style={styles.heroCopy}>
            <Text style={[styles.heroHeading, compact && { fontSize: 15, lineHeight: 18 }]}>
              Trouvez le bon prestataire{" "}
              <Text style={{ color: COLORS.primary }}>pour vos besoins</Text>
            </Text>
            <Text style={styles.heroDescription}>
              Informatique, réparation, installation et bien plus.
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.85}
              style={styles.heroButton}
              onPress={() => router.push("/(tabs)/mission")}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.heroButtonText}>Publier une mission</Text>
            </TouchableOpacity>
          </View>
          <Image
            source={heroImage.source}
            style={styles.heroImage}
            resizeMode="contain"
            accessibilityLabel={heroImage.label}
          />
        </View>

        {isLoggedIn && user?.role === "CLIENT" && (
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.85}
            style={styles.myPrestations} onPress={() => router.push("/mes-prestations" as Href)}>
            <BriefcaseBusiness size={22} color={COLORS.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.myPrestationsTitle}>Mes prestations</Text>
              <Text style={styles.myPrestationsSubtitle}>Suivre mes demandes et missions</Text>
            </View>
            <ChevronRight size={18} color={COLORS.primary} />
          </TouchableOpacity>
        )}
        {/* CATEGORIES */}

        <View
          style={styles.sectionHeader}
        >
          <Text
            style={styles.sectionTitle}
          >
            Services populaires
          </Text>

        </View>

        <View
          style={styles.categories}
        >
          {POPULAR_CATEGORIES.map(
            (category) => (
              <TouchableOpacity
                key={category}
                activeOpacity={0.8}
                style={styles.category}
                onPress={() =>
                  openCategory(
                    category,
                  )
                }
              >
                <View style={[styles.categoryIcon, { backgroundColor: categoryVisual(category).background }]}>
                  {getCategoryIcon(category)}
                </View>

                <Text
                  style={
                    styles.categoryText
                  }
                  numberOfLines={2}
                >
                  {category}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </View>

        {/* AUTRES SERVICES */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Autres</Text>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push("/services" as Href)}
          >
            <Text style={styles.sectionLink}>
              Voir plus
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.categories}>
          {OTHER_CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category}
              activeOpacity={0.8}
              style={styles.category}
              onPress={() => router.push(buildResultsRoute({ query: category, type: "ALL" }))}
            >
              <View style={[styles.categoryIcon, { backgroundColor: categoryVisual(category).background }]}>
                {getCategoryIcon(category)}
              </View>
              <Text style={styles.categoryText} numberOfLines={2}>{category}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* MISSIONS */}

        {!loading &&
          !error &&
          missions.length > 0 && (
            <>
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
                  Missions récentes
                </Text>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={openMissions}
                >
                  <Text
                    style={
                      styles.sectionLink
                    }
                  >
                    Voir tout
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={
                  styles.missionsList
                }
              >
                {missions.map(
                  (mission) => (
                    <TouchableOpacity
                      key={mission.id}
                      activeOpacity={0.84}
                      style={
                        styles.recentMissionCard
                      }
                      onPress={() =>
                        openMissionDetails(
                          mission,
                        )
                      }
                    >
                      <View
                        style={
                          styles.recentMissionHeader
                        }
                      >
                        <View
                          style={
                            styles.recentMissionIcon
                          }
                        >
                          {getCategoryIcon(mission.category || "", 23)}
                        </View>

                        <View
                          style={
                            styles.recentMissionMain
                          }
                        >
                          <Text
                            style={
                              styles.recentMissionTitle
                            }
                            numberOfLines={2}
                          >
                            {
                              mission.title
                            }
                          </Text>

                          <Text
                            style={
                              styles.recentMissionCategory
                            }
                            numberOfLines={1}
                          >
                            {
                              mission.category
                            }
                          </Text>
                        </View>

                        <ChevronRight
                          size={18}
                          color="#CBD5E1"
                        />
                      </View>

                      <MissionPhoto imageUrl={mission.imageUrl} />
                      <Text
                        style={
                          styles.recentMissionDescription
                        }
                        numberOfLines={2}
                      >
                        {
                          mission.description
                        }
                      </Text>

                      <View
                        style={
                          styles.recentMissionChips
                        }
                      >
                        <View
                          style={
                            styles.recentMissionChip
                          }
                        >
                          <MapPin
                            size={12}
                            color={
                              COLORS.muted
                            }
                          />

                          <Text
                            style={
                              styles.recentMissionChipText
                            }
                            numberOfLines={1}
                          >
                            {getMissionLocation(
                              mission,
                            )}
                          </Text>
                        </View>

                        <View
                          style={
                            styles.recentMissionChip
                          }
                        >
                          <CircleDollarSign
                            size={12}
                            color={
                              COLORS.muted
                            }
                          />

                          <Text
                            style={
                              styles.recentMissionChipText
                            }
                          >
                            {formatMissionBudget(
                              mission.budget,
                            )}
                          </Text>
                        </View>

                        <View
                          style={
                            styles.recentMissionChip
                          }
                        >
                          <CalendarDays
                            size={12}
                            color={
                              COLORS.muted
                            }
                          />

                          <Text
                            style={
                              styles.recentMissionChipText
                            }
                          >
                            {formatDate(
                              mission.createdAt,
                            )}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ),
                )}
              </View>
            </>
          )}
      {/* PRESTATAIRES */}

        <View
          style={styles.sectionHeader}
        >
          <Text
            style={styles.sectionTitle}
          >
            {location
              ? "Prestataires près de vous"
              : "Prestataires recommandés"}
          </Text>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              if (location) {
                openProviders(true);
              } else {
                setLocationDialog("ASK");
              }
            }}
          >
            <Text
              style={styles.sectionLink}
            >
              Voir tout
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.nearbyButton} onPress={handleNearby} disabled={loadingLocation}>
          {loadingLocation ? <ActivityIndicator size="small" color={COLORS.primary} /> : <LocateFixed size={16} color={COLORS.primary} />}
          <Text style={styles.sectionLink}>Près de moi</Text>
        </TouchableOpacity>

        {loading ? (
          <View
            style={styles.statusBox}
          >
            <ActivityIndicator
              size="small"
              color={
                COLORS.primary
              }
            />

            <Text
              style={styles.statusText}
            >
              Chargement des recommandations...
            </Text>
          </View>
        ) : error ? (
          <View
            style={styles.errorBox}
          >
            <Text
              style={styles.errorTitle}
            >
              Chargement impossible
            </Text>

            <Text
              style={styles.errorText}
            >
              {error}
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.retryButton}
              onPress={() =>
                void loadHomeData()
              }
            >
              <Text
                style={
                  styles.retryButtonText
                }
              >
                Réessayer
              </Text>
            </TouchableOpacity>
          </View>
        ) : providers.length ===
          0 ? (
          <View
            style={styles.emptyBox}
          >
            <UserRound
              size={28}
              color={COLORS.primary}
            />

            <Text
              style={styles.emptyTitle}
            >
              Aucun prestataire trouvé
            </Text>

            <Text
              style={styles.emptyText}
            >
              Aucun professionnel actif ne correspond actuellement à cette zone.
            </Text>
          </View>
        ) : (
          <View
            style={
              styles.providersList
            }
          >
            {providers.map(
              (provider) => {
                const rating =
                  formatRating(
                    provider.rating,
                  );

                const distance =
                  formatDistance(
                    provider.distanceKm,
                  );

                const providerName =
                  provider.user
                    ?.fullName ||
                  "Prestataire DAYKARA";

                const busy = provider.hasActiveWork === true || provider.availabilityStatus === "BUSY";
                const available = !busy && provider.hasActiveWork === false && provider.isAvailable === true && provider.availabilityStatus === "AVAILABLE";
                return (
                  <TouchableOpacity
                    key={provider.id}
                    activeOpacity={0.84}
                    style={
                      styles.providerCard
                    }
                    onPress={() =>
                      openProvider(
                        provider.id,
                      )
                    }
                  >
                    <View
                      style={styles.avatar}
                    >
                      <Text
                        style={
                          styles.avatarText
                        }
                      >
                        {providerName
                          .charAt(0)
                          .toUpperCase()}
                      </Text>
                    </View>

                    <View
                      style={
                        styles.providerInfo
                      }
                    >
                      <View
                        style={
                          styles.providerNameRow
                        }
                      >
                        <Text
                          style={
                            styles.providerName
                          }
                          numberOfLines={1}
                        >
                          {providerName}
                        </Text>

                        <View
                          style={
                            styles.verifiedBadge
                          }
                        >
                          <Text
                            style={
                              styles.verifiedText
                            }
                          >
                            Validé
                          </Text>
                        </View>
                      </View>

                      <Text
                        style={
                          styles.providerJob
                        }
                        numberOfLines={1}
                      >
                        {
                          provider.jobTitle
                        }
                      </Text>

                      <View
                        style={
                          styles.providerMetaRow
                        }
                      >
                        <MapPin
                          size={12}
                          color={
                            COLORS.muted
                          }
                        />

                        <Text
                          style={
                            styles.providerMeta
                          }
                          numberOfLines={1}
                        >
                          {getProviderLocation(
                            provider,
                          )}
                        </Text>

                        <View
                          style={
                            styles.metaSeparator
                          }
                        />

                        <Star
                          size={12}
                          color={
                            COLORS.warning
                          }
                          fill={
                            rating ===
                            "Nouveau"
                              ? "transparent"
                              : COLORS.warning
                          }
                        />

                        <Text
                          style={
                            styles.providerMeta
                          }
                        >
                          {rating}
                        </Text>
                      </View>

                      <View style={[styles.availabilityBadge, { backgroundColor: busy ? COLORS.warningLight : available ? COLORS.successLight : "#F1F5F9" }]}>
                        <Text style={[styles.availabilityText, { color: busy ? "#92400E" : available ? "#166534" : COLORS.muted }]}>
                          {busy ? "A déjà une mission en cours" : available ? "Disponible" : "Disponibilité non confirmée"}
                        </Text>
                      </View>
                      {distance && (
                        <View
                          style={
                            styles.distanceBadge
                          }
                        >
                          <LocateFixed
                            size={11}
                            color={
                              COLORS.primary
                            }
                          />

                          <Text
                            style={
                              styles.distanceBadgeText
                            }
                          >
                            À {distance}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={
                        styles.priceBox
                      }
                    >
                      <Text
                        style={
                          styles.priceLabel
                        }
                      >
                        Dès
                      </Text>

                      <Text
                        style={styles.price}
                        numberOfLines={1}
                      >
                        {formatProviderPrice(
                          provider.priceFrom,
                        )}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              },
            )}
          </View>
        )}

        </ScrollView>

      {/* ====================================================== */}
      {/* DIALOGUE LOCALISATION */}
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
                size={30}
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
                  Trouvez les prestataires près de vous
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  Activez votre localisation pour afficher en priorité les professionnels les plus proches de votre position.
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
                    Votre position est utilisée uniquement pour améliorer les résultats de recherche.
                  </Text>
                </View>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={0.84}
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
                    activeOpacity={0.86}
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
                  DAYKARA ne peut pas accéder à votre position. Autorisez la localisation dans les paramètres de votre téléphone.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={0.84}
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
                    activeOpacity={0.86}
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
                  Activez votre GPS
                </Text>

                <Text
                  style={
                    styles.dialogDescription
                  }
                >
                  La localisation de votre téléphone est désactivée. Activez-la puis relancez la recherche.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={0.84}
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
                    activeOpacity={0.86}
                    style={
                      styles.primaryButton
                    }
                    onPress={() =>
                      void activateLocationAndSearch()
                    }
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
                  Nous n’avons pas pu récupérer votre position. Vous pouvez continuer votre recherche sans localisation.
                </Text>

                <View
                  style={
                    styles.dialogButtons
                  }
                >
                  <TouchableOpacity
                    activeOpacity={0.84}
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
                    activeOpacity={0.86}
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

    </View>
  );
}

const styles = StyleSheet.create({
  myPrestations: { marginTop: 12, padding: 12, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: COLORS.primaryLight },
  myPrestationsTitle: { color: COLORS.dark, fontSize: 13, fontWeight: "800" },
  myPrestationsSubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  availabilityBadge: { alignSelf: "flex-start", maxWidth: "100%", marginTop: 5, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 8 },
  availabilityText: { fontSize: 9, fontWeight: "700" },
  page: {
    flex: 1,
    minWidth: 0,
    backgroundColor:
      COLORS.background,
    overflow: "hidden",
  },

  scrollView: {
    flex: 1,
    minWidth: 0,
  },

  scrollContent: {
    minWidth: 0,
    paddingHorizontal: 17,
    paddingTop: 14,
    paddingBottom: 115,
  },

  heroBanner: {
    flexDirection: "row", backgroundColor: "#EAF3FC", borderRadius: 20,
    overflow: "hidden", minHeight: 150, alignItems: "center",
  },
  heroCopy: { flex: 1.15, minWidth: 0, padding: 10, justifyContent: "center", zIndex: 1 },
  heroHeading: { color: "#082354", fontSize: 18, lineHeight: 21, fontWeight: "900" },
  heroDescription: { color: "#334155", fontSize: 11, lineHeight: 14, marginTop: 4 },
  heroButton: { backgroundColor: "#005BC4", borderRadius: 11, paddingHorizontal: 8,
    paddingVertical: 7, minHeight: 36, flexDirection: "row", alignItems: "center", gap: 4, marginTop: 7 },
  heroButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", flexShrink: 1 },
  heroImage: { width: "38%", maxWidth: 150, height: 140, marginRight: 6, borderRadius: 12 },
  nearbyButton: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", marginBottom: 10, minHeight: 32 },

  sectionHeader: {
    minWidth: 0,
    marginTop: 23,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
  },

  sectionTitle: {
    flex: 1,
    minWidth: 0,
    color: COLORS.dark,
    fontSize: 18,
    fontWeight: "800",
  },

  sectionLink: {
    flexShrink: 0,
    marginLeft: 10,
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "900",
  },

  categories: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 15 },
  category: { width: "24%", alignItems: "center", minHeight: 82 },
  categoryIcon: { width: "88%", maxWidth: 76, height: 53, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  categoryText: { color: COLORS.dark, fontSize: 10, fontWeight: "700", textAlign: "center", marginTop: 6 },

  providersList: {
    gap: 9,
  },

  providerCard: {
    minWidth: 0,
    padding: 11,
    borderRadius: 19,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },

  avatar: {
    width: 46,
    height: 46,
    flexShrink: 0,
    marginRight: 10,
    borderRadius: 16,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "900",
  },

  providerInfo: {
    flex: 1,
    minWidth: 0,
  },

  providerNameRow: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },

  providerName: {
    flex: 1,
    minWidth: 0,
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  verifiedBadge: {
    flexShrink: 0,
    marginLeft: 5,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor:
      COLORS.successLight,
  },

  verifiedText: {
    color: "#16A34A",
    fontSize: 8,
    fontWeight: "900",
  },

  providerJob: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
  },

  providerMetaRow: {
    minWidth: 0,
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
  },

  providerMeta: {
    flexShrink: 1,
    marginLeft: 3,
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "600",
  },

  metaSeparator: {
    width: 3,
    height: 3,
    flexShrink: 0,
    marginHorizontal: 6,
    borderRadius: 999,
    backgroundColor:
      "#CBD5E1",
  },

  distanceBadge: {
    alignSelf: "flex-start",
    marginTop: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor:
      COLORS.primaryLight,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  distanceBadgeText: {
    color: COLORS.primary,
    fontSize: 8,
    fontWeight: "900",
  },

  priceBox: {
    maxWidth: 83,
    flexShrink: 0,
    marginLeft: 7,
    alignItems: "flex-end",
  },

  priceLabel: {
    color:
      COLORS.lightMuted,
    fontSize: 8,
    fontWeight: "700",
  },

  price: {
    marginTop: 3,
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
  },

  missionsList: {
    gap: 9,
  },

  recentMissionCard: {
    minWidth: 0,
    padding: 13,
    borderRadius: 19,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    overflow: "hidden",
  },

  recentMissionHeader: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },

  recentMissionIcon: {
    width: 42,
    height: 42,
    flexShrink: 0,
    marginRight: 10,
    borderRadius: 14,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  recentMissionMain: {
    flex: 1,
    minWidth: 0,
  },

  recentMissionTitle: {
    color: COLORS.dark,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "800",
  },

  recentMissionCategory: {
    marginTop: 3,
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "800",
  },

  recentMissionDescription: {
    marginTop: 10,
    color: COLORS.text,
    fontSize: 10,
    lineHeight: 16,
    fontWeight: "500",
  },

  recentMissionChips: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  recentMissionChip: {
    maxWidth: "100%",
    minHeight: 28,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor:
      COLORS.background,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  recentMissionChipText: {
    flexShrink: 1,
    color: COLORS.muted,
    fontSize: 8,
    fontWeight: "700",
  },

  statusBox: {
    minHeight: 120,
    padding: 20,
    borderRadius: 18,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  statusText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },

  errorBox: {
    padding: 18,
    borderRadius: 18,
    backgroundColor:
      COLORS.dangerLight,
    borderWidth: 1,
    borderColor:
      "#FECACA",
    alignItems: "center",
  },

  errorTitle: {
    color: "#991B1B",
    fontSize: 14,
    fontWeight: "900",
  },

  errorText: {
    marginTop: 5,
    color: "#B91C1C",
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
  },

  retryButton: {
    minHeight: 40,
    marginTop: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor:
      COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "900",
  },

  emptyBox: {
    minHeight: 120,
    padding: 18,
    borderRadius: 18,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  emptyTitle: {
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  emptyText: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "center",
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
    color:
      COLORS.white,

    fontSize: 11,

    fontWeight: "900",

    textAlign: "center",
  },

  /*
   * ==========================================================
   * FILTRES
   * ==========================================================
   */

});