import GuestMissionTracker from "../../../components/GuestMissionTracker";
import { rememberGuestMission } from "../../../services/guest-mission-tracking";
import TirePumpIcon from "../../../components/TirePumpIcon";
import LegalAcceptance from "../../../components/LegalAcceptance";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import MissionPhoto from "../../../components/MissionPhoto";
import MissionPhotoPicker from "../../../components/MissionPhotoPicker";
import type { MissionPhotoInput } from "../../../services/mission-photo.service";
// mobile/src/app/(tabs)/mission/index.tsx

import { Href, router, useFocusEffect } from "expo-router";
import {
  BriefcaseBusiness,
  Code2, Brush, Zap, Wrench, Car, Camera, Hammer, Construction,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Wallet,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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

import { useAuth } from "../../../context/AuthContext";
import ProviderApprovalNotice from "../../../components/ProviderApprovalNotice";
import {
  getMyProviderProfileOrNull,
  getProviderApprovalStatus,
  type ProviderApprovalStatus,
} from "../../../services/provider-profile-completion";

import {
  ContactRequest,
  getReceivedContactRequests,
} from "../../../services/contact-request.service";

import {
  createMission,
  createGuestMission,
  getMissions,
  getMyMissions,
  Mission,
  MissionsMeta,
  MissionStatus,
} from "../../../services/missions.service";

import { getMyWallet, type ProviderWallet } from "./../../../services/wallet.service";
import { getPlatformSettings, calculateMissionPricing, type PlatformSettings } from "../../../services/platform-settings.service";

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",
  dark: "#0F172A",
  text: "#334155",
  muted: "#64748B",
  lightMuted: "#94A3B8",
  border: "#E2E8F0",

  primary: "#005BC4",
  primaryDark: "#082354",
  primaryLight: "#EAF3FC",

  success: "#16A34A",
  successLight: "#ECFDF5",

  warning: "#D97706",
  warningLight: "#FFFBEB",

  danger: "#DC2626",
  dangerLight: "#FEF2F2",
};

const PAGE_LIMIT = 10;

const DEFAULT_CATEGORIES = [
  "Développement",
  "Graphisme",
  "Électricité",
  "Plomberie",
  "Mécanique",
  "Vulcanisateur",
  "Photographie",
  "Menuiserie",
  "Maçonnerie",
];

type MissionTab = "PUBLIC" | "MY";
type ProviderMissionAccess = {
  id: string;
  status: "checking" | "incomplete" | "ready" | "error";
  error?: string;
  approval?: ProviderApprovalStatus;
};

type MissionForm = {
  title: string;
  category: string;
  city: string;
  district: string;
  description: string;
  budget: string;
};

const INITIAL_FORM: MissionForm = {
  title: "",
  category: "",
  city: "",
  district: "",
  description: "",
  budget: "",
};

