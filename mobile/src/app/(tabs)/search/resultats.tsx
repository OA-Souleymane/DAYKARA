import MissionPhoto from "../../../components/MissionPhoto";
// mobile/src/app/(tabs)/search/resultats.tsx

import * as Location from "expo-location";

import {
  Href,
  router,
  useLocalSearchParams,
} from "expo-router";

import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  UserRound,
  X,
} from "lucide-react-native";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type { Mission } from "../../../services/missions.service";

import {
  globalSearch,
  GlobalSearchResponse,
  SearchProviderProfile,
} from "../../../services/search.service";

/*
 * ============================================================
 * COULEURS
 * ============================================================
 */

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",

  dark: "#082354",
  text: "#334155",

  muted: "#64748B",
  lightMuted: "#94A3B8",

  border: "#E2E8F0",

  primary: "#005BC4",
  primaryDark: "#082354",
  primaryLight: "#EAF3FC",

  success: "#22C55E",
  successLight: "#ECFDF5",

  warning: "#F59E0B",
  warningLight: "#FFFBEB",

  danger: "#EF4444",
  dangerLight: "#FEF2F2",
};

type ResultType =
  | "ALL"
  | "PROVIDERS"
  | "MISSIONS";

/*
 * ============================================================
 * PARAMÈTRES
 * ============================================================
 */

function getParamValue(
  value:
    | string
    | string[]
    | undefined,
): string {
  if (Array.isArray(value)) {
    return value[0] || "";
  }

  return value || "";
}

function parseNumberParam(
  value:
    | string
    | string[]
    | undefined,
): number | undefined {
  const raw =
    getParamValue(value);

  if (!raw) {
    return undefined;
  }

  const parsed =
    Number(raw);

  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  return parsed;
}

/*
 * ============================================================
 * FORMAT
 * ============================================================
 */

function formatPrice(
  price?: number | null,
): string {
  if (
    price === undefined ||
    price === null ||
    Number.isNaN(
      Number(price),
    )
  ) {
    return "Sur devis";
  }

  return `${Number(
    price,
  ).toLocaleString(
    "fr-FR",
  )} F CFA`;
}

function formatMissionBudget(
  budget?: number | null,
): string {
  if (
    budget === undefined ||
    budget === null ||
    Number.isNaN(
      Number(budget),
    )
  ) {
    return "À discuter";
  }

  return `${Number(
    budget,
  ).toLocaleString(
    "fr-FR",
  )} F CFA`;
}

function formatRating(
  rating?: number | null,
): string {
  const value =
    Number(
      rating ?? 0,
    );

  if (
    Number.isNaN(
      value,
    ) ||
    value <= 0
  ) {
    return "Nouveau";
  }

  return value.toFixed(
    1,
  );
}

function formatDate(
  value: string,
): string {
  const date =
    new Date(value);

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
      year: "numeric",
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
      Number(
        distanceKm,
      ),
    )
  ) {
    return null;
  }

  const value =
    Number(
      distanceKm,
    );

  if (
    value < 1
  ) {
    return `${Math.max(
      1,
      Math.round(
        value * 1000,
      ),
    )} m`;
  }

  if (
    value < 10
  ) {
    return `${value
      .toFixed(1)
      .replace(
        ".",
        ",",
      )} km`;
  }

  return `${Math.round(
    value,
  )} km`;
}

/*
 * ============================================================
 * LOCALISATION PRESTATAIRE
 * ============================================================
 */