function formatBudget(
  budget?: number | null,
): string {
  if (
    budget === undefined ||
    budget === null ||
    Number.isNaN(Number(budget))
  ) {
    return "Budget à discuter";
  }

  return `${Number(budget).toLocaleString(
    "fr-FR",
  )} F CFA`;
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getStatusLabel(
  status: MissionStatus,
): string {
  switch (status) {
    case "DRAFT":
      return "Brouillon";

    case "PUBLISHED":
      return "Publiée";

    case "IN_PROGRESS":
      return "En cours";

    case "COMPLETED":
      return "Effectuée";

    case "CANCELLED":
      return "Annulée";

    default:
      return status;
  }
}

function getStatusStyle(status: MissionStatus) {
  switch (status) {
    case "PUBLISHED":
      return {
        container: styles.statusPublished,
        text: styles.statusPublishedText,
      };

    case "IN_PROGRESS":
      return {
        container: styles.statusProgress,
        text: styles.statusProgressText,
      };

    case "COMPLETED":
      return {
        container: styles.statusCompleted,
        text: styles.statusCompletedText,
      };

    case "CANCELLED":
      return {
        container: styles.statusCancelled,
        text: styles.statusCancelledText,
      };

    default:
      return {
        container: styles.statusDraft,
        text: styles.statusDraftText,
      };
  }
}

function getMissionLocation(
  mission: Mission,
): string {
  if (mission.district?.trim()) {
    return `${mission.city}, ${mission.district}`;
  }

  return mission.city;
}

export default function MissionsScreen() {
  const { isLoggedIn, user, loading: authLoading } = useAuth();
  const isGuest = !isLoggedIn || !user;
  const providerId = !authLoading && isLoggedIn && user?.role === "PROVIDER" ? user.id : null;
  const [providerAccess, setProviderAccess] = useState<ProviderMissionAccess | null>(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const providerStatus = providerId && providerAccess?.id === providerId
    ? providerAccess?.status ?? "checking" : "checking";
  // L'objet est renouvelé à chaque contrôle réussi : il déclenche le
  // rechargement, même si checking et ready sont regroupés par React.
  const readyProfileCheck = providerStatus === "ready" ? providerAccess : null;
  const providerReady = readyProfileCheck !== null;

  // Vérifier la fiche avant tout appel privé prestataire, y compris au
  // retour du formulaire. Une erreur réseau ne signifie pas "profil absent".
  useFocusEffect(useCallback(() => {
    if (!providerId) {
      setProviderAccess(null);
      return;
    }
    let current = true;
    setProviderAccess({ id: providerId, status: "checking" });
    void getMyProviderProfileOrNull().then(profile => {
      if (!current) return;
      const approval = getProviderApprovalStatus(profile);
      setProviderAccess({
        id: providerId,
        status: approval === "incomplete" ? "incomplete" : "ready",
        approval,
      });
    }).catch(err => {
      if (!current) return;
      setProviderAccess({
        id: providerId,
        status: "error",
        error: err instanceof Error ? err.message : "Impossible de vérifier votre profil.",
      });
    });
    return () => { current = false; };
  }, [providerId, profileRetry]));

  const retryProviderProfile = () => setProfileRetry(n => n + 1);

  const [activeTab, setActiveTab] =
    useState<MissionTab>("MY");

  const [missions, setMissions] =
    useState<Mission[]>([]);

  const [meta, setMeta] =
    useState<MissionsMeta | null>(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false);
  const missionsRequest = useRef(0);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [
    showCreateModal,
    setShowCreateModal,
  ] = useState(false);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestDocumentIds, setGuestDocumentIds] = useState<string[]>([]);
  const [guestLegalRefresh, setGuestLegalRefresh] = useState(0);
  const [formError, setFormError] = useState("");
  const [publicationNotice, setPublicationNotice] = useState("");
  const [publicationRefresh, setPublicationRefresh] = useState(0);

  const [form, setForm] =
    useState<MissionForm>(INITIAL_FORM);

  const [photo, setPhoto] = useState<MissionPhotoInput | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [publishing, setPublishing] =
    useState(false);
  const publishLock = useRef(false);

  /*
   * ==========================================================
   * DEMANDES DIRECTES PRESTATAIRE
   * ==========================================================
   */

  const [
    contactRequests,
    setContactRequests,
  ] = useState<ContactRequest[]>([]);

  const receivedRequestsGeneration = useRef(0);
  const [wallet, setWallet] = useState<ProviderWallet | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setWallet(null);
    setSettings(null);
    void getPlatformSettings(controller.signal).then(value => {
      if (!controller.signal.aborted) setSettings(value);
    }).catch(() => {});
    if (providerId && providerReady) {
      void getMyWallet(controller.signal).then(value => {
        if (!controller.signal.aborted) setWallet(value);
      }).catch(() => {});
    }
    return () => controller.abort();
  }, [providerId, providerReady, readyProfileCheck]));

  const [
    loadingRequests,
    setLoadingRequests,
  ] = useState(false);

  const [
    requestError,
    setRequestError,
  ] = useState<string | null>(null);


  /*
   * ==========================================================
   * CHARGEMENT MISSIONS
   * ==========================================================
   */

  const loadMissions = async (
    selectedPage = page,
    refresh = false,
    filters: { query?: string; category?: string } = {},
  ) => {
    const requestId = ++missionsRequest.current;
    const query = (filters.query ?? search).trim() || undefined;
    const category = (filters.category ?? categoryFilter).trim() || undefined;
    try {
      setLoading(!refresh);
      setRefreshing(refresh);
      setError(null);

      if (activeTab === "MY") {
        if (authLoading || !isLoggedIn || (user?.role === "PROVIDER" && !providerReady)) {
          setMissions([]);
          setMeta(null);
          return;
        }

        const response =
          await getMyMissions({
            q: query,
            page: selectedPage,
            limit: PAGE_LIMIT,
          });

        if (requestId !== missionsRequest.current) return;
        setMissions(response.data);
        setMeta(response.meta);
        setPage(response.meta.page);

        return;
      }

      const response =
        await getMissions({
          q: query,
          category,
          status: "PUBLISHED",
          page: selectedPage,
          limit: PAGE_LIMIT,
        });

      if (requestId !== missionsRequest.current) return;
      setMissions(response.data);
      setMeta(response.meta);
      setPage(response.meta.page);
    } catch (loadError) {
      if (requestId !== missionsRequest.current) return;
      console.error(
        "Erreur chargement des missions :",
        loadError,
      );

      setMissions([]);
      setMeta(null);

      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les missions.",
      );
    } finally {
      if (requestId === missionsRequest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  /*
   * ==========================================================
   * CHARGEMENT DEMANDES DIRECTES
   * ==========================================================
   */

  const loadReceivedRequests =
    async () => {
      const requestId = ++receivedRequestsGeneration.current;
      if (!providerId || !providerReady) {
        setContactRequests([]);
        setLoadingRequests(false);
        setRequestError(null);
        return;
      }

      try {
        setLoadingRequests(true);
        setRequestError(null);

        const response =
          await getReceivedContactRequests();

        if (requestId !== receivedRequestsGeneration.current) return;
        setContactRequests(
          response.requests,
        );


      } catch (loadError) {
        if (requestId !== receivedRequestsGeneration.current) return;
        console.error(
          "Erreur demandes reçues :",
          loadError,
        );

        setContactRequests([]);

        setRequestError(
          loadError instanceof Error
            ? loadError.message
            : "Impossible de charger vos demandes.",
        );
      } finally {
        if (requestId === receivedRequestsGeneration.current) {
          setLoadingRequests(false);
        }
      }
    };

  /*
   * ==========================================================
   * CHANGEMENT D'ONGLET
   * ==========================================================
   */

  useEffect(() => {
    setPage(1);

    if (
      activeTab === "MY" &&
      user?.role === "PROVIDER"
    ) {
      void Promise.all([
        loadMissions(1),
        loadReceivedRequests(),
      ]);

      return;
    }

    ++receivedRequestsGeneration.current;
    setContactRequests([]);
    setLoadingRequests(false);
    setRequestError(null);
    void loadMissions(1);
  }, [
    activeTab,
    isLoggedIn,
    authLoading,
    user?.role,
    user?.id,
    providerReady,
    readyProfileCheck,
    publicationRefresh,
  ]);

  /*
   * ==========================================================
   * FILTRAGE LOCAL
   * ==========================================================
   */

  const filteredMissions =
    useMemo(() => {
      const query = search
        .trim()
        .toLocaleLowerCase(
          "fr-FR",
        );

      if (!query) {
        return missions;
      }

      return missions.filter(
        (mission) => {
          const content = [
            mission.title,
            mission.category,
            mission.city,
            mission.district,
            mission.description,
            mission.client
              ?.fullName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase(
              "fr-FR",
            );

          return content.includes(
            query,
          );
        },
      );
    }, [missions, search]);

  const filteredContactRequests =
    useMemo(() => {
      const query = search
        .trim()
        .toLocaleLowerCase(
          "fr-FR",
        );

      if (!query) {
        return contactRequests;
      }

      return contactRequests.filter(
        (request) => {
          const content = [
            request.clientName,
            request.client?.fullName,
            request.guestName,
            request.title,
            request.description,
            request.city,
            request.district,
            request.status,
          ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase(
              "fr-FR",
            );

          return content.includes(
            query,
          );
        },
      );
    }, [
      contactRequests,
      search,
    ]);

  /*
   * ==========================================================
   * FORMULAIRE PUBLICATION
   * ==========================================================
   */

  const openCreateModal = () => {
    if (authLoading) return;
    setFormError("");
    setPublicationNotice("");
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    if (publishing || photoBusy) {
      return;
    }

    setShowCreateModal(false);
  };

  const updateForm = (
    field: keyof MissionForm,
    value: string,
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handlePublish = async () => {
    if (authLoading || publishLock.current || publishing || photoBusy) return;
    setFormError("");
    const fail = (message: string) => setFormError(message);

    if (!isGuest && user?.role !== "CLIENT" && user?.role !== "ADMIN") {
      fail("Seuls les clients peuvent publier une mission.");
      return;
    }

    const title = form.title.trim();
    const category = form.category.trim();
    const city = form.city.trim();
    const district = form.district.trim();
    const description = form.description.trim();

    if (!title || !category || !city || !description) {
      fail("Veuillez renseigner le titre, la catégorie, la ville et la description.");
      return;
    }
    if (title.length < 3) { fail("Le titre doit contenir au moins 3 caractères."); return; }
    if (description.length < 20) { fail("La description doit contenir au moins 20 caractères."); return; }

    let budget: number | undefined;
    const budgetText = form.budget.trim().replace(/[\s,.]/g, "");
    if (budgetText) {
      if (!/^\d+$/.test(budgetText)) { fail("Veuillez saisir un budget entier valide."); return; }
      budget = Number(budgetText);
      if (!Number.isSafeInteger(budget) || budget < 0 || budget > 2147483647) {
        fail("Veuillez saisir un budget valide.");
        return;
      }
    }

    const name = guestName.trim();
    const phone = guestPhone.replace(/[\s()-]/g, "").trim();
    const email = guestEmail.trim().toLowerCase();
    if (isGuest) {
      if (name.length < 2) {
        fail("Renseignez votre nom.");
        return;
      }
      if (phone && !/^\+?\d{8,15}$/.test(phone)) {
        fail("Veuillez saisir un numéro de téléphone valide.");
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        fail("Veuillez saisir une adresse email valide.");
        return;
      }
      if (budget == null || budget <= 0) {
        fail("Indiquez un budget strictement positif pour permettre l'acceptation de la mission.");
        return;
      }
      if (guestDocumentIds.length !== 2) {
        fail("Veuillez consulter et accepter les deux documents juridiques.");
        return;
      }
    }

    publishLock.current = true;
    try {
      setPublishing(true);
      const payload = {
        title, category, city, district: district || undefined,
        description, budget, photo: photo ?? undefined,
      };
      let lostTracking = false;
      if (isGuest) {
        const created = await createGuestMission({
          ...payload, guestName: name, guestPhone: phone || undefined,
          guestEmail: email || undefined, documentIds: guestDocumentIds,
        });
        if (created.guestAccessToken) {
          try { await rememberGuestMission(created.id, created.guestAccessToken); }
          catch { lostTracking = true; }
        } else lostTracking = true;
      } else {
        await createMission(payload);
      }
      setShowCreateModal(false);
      setForm(INITIAL_FORM);
      setPhoto(null);
      setGuestName(""); setGuestPhone(""); setGuestEmail("");
      setGuestDocumentIds([]);
      setGuestLegalRefresh(n => n + 1);
      setSearch("");
      setCategoryFilter("");
      setActiveTab(isGuest ? "PUBLIC" : "MY");
      setPage(1);
      setPublicationRefresh(n => n + 1);
      setPublicationNotice(isGuest
        ? lostTracking ? "Mission publiée, mais le suivi privé n’a pas pu être enregistré sur cet appareil. Ne republiez pas la mission." : "Mission publiée sans compte. Retrouvez son suivi ici et ajoutez vos coordonnées après acceptation si nécessaire."
        : "Votre mission est maintenant visible par les prestataires.");
      if (Platform.OS !== "web") {
        Alert.alert("Mission publiée", "Votre mission est maintenant visible par les prestataires.");
      }
    } catch (publishError) {
      const message = publishError instanceof Error ? publishError.message : "Une erreur est survenue.";
      setFormError(message);
      if (isGuest && /documents juridiques/i.test(message)) {
        setGuestDocumentIds([]);
        setGuestLegalRefresh(n => n + 1);
      }
    } finally {
      publishLock.current = false;
      setPublishing(false);
    }
  };

  /*
   * ==========================================================
   * RECHERCHE
   * ==========================================================
   */

  const submitSearch = () => {
    setPage(1);

    if (
      activeTab === "MY" &&
      user?.role === "PROVIDER"
    ) {
      /*
       * Le filtrage des deux listes
       * prestataire est déjà effectué
       * localement.
       */
      return;
    }

    void loadMissions(1);
  };

  const clearSearch = () => {
    setSearch("");
    setPage(1);

    if (
      activeTab === "MY" &&
      user?.role === "PROVIDER"
    ) {
      return;
    }

    void loadMissions(1, false, { query: "" });
  };

  const selectMissionCategory = (category: string) => {
    setCategoryFilter(category);
    setCategoryFilterOpen(false);
    setPage(1);
    // Ne pas attendre la mise à jour asynchrone de useState.
    void loadMissions(1, false, { category });
  };

  /*
   * ==========================================================
   * PAGINATION
   * ==========================================================
   */

  const changePage = (
    nextPage: number,
  ) => {
    if (nextPage < 1) {
      return;
    }

    if (
      meta &&
      nextPage >
        meta.totalPages
    ) {
      return;
    }

    setPage(nextPage);

    void loadMissions(
      nextPage,
    );
  };

  /*
   * ==========================================================
   * OUVRIR UNE MISSION
   * ==========================================================
   */

  const openMission = (
    mission: Mission,
  ) => {
    router.push(
      `/(tabs)/mission/${mission.id}` as Href,
    );
  };

  const openDirectRequest = (
    request: ContactRequest,
  ) => {
    router.push(
      `/(tabs)/mission/demande/${request.id}` as Href,
    );
  };

  /*
   * ==========================================================
   * REFRESH
   * ==========================================================
   */

  const handleRefresh = async () => {
    if (
      activeTab === "MY" &&
      user?.role === "PROVIDER"
    ) {
      if (!providerReady) {
        retryProviderProfile();
        return;
      }
      try {
        setRefreshing(true);

        await Promise.all([
          loadMissions(page),
          loadReceivedRequests(),
        ]);
      } finally {
        setRefreshing(false);
      }

      return;
    }

    await loadMissions(
      page,
      true,
    );
  };

  return (
    <View style={styles.page}>
      {/* ==================================================== */}
      {/* HEADER */}
      {/* ==================================================== */}

      <View style={styles.actionsHeader}>
        <View style={styles.headerTextBox}>
          <Text style={styles.headerTitle}>
            {activeTab === "MY" ? "Mes missions" : "Trouvez une mission"}
          </Text>
        </View>

        {user?.role !== "PROVIDER" && (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.addButton}
            onPress={openCreateModal}
            disabled={authLoading}
            accessibilityLabel="Publier une mission"
          >
            <Plus
              size={19}
              color={COLORS.white}
            />
          </TouchableOpacity>
        )}
      </View>

      {!!publicationNotice && (
        <Text accessibilityRole="alert" style={styles.publicationNotice}>
          {publicationNotice}
        </Text>
      )}


      {/* ==================================================== */}
      {/* ONGLETS */}
      {/* ==================================================== */}

      <View style={styles.tabs}>
  <TouchableOpacity
    activeOpacity={0.8}
    style={[
      styles.tabButton,
      activeTab === "MY" &&
        styles.tabButtonActive,
    ]}
    onPress={() =>
      setActiveTab("MY")
    }
  >
    <Text
      style={[
        styles.tabButtonText,
        activeTab === "MY" &&
          styles.tabButtonTextActive,
      ]}
    >
      Mes missions
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    activeOpacity={0.8}
    style={[
      styles.tabButton,
      activeTab === "PUBLIC" &&
        styles.tabButtonActive,
    ]}
    onPress={() =>
      setActiveTab("PUBLIC")
    }
  >
    <Text
      style={[
        styles.tabButtonText,
        activeTab === "PUBLIC" &&
          styles.tabButtonTextActive,
      ]}
    >
      Disponibles
    </Text>
  </TouchableOpacity>
</View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.content
        }
        showsVerticalScrollIndicator={
          false
        }
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() =>
              void handleRefresh()
            }
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        {isGuest && !authLoading && <GuestMissionTracker refreshKey={publicationRefresh} />}
        {/* ================================================== */}
        {/* RECHERCHE */}
        {/* ================================================== */}

        <View style={styles.searchBox}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Rechercher"
            onPress={submitSearch}
          >
            <Search size={18} color={COLORS.muted} />
          </TouchableOpacity>

          <TextInput
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
            placeholder="Titre, catégorie, ville..."
            placeholderTextColor={
              COLORS.lightMuted
            }
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={
              submitSearch
            }
          />

          {search.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.clearButton}
              onPress={clearSearch}
            >
              <X
                size={15}
                color={COLORS.muted}
              />
            </TouchableOpacity>
          )}
        </View>

        {activeTab === "PUBLIC" && (
          <View style={styles.missionCategoryFilter}>
            <TouchableOpacity
              style={styles.missionCategoryToggle}
              onPress={() => setCategoryFilterOpen(open => !open)}
              accessibilityRole="button"
              accessibilityState={{ expanded: categoryFilterOpen }}
            >
              <Text style={styles.missionCategoryLabel}>
                {categoryFilter || "Toutes les catégories"}
              </Text>
              <ChevronDown size={17} color={COLORS.primary} />
            </TouchableOpacity>
            {categoryFilterOpen && (
              <View style={styles.missionCategoryOptions}>
                {["", ...DEFAULT_CATEGORIES].map(category => {
                  const selected = category === categoryFilter;
                  return (
                    <TouchableOpacity
                      key={category || "all"}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[styles.categoryChip, selected && styles.categoryChipSelected]}
                      onPress={() => selectMissionCategory(category)}
                    >
                      <Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>
                        {category || "Toutes"}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* ================================================== */}
        {/* MES MISSIONS PRESTATAIRE */}
        {/* ================================================== */}

        {user?.role === "PROVIDER" && (activeTab === "PUBLIC" || providerReady) && (
          <ProviderApprovalNotice
            status={providerStatus === "ready" || providerStatus === "incomplete"
              ? providerAccess?.approval ?? "checking" : providerStatus}
            error={providerAccess?.id === providerId ? providerAccess?.error : undefined}
            onRetry={retryProviderProfile}
          />
        )}

        {activeTab === "MY" &&
        user?.role === "PROVIDER" && !providerReady ? (
          <ProviderMissionAccessNotice
            status={providerStatus}
            error={providerAccess?.id === providerId ? providerAccess?.error : undefined}
            onRetry={retryProviderProfile}
            onBrowse={() => setActiveTab("PUBLIC")}
          />
        ) : activeTab === "MY" &&
        user?.role === "PROVIDER" ? (
          <ProviderMissionsContent
            missions={
              filteredMissions
            }
            requests={
              filteredContactRequests
            }
            wallet={wallet} settings={settings}
            loadingMissions={
              loading
            }
            loadingRequests={
              loadingRequests
            }
            missionsError={
              error
            }
            requestsError={
              requestError
            }
            meta={meta}
            page={page}
            onChangePage={
              changePage
            }
            onRefresh={() => {
              void Promise.all([
                loadMissions(1),
                loadReceivedRequests(),
              ]);
            }}
            onOpenMission={
              openMission
            }
            onOpenRequest={
              openDirectRequest
            }
          />
        ) : activeTab === "MY" &&
          !isLoggedIn ? (
          /* ================================================ */
          /* NON CONNECTÉ */
          /* ================================================ */

          <View style={styles.loginBox}>
            <View style={styles.loginIcon}>
              <UserRound
                size={28}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.loginTitle}>
              Publiez une mission sans compte
            </Text>

            <Text style={styles.loginText}>
              Vous pouvez publier sans créer de compte. La connexion est nécessaire uniquement pour gérer les missions de votre compte.
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.loginButton}
              onPress={openCreateModal}
              disabled={authLoading}
            >
              <Text style={styles.loginButtonText}>Publier une mission</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ paddingVertical: 12 }}
              onPress={() => router.push("/login")}
            >
              <Text
                style={
                  { color: COLORS.primary, fontWeight: "700" }
                }
              >
                Se connecter
              </Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          /* ================================================ */
          /* CHARGEMENT */
          /* ================================================ */

          <View style={styles.statusBox}>
            <ActivityIndicator
              size="small"
              color={COLORS.primary}
            />

            <Text style={styles.statusText}>
              Chargement des missions...
            </Text>
          </View>
        ) : error ? (
          /* ================================================ */
          /* ERREUR */
          /* ================================================ */

          <View style={styles.errorBox}>
            <RefreshCw
              size={27}
              color={COLORS.danger}
            />

            <Text style={styles.errorTitle}>
              Chargement impossible
            </Text>

            <Text style={styles.errorText}>
              {error}
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.retryButton}
              onPress={() =>
                void loadMissions(
                  page,
                )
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
        ) : filteredMissions.length ===
          0 ? (
          /* ================================================ */
          /* VIDE */
          /* ================================================ */

          <View style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <BriefcaseBusiness
                size={30}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              {activeTab === "MY"
                ? "Aucune mission publiée"
                : "Aucune mission disponible"}
            </Text>

            <Text style={styles.emptyText}>
              {activeTab === "MY"
                ? "Publiez votre première mission."
                : "De nouvelles missions seront bientôt publiées."}
            </Text>

            {activeTab === "MY" &&
              user?.role !==
                "PROVIDER" && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={
                    styles.emptyButton
                  }
                  onPress={
                    openCreateModal
                  }
                >
                  <Plus
                    size={17}
                    color={
                      COLORS.white
                    }
                  />

                  <Text
                    style={
                      styles.emptyButtonText
                    }
                  >
                    Publier une mission
                  </Text>
                </TouchableOpacity>
              )}
          </View>
        ) : (
          /* ================================================ */
          /* LISTE CLIENT / PUBLIQUE */
          /* ================================================ */

          <>
            <View
              style={
                styles.resultHeader
              }
            >
              <Text
                style={
                  styles.resultTitle
                }
              >
                {activeTab === "MY"
                  ? "Mes publications"
                  : "Missions récentes"}
              </Text>

              <Text
                style={
                  styles.resultCount
                }
              >
                {meta?.total ??
                  filteredMissions.length}{" "}
                résultat
                {(meta?.total ??
                  filteredMissions.length) >
                1
                  ? "s"
                  : ""}
              </Text>
            </View>

            <View
              style={
                styles.missionsList
              }
            >
              {filteredMissions.map(
                (mission) => (
                  <MissionCard
                    key={
                      mission.id
                    }
                    mission={
                      mission
                    }
                    wallet={user?.role === "PROVIDER" ? wallet : null} settings={user?.role === "PROVIDER" ? settings : null}
                    showStatus={
                      activeTab ===
                      "MY"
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

            {meta &&
              meta.totalPages > 1 && (
                <Pagination
                  page={page}
                  meta={meta}
                  onChange={
                    changePage
                  }
                />
              )}
          </>
        )}
      </ScrollView>

      {/* ==================================================== */}
      {/* BOUTON FLOTTANT PUBLICATION */}
      {/* ==================================================== */}



      {/* ==================================================== */}
      {/* PUBLICATION MISSION */}
      {/* ==================================================== */}

      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closeCreateModal}
      >
        {/* Mesurer les marges de sécurité dans la fenêtre native du Modal. */}
        <SafeAreaProvider style={styles.modalSafeAreaProvider}>
          <SafeAreaView
            style={styles.modalSafeArea}
            edges={["top", "bottom", "left", "right"]}
          >
            <KeyboardAvoidingView
              style={styles.modalOverlay}
              behavior={
                Platform.OS === "ios" ? "padding" :
                Platform.OS === "android" ? "height" : undefined
              }
            >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalBackdrop}
            onPress={
              closeCreateModal
            }
          />

          <View
            style={
              styles.modalContainer
            }
          >
            <View
              style={
                styles.modalHandle
              }
            />

            <View
              style={
                styles.modalHeader
              }
            >
              <View
                style={
                  styles.modalHeaderText
                }
              >
                <Text
                  style={
                    styles.modalTitle
                  }
                >
                  Publier une mission
                </Text>

                <Text
                  style={
                    styles.modalSubtitle
                  }
                >
                  Décrivez clairement votre besoin.
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                style={
                  styles.modalCloseButton
                }
                onPress={
                  closeCreateModal
                }
                disabled={
                  publishing || photoBusy
                }
              >
                <X
                  size={20}
                  color={
                    COLORS.dark
                  }
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={
                styles.formScrollView
              }
              contentContainerStyle={
                styles.formContent
              }
              showsVerticalScrollIndicator={
                false
              }
              keyboardShouldPersistTaps="handled"
            >
              {isGuest && (
                <>
                  <View style={styles.guestNotice}>
                    <LockKeyhole size={19} color={COLORS.primary} />
                    <View style={styles.guestNoticeContent}>
                      <Text style={styles.guestNoticeTitle}>Publier sans compte</Text>
                      <Text style={styles.guestNoticeText}>
                        Vous pouvez publier sans coordonnées puis les ajouter depuis le suivi privé après acceptation.
                      </Text>
                    </View>
                  </View>
                  <FormLabel label="Nom complet" required />
                  <TextInput
                    value={guestName}
                    onChangeText={setGuestName}
                    style={styles.formInput}
                    placeholder="Votre nom complet"
                    placeholderTextColor={COLORS.lightMuted}
                    autoCapitalize="words"
                    maxLength={120}
                    editable={!publishing}
                  />
                  <FormLabel label="Téléphone" />
                  <TextInput
                    value={guestPhone}
                    onChangeText={setGuestPhone}
                    style={styles.formInput}
                    placeholder="Ex : +223 70 00 00 00"
                    placeholderTextColor={COLORS.lightMuted}
                    keyboardType="phone-pad"
                    maxLength={24}
                    editable={!publishing}
                  />
                  <FormLabel label="Adresse email" />
                  <TextInput
                    value={guestEmail}
                    onChangeText={setGuestEmail}
                    style={styles.formInput}
                    placeholder="Votre email"
                    placeholderTextColor={COLORS.lightMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={254}
                    editable={!publishing}
                  />
                  <Text style={styles.guestContactHint}>Facultatif. L’email permet de vous avertir en dehors de l’application. Les coordonnées restent privées.</Text>
                </>
              )}

              <FormLabel
                label="Titre de la mission"
                required
              />

              <TextInput
                value={form.title}
                onChangeText={(value) =>
                  updateForm(
                    "title",
                    value,
                  )
                }
                style={styles.formInput}
                placeholder="Ex : Réparer une fuite d’eau"
                placeholderTextColor={
                  COLORS.lightMuted
                }
                maxLength={120}
              />

              <FormLabel
                label="Catégorie"
                required
              />

              <TextInput
                value={form.category}
                onChangeText={(value) =>
                  updateForm(
                    "category",
                    value,
                  )
                }
                style={styles.formInput}
                placeholder="Ex : Plomberie"
                placeholderTextColor={
                  COLORS.lightMuted
                }
                maxLength={80}
              />

              <View
                style={
                  styles.categorySuggestions
                }
              >
                {DEFAULT_CATEGORIES.map(
                  (category) => {
                    const selected =
                      form.category ===
                      category;

                    return (
                      <TouchableOpacity
                        key={category}
                        activeOpacity={0.8}
                        style={[
                          styles.categoryChip,
                          selected &&
                            styles.categoryChipSelected,
                        ]}
                        onPress={() =>
                          updateForm(
                            "category",
                            selected
                              ? ""
                              : category,
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.categoryChipText,
                            selected &&
                              styles.categoryChipTextSelected,
                          ]}
                        >
                          {category}
                        </Text>
                      </TouchableOpacity>
                    );
                  },
                )}
              </View>

              <View
                style={
                  styles.twoColumns
                }
              >
                <View
                  style={
                    styles.column
                  }
                >
                  <FormLabel
                    label="Ville"
                    required
                  />

                  <TextInput
                    value={form.city}
                    onChangeText={(
                      value,
                    ) =>
                      updateForm(
                        "city",
                        value,
                      )
                    }
                    style={
                      styles.formInput
                    }
                    placeholder="Bamako"
                    placeholderTextColor={
                      COLORS.lightMuted
                    }
                    maxLength={80}
                  />
                </View>

                <View
                  style={
                    styles.column
                  }
                >
                  <FormLabel
                    label="Quartier"
                  />

                  <TextInput
                    value={
                      form.district
                    }
                    onChangeText={(
                      value,
                    ) =>
                      updateForm(
                        "district",
                        value,
                      )
                    }
                    style={
                      styles.formInput
                    }
                    placeholder="Hamdallaye"
                    placeholderTextColor={
                      COLORS.lightMuted
                    }
                    maxLength={100}
                  />
                </View>
              </View>

              <FormLabel
                label="Budget estimé"
                required={isGuest}
              />

              <View
                style={
                  styles.budgetInputBox
                }
              >
                <CircleDollarSign
                  size={18}
                  color={
                    COLORS.primary
                  }
                />

                <TextInput
                  value={form.budget}
                  onChangeText={(
                    value,
                  ) =>
                    updateForm(
                      "budget",
                      value.replace(
                        /[^0-9]/g,
                        "",
                      ),
                    )
                  }
                  style={
                    styles.budgetInput
                  }
                  placeholder="Ex : 25000"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  keyboardType="number-pad"
                />

                <Text
                  style={
                    styles.currencyText
                  }
                >
                  F CFA
                </Text>
              </View>

              <FormLabel
                label="Description"
                required
              />

              <TextInput
                value={
                  form.description
                }
                onChangeText={(
                  value,
                ) =>
                  updateForm(
                    "description",
                    value,
                  )
                }
                style={[
                  styles.formInput,
                  styles.descriptionInput,
                ]}
                placeholder="Expliquez le travail à réaliser, les contraintes et vos attentes..."
                placeholderTextColor={
                  COLORS.lightMuted
                }
                multiline
                textAlignVertical="top"
                maxLength={3000}
              />

              <Text
                style={
                  styles.characterCount
                }
              >
                {
                  form.description
                    .length
                }
                /3000
              </Text>
              <Text style={{ color: COLORS.muted, fontSize: 12, lineHeight: 18, marginBottom: 10 }}>
                Les coordonnées détectées dans le titre ou la description seront masquées au public puis accessibles uniquement au prestataire qui accepte la mission. Évitez les informations personnelles sur la photo.
              </Text>
              <MissionPhotoPicker value={photo} onChange={setPhoto} onBusyChange={setPhotoBusy} disabled={publishing} />
              {isGuest && (
                <LegalAcceptance
                  key={guestLegalRefresh}
                  role="CLIENT"
                  onChange={setGuestDocumentIds}
                  disabled={publishing}
                />
              )}
            </ScrollView>

            {!!formError && (
              <Text accessibilityRole="alert" style={styles.formError}>{formError}</Text>
            )}

            <View
              style={
                styles.modalFooter
              }
            >
              <TouchableOpacity
                activeOpacity={0.8}
                style={
                  styles.cancelButton
                }
                onPress={
                  closeCreateModal
                }
                disabled={
                  publishing || photoBusy
                }
              >
                <Text
                  style={
                    styles.cancelButtonText
                  }
                >
                  Annuler
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.publishMissionButton,
                  (publishing || photoBusy || authLoading) &&
                    styles.buttonDisabled,
                ]}
                onPress={
                  handlePublish
                }
                disabled={
                  publishing || photoBusy || authLoading
                }
              >
                {publishing ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      COLORS.white
                    }
                  />
                ) : (
                  <BriefcaseBusiness
                    size={18}
                    color={
                      COLORS.white
                    }
                  />
                )}

                <Text
                  style={
                    styles.publishMissionButtonText
                  }
                >
                  {publishing
                    ? "Publication..."
                    : "Publier"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>


    </View>
  );
}