function getProviderLocation(
  provider: SearchProviderProfile,
): string {
  const city =
    provider.city?.trim() ||
    "";

  const district =
    provider.district?.trim() ||
    "";

  if (
    city &&
    district
  ) {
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

/*
 * ============================================================
 * ROUTE RÉSULTATS
 * ============================================================
 */

// Une catégorie seule est visible dans le champ, mais reste un filtre API.
function getSearchFieldValue(query: string, category: string): string {
  return query || category;
}

function getSubmittedSearchFilters(
  search: string,
  query: string,
  category: string,
): { query: string; category: string } {
  const text = search.trim();
  // Si le champ affichait uniquement la catégorie, le modifier revient
  // à effectuer une nouvelle recherche, sans conserver un filtre invisible.
  if (!query && category) {
    if (text.toLowerCase() === category.trim().toLowerCase()) {
      return { query: "", category };
    }
    return { query: text, category: "" };
  }
  // Un filtre explicitement combiné à une recherche reste actif.
  return { query: text, category };
}

function getClearedSearchFilters(
  query: string,
  category: string,
): { query: string; category: string } {
  // Effacer la catégorie affichée retire le filtre ; si l'utilisateur
  // efface un mot-clé distinct, conserver la catégorie explicitement choisie.
  return { query: "", category: query ? category : "" };
}

function buildResultsRoute(parameters: {
  query?: string;
  category?: string;
  city?: string;
  type?: ResultType;

  latitude?: number;
  longitude?: number;
  radiusKm?: number;
}): Href {
  const values: string[] =
    [];

  if (
    parameters.query?.trim()
  ) {
    values.push(
      `query=${encodeURIComponent(
        parameters.query.trim(),
      )}`,
    );
  }

  if (
    parameters.category?.trim()
  ) {
    values.push(
      `category=${encodeURIComponent(
        parameters.category.trim(),
      )}`,
    );
  }

  if (
    parameters.city?.trim()
  ) {
    values.push(
      `city=${encodeURIComponent(
        parameters.city.trim(),
      )}`,
    );
  }

  if (
    parameters.type &&
    parameters.type !==
      "ALL"
  ) {
    values.push(
      `type=${encodeURIComponent(
        parameters.type,
      )}`,
    );
  }

  if (
    parameters.latitude !==
      undefined &&
    parameters.longitude !==
      undefined
  ) {
    values.push(
      `latitude=${encodeURIComponent(
        String(
          parameters.latitude,
        ),
      )}`,
    );

    values.push(
      `longitude=${encodeURIComponent(
        String(
          parameters.longitude,
        ),
      )}`,
    );
  }

  if (
    parameters.radiusKm !==
    undefined
  ) {
    values.push(
      `radiusKm=${encodeURIComponent(
        String(
          parameters.radiusKm,
        ),
      )}`,
    );
  }

  if (
    values.length ===
    0
  ) {
    return "/(tabs)/search/resultats";
  }

  return `/(tabs)/search/resultats?${values.join(
    "&",
  )}` as Href;
}

/*
 * ============================================================
 * PAGE
 * ============================================================
 */

export default function SearchResultsScreen() {
  const params =
    useLocalSearchParams<{
      query?:
        | string
        | string[];

      category?:
        | string
        | string[];

      city?:
        | string
        | string[];

      type?:
        | string
        | string[];

      latitude?:
        | string
        | string[];

      longitude?:
        | string
        | string[];

      radiusKm?:
        | string
        | string[];
    }>();

  const queryParam =
    getParamValue(
      params.query,
    );

  const categoryParam =
    getParamValue(
      params.category,
    );

  const cityParam =
    getParamValue(
      params.city,
    );

  const typeParam =
    getParamValue(
      params.type,
    );

  const latitude =
    parseNumberParam(
      params.latitude,
    );

  const longitude =
    parseNumberParam(
      params.longitude,
    );

  const radiusKm =
    parseNumberParam(
      params.radiusKm,
    ) ?? 25;

  const hasLocation =
    latitude !==
      undefined &&
    longitude !==
      undefined;

  const initialType: ResultType =
    typeParam ===
      "PROVIDERS" ||
    typeParam ===
      "MISSIONS"
      ? typeParam
      : "ALL";

  /*
   * ============================================================
   * ÉTATS
   * ============================================================
   */

  const [
    search,
    setSearch,
  ] =
    useState(
      getSearchFieldValue(queryParam, categoryParam),
    );

  const [
    activeType,
    setActiveType,
  ] =
    useState<ResultType>(
      initialType,
    );

  const [
    providers,
    setProviders,
  ] =
    useState<
      SearchProviderProfile[]
    >([]);

  const [
    missions,
    setMissions,
  ] =
    useState<
      Mission[]
    >([]);

  const [
    meta,
    setMeta,
  ] =
    useState<
      GlobalSearchResponse["meta"] | null
    >(null);

  const [
    loading,
    setLoading,
  ] =
    useState(
      true,
    );

  const [
    refreshing,
    setRefreshing,
  ] =
    useState(
      false,
    );

  const [
    loadingLocation,
    setLoadingLocation,
  ] =
    useState(
      false,
    );

  const [
    error,
    setError,
  ] =
    useState<
      string | null
    >(null);

  /*
   * DIALOGUE LOCALISATION
   */

  const [
    showLocationDialog,
    setShowLocationDialog,
  ] =
    useState(
      false,
    );

  const [
    locationDialogTitle,
    setLocationDialogTitle,
  ] =
    useState(
      "",
    );

  const [
    locationDialogMessage,
    setLocationDialogMessage,
  ] =
    useState(
      "",
    );

  /*
   * ============================================================
   * BOÎTE DE DIALOGUE LOCALISATION
   * ============================================================
   */

  const showLocationMessage =
    useCallback(
      (
        title: string,
        message: string,
      ) => {
        setLocationDialogTitle(
          title,
        );

        setLocationDialogMessage(
          message,
        );

        setShowLocationDialog(
          true,
        );
      },
      [],
    );

  /*
   * ============================================================
   * CHARGEMENT RÉSULTATS
   * ============================================================
   */

  const resultRequest = useRef<AbortController | null>(null);

  const loadResults =
    useCallback(
      async (
        refresh = false,
      ) => {
        resultRequest.current?.abort();
        const controller = new AbortController();
        resultRequest.current = controller;

        try {
          setRefreshing(refresh);
          setLoading(!refresh);
          setError(
            null,
          );

          const response =
            await globalSearch({
              q:
                queryParam ||
                undefined,

              category:
                categoryParam ||
                undefined,

              city:
                cityParam ||
                undefined,

              limit:
                20,

              ...(hasLocation
                ? {
                    latitude,
                    longitude,
                    radiusKm,
                  }
                : {}),
            }, controller.signal);
          if (controller.signal.aborted) return;

          // La visibilité financière est contrôlée par le backend.
          const visibleProviders = response.providers.filter(
            (provider) => provider.isVerified === true &&
              provider.verificationStatus === "APPROVED",
          );

          setProviders(
            visibleProviders,
          );

          setMissions(
            response.missions,
          );

          setMeta({
            ...response.meta,

            providersCount:
              visibleProviders.length,
          });
        } catch (
          loadError
        ) {
          if (controller.signal.aborted) return;
          console.error(
            "Erreur recherche globale :",
            loadError,
          );

          setProviders(
            [],
          );

          setMissions(
            [],
          );

          setMeta(
            null,
          );

          setError(
            loadError instanceof
              Error
              ? loadError.message
              : "Impossible d’effectuer la recherche.",
          );
        } finally {
          if (resultRequest.current === controller) {
            setLoading(false);
            setRefreshing(false);
          }
        }
      },
      [
        queryParam,
        categoryParam,
        cityParam,
        hasLocation,
        latitude,
        longitude,
        radiusKm,
      ],
    );

  useEffect(() => {
    setSearch(
      getSearchFieldValue(queryParam, categoryParam),
    );

    setActiveType(
      initialType,
    );

    void loadResults();
    return () => {
      resultRequest.current?.abort();
      resultRequest.current = null;
    };
  }, [
    queryParam,
    categoryParam,
    cityParam,
    initialType,
    loadResults,
  ]);

  /*
   * ============================================================
   * RÉSULTATS VISIBLES
   * ============================================================
   */

  const visibleProviders =
    useMemo(
      () => {
        if (
          activeType ===
            "ALL" ||
          activeType ===
            "PROVIDERS"
        ) {
          return providers;
        }

        return [];
      },
      [
        activeType,
        providers,
      ],
    );

  const visibleMissions =
    useMemo(
      () => {
        if (
          activeType ===
            "ALL" ||
          activeType ===
            "MISSIONS"
        ) {
          return missions;
        }

        return [];
      },
      [
        activeType,
        missions,
      ],
    );

  const visibleTotal =
    activeType ===
    "PROVIDERS"
      ? providers.length
      : activeType ===
          "MISSIONS"
        ? missions.length
        : providers.length +
          missions.length;

  const hasActiveFilters =
    Boolean(
      categoryParam ||
        cityParam,
    );

  const resultTitle =
    useMemo(
      () => {
        if (
          queryParam
        ) {
          return `${queryParam}`;
        }

        if (
          categoryParam &&
          cityParam
        ) {
          return `${categoryParam} à ${cityParam}`;
        }

        if (
          categoryParam
        ) {
          return categoryParam;
        }

        if (
          cityParam
        ) {
          return `Résultats à ${cityParam}`;
        }

        return "Tous les résultats";
      },
      [
        queryParam,
        categoryParam,
        cityParam,
      ],
    );

  /*
   * ============================================================
   * RECHERCHE
   * ============================================================
   */

  const submitSearch =
    () => {
      Keyboard.dismiss();

      router.replace(
        buildResultsRoute({
          ...getSubmittedSearchFilters(
            search,
            queryParam,
            categoryParam,
          ),

          city:
            cityParam,

          type:
            activeType,

          ...(hasLocation
            ? {
                latitude,
                longitude,
                radiusKm,
              }
            : {}),
        }),
      );
    };

  const clearSearch =
    () => {
      const filters = getClearedSearchFilters(queryParam, categoryParam);
      setSearch(getSearchFieldValue(filters.query, filters.category));

      Keyboard.dismiss();

      router.replace(
        buildResultsRoute({
          ...filters,

          city:
            cityParam,

          type:
            activeType,

          ...(hasLocation
            ? {
                latitude,
                longitude,
                radiusKm,
              }
            : {}),
        }),
      );
    };

  /*
   * ============================================================
   * LOCALISATION
   * ============================================================
   */

  const activateLocation =
    async () => {
      if (
        loadingLocation
      ) {
        return;
      }

      try {
        setLoadingLocation(
          true,
        );

        /*
         * ======================================================
         * WEB
         * ======================================================
         */

        if (
          Platform.OS ===
          "web"
        ) {
          /*
           * La géolocalisation navigateur nécessite généralement
           * HTTPS.
           *
           * localhost et 127.0.0.1 sont des exceptions.
           */

          if (
            typeof window !==
              "undefined" &&
            !window.isSecureContext &&
            window.location
              .hostname !==
              "localhost" &&
            window.location
              .hostname !==
              "127.0.0.1"
          ) {
            showLocationMessage(
              "Localisation bloquée par le navigateur",
              "La version Web d’DAYKARA est actuellement ouverte avec une adresse HTTP locale. Pour des raisons de sécurité, le navigateur bloque la géolocalisation. Testez la localisation avec Expo Go sur votre téléphone ou utilisez une version Web en HTTPS.",
            );

            return;
          }

          if (
            typeof navigator ===
              "undefined" ||
            !navigator.geolocation
          ) {
            showLocationMessage(
              "Localisation indisponible",
              "Votre navigateur ne prend pas en charge la géolocalisation.",
            );

            return;
          }

          const webPosition =
            await new Promise<GeolocationPosition>(
              (
                resolve,
                reject,
              ) => {
                navigator.geolocation.getCurrentPosition(
                  resolve,
                  reject,
                  {
                    enableHighAccuracy:
                      true,

                    timeout:
                      15000,

                    maximumAge:
                      30000,
                  },
                );
              },
            );

          router.replace(
            buildResultsRoute({
              query:
                queryParam,

              category:
                categoryParam,

              city:
                cityParam,

              type:
                activeType,

              latitude:
                webPosition
                  .coords
                  .latitude,

              longitude:
                webPosition
                  .coords
                  .longitude,

              radiusKm:
                25,
            }),
          );

          return;
        }

        /*
         * ======================================================
         * ANDROID / IOS
         * ======================================================
         */

        const currentPermission =
          await Location.getForegroundPermissionsAsync();

        let permissionStatus =
          currentPermission.status;

        /*
         * Demander la permission seulement si nécessaire.
         */

        if (
          permissionStatus !==
          "granted"
        ) {
          const requestedPermission =
            await Location.requestForegroundPermissionsAsync();

          permissionStatus =
            requestedPermission.status;
        }

        /*
         * Permission refusée.
         */

        if (
          permissionStatus !==
          "granted"
        ) {
          showLocationMessage(
            "Autorisation nécessaire",
            "DAYKARA a besoin de votre position pour afficher les prestataires proches de vous. Autorisez la localisation dans les paramètres de votre téléphone puis réessayez.",
          );

          return;
        }

        /*
         * GPS désactivé.
         */

        const servicesEnabled =
          await Location.hasServicesEnabledAsync();

        if (
          !servicesEnabled
        ) {
          showLocationMessage(
            "Localisation désactivée",
            "Le service de localisation de votre téléphone est désactivé. Activez le GPS ou la localisation dans les paramètres du téléphone puis réessayez.",
          );

          return;
        }

        /*
         * Essayer une position récente en premier.
         */

        const lastKnown =
          await Location.getLastKnownPositionAsync();

        if (
          lastKnown
        ) {
          router.replace(
            buildResultsRoute({
              query:
                queryParam,

              category:
                categoryParam,

              city:
                cityParam,

              type:
                activeType,

              latitude:
                lastKnown.coords
                  .latitude,

              longitude:
                lastKnown.coords
                  .longitude,

              radiusKm:
                25,
            }),
          );

          return;
        }

        /*
         * Pas de position récente :
         * récupérer la position actuelle.
         */

        const current =
          await Location.getCurrentPositionAsync(
            {
              accuracy:
                Location.Accuracy.Balanced,
            },
          );

        router.replace(
          buildResultsRoute({
            query:
              queryParam,

            category:
              categoryParam,

            city:
              cityParam,

            type:
              activeType,

            latitude:
              current.coords
                .latitude,

            longitude:
              current.coords
                .longitude,

            radiusKm:
              25,
          }),
        );
      } catch (
        locationError: unknown
      ) {
        console.error(
          "Erreur localisation :",
          locationError,
        );

        /*
         * Gestion spécifique Web.
         */

        if (
          Platform.OS ===
          "web" &&
          typeof locationError ===
            "object" &&
          locationError !==
            null &&
          "code" in
            locationError
        ) {
          const code =
            Number(
              (
                locationError as {
                  code?: number;
                }
              ).code,
            );

          if (
            code === 1
          ) {
            showLocationMessage(
              "Localisation refusée",
              "L’accès à votre position a été refusé dans le navigateur. Autorisez la localisation pour ce site dans les paramètres du navigateur, puis rechargez la page.",
            );

            return;
          }

          if (
            code === 2
          ) {
            showLocationMessage(
              "Position indisponible",
              "Votre position n’a pas pu être déterminée. Vérifiez que le service de localisation de votre appareil est activé.",
            );

            return;
          }

          if (
            code === 3
          ) {
            showLocationMessage(
              "Délai dépassé",
              "La récupération de votre position prend trop de temps. Vérifiez votre connexion et votre service de localisation puis réessayez.",
            );

            return;
          }
        }

        showLocationMessage(
          "Localisation impossible",
          locationError instanceof
            Error
            ? locationError.message
            : "Impossible de récupérer votre position pour le moment.",
        );
      } finally {
        setLoadingLocation(
          false,
        );
      }
    };

  /*
   * ============================================================
   * DÉSACTIVER PROXIMITÉ
   * ============================================================
   */

  const disableLocation =
    () => {
      router.replace(
        buildResultsRoute({
          query:
            queryParam,

          category:
            categoryParam,

          city:
            cityParam,

          type:
            activeType,
        }),
      );
    };

  /*
   * ============================================================
   * OUVERTURE DÉTAILS
   * ============================================================
   */

  const openProvider =
    (
      providerId: string,
    ) => {
      router.push(
        `/(tabs)/provider/${providerId}` as Href,
      );
    };

  const openMission =
    (
      mission: Mission,
    ) => {
      router.push(
        `/(tabs)/mission/${mission.id}` as Href,
      );
    };

  /*
   * ============================================================
   * RENDU
   * ============================================================
   */

  return (
    <View
      style={
        styles.page
      }
    >
      {/* ====================================================== */}
      {/* HEADER */}
      {/* ====================================================== */}

      <View
        style={
          styles.topBar
        }
      >
        <TouchableOpacity
          activeOpacity={
            0.8
          }
          style={
            styles.backButton
          }
          onPress={() =>
            router.push(
              "/(tabs)/search",
            )
          }
        >
          <ArrowLeft
            size={21}
            color={
              COLORS.dark
            }
          />
        </TouchableOpacity>

        <View
          style={
            styles.topBarText
          }
        >
          <Text
            style={
              styles.topBarTitle
            }
            numberOfLines={
              1
            }
          >
            Résultats
          </Text>

          
        </View>
      </View>

      <ScrollView
        style={
          styles.scrollView
        }
        contentContainerStyle={
          styles.content
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={
          false
        }
        refreshControl={
          <RefreshControl
            refreshing={
              refreshing
            }
            onRefresh={() =>
              void loadResults(
                true,
              )
            }
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        {/* ==================================================== */}
        {/* RECHERCHE */}
        {/* ==================================================== */}

        <View
          style={
            styles.searchRow
          }
        >
          <View
            style={
              styles.searchBox
            }
          >
            <TouchableOpacity onPress={submitSearch} accessibilityLabel="Rechercher" hitSlop={10}><Search
              size={18}
              color={
                COLORS.muted
              }
            /></TouchableOpacity>

            <TextInput
              value={
                search
              }
              onChangeText={
                setSearch
              }
              style={
                styles.searchInput
              }
              placeholder="Modifier votre recherche"
              placeholderTextColor={
                COLORS.lightMuted
              }
              returnKeyType="search"
              enterKeyHint="search"
              autoCapitalize="none"
              autoCorrect={
                false
              }
              onSubmitEditing={
                submitSearch
              }
            />

            {search.length >
              0 && (
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.clearButton
                }
                onPress={
                  clearSearch
                }
                accessibilityRole="button"
                accessibilityLabel="Effacer la recherche"
              >
                <X
                  size={15}
                  color={
                    COLORS.muted
                  }
                />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={
              0.85
            }
            style={
              styles.filterButton
            }
            onPress={() =>
              router.push(
                "/(tabs)/search",
              )
            }
          >
            <SlidersHorizontal
              size={20}
              color={
                COLORS.white
              }
            />
          </TouchableOpacity>
        </View>

        {/* ==================================================== */}
        {/* LOCALISATION */}
        {/* ==================================================== */}

        <View
          style={[
            styles.locationCard,

            hasLocation &&
              styles.locationCardActive,
          ]}
        >
          <View
            style={
              styles.locationIcon
            }
          >
            {hasLocation ? (
              <CheckCircle2
                size={22}
                color={
                  COLORS.success
                }
              />
            ) : (
              <LocateFixed
                size={22}
                color={
                  COLORS.primary
                }
              />
            )}
          </View>

          <View
            style={
              styles.locationContent
            }
          >
            <Text
              style={
                styles.locationTitle
              }
            >
              {hasLocation
                ? "Près de moi"
                : "Près de moi"}
            </Text>

            {hasLocation && (<Text
              style={
                styles.locationDescription
              }
            >
              {hasLocation
                ? `Rayon : ${radiusKm} km`
                : ""}
            </Text>)}

            {hasLocation && (
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                onPress={
                  disableLocation
                }
              >
                <Text
                  style={
                    styles.disableLocationText
                  }
                >
                  Désactiver
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={
              0.85
            }
            style={
              styles.locationButton
            }
            onPress={() =>
              void activateLocation()
            }
            disabled={
              loadingLocation
            }
          >
            {loadingLocation ? (
              <ActivityIndicator
                size="small"
                color={
                  COLORS.primary
                }
              />
            ) : (
              <Text
                style={
                  styles.locationButtonText
                }
              >
                {hasLocation
                  ? "Actualiser"
                  : "Activer"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ==================================================== */}
        {/* TITRE */}
        {/* ==================================================== */}

        <View
          style={
            styles.resultsHeader
          }
        >
          <View
            style={
              styles.resultsTitleBox
            }
          >
            <Text
              style={
                styles.resultsTitle
              }
              numberOfLines={
                2
              }
            >
              {resultTitle}
            </Text>

            <Text
              style={
                styles.resultsCount
              }
            >
              {visibleTotal} résultat
              {visibleTotal >
              1
                ? "s"
                : ""}
            </Text>
          </View>

          {hasActiveFilters && (
            <View
              style={
                styles.filterBadge
              }
            >
              <Text
                style={
                  styles.filterBadgeText
                }
              >
                Filtres
              </Text>
            </View>
          )}
        </View>

        {/* ==================================================== */}
        {/* FILTRES */}
        {/* ==================================================== */}

        {hasActiveFilters && (
          <View
            style={
              styles.activeFilters
            }
          >
            {categoryParam ? (
              <TouchableOpacity
                style={styles.activeFilter}
                accessibilityRole="button"
                accessibilityLabel={`Retirer le filtre ${categoryParam}`}
                onPress={() => router.replace(buildResultsRoute({
                  query: queryParam,
                  city: cityParam,
                  type: activeType,
                  ...(hasLocation ? { latitude, longitude, radiusKm } : {}),
                }))}
              >
                <BriefcaseBusiness
                  size={12}
                  color={
                    COLORS.primary
                  }
                />

                <Text
                  style={
                    styles.activeFilterText
                  }
                  numberOfLines={
                    1
                  }
                >
                  {
                    categoryParam
                  }
                </Text>
                <X size={13} color={COLORS.primary} />
              </TouchableOpacity>
            ) : null}

            {cityParam ? (
              <View
                style={
                  styles.activeFilter
                }
              >
                <MapPin
                  size={12}
                  color={
                    COLORS.primary
                  }
                />

                <Text
                  style={
                    styles.activeFilterText
                  }
                  numberOfLines={
                    1
                  }
                >
                  {
                    cityParam
                  }
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {/* ==================================================== */}
        {/* ONGLETS */}
        {/* ==================================================== */}

        <View
          style={
            styles.typeTabs
          }
        >
          <TypeTab
            label="Tous"
            count={
              (meta?.providersCount ??
                providers.length) +
              (meta?.missionsCount ??
                missions.length)
            }
            active={
              activeType ===
              "ALL"
            }
            onPress={() =>
              setActiveType(
                "ALL",
              )
            }
          />

          <TypeTab
            label="Prestataires"
            count={
              meta?.providersCount ??
              providers.length
            }
            active={
              activeType ===
              "PROVIDERS"
            }
            onPress={() =>
              setActiveType(
                "PROVIDERS",
              )
            }
          />

          <TypeTab
            label="Missions"
            count={
              meta?.missionsCount ??
              missions.length
            }
            active={
              activeType ===
              "MISSIONS"
            }
            onPress={() =>
              setActiveType(
                "MISSIONS",
              )
            }
          />
        </View>

        {/* ==================================================== */}
        {/* ÉTATS */}
        {/* ==================================================== */}

        {loading ? (
          <View
            style={
              styles.statusBox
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
                styles.statusText
              }
            >
              Recherche en cours...
            </Text>
          </View>
        ) : error ? (
          <View
            style={
              styles.errorBox
            }
          >
            <Text
              style={
                styles.errorTitle
              }
            >
              Recherche impossible
            </Text>

            <Text
              style={
                styles.errorText
              }
            >
              {error}
            </Text>

            <TouchableOpacity
              activeOpacity={
                0.85
              }
              style={
                styles.retryButton
              }
              onPress={() =>
                void loadResults()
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
        ) : visibleTotal ===
          0 ? (
          <View
            style={
              styles.emptyBox
            }
          >
            <View
              style={
                styles.emptyIcon
              }
            >
              <Search
                size={28}
                color={
                  COLORS.primary
                }
              />
            </View>

            <Text
              style={
                styles.emptyTitle
              }
            >
              Aucun résultat trouvé
            </Text>

            <Text
              style={
                styles.emptyText
              }
            >
              {hasLocation
                ? "Aucun résultat n’a été trouvé dans cette zone. Vous pouvez désactiver la proximité ou essayer une autre recherche."
                : "Essayez avec un autre métier, une autre catégorie ou une autre ville."}
            </Text>

            {hasLocation ? (
              <TouchableOpacity
                activeOpacity={
                  0.85
                }
                style={
                  styles.newSearchButton
                }
                onPress={
                  disableLocation
                }
              >
                <Text
                  style={
                    styles.newSearchButtonText
                  }
                >
                  Rechercher sans proximité
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={
                  0.85
                }
                style={
                  styles.newSearchButton
                }
                onPress={() =>
                  router.push(
                    "/(tabs)/search",
                  )
                }
              >
                <Text
                  style={
                    styles.newSearchButtonText
                  }
                >
                  Nouvelle recherche
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
            {/* ================================================ */}
            {/* PRESTATAIRES */}
            {/* ================================================ */}

            {visibleProviders.length >
              0 && (
              <View
                style={
                  styles.resultSection
                }
              >
                <View
                  style={
                    styles.sectionHeader
                  }
                >
                  <View
                    style={
                      styles.sectionHeaderIcon
                    }
                  >
                    <UserRound
                      size={17}
                      color={
                        COLORS.primary
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.sectionTitleBox
                    }
                  >
                    <Text
                      style={
                        styles.sectionTitle
                      }
                    >
                      Prestataires
                    </Text>

                    {hasLocation && (
                      <Text
                        style={
                          styles.sectionSubtitle
                        }
                      >
                        Du plus proche au plus éloigné
                      </Text>
                    )}
                  </View>

                  <Text
                    style={
                      styles.sectionCount
                    }
                  >
                    {
                      visibleProviders.length
                    }
                  </Text>
                </View>

                <View
                  style={
                    styles.providersList
                  }
                >
                  {visibleProviders.map(
                    (
                      provider,
                    ) => (
                      <ProviderCard
                        key={
                          provider.id
                        }
                        provider={
                          provider
                        }
                        onPress={() =>
                          openProvider(
                            provider.id,
                          )
                        }
                      />
                    ),
                  )}
                </View>
              </View>
            )}

            {/* ================================================ */}
            {/* MISSIONS */}
            {/* ================================================ */}

            {visibleMissions.length >
              0 && (
              <View
                style={
                  styles.resultSection
                }
              >
                <View
                  style={
                    styles.sectionHeader
                  }
                >
                  <View
                    style={
                      styles.sectionHeaderIcon
                    }
                  >
                    <ClipboardList
                      size={17}
                      color={
                        COLORS.primary
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.sectionTitleBox
                    }
                  >
                    <Text
                      style={
                        styles.sectionTitle
                      }
                    >
                      Missions
                    </Text>

                    
                  </View>

                  <Text
                    style={
                      styles.sectionCount
                    }
                  >
                    {
                      visibleMissions.length
                    }
                  </Text>
                </View>

                <View
                  style={
                    styles.missionsList
                  }
                >
                  {visibleMissions.map(
                    (
                      mission,
                    ) => (
                      <MissionCard
                        key={
                          mission.id
                        }
                        mission={
                          mission
                        }
                        onPress={() =>
                          openMission(
                            mission,
                          )
                        }
                      />
                    ),
                  )}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ====================================================== */}
      {/* DIALOGUE LOCALISATION */}
      {/* ====================================================== */}

      <Modal
        visible={
          showLocationDialog
        }
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() =>
          setShowLocationDialog(
            false,
          )
        }
      >
        <View
          style={
            styles.locationModalRoot
          }
        >
          <TouchableOpacity
            activeOpacity={
              1
            }
            style={
              styles.locationModalBackdrop
            }
            onPress={() =>
              setShowLocationDialog(
                false,
              )
            }
          />

          <View
            style={
              styles.locationDialog
            }
          >
            <View
              style={
                styles.locationDialogIcon
              }
            >
              <LocateFixed
                size={27}
                color={
                  COLORS.primary
                }
              />
            </View>

            <TouchableOpacity
              activeOpacity={
                0.8
              }
              style={
                styles.locationDialogClose
              }
              onPress={() =>
                setShowLocationDialog(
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

            <Text
              style={
                styles.locationDialogTitle
              }
            >
              {
                locationDialogTitle
              }
            </Text>

            <Text
              style={
                styles.locationDialogText
              }
            >
              {
                locationDialogMessage
              }
            </Text>

            <TouchableOpacity
              activeOpacity={
                0.85
              }
              style={
                styles.locationDialogButton
              }
              onPress={() =>
                setShowLocationDialog(
                  false,
                )
              }
            >
              <Text
                style={
                  styles.locationDialogButtonText
                }
              >
                J’ai compris
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/*
 * ============================================================
 * TYPE TAB
 * ============================================================
 */

function TypeTab({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={
        0.8
      }
      style={[
        styles.typeTab,

        active &&
          styles.typeTabActive,
      ]}
      onPress={
        onPress
      }
    >
      <Text
        style={[
          styles.typeTabText,

          active &&
            styles.typeTabTextActive,
        ]}
        numberOfLines={
          1
        }
      >
        {label}
      </Text>

      <View
        style={[
          styles.typeTabCount,

          active &&
            styles.typeTabCountActive,
        ]}
      >
        <Text
          style={[
            styles.typeTabCountText,

            active &&
              styles.typeTabCountTextActive,
          ]}
        >
          {count}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

/*
 * ============================================================
 * PROVIDER CARD
 * ============================================================
 */

function ProviderCard({
  provider,
  onPress,
}: {
  provider: SearchProviderProfile;
  onPress: () => void;
}) {
  const availability = provider as SearchProviderProfile & {
    hasActiveWork?: boolean;
    isAvailable?: boolean;
    availabilityStatus?: "AVAILABLE" | "BUSY";
  };
  const busy = availability.hasActiveWork === true || availability.availabilityStatus === "BUSY";
  const available = !busy && availability.hasActiveWork === false &&
    availability.isAvailable === true && availability.availabilityStatus === "AVAILABLE";
  const statusColor = busy ? "#C2410C" : available ? "#15803D" : COLORS.muted;
  const statusBackground = busy ? "#FFF7ED" : available ? COLORS.successLight : "#F1F5F9";
  const avatarColors = [ ["#DBEAFE", "#005BC4"], ["#FFEDD5", "#C2410C"], ["#D1FAE5", "#047857"], ["#F3E8FF", "#7E22CE"] ];
  const avatarColor = avatarColors[Array.from(provider.id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarColors.length];
  const rating =
    formatRating(
      provider.rating,
    );

  const distance =
    formatDistance(
      provider.distanceKm,
    );

  const fullName =
    provider.user
      ?.fullName ||
    "Prestataire DAYKARA";

  return (
    <TouchableOpacity
      activeOpacity={
        0.86
      }
      style={
        styles.providerCard
      }
      onPress={
        onPress
      }
    >
      <View
        style={
          styles.providerTop
        }
      >
        <View
          style={[styles.avatar, { backgroundColor: avatarColor[0] }]}
        >
          <Text
            style={[styles.avatarText, { color: avatarColor[1] }]}
          >
            {fullName
              .trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}
          </Text>
        </View>

        <View
          style={
            styles.providerMain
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
              numberOfLines={
                1
              }
            >
              {fullName}
            </Text>

            <View
              style={
                styles.verifiedBadge
              }
            >
              <CheckCircle2 size={17} color="#059669" />
            </View>
          </View>

          <Text
            style={
              styles.providerJob
            }
            numberOfLines={
              1
            }
          >
            {
              provider.jobTitle
            }
          </Text>

          <View
            style={
              styles.locationRow
            }
          >
            <MapPin
              size={13}
              color={
                COLORS.muted
              }
            />

            <Text
              style={
                styles.locationText
              }
              numberOfLines={
                1
              }
            >
              {getProviderLocation(
                provider,
              )}
            </Text>
          </View>
        </View>

        <View
          style={
            styles.ratingBox
          }
        >
          <Star
            size={13}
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
              styles.ratingText
            }
          >
            {rating}
          </Text>
        </View>
      </View>

      <View style={[styles.availabilityBadge, { backgroundColor: statusBackground }]}>
        <View style={[styles.availabilityDot, { backgroundColor: statusColor }]} />
        <Text style={[styles.availabilityText, { color: statusColor }]}>
          {busy ? "Occupé" : available ? "Disponible" : "Disponibilité non confirmée"}
        </Text>
      </View>

      {distance && (
        <View
          style={
            styles.distanceBadge
          }
        >
          <LocateFixed
            size={14}
            color={
              COLORS.primary
            }
          />

          <Text
            style={
              styles.distanceBadgeText
            }
          >
            À {distance} de vous
          </Text>
        </View>
      )}

      

      <View
        style={
          styles.providerFooter
        }
      >
        <View
          style={
            styles.priceContainer
          }
        >
          <Text
            style={
              styles.priceLabel
            }
          >
            À partir de
          </Text>

          <Text
            style={
              styles.price
            }
            numberOfLines={
              1
            }
          >
            {formatPrice(
              provider.priceFrom,
            )}
          </Text>
        </View>

        <View
          style={
            styles.profileButton
          }
        >
          <Text
            style={
              styles.profileButtonText
            }
          >
            Voir le profil
          </Text>

          <ChevronRight
            size={15}
            color={
              COLORS.white
            }
          />
        </View>
      </View>
    </TouchableOpacity>
  );
}

/*
 * ============================================================
 * MISSION CARD
 * ============================================================
 */

function MissionCard({
  mission,
  onPress,
}: {
  mission: Mission;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={
        0.86
      }
      style={
        styles.missionCard
      }
      onPress={
        onPress
      }
    >
      <View
        style={
          styles.missionHeader
        }
      >
        <View
          style={
            styles.missionIcon
          }
        >
          <ClipboardList
            size={20}
            color={
              COLORS.primary
            }
          />
        </View>

        <View
          style={
            styles.missionMain
          }
        >
          <Text
            style={
              styles.missionTitle
            }
            numberOfLines={
              2
            }
          >
            {
              mission.title
            }
          </Text>

          <Text
            style={
              styles.missionCategory
            }
            numberOfLines={
              1
            }
          >
            {
              mission.category
            }
          </Text>
        </View>

        
      </View>

      <MissionPhoto imageUrl={mission.imageUrl} />
      <Text
        style={
          styles.missionDescription
        }
        numberOfLines={
          2
        }
      >
        {
          mission.description
        }
      </Text>

      <View
        style={
          styles.missionChips
        }
      >
        <View
          style={
            styles.missionChip
          }
        >
          <MapPin
            size={13}
            color={
              COLORS.muted
            }
          />

          <Text
            style={
              styles.missionChipText
            }
            numberOfLines={
              1
            }
          >
            {getMissionLocation(
              mission,
            )}
          </Text>
        </View>

        <View
          style={
            styles.missionChip
          }
        >
          <CircleDollarSign
            size={13}
            color={
              COLORS.muted
            }
          />

          <Text
            style={
              styles.missionChipText
            }
            numberOfLines={
              1
            }
          >
            {formatMissionBudget(
              mission.budget,
            )}
          </Text>
        </View>

        <View
          style={
            styles.missionChip
          }
        >
          <CalendarDays
            size={13}
            color={
              COLORS.muted
            }
          />

          <Text
            style={
              styles.missionChipText
            }
            numberOfLines={
              1
            }
          >
            {formatDate(
              mission.createdAt,
            )}
          </Text>
        </View>
      </View>

      <View
        style={
          styles.missionFooter
        }
      >
        <View
          style={
            styles.clientBox
          }
        >
          <View
            style={
              styles.clientAvatar
            }
          >
            <Text
              style={
                styles.clientAvatarText
              }
            >
              {mission.client
                ?.fullName
                ?.charAt(0)
                .toUpperCase() ||
                "A"}
            </Text>
          </View>

          <View
            style={
              styles.clientText
            }
          >
            <Text
              style={
                styles.clientLabel
              }
            >
              Publiée par
            </Text>

            <Text
              style={
                styles.clientName
              }
              numberOfLines={
                1
              }
            >
              {mission.client
                ?.fullName ||
                (mission.clientId === null ? "Client invité" : "Client DAYKARA")}
            </Text>
          </View>
        </View>

        <View style={styles.missionAction}><Text style={styles.missionActionText}>Voir la mission</Text><ChevronRight size={16} color={COLORS.primary} /></View>
      </View>
    </TouchableOpacity>
  );
}

/*
 * ============================================================
 * STYLES
 * ============================================================
 */

const styles =
  StyleSheet.create({
    page: {
      flex: 1,
      minWidth: 0,
      backgroundColor:
        COLORS.background,
      overflow:
        "hidden",
    },

    topBar: {
      minWidth: 0,
      minHeight: 54,
      paddingHorizontal:
        16,
      paddingVertical: 6,
      backgroundColor:
        COLORS.white,
      borderBottomWidth:
        1,
      borderBottomColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    backButton: {
      width: 40,
      height: 40,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 14,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    topBarText: {
      flex: 1,
      minWidth: 0,
    },

    topBarTitle: {
      color:
        COLORS.dark,
      fontSize: 20,
      fontWeight:
        "900",
    },

    topBarSubtitle: {
      marginTop: 2,
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "700",
    },

    scrollView: {
      flex: 1,
      minWidth: 0,
    },

    content: {
      minWidth: 0,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom:
        115,
    },

    searchRow: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 8,
    },

    searchBox: {
      flex: 1,
      minWidth: 0,
      height: 58,
      paddingHorizontal:
        13,
      borderRadius:
        16,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 8,
    },

    searchInput: {
      flex: 1,
      minWidth: 0,
      height: "100%",
      paddingVertical: 0,
      color:
        COLORS.dark,
      fontSize: 16,
      fontWeight:
        "600",
    },

    clearButton: {
      width: 27,
      height: 27,
      flexShrink: 0,
      borderRadius:
        999,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    filterButton: {
      width: 58,
      height: 58,
      flexShrink: 0,
      borderRadius:
        16,
      backgroundColor: COLORS.primary,
      borderWidth: 1,
      borderColor: COLORS.primary,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationCard: {
      minWidth: 0,
      marginTop: 10,
      padding: 8,
      borderRadius:
        17,
      backgroundColor:
        COLORS.primaryLight,
      borderWidth: 1,
      borderColor:
        "#BFDBFE",
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    locationCardActive: {
      backgroundColor:
        COLORS.successLight,
      borderColor:
        "#BBF7D0",
    },

    locationIcon: {
      width: 40,
      height: 40,
      flexShrink: 0,
      borderRadius:
        13,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationContent: {
      flex: 1,
      minWidth: 0,
      marginLeft: 9,
    },

    locationTitle: {
      color:
        COLORS.dark,
      fontSize: 14,
      fontWeight:
        "900",
    },

    locationDescription: {
      marginTop: 3,
      color:
        COLORS.muted,
      fontSize: 12,
      lineHeight: 16,
      fontWeight:
        "600",
    },

    disableLocationText: {
      marginTop: 5,
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "900",
    },

    locationButton: {
      minWidth: 64,
      minHeight: 44,
      flexShrink: 0,
      marginLeft: 8,
      paddingHorizontal:
        8,
      borderRadius:
        10,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationButtonText: {
      color:
        COLORS.primary,
      fontSize: 13,
      fontWeight:
        "900",
    },

    resultsHeader: {
      minWidth: 0,
      marginTop: 14,
      marginBottom: 10,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    resultsTitleBox: {
      flex: 1,
      minWidth: 0,
    },

    resultsTitle: {
      color:
        COLORS.dark,
      fontSize: 20,
      lineHeight: 23,
      fontWeight:
        "900",
    },

    resultsCount: {
      marginTop: 3,
      color:
        COLORS.muted,
      fontSize: 13,
      fontWeight:
        "600",
    },

    filterBadge: {
      flexShrink: 0,
      marginLeft: 10,
      paddingHorizontal:
        9,
      paddingVertical:
        6,
      borderRadius:
        999,
      backgroundColor:
        COLORS.primaryLight,
    },

    filterBadgeText: {
      color:
        COLORS.primary,
      fontSize: 11,
      fontWeight:
        "900",
    },

    activeFilters: {
      paddingBottom:
        14,
      flexDirection:
        "row",
      flexWrap:
        "wrap",
      gap: 7,
    },

    activeFilter: {
      maxWidth:
        "100%",
      minHeight: 33,
      paddingHorizontal:
        10,
      borderRadius:
        999,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        "#BFDBFE",
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 5,
    },

    activeFilterText: {
      flexShrink: 1,
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "800",
    },

    typeTabs: {
      minWidth: 0,
      marginBottom: 14,
      padding: 4,
      borderRadius:
        16,
      backgroundColor:
        "#E9EEF8",
      flexDirection:
        "row",
      gap: 4,
    },

    typeTab: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      paddingHorizontal:
        5,
      borderRadius:
        12,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 4,
    },

    typeTabActive: {
      backgroundColor: COLORS.primary,
    },

    typeTabText: {
      flexShrink: 1,
      color:
        COLORS.muted,
      fontSize: 12,
      fontWeight:
        "800",
    },

    typeTabTextActive: {
      color: COLORS.white,
    },

    typeTabCount: {
      minWidth: 19,
      height: 19,
      paddingHorizontal:
        4,
      borderRadius:
        999,
      backgroundColor:
        "#D8E0EE",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    typeTabCountActive: {
      backgroundColor:
        COLORS.primaryLight,
    },

    typeTabCountText: {
      color:
        COLORS.muted,
      fontSize: 11,
      fontWeight:
        "900",
    },

    typeTabCountTextActive: {
      color:
        COLORS.primary,
    },

    resultSection: {
      marginBottom:
        22,
    },

    sectionHeader: {
      minWidth: 0,
      marginBottom:
        11,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    sectionHeaderIcon: {
      width: 34,
      height: 34,
      flexShrink: 0,
      marginRight: 9,
      borderRadius:
        11,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    sectionTitleBox: {
      flex: 1,
      minWidth: 0,
    },

    sectionTitle: {
      color:
        COLORS.dark,
      fontSize: 17,
      fontWeight:
        "900",
    },

    sectionSubtitle: {
      marginTop: 2,
      color:
        COLORS.muted,
      fontSize: 12,
      fontWeight:
        "600",
    },

    sectionCount: {
      flexShrink: 0,
      color:
        COLORS.primary,
      fontSize: 13,
      fontWeight:
        "900",
    },

    providersList: {
      gap: 11,
    },

    availabilityBadge: {
      alignSelf: "flex-start", flexDirection: "row", alignItems: "center",
      gap: 6, marginTop: 10, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999,
    },
    availabilityDot: { width: 7, height: 7, borderRadius: 4 },
    availabilityText: { fontSize: 12, fontWeight: "700" },
    providerCard: {
      minWidth: 0,
      padding: 14,
      borderRadius: 18,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      overflow:
        "hidden",
    },

    providerTop: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    avatar: {
      width: 58,
      height: 58,
      flexShrink: 0,
      marginRight: 10,
      borderRadius:
        17,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    avatarText: {
      color:
        COLORS.primary,
      fontSize: 21,
      fontWeight:
        "900",
    },

    providerMain: {
      flex: 1,
      minWidth: 0,
    },

    providerNameRow: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    providerName: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.dark,
      fontSize: 16,
      fontWeight:
        "900",
    },

    verifiedBadge: {
      flexShrink: 0,
      marginLeft: 6,
      paddingHorizontal: 0,
      paddingVertical: 0,
      borderRadius:
        999,
      backgroundColor: "transparent",
    },

    verifiedBadgeText: {
      color:
        COLORS.success,
      fontSize: 8,
      fontWeight:
        "900",
    },

    providerJob: {
      marginTop: 3,
      color: COLORS.primary,
      fontSize: 14,
      fontWeight:
        "700",
    },

    locationRow: {
      minWidth: 0,
      marginTop: 5,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    locationText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 4,
      color:
        COLORS.muted,
      fontSize: 12,
      fontWeight:
        "600",
    },

    ratingBox: {
      flexShrink: 0,
      marginLeft: 8,
      paddingHorizontal: 5,
      paddingVertical:
        6,
      borderRadius:
        11,
      backgroundColor:
        COLORS.warningLight,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 4,
    },

    ratingText: {
      color:
        "#92400E",
      fontSize: 12,
      fontWeight:
        "900",
    },

    distanceBadge: {
      alignSelf:
        "flex-start",
      marginTop: 10,
      paddingHorizontal:
        9,
      paddingVertical:
        6,
      borderRadius:
        999,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 5,
    },

    distanceBadgeText: {
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "900",
    },

    description: {
      marginTop: 12,
      color:
        "#475569",
      fontSize: 11,
      lineHeight: 17,
      fontWeight:
        "500",
    },

    providerFooter: {
      minWidth: 0,
      marginTop: 13,
      paddingTop: 12,
      borderTopWidth:
        1,
      borderTopColor:
        "#F1F5F9",
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 10,
    },

    priceContainer: {
      flex: 1,
      minWidth: 0,
    },

    priceLabel: {
      color: COLORS.muted,
      fontSize: 12,
      fontWeight:
        "700",
    },

    price: {
      marginTop: 2,
      color: COLORS.dark,
      fontSize: 17,
      fontWeight:
        "900",
    },

    profileButton: {
      flexShrink: 0,
      minHeight: 44,
      paddingHorizontal:
        12,
      borderRadius:
        12,
      backgroundColor:
        COLORS.primary,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 4,
    },

    profileButtonText: {
      color:
        COLORS.white,
      fontSize: 13,
      fontWeight:
        "900",
    },

    missionsList: {
      gap: 11,
    },

    missionCard: {
      minWidth: 0,
      padding: 14,
      borderRadius:
        20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      overflow:
        "hidden",
    },

    missionHeader: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    missionIcon: {
      width: 45,
      height: 45,
      flexShrink: 0,
      marginRight: 10,
      borderRadius:
        15,
      backgroundColor: "#FFF7ED",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    missionMain: {
      flex: 1,
      minWidth: 0,
    },

    missionTitle: {
      color:
        COLORS.dark,
      fontSize: 16,
      lineHeight: 21,
      fontWeight:
        "900",
    },

    missionCategory: {
      marginTop: 4,
      color: "#C2410C",
      fontSize: 13,
      fontWeight:
        "800",
    },

    missionDescription: {
      marginTop: 12,
      color:
        COLORS.text,
      fontSize: 13,
      lineHeight: 19,
      fontWeight:
        "500",
    },

    missionChips: {
      marginTop: 12,
      flexDirection:
        "row",
      flexWrap:
        "wrap",
      gap: 7,
    },

    missionChip: {
      maxWidth:
        "100%",
      minHeight: 30,
      paddingHorizontal:
        8,
      borderRadius:
        10,
      backgroundColor:
        COLORS.background,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 5,
    },

    missionChipText: {
      flexShrink: 1,
      color:
        COLORS.muted,
      fontSize: 12,
      fontWeight:
        "700",
    },

    missionAction: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: COLORS.primaryLight, borderRadius: 12, paddingHorizontal: 10, minHeight: 44 },
    missionActionText: { color: COLORS.primary, fontSize: 13, fontWeight: "700" },
    missionFooter: {
      minWidth: 0,
      marginTop: 13,
      paddingTop: 12,
      borderTopWidth:
        1,
      borderTopColor:
        "#F1F5F9",
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    clientBox: {
      flex: 1,
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    clientAvatar: {
      width: 32,
      height: 32,
      flexShrink: 0,
      marginRight: 8,
      borderRadius:
        11,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    clientAvatarText: {
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "900",
    },

    clientText: {
      flex: 1,
      minWidth: 0,
    },

    clientLabel: {
      color:
        COLORS.lightMuted,
      fontSize: 11,
      fontWeight:
        "700",
    },

    clientName: {
      marginTop: 2,
      color:
        COLORS.dark,
      fontSize: 13,
      fontWeight:
        "800",
    },

    statusBox: {
      minHeight: 160,
      padding: 20,
      borderRadius:
        19,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 9,
    },

    statusText: {
      color:
        COLORS.muted,
      fontSize: 14,
      fontWeight:
        "600",
    },

    errorBox: {
      padding: 20,
      borderRadius:
        19,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor:
        "#FECACA",
      alignItems:
        "center",
    },

    errorTitle: {
      color:
        "#991B1B",
      fontSize: 14,
      fontWeight:
        "900",
    },

    errorText: {
      marginTop: 5,
      color:
        "#B91C1C",
      fontSize: 14,
      lineHeight: 20,
      textAlign:
        "center",
    },

    retryButton: {
      marginTop: 12,
      paddingHorizontal:
        18,
      paddingVertical:
        10,
      borderRadius:
        12,
      backgroundColor:
        COLORS.danger,
    },

    retryButtonText: {
      color:
        COLORS.white,
      fontSize: 14,
      fontWeight:
        "900",
    },

    emptyBox: {
      minHeight: 260,
      padding: 22,
      borderRadius:
        20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    emptyIcon: {
      width: 58,
      height: 58,
      borderRadius:
        19,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    emptyTitle: {
      marginTop: 14,
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
    },

    emptyText: {
      maxWidth: 280,
      marginTop: 6,
      color:
        COLORS.muted,
      fontSize: 14,
      lineHeight: 20,
      textAlign:
        "center",
    },

    newSearchButton: {
      marginTop: 16,
      minHeight: 42,
      paddingHorizontal:
        17,
      borderRadius:
        13,
      backgroundColor:
        COLORS.primary,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    newSearchButtonText: {
      color:
        COLORS.white,
      fontSize: 14,
      fontWeight:
        "900",
    },

    /*
     * ========================================================
     * MODAL LOCALISATION
     * ========================================================
     */

    locationModalRoot: {
      flex: 1,
      paddingHorizontal:
        22,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationModalBackdrop: {
      position:
        "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        "rgba(15, 23, 42, 0.60)",
    },

    locationDialog: {
      position:
        "relative",
      width: "100%",
      maxWidth: 420,
      padding: 22,
      borderRadius:
        24,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",

      shadowColor:
        "#000000",

      shadowOffset: {
        width: 0,
        height: 14,
      },

      shadowOpacity:
        0.18,

      shadowRadius:
        24,

      elevation: 14,
    },

    locationDialogIcon: {
      width: 58,
      height: 58,
      borderRadius:
        19,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationDialogClose: {
      position:
        "absolute",
      top: 14,
      right: 14,
      width: 36,
      height: 36,
      borderRadius:
        12,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationDialogTitle: {
      marginTop: 15,
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    locationDialogText: {
      marginTop: 8,
      color:
        COLORS.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign:
        "center",
    },

    locationDialogButton: {
      width: "100%",
      minHeight: 47,
      marginTop: 20,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primary,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    locationDialogButtonText: {
      color:
        COLORS.white,
      fontSize: 14,
      fontWeight:
        "900",
    },
  });