/*
 * ============================================================
 * CONTENU "MES MISSIONS" PRESTATAIRE
 * ============================================================
 */

function ProviderMissionAccessNotice({
  status,
  error,
  onRetry,
  onBrowse,
}: {
  status: ProviderMissionAccess["status"];
  error?: string;
  onRetry: () => void;
  onBrowse: () => void;
}) {
  if (status === "checking") {
    return (
      <View style={styles.statusBox}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.statusText}>Vérification de votre profil...</Text>
      </View>
    );
  }
  if (status === "error") {
    return (
      <View style={styles.errorBox}>
        <RefreshCw size={27} color={COLORS.danger} />
        <Text style={styles.errorTitle}>Profil temporairement indisponible</Text>
        <Text style={styles.errorText}>{error || "Impossible de vérifier votre profil."}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.retryButtonText}>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }
  if (status !== "incomplete") return null;
  return (
    <View style={styles.loginBox}>
      <View style={styles.loginIcon}>
        <BriefcaseBusiness size={28} color={COLORS.primary} />
      </View>
      <Text style={[styles.loginTitle, { textAlign: "center" }]}>Votre profil est incomplet</Text>
      <Text style={styles.loginText}>
        Complétez votre profil professionnel. Vous pourrez recevoir des demandes
        et accepter des missions après la validation de votre profil par DAYKARA.
      </Text>
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.loginButton}
        onPress={() => router.push("/create-provider-profile")}
        accessibilityRole="button"
      >
        <Text style={styles.loginButtonText}>Compléter mon profil</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={{ paddingVertical: 14, alignItems: "center" }}
        onPress={onBrowse}
        accessibilityRole="button"
      >
        <Text style={{ color: COLORS.primary, fontWeight: "700", textAlign: "center" }}>
          Voir les missions disponibles
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function ProviderMissionsContent({
  missions,
  requests,
  wallet, settings,
  loadingMissions,
  loadingRequests,
  missionsError,
  requestsError,
  meta,
  page,
  onChangePage,
  onRefresh,
  onOpenMission,
  onOpenRequest,
}: {
  missions: Mission[];
  requests: ContactRequest[];
  wallet: ProviderWallet | null;
  settings: PlatformSettings | null;

  loadingMissions: boolean;
  loadingRequests: boolean;

  missionsError: string | null;
  requestsError: string | null;

  meta: MissionsMeta | null;
  page: number;

  onChangePage: (
    page: number,
  ) => void;

  onRefresh: () => void;

  onOpenMission: (
    mission: Mission,
  ) => void;

  onOpenRequest: (
    request: ContactRequest,
  ) => void;
}) {
  const pendingRequests =
    requests.filter(
      (request) =>
        request.status === "PENDING",
    );

  const completedRequests =
    requests.filter(
      (request) =>
        String(request.status) === "COMPLETED" || (request.status === "ACCEPTED" && (request as ContactRequest & { gemConsumed?: boolean; commissionStatus?: string }).gemConsumed === true && !(request as ContactRequest & { commissionStatus?: string }).commissionStatus?.match(/RESERVED|WAIVED|DEBITED|RELEASED/)),
    );

  const activeRequests = requests.filter(request => request.status === "ACCEPTED" && !completedRequests.includes(request));

  const rejectedRequests =
    requests.filter(
      (request) =>
        request.status === "REJECTED" ||
        request.status === "CANCELLED",
    );

  return (
    <>
      {/* ====================================================== */}
      <TouchableOpacity activeOpacity={0.85} onPress={() => router.push("/portefeuille" as Href)} style={styles.requestWallet}>
        <View style={styles.requestWalletIcon}><Wallet size={20} color={COLORS.primary}/></View>
        <View style={styles.requestWalletText}>
          <Text style={styles.requestWalletLabel}>Solde disponible</Text>
          <Text style={styles.requestWalletValue}>{wallet ? formatBudget(wallet.availableBalance) : "Indisponible"}</Text>
        </View>
        <ChevronRight size={18} color={COLORS.primary}/>
      </TouchableOpacity>
      {wallet?.hasActiveWork && <Text style={styles.financeWarning}>Terminez votre prestation en cours avant d’en accepter une autre.</Text>}
      {wallet && !wallet.hasMinimumBalance && <Text style={styles.financeWarning}>Solde minimum non atteint. Rechargez votre portefeuille pour les prestations ordinaires.</Text>}

      {/* DEMANDES DIRECTES EN PREMIER */}
      {/* ====================================================== */}

      <ProviderSectionHeader
        icon={
          <UserRound
            size={17}
            color={COLORS.primary}
          />
        }
        title="Demandes directes"
        subtitle="Demandes reçues depuis votre profil"
        count={requests.length}
      />

      {loadingRequests ? (
        <SmallLoading
          text="Chargement des demandes..."
        />
      ) : requestsError ? (
        <SmallError
          message={
            requestsError
          }
          onRefresh={
            onRefresh
          }
        />
      ) : requests.length === 0 ? (
        <SmallEmpty
          icon={
            <UserRound
              size={25}
              color={
                COLORS.lightMuted
              }
            />
          }
          title="Aucune demande directe"
          text="Les demandes envoyées directement depuis votre profil apparaîtront ici."
        />
      ) : (
        <>
          {pendingRequests.length >
            0 && (
            <RequestGroup
              title="À traiter"
              requests={
                pendingRequests
              }
              wallet={wallet} settings={settings}
              onOpen={
                onOpenRequest
              }
            />
          )}

          {activeRequests.length > 0 && <RequestGroup title="En cours" requests={activeRequests} wallet={wallet} settings={settings} onOpen={onOpenRequest}/> }
          {completedRequests.length >
            0 && (
            <RequestGroup
              title="Effectuées"
              requests={
                completedRequests
              }
              wallet={wallet} settings={settings}
              onOpen={
                onOpenRequest
              }
            />
          )}

          {rejectedRequests.length >
            0 && (
            <RequestGroup
              title="Refusées / annulées"
              requests={
                rejectedRequests
              }
              wallet={wallet} settings={settings}
              onOpen={
                onOpenRequest
              }
            />
          )}
        </>
      )}

      {/* ====================================================== */}
      {/* SÉPARATEUR */}
      {/* ====================================================== */}

      <View
        style={
          styles.providerRequestDivider
        }
      />

      {/* ====================================================== */}
      {/* MISSIONS ACCEPTÉES APRÈS */}
      {/* ====================================================== */}

      <ProviderSectionHeader
        icon={
          <CheckCircle2
            size={17}
            color={
              COLORS.success
            }
          />
        }
        title="Missions acceptées"
        subtitle="Missions publiques que vous avez prises"
        count={
          meta?.total ??
          missions.length
        }
      />

      {loadingMissions ? (
        <SmallLoading
          text="Chargement des missions..."
        />
      ) : missionsError ? (
        <SmallError
          message={
            missionsError
          }
          onRefresh={
            onRefresh
          }
        />
      ) : missions.length === 0 ? (
        <SmallEmpty
          icon={
            <BriefcaseBusiness
              size={25}
              color={
                COLORS.lightMuted
              }
            />
          }
          title="Aucune mission acceptée"
          text="Les missions publiques que vous acceptez apparaîtront ici."
        />
      ) : (
        <>
          <View
            style={
              styles.missionsList
            }
          >
            {missions.map(
              (mission) => (
                <MissionCard
                  key={
                    mission.id
                  }
                  mission={
                    mission
                  }
                  wallet={wallet} settings={settings}
                  showStatus
                  onPress={() =>
                    onOpenMission(
                      mission,
                    )
                  }
                />
              ),
            )}
          </View>

          {meta &&
            meta.totalPages > 1 && (
              <Pagination
                page={page}
                meta={meta}
                onChange={
                  onChangePage
                }
              />
            )}
        </>
      )}
    </>
  );
}

function ProviderSectionHeader({
  icon,
  title,
  subtitle,
  count,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  count: number;
}) {
  return (
    <View
      style={
        styles.providerSectionHeader
      }
    >
      <View
        style={
          styles.providerSectionTitleBox
        }
      >
        <View
          style={
            styles.providerSectionIcon
          }
        >
          {icon}
        </View>

        <View
          style={
            styles.providerSectionText
          }
        >
          <Text
            style={
              styles.providerSectionTitle
            }
          >
            {title}
          </Text>

          <Text
            style={
              styles.providerSectionSubtitle
            }
          >
            {subtitle}
          </Text>
        </View>
      </View>

      <View
        style={
          styles.providerCountBadge
        }
      >
        <Text
          style={
            styles.providerCountBadgeText
          }
        >
          {count}
        </Text>
      </View>
    </View>
  );
}

function SmallLoading({
  text,
}: {
  text: string;
}) {
  return (
    <View
      style={
        styles.providerSmallStatus
      }
    >
      <ActivityIndicator
        size="small"
        color={COLORS.primary}
      />

      <Text
        style={
          styles.providerSmallStatusText
        }
      >
        {text}
      </Text>
    </View>
  );
}

function SmallError({
  message,
  onRefresh,
}: {
  message: string;
  onRefresh: () => void;
}) {
  return (
    <View
      style={
        styles.providerSmallError
      }
    >
      <Text
        style={
          styles.providerSmallErrorTitle
        }
      >
        Chargement impossible
      </Text>

      <Text
        style={
          styles.providerSmallErrorText
        }
      >
        {message}
      </Text>

      <TouchableOpacity
        activeOpacity={0.8}
        style={
          styles.providerRetryButton
        }
        onPress={onRefresh}
      >
        <RefreshCw
          size={14}
          color={COLORS.danger}
        />

        <Text
          style={
            styles.providerRetryButtonText
          }
        >
          Réessayer
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function SmallEmpty({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <View
      style={
        styles.providerEmptySection
      }
    >
      {icon}

      <Text
        style={
          styles.providerEmptyTitle
        }
      >
        {title}
      </Text>

      <Text
        style={
          styles.providerEmptyText
        }
      >
        {text}
      </Text>
    </View>
  );
}

function RequestGroup({
  title,
  requests,
  wallet, settings,
  onOpen,
}: {
  title: string;
  requests: ContactRequest[];
  wallet: ProviderWallet | null;
  settings: PlatformSettings | null;
  onOpen: (
    request: ContactRequest,
  ) => void;
}) {
  return (
    <>
      <View
        style={
          styles.requestGroupHeader
        }
      >
        <Text
          style={
            styles.requestGroupTitle
          }
        >
          {title}
        </Text>

        <Text
          style={
            styles.requestGroupCount
          }
        >
          {requests.length}
        </Text>
      </View>

      <View
        style={
          styles.requestsList
        }
      >
        {requests.map(
          (request) => (
            <ProviderRequestCard
              key={request.id}
              request={request}
              wallet={wallet} settings={settings}
              onPress={() =>
                onOpen(
                  request,
                )
              }
            />
          ),
        )}
      </View>
    </>
  );
}

/*
 * ============================================================
 * CARTE DEMANDE DIRECTE
 * ============================================================
 */

function ProviderRequestCard({
  request,
  wallet, settings,
  onPress,
}: {
  request: ContactRequest;
  wallet: ProviderWallet | null;
  settings: PlatformSettings | null;
  onPress: () => void;
}) {
  const isPending =
    request.status === "PENDING";

  const financial = request as ContactRequest & FinancialFields & { gemConsumed?: boolean };
  const isCompleted = String(request.status) === "COMPLETED" || (request.status === "ACCEPTED" && financial.gemConsumed === true && (!financial.commissionStatus || financial.commissionStatus === "NOT_SET"));
  const isAccepted = request.status === "ACCEPTED" || isCompleted;

  const isRejected =
    request.status === "REJECTED";

  const clientName =
    request.clientName ||
    request.client?.fullName ||
    request.guestName ||
    "Client DAYKARA";

  const location = [
    request.city,
    request.district,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.requestCard, isCompleted && styles.completedCard]}
      onPress={onPress}
    >
      <View
        style={
          styles.requestCardHeader
        }
      >
        <View
          style={
            styles.requestClientAvatar
          }
        >
          <Text
            style={
              styles.requestClientAvatarText
            }
          >
            {clientName
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>

        <View
          style={
            styles.requestHeaderContent
          }
        >
          <Text
            style={
              styles.requestClientName
            }
            numberOfLines={1}
          >
            {clientName}
          </Text>

          <Text
            style={
              styles.requestTitle
            }
            numberOfLines={2}
          >
            {request.title}
          </Text>
        </View>

        <View
          style={[
            styles.requestStatus,

            isPending &&
              styles.requestStatusPending,

            isAccepted &&
              styles.requestStatusAccepted,

            isRejected &&
              styles.requestStatusRejected,
          ]}
        >
          <Text
            style={[
              styles.requestStatusText,

              isPending &&
                styles.requestStatusTextPending,

              isAccepted &&
                styles.requestStatusTextAccepted,

              isRejected &&
                styles.requestStatusTextRejected,
            ]}
          >
            {isPending
              ? "En attente"
              : isAccepted
                ? (isCompleted ? "Effectuée" : "En cours")
                : isRejected
                  ? "Refusée"
                  : "Annulée"}
          </Text>
        </View>
      </View>

      <Text
        style={styles.requestDescription}
        numberOfLines={2}
      >
        {request.description}
      </Text>

      <View
        style={
          styles.requestMeta
        }
      >
        <View
          style={
            styles.requestMetaItem
          }
        >
          <MapPin
            size={14}
            color={COLORS.muted}
          />

          <Text
            style={
              styles.requestMetaText
            }
            numberOfLines={1}
          >
            {location ||
              "Adresse non précisée"}
          </Text>
        </View>

        <View
          style={
            styles.requestMetaItem
          }
        >
          <CircleDollarSign
            size={14}
            color={COLORS.muted}
          />

          <Text
            style={
              styles.requestBudget
            }
          >
            {formatBudget(
              request.budget,
            )}
          </Text>
        </View>

        <View
          style={
            styles.requestMetaItem
          }
        >
          <CalendarDays
            size={14}
            color={COLORS.muted}
          />

          <Text
            style={
              styles.requestMetaText
            }
          >
            {formatDate(
              request.createdAt,
            )}
          </Text>
        </View>
      </View>

      <FinancialPreview work={financial} wallet={wallet} settings={settings} pending={isPending} />
      {isAccepted ? (
        <View
          style={
            styles.unlockedContact
          }
        >
          <View
            style={
              styles.unlockedTitleRow
            }
          >
            <ShieldCheck
              size={17}
              color={
                COLORS.success
              }
            />

            <Text
              style={
                styles.unlockedTitle
              }
            >
              Coordonnées débloquées
            </Text>
          </View>

          {request.clientPhone ? (
            <View
              style={
                styles.contactLine
              }
            >
              <Phone
                size={15}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={
                  styles.contactLineText
                }
              >
                {request.clientPhone}
              </Text>
            </View>
          ) : null}

          {request.clientEmail ? (
            <View
              style={
                styles.contactLine
              }
            >
              <Mail
                size={15}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={
                  styles.contactLineText
                }
              >
                {request.clientEmail}
              </Text>
            </View>
          ) : null}

          {!request.clientPhone &&
          !request.clientEmail ? (
            <Text
              style={
                styles.noContactText
              }
            >
              Aucune coordonnée supplémentaire disponible.
            </Text>
          ) : null}
        </View>
      ) : isPending ? (
        <View
          style={
            styles.lockedContact
          }
        >
          <LockKeyhole
            size={16}
            color={
              COLORS.primary
            }
          />

          <Text
            style={
              styles.lockedContactText
            }
          >
            Coordonnées masquées avant acceptation.
          </Text>
        </View>
      ) : null}

      <View
        style={
          styles.requestOpenFooter
        }
      >
        <Text
          style={
            styles.requestOpenFooterText
          }
        >
          Voir la demande
        </Text>

        <ChevronRight
          size={17}
          color={
            COLORS.primary
          }
        />
      </View>
    </TouchableOpacity>
  );
}

/*
 * ============================================================
 * CARTE MISSION
 * ============================================================
 */

type FinancialFields = { budget?: number | null; serviceAmount?: number | null; commissionAmount?: number | null; nominalCommission?: number | null; clientTotalAmount?: number | null; usesFreeTrial?: boolean; commissionStatus?: string };

function FinancialPreview({work, wallet, settings, pending}: {work: FinancialFields; wallet: ProviderWallet | null; settings: PlatformSettings | null; pending: boolean}) {
  if (!wallet && !settings) return null;
  const amount = work.serviceAmount ?? work.budget;
  if (!amount || !Number.isSafeInteger(amount) || amount <= 0) return null;
  let pricing: ReturnType<typeof calculateMissionPricing> | null = null;
  if (pending && settings && wallet) {
    try { pricing = calculateMissionPricing(amount, settings, wallet.isApproved && wallet.freeTrial.available && !wallet.hasActiveWork); } catch { return null; }
  }
  const fee = pending ? pricing?.commissionAmount : work.commissionAmount;
  const total = pending ? pricing?.clientTotalAmount : work.clientTotalAmount;
  const trial = pending ? pricing?.usesFreeTrial : work.usesFreeTrial;
  if (fee == null || total == null) return null;
  const warning = pending && wallet && pricing ? !wallet.isApproved ? "Profil non validé" : wallet.hasActiveWork ? "Prestation déjà en cours" : wallet.availableBalance < pricing.requiredBalance ? `Solde insuffisant : ${formatBudget(pricing.requiredBalance - wallet.availableBalance)} manquants` : null : null;
  return <View style={styles.financePreview}>
    {trial && <Text style={styles.financeTrial}>{pending ? "Essai gratuit disponible" : "Essai gratuit appliqué"}</Text>}
    <Text style={styles.financeText}>Commission DAYKARA : {trial && pending && pricing ? <Text style={{textDecorationLine: "line-through"}}>{formatBudget(pricing.nominalCommission)} </Text> : null}{formatBudget(fee)}</Text>
    <Text style={styles.financeText}>Montant client : {formatBudget(total)}</Text>
    {warning && <Text style={styles.financeWarning}>{warning}</Text>}
  </View>;
}

function MissionCard({
  mission,
  showStatus,
  wallet, settings,
  onPress,
}: {
  mission: Mission;
  showStatus: boolean;
  wallet: ProviderWallet | null;
  settings: PlatformSettings | null;
  onPress: () => void;
}) {
  const statusStyle =
    getStatusStyle(
      mission.status,
    );

  const category = mission.category.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const visual = /develop|informat|logiciel/.test(category) ? {Icon: Code2, color: "#005BC4", bg: "#EAF3FC"} : /graph|peint/.test(category) ? {Icon: Brush, color: "#9333EA", bg: "#F3E8FF"} : /electr/.test(category) ? {Icon: Zap, color: "#B45309", bg: "#FEF3C7"} : /plomb/.test(category) ? {Icon: Wrench, color: "#0284C7", bg: "#E0F2FE"} : /vulcanis|pneu|crevaison/.test(category) ? {Icon: TirePumpIcon, color: "#475569", bg: "#F1F5F9"} : /mecan|auto/.test(category) ? {Icon: Car, color: "#059669", bg: "#D1FAE5"} : /photo|video/.test(category) ? {Icon: Camera, color: "#DB2777", bg: "#FCE7F3"} : /menuis/.test(category) ? {Icon: Hammer, color: "#92400E", bg: "#FEF3C7"} : /macon|construct/.test(category) ? {Icon: Construction, color: "#EA580C", bg: "#FFEDD5"} : {Icon: BriefcaseBusiness, color: COLORS.primary, bg: COLORS.primaryLight};
  const CategoryIcon = visual.Icon;
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.missionCard, mission.status === "COMPLETED" && styles.completedCard]}
      onPress={onPress}
    >
      <View
        style={
          styles.missionCardHeader
        }
      >
        <View style={[styles.missionIcon, {backgroundColor: visual.bg}]}><CategoryIcon size={24} color={visual.color}/>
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
            numberOfLines={2}
          >
            {mission.title}
          </Text>

          <Text
            style={[styles.missionCategory, {color: visual.color}]}
            numberOfLines={1}
          >
            {mission.category}
          </Text>
        </View>

        {showStatus && (
          <View
            style={[
              styles.statusBadge,
              statusStyle.container,
            ]}
          >
            <Text
              style={[
                styles.statusBadgeText,
                statusStyle.text,
              ]}
            >
              {getStatusLabel(
                mission.status,
              )}
            </Text>
          </View>
        )}
      </View>

      <MissionPhoto imageUrl={mission.imageUrl} />
      <Text
        style={
          styles.missionDescription
        }
        numberOfLines={2}
      >
        {mission.description}
      </Text>

      <View
        style={
          styles.missionInformation
        }
      >
        <View
          style={
            styles.informationItem
          }
        >
          <MapPin
            size={13}
            color={COLORS.muted}
          />

          <Text
            style={
              styles.informationText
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
            styles.informationItem
          }
        >
          <CalendarDays
            size={13}
            color={COLORS.muted}
          />

          <Text
            style={
              styles.informationText
            }
          >
            {formatDate(
              mission.createdAt,
            )}
          </Text>
        </View>
      </View>

      <Text style={styles.clientName} numberOfLines={1}>{mission.client?.fullName || "Client invité"}</Text>
      <FinancialPreview work={mission} wallet={wallet} settings={settings} pending={mission.status === "PUBLISHED"} />
      <View style={styles.missionFooter}>
        <Text style={styles.budgetHighlight}>{formatBudget(mission.budget)}</Text>
        <View style={styles.detailButton}><Text style={styles.detailButtonText}>Voir la mission</Text><ChevronRight size={16} color={COLORS.primary}/></View>
      </View>
    </TouchableOpacity>
  );
}

/*
 * ============================================================
 * PAGINATION
 * ============================================================
 */

function Pagination({
  page,
  meta,
  onChange,
}: {
  page: number;
  meta: MissionsMeta;
  onChange: (
    page: number,
  ) => void;
}) {
  return (
    <View
      style={
        styles.pagination
      }
    >
      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.paginationButton,

          !meta.hasPreviousPage &&
            styles.paginationButtonDisabled,
        ]}
        disabled={
          !meta.hasPreviousPage
        }
        onPress={() =>
          onChange(page - 1)
        }
      >
        <ChevronLeft
          size={17}
          color={
            meta.hasPreviousPage
              ? COLORS.primary
              : "#CBD5E1"
          }
        />

        <Text
          style={[
            styles.paginationButtonText,

            !meta.hasPreviousPage &&
              styles.paginationTextDisabled,
          ]}
        >
          Précédent
        </Text>
      </TouchableOpacity>

      <View
        style={
          styles.pageIndicator
        }
      >
        <Text
          style={
            styles.pageIndicatorText
          }
        >
          {page} /{" "}
          {meta.totalPages}
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        style={[
          styles.paginationButton,

          !meta.hasNextPage &&
            styles.paginationButtonDisabled,
        ]}
        disabled={
          !meta.hasNextPage
        }
        onPress={() =>
          onChange(page + 1)
        }
      >
        <Text
          style={[
            styles.paginationButtonText,

            !meta.hasNextPage &&
              styles.paginationTextDisabled,
          ]}
        >
          Suivant
        </Text>

        <ChevronRight
          size={17}
          color={
            meta.hasNextPage
              ? COLORS.primary
              : "#CBD5E1"
          }
        />
      </TouchableOpacity>
    </View>
  );
}

function FormLabel({
  label,
  required = false,
}: {
  label: string;
  required?: boolean;
}) {
  return (
    <Text
      style={
        styles.formLabel
      }
    >
      {label}

      {required ? (
        <Text
          style={
            styles.requiredText
          }
        >
          {" "}
          *
        </Text>
      ) : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  financePreview: { backgroundColor: COLORS.primaryLight, borderRadius: 10, padding: 10, gap: 4, marginVertical: 6 },
  financeText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: "600" },
  financeTrial: { color: COLORS.success, fontSize: 12, fontWeight: "700" },
  financeWarning: { color: COLORS.warning, fontSize: 12, paddingVertical: 5 },
  completedCard: {
    backgroundColor: "#ECFDF5",
    borderColor: "#86EFAC",
  },
  requestBudget: { color: COLORS.dark, fontSize: 15, fontWeight: "900", flexShrink: 1 },
  budgetHighlight: { flex: 1, minWidth: 0, color: COLORS.dark, fontSize: 17, fontWeight: "900", marginRight: 8 },
  detailButton: { flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: COLORS.primaryLight, paddingHorizontal: 9, minHeight: 40, borderRadius: 10 },
  detailButtonText: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
  page: {
    flex: 1,
    minWidth: 0,
    backgroundColor:
      COLORS.background,
    overflow: "hidden",
  },

  actionsHeader: {
    minWidth: 0,
    paddingHorizontal: 17,
    paddingTop: 15,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },

  headerTextBox: {
    flex: 1,
    minWidth: 0,
  },

  headerTitle: {
    color: COLORS.dark,
    fontSize: 19,
    fontWeight: "900",
  },

  headerSubtitle: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "600",
  },

  addButton: {
    width: 43,
    height: 43,
    flexShrink: 0,
    marginLeft: 12,
    borderRadius: 15,
    backgroundColor:
      COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  tabs: {
    minWidth: 0,
    marginHorizontal: 17,
    padding: 4,
    borderRadius: 16,
    backgroundColor: "#E9EEF8",
    flexDirection: "row",
  },

  tabButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  tabButtonActive: {
    backgroundColor:
      COLORS.primary,
  },

  tabButtonText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },

  tabButtonTextActive: {
    color:
      COLORS.white,
  },

  scrollView: {
    flex: 1,
    minWidth: 0,
  },

  content: {
    minWidth: 0,
    paddingHorizontal: 17,
    paddingTop: 14,
    paddingBottom: 28,
  },

  missionCategoryFilter: {
    marginTop: 10,
    minWidth: 0,
  },
  missionCategoryToggle: {
    minHeight: 42,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 13,
    backgroundColor: COLORS.white,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 13,
  },
  missionCategoryLabel: {
    flex: 1,
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  missionCategoryOptions: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  searchBox: {
    minWidth: 0,
    height: 56,
    paddingHorizontal: 13,
    borderRadius: 16,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingVertical: 0,
    color: COLORS.dark,
    fontSize: 16,
    fontWeight: "600",
  },

  clearButton: {
    width: 27,
    height: 27,
    flexShrink: 0,
    borderRadius: 999,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  resultHeader: {
    marginTop: 20,
    marginBottom: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent:
      "space-between",
  },

  resultTitle: {
    flex: 1,
    minWidth: 0,
    color: COLORS.dark,
    fontSize: 17,
    fontWeight: "900",
  },

  resultCount: {
    flexShrink: 0,
    marginLeft: 10,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  missionsList: {
    gap: 10,
  },

  missionCard: {
    minWidth: 0,
    padding: 14,
    borderRadius: 20,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    overflow: "hidden",
  },

  missionCardHeader: {
    minWidth: 0,
    flexDirection: "row",
    alignItems:
      "flex-start",
  },

  missionIcon: {
    width: 43,
    height: 43,
    flexShrink: 0,
    marginRight: 10,
    borderRadius: 15,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  missionMain: {
    flex: 1,
    minWidth: 0,
  },

  missionTitle: {
    color: COLORS.dark,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "900",
  },

  missionCategory: {
    marginTop: 4,
    color:
      COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  statusBadge: {
    flexShrink: 0,
    marginLeft: 7,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 999,
  },

  statusBadgeText: {
    fontSize: 10,
    fontWeight: "900",
  },

  statusPublished: {
    backgroundColor:
      COLORS.successLight,
  },

  statusPublishedText: {
    color: COLORS.success,
  },

  statusProgress: {
    backgroundColor:
      COLORS.warningLight,
  },

  statusProgressText: {
    color: COLORS.warning,
  },

  statusCompleted: {
    backgroundColor:
      COLORS.successLight,
  },

  statusCompletedText: {
    color: COLORS.success,
  },

  statusCancelled: {
    backgroundColor:
      COLORS.dangerLight,
  },

  statusCancelledText: {
    color: COLORS.danger,
  },

  statusDraft: {
    backgroundColor:
      "#F1F5F9",
  },

  statusDraftText: {
    color: COLORS.muted,
  },

  missionDescription: {
    marginTop: 12,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },

  missionInformation: {
    marginTop: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  informationItem: {
    maxWidth: "100%",
    minHeight: 30,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor:
      "#F8FAFC",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  informationText: {
    flexShrink: 1,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  missionFooter: {
    minWidth: 0,
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor:
      "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
  },

  clientBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },

  clientAvatar: {
    width: 32,
    height: 32,
    flexShrink: 0,
    marginRight: 8,
    borderRadius: 11,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  clientAvatarText: {
    color:
      COLORS.primary,
    fontSize: 14,
    fontWeight: "900",
  },

  clientText: {
    flex: 1,
    minWidth: 0,
  },

  clientLabel: {
    color:
      COLORS.lightMuted,
    fontSize: 10,
    fontWeight: "700",
  },

  clientName: {
    marginTop: 2,
    color: COLORS.dark,
    fontSize: 12,
    fontWeight: "800",
  },

  statusBox: {
    minHeight: 160,
    marginTop: 18,
    padding: 20,
    borderRadius: 20,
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
    fontSize: 13,
    fontWeight: "700",
  },

  loginBox: {
    minHeight: 190,
    marginTop: 18,
    padding: 22,
    borderRadius: 20,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  loginIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  loginTitle: {
    marginTop: 14,
    color: COLORS.dark,
    fontSize: 16,
    fontWeight: "900",
  },

  loginText: {
    maxWidth: 260,
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 17,
    textAlign: "center",
  },

  loginButton: {
    minHeight: 43,
    marginTop: 16,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor:
      COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  loginButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },

  errorBox: {
    minHeight: 210,
    marginTop: 18,
    padding: 22,
    borderRadius: 20,
    backgroundColor:
      COLORS.dangerLight,
    borderWidth: 1,
    borderColor: "#FECACA",
    alignItems: "center",
    justifyContent: "center",
  },

  errorTitle: {
    marginTop: 12,
    color: "#991B1B",
    fontSize: 17,
    fontWeight: "900",
  },

  errorText: {
    maxWidth: 270,
    marginTop: 6,
    color: "#B91C1C",
    fontSize: 13,
    lineHeight: 17,
    textAlign: "center",
  },

  retryButton: {
    minHeight: 42,
    marginTop: 15,
    paddingHorizontal: 17,
    borderRadius: 13,
    backgroundColor:
      COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },

  retryButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },

  emptyBox: {
    minHeight: 190,
    marginTop: 18,
    padding: 22,
    borderRadius: 20,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 21,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    marginTop: 14,
    color: COLORS.dark,
    fontSize: 17,
    fontWeight: "900",
  },

  emptyText: {
    maxWidth: 270,
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 17,
    textAlign: "center",
  },

  emptyButton: {
    minHeight: 43,
    marginTop: 16,
    paddingHorizontal: 17,
    borderRadius: 14,
    backgroundColor:
      COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },

  pagination: {
    minWidth: 0,
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  paginationButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    paddingHorizontal: 7,
    borderRadius: 13,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },

  paginationButtonDisabled: {
    backgroundColor:
      "#F8FAFC",
  },

  paginationButtonText: {
    color:
      COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },

  paginationTextDisabled: {
    color: "#CBD5E1",
  },

  pageIndicator: {
    minHeight: 42,
    flexShrink: 0,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  pageIndicatorText: {
    color:
      COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },

  floatingButton: {
    position: "absolute",
    right: 17,
    bottom: 17,
    minHeight: 46,
    paddingHorizontal: 15,
    borderRadius: 16,
    backgroundColor:
      COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    elevation: 8,
    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },

  floatingButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },

  /*
   * ==========================================================
   * PRESTATAIRE
   * ==========================================================
   */

  requestWallet: {
    marginTop: 16,
    marginBottom: 14,
    padding: 13,
    borderRadius: 17,
    backgroundColor:
      COLORS.primaryLight,
    borderWidth: 1,
    borderColor: "#D5E5F7",
    flexDirection: "row",
    alignItems: "center",
  },

  requestWalletIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor:
      COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  requestWalletText: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },

  requestWalletLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  requestWalletValue: {
    marginTop: 2,
    color:
      COLORS.primaryDark,
    fontSize: 22,
    fontWeight: "900",
  },






  providerSectionHeader: {
    minWidth: 0,
    marginTop: 20,
    marginBottom: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent:
      "space-between",
  },

  providerSectionTitleBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
  },

  providerSectionIcon: {
    width: 36,
    height: 36,
    flexShrink: 0,
    marginRight: 9,
    borderRadius: 12,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  providerSectionText: {
    flex: 1,
    minWidth: 0,
  },

  providerSectionTitle: {
    color: COLORS.dark,
    fontSize: 16,
    fontWeight: "900",
  },

  providerSectionSubtitle: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 13,
    fontWeight: "600",
  },

  providerCountBadge: {
    minWidth: 27,
    height: 27,
    flexShrink: 0,
    marginLeft: 8,
    paddingHorizontal: 7,
    borderRadius: 999,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  providerCountBadgeText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },

  providerRequestDivider: {
    height: 1,
    marginTop: 28,
    backgroundColor:
      COLORS.border,
  },

  providerSmallStatus: {
    minHeight: 95,
    padding: 15,
    borderRadius: 17,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  providerSmallStatusText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  providerSmallError: {
    padding: 14,
    borderRadius: 17,
    backgroundColor:
      COLORS.dangerLight,
    borderWidth: 1,
    borderColor: "#FECACA",
  },

  providerSmallErrorTitle: {
    color: "#991B1B",
    fontSize: 12,
    fontWeight: "900",
  },

  providerSmallErrorText: {
    marginTop: 4,
    color: "#B91C1C",
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "600",
  },

  providerRetryButton: {
    alignSelf: "flex-start",
    minHeight: 34,
    marginTop: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor:
      COLORS.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  providerRetryButtonText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: "900",
  },

  providerEmptySection: {
    minHeight: 105,
    padding: 17,
    borderRadius: 18,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },

  providerEmptyTitle: {
    marginTop: 8,
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  providerEmptyText: {
    maxWidth: 260,
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 14,
    textAlign: "center",
    fontWeight: "600",
  },

  requestGroupHeader: {
    marginTop: 17,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent:
      "space-between",
  },

  requestGroupTitle: {
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  requestGroupCount: {
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor:
      "#F1F5F9",
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "900",
    textAlign: "center",
  },

  requestsList: {
    gap: 10,
  },

  requestCard: {
    minWidth: 0,
    padding: 14,
    borderRadius: 20,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
  },

  requestCardHeader: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "flex-start",
  },

  requestClientAvatar: {
    width: 43,
    height: 43,
    flexShrink: 0,
    marginRight: 10,
    borderRadius: 15,
    backgroundColor:
      COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  requestClientAvatarText: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "900",
  },

  requestHeaderContent: {
    flex: 1,
    minWidth: 0,
  },

  requestClientName: {
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  requestTitle: {
    marginTop: 3,
    color: COLORS.primary,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "800",
  },

  requestStatus: {
    flexShrink: 0,
    marginLeft: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },

  requestStatusPending: {
    backgroundColor:
      COLORS.warningLight,
  },

  requestStatusAccepted: {
    backgroundColor:
      COLORS.successLight,
  },

  requestStatusRejected: {
    backgroundColor:
      COLORS.dangerLight,
  },

  requestStatusText: {
    fontSize: 10,
    fontWeight: "900",
  },

  requestStatusTextPending: {
    color: COLORS.warning,
  },

  requestStatusTextAccepted: {
    color: COLORS.success,
  },

  requestStatusTextRejected: {
    color: COLORS.danger,
  },

  requestDescription: {
    marginTop: 12,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },

  requestMeta: {
    marginTop: 11,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  requestMetaItem: {
    maxWidth: "100%",
    minHeight: 30,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor:
      COLORS.background,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  requestMetaText: {
    flexShrink: 1,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },

  lockedContact: {
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
    backgroundColor:
      COLORS.primaryLight,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  lockedContactText: {
    flex: 1,
    color:
      COLORS.primaryDark,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
  },

  unlockedContact: {
    marginTop: 12,
    padding: 11,
    borderRadius: 13,
    backgroundColor:
      COLORS.successLight,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },

  unlockedTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  unlockedTitle: {
    flex: 1,
    color: "#166534",
    fontSize: 12,
    fontWeight: "900",
  },

  contactLine: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  contactLineText: {
    flex: 1,
    color: COLORS.dark,
    fontSize: 12,
    fontWeight: "800",
  },

  noContactText: {
    marginTop: 8,
    color: "#15803D",
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "600",
  },

  /*
   * ==========================================================
   * OUVERTURE DETAIL DEMANDE
   * ==========================================================
   */

  requestOpenFooter: {
    marginTop: 13,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },

  requestOpenFooterText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },

  /*
   * ==========================================================
   * MODAL PUBLICATION
   * ==========================================================
   */

  modalSafeAreaProvider: {
    flex: 1,
  },

  modalSafeArea: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.42)",
  },

  modalOverlay: {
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

  modalContainer: {
    height: "94%",
    maxHeight: "94%",
    minHeight: 0,
    paddingTop: 8,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor:
      COLORS.white,
  },

  modalHandle: {
    flexShrink: 0,
    width: 44,
    height: 4,
    marginBottom: 10,
    borderRadius: 999,
    backgroundColor:
      "#CBD5E1",
    alignSelf: "center",
  },

  modalHeader: {
    flexShrink: 0,
    minWidth: 0,
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
  },

  modalHeaderText: {
    flex: 1,
    minWidth: 0,
  },

  modalTitle: {
    color: COLORS.dark,
    fontSize: 19,
    fontWeight: "900",
  },

  modalSubtitle: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "600",
  },

  modalCloseButton: {
    width: 38,
    height: 38,
    flexShrink: 0,
    marginLeft: 10,
    borderRadius: 13,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  formScrollView: {
    flex: 1,
    flexShrink: 1,
    minHeight: 0,
  },

  formContent: {
    paddingHorizontal: 18,
    paddingTop: 17,
    paddingBottom: 24,
  },

  guestNotice: {
    marginBottom: 17,
    padding: 13,
    borderRadius: 16,
    backgroundColor:
      COLORS.primaryLight,
    borderWidth: 1,
    borderColor:
      "#C7D2FE",
    flexDirection: "row",
    alignItems: "flex-start",
  },

  guestNoticeContent: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },

  guestNoticeTitle: {
    color:
      COLORS.primaryDark,
    fontSize: 13,
    fontWeight: "900",
  },

  guestNoticeText: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 14,
    fontWeight: "600",
  },

  formLabel: {
    marginBottom: 7,
    color: COLORS.dark,
    fontSize: 13,
    fontWeight: "900",
  },

  requiredText: {
    color: COLORS.danger,
  },

  formInput: {
    minWidth: 0,
    minHeight: 48,
    marginBottom: 16,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 15,
    backgroundColor:
      COLORS.background,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    color: COLORS.dark,
    fontSize: 14,
    fontWeight: "600",
  },

  descriptionInput: {
    minHeight: 130,
  },

  characterCount: {
    marginTop: -11,
    marginBottom: 4,
    color:
      COLORS.lightMuted,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "right",
  },

  categorySuggestions: {
    marginTop: -6,
    marginBottom: 17,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  categoryChip: {
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor:
      COLORS.white,
    borderWidth: 1,
    borderColor:
      COLORS.border,
  },

  categoryChipSelected: {
    backgroundColor:
      COLORS.primary,
    borderColor:
      COLORS.primary,
  },

  categoryChipText: {
    flexShrink: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },

  categoryChipTextSelected: {
    color: COLORS.white,
  },

  twoColumns: {
    minWidth: 0,
    flexDirection: "row",
    gap: 9,
  },

  column: {
    flex: 1,
    minWidth: 0,
  },

  budgetInputBox: {
    minWidth: 0,
    height: 49,
    marginBottom: 16,
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor:
      COLORS.background,
    borderWidth: 1,
    borderColor:
      COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  budgetInput: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingVertical: 0,
    color: COLORS.dark,
    fontSize: 14,
    fontWeight: "700",
  },

  currencyText: {
    flexShrink: 0,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
  },

  modalFooter: {
    flexShrink: 0,
    minWidth: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    // La SafeAreaView ajoute la vraie marge système sous les boutons.
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor:
      COLORS.border,
    backgroundColor:
      COLORS.white,
    flexDirection: "row",
    gap: 10,
  },

  cancelButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 15,
    backgroundColor:
      "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  cancelButtonText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "900",
  },

  publishMissionButton: {
    flex: 1.35,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 15,
    backgroundColor:
      COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },

  publishMissionButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "900",
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  guestContactHint: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  formError: {
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
    padding: 9,
    marginHorizontal: 18,
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 19,
  },
  publicationNotice: {
    color: "#166534",
    backgroundColor: "#F0FDF4",
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    fontSize: 13,
    lineHeight: 19,
  },
});
