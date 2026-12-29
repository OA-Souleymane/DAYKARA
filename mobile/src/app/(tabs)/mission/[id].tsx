import { matchesProfession } from "../../../services/profession-matching";
import FreeTrialChoice from "../../../components/FreeTrialChoice";
import PrivateWorkTextCard from "../../../components/PrivateWorkTextCard";
import TirePumpIcon from "../../../components/TirePumpIcon";
import MissionPhoto from "../../../components/MissionPhoto";
import MissionPhotoEditor from "../../../components/MissionPhotoEditor";
import ProviderApprovalNotice from "../../../components/ProviderApprovalNotice";
import { useProviderApproval } from "../../../hooks/useProviderApproval";
// mobile/src/app/(tabs)/mission/[id].tsx

import {
  router,
  useLocalSearchParams,
} from "expo-router";

import {
  ArrowLeft,
  Zap, Laptop, Hammer, Car, Camera, Paintbrush, Truck, Utensils, Droplets,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Wallet,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react-native";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import {
  useAuth,
} from "../../../context/AuthContext";

import {
  acceptMission,
  completeMission,
  getMissionEligibility,
  MissionEligibility,
  getMissionById,
  getMissionContact,
  Mission,
  MissionContactResponse,
} from "../../../services/missions.service";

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
  primaryDark: "#005BC4",
  primaryLight: "#EAF3FC",

  success: "#16A34A",
  successDark: "#166534",
  successLight: "#ECFDF5",

  warning: "#D97706",
  warningDark: "#92400E",
  warningLight: "#FFFBEB",

  danger: "#DC2626",
  dangerDark: "#991B1B",
  dangerLight: "#FEF2F2",
};

/*
 * ============================================================
 * UTILS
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

function formatPrice(
  value?: number | null,
): string {
  if (
    value === undefined ||
    value === null ||
    Number.isNaN(
      Number(value),
    )
  ) {
    return "À discuter";
  }

  return `${Number(
    value,
  ).toLocaleString(
    "fr-FR",
  )} F CFA`;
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
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  ).format(date);
}

function formatLocation(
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
 * PAGE
 * ============================================================
 */

export default function MissionDetailsScreen() {
  const [useFreeTrial, setUseFreeTrial] = useState(false);
  const [eligibility, setEligibility] = useState<MissionEligibility | null>(null);
  const [checking, setChecking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [showComplete, setShowComplete] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const params =
    useLocalSearchParams<{
      id?:
        | string
        | string[];
    }>();

  const missionId =
    getParamValue(
      params.id,
    );

  const {
    user,
    isLoggedIn,
  } = useAuth();
  const { status: approvalStatus, profession, error: approvalError, reload: reloadApproval } = useProviderApproval();

  /*
   * ==========================================================
   * MISSION
   * ==========================================================
   */

  const [
    mission,
    setMission,
  ] =
    useState<Mission | null>(
      null,
    );

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    refreshing,
    setRefreshing,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState<string | null>(
      null,
    );

  /*
   * ==========================================================
   * CONTACT APRÈS ACCEPTATION
   * ==========================================================
   */

  const [
    contact,
    setContact,
  ] =
    useState<MissionContactResponse | null>(
      null,
    );

  const [
    loadingContact,
    setLoadingContact,
  ] =
    useState(false);

  /*
   * ==========================================================
   * ACCEPTATION
   * ==========================================================
   */

  const [
    showAcceptDialog,
    setShowAcceptDialog,
  ] =
    useState(false);

  const [
    accepting,
    setAccepting,
  ] =
    useState(false);

  const [
    acceptError,
    setAcceptError,
  ] =
    useState<string | null>(
      null,
    );

  const [
    acceptSuccess,
    setAcceptSuccess,
  ] =
    useState<string | null>(
      null,
    );

  /*
   * Nouveau solde après acceptation.
   */
  const [
    availableBalance,
    setAvailableBalance,
  ] =
    useState<number | null>(
      null,
    );

  /*
   * Nombre de missions effectuées après
   * acceptation.
   */
  const [
    missionsDone,
    setMissionsDone,
  ] =
    useState<number | null>(
      null,
    );

  /*
   * ==========================================================
   * CHARGER LA MISSION
   * ==========================================================
   */

  const loadMission =
    useCallback(
      async (
        refresh = false,
      ) => {
        if (!missionId) {
          setError(
            "Mission introuvable.",
          );

          setLoading(false);

          return;
        }

        try {
          if (refresh) {
            setRefreshing(true);
          } else {
            setLoading(true);
          }

          setError(null);

          const data =
            await getMissionById(
              missionId,
            );

          setMission(data);
        } catch (
          loadError
        ) {
          console.error(
            "Erreur détail mission :",
            loadError,
          );

          setMission(null);

          setError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de charger la mission.",
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [
        missionId,
      ],
    );

  useEffect(() => {
    void loadMission();
  }, [
    loadMission,
  ]);

  /*
   * ==========================================================
   * UTILISATEUR
   * ==========================================================
   */

  const isOwner =
    useMemo(() => {
      if (
        !user ||
        !mission
      ) {
        return false;
      }

      return (
        (mission.clientId ?? mission.client?.id) ===
        user.id
      );
    }, [
      mission,
      user,
    ]);

  const isProvider =
    user?.role ===
    "PROVIDER";

  const isAssignedProvider =
    useMemo(() => {
      if (
        !mission ||
        !user ||
        user.role !==
          "PROVIDER"
      ) {
        return false;
      }

      return (
        mission.assignedProvider
          ?.user?.id ===
        user.id
      );
    }, [
      mission,
      user,
    ]);

  const isCompleted =
    mission?.status ===
    "COMPLETED";

  const isInProgress = mission?.status === "IN_PROGRESS";
  const matchingProfession = !!mission && !!profession && matchesProfession(mission.category, profession);
  const canAccept =
    Boolean(
      isLoggedIn &&
        isProvider &&
        approvalStatus === "approved" &&
        matchingProfession &&
        !isOwner &&
        mission?.status ===
          "PUBLISHED" &&
        !mission
          ?.assignedProviderId,
    );

  // Un contrôle de profil relancé ne doit pas laisser une ancienne
  // confirmation d'acceptation accessible.
  useEffect(() => {
    if (approvalStatus !== "approved" && !accepting && !acceptSuccess) {
      setShowAcceptDialog(false);
      setEligibility(null);
    }
  }, [approvalStatus, accepting, acceptSuccess]);

  const categoryKey = (mission?.category || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const categoryVisual = /electr|solaire/.test(categoryKey) ? { Icon: Zap, color: "#B45309", bg: "#FEF3C7" } : /informati|develop|numeri/.test(categoryKey) ? { Icon: Laptop, color: "#005BC4", bg: "#EAF3FC" } : /plomb/.test(categoryKey) ? { Icon: Droplets, color: "#0284C7", bg: "#E0F2FE" } : /vulcanis|pneu|crevaison/.test(categoryKey) ? { Icon: TirePumpIcon, color: "#475569", bg: "#F1F5F9" } : /mecan|auto/.test(categoryKey) ? { Icon: Car, color: "#475569", bg: "#F1F5F9" } : /macon|menuis|construct/.test(categoryKey) ? { Icon: Hammer, color: "#B45309", bg: "#FEF3C7" } : /photo|video/.test(categoryKey) ? { Icon: Camera, color: "#7C3AED", bg: "#F3E8FF" } : /graph|peint/.test(categoryKey) ? { Icon: Paintbrush, color: "#BE185D", bg: "#FCE7F3" } : /transport|logist/.test(categoryKey) ? { Icon: Truck, color: "#0F766E", bg: "#CCFBF1" } : /restaur|cuisine/.test(categoryKey) ? { Icon: Utensils, color: "#C2410C", bg: "#FFEDD5" } : { Icon: BriefcaseBusiness, color: COLORS.primary, bg: COLORS.primaryLight };
  const CategoryIcon = categoryVisual.Icon;
  const clientName =
    mission?.client?.fullName ||
    (mission?.clientId === null ? "Client invité" : "Client DAYKARA");

  /*
   * ==========================================================
   * APPEL / WHATSAPP APRÈS ACCEPTATION
   * ==========================================================
   */

  const handleCallClient =
    async () => {
      const phone =
        contact?.client.phone?.trim();

      if (!phone) {
        return;
      }

      try {
        await Linking.openURL(
          `tel:${phone}`,
        );
      } catch (callError) {
        console.error(
          "Impossible d'ouvrir l'appel :",
          callError,
        );
      }
    };

  const handleWhatsAppClient =
    async () => {
      const phone =
        contact?.client.phone?.trim();

      if (!phone) {
        return;
      }

      const normalizedPhone =
        phone.replace(
          /[^0-9]/g,
          "",
        );

      if (!normalizedPhone) {
        return;
      }

      const message =
        encodeURIComponent(
          `Bonjour ${contact?.client.fullName || ""}, je vous contacte concernant votre mission "${mission?.title || ""}" sur DAYKARA.`,
        );

      try {
        await Linking.openURL(
          `https://wa.me/${normalizedPhone}?text=${message}`,
        );
      } catch (whatsappError) {
        console.error(
          "Impossible d'ouvrir WhatsApp :",
          whatsappError,
        );
      }
    };

  const handleEmailClient = async () => {
    const email = contact?.client.email?.trim();
    if (!email) return;
    try {
      await Linking.openURL(`mailto:${encodeURIComponent(email).replace(/%40/gi, "@")}?subject=${encodeURIComponent("Mission DAYKARA : " + (mission?.title || ""))}`);
    } catch (error) {
      Alert.alert("E-mail", "Impossible d’ouvrir votre messagerie. Vous pouvez utiliser l’adresse affichée.");
    }
  };

  /*
   * ==========================================================
   * CHARGER LE CONTACT
   * ==========================================================
   *
   * Ne fonctionne que si le prestataire
   * connecté a déjà accepté la mission.
   */

  const loadContact =
    useCallback(
      async () => {
        if (
          !missionId ||
          !isLoggedIn ||
          !isProvider ||
          !isAssignedProvider
        ) {
          return;
        }

        try {
          setLoadingContact(true);

          const data =
            await getMissionContact(
              missionId,
            );

          setContact(data);
        } catch (
          contactError
        ) {
          console.error(
            "Impossible de récupérer le contact :",
            contactError,
          );
        } finally {
          setLoadingContact(false);
        }
      },
      [
        missionId,
        isLoggedIn,
        isProvider,
        isAssignedProvider,
      ],
    );

  /*
   * Si on revient plus tard sur une mission
   * déjà acceptée par ce prestataire,
   * on recharge automatiquement les coordonnées.
   */

  useEffect(() => {
    setContact(null);
    if (
      (isCompleted || isInProgress) &&
      isAssignedProvider
    ) {
      void loadContact();
    }
  }, [
    isCompleted,
    isInProgress,
    isAssignedProvider,
    loadContact,
  ]);

  /*
   * ==========================================================
   * OUVRIR CONFIRMATION
   * ==========================================================
   */

  const openAcceptDialog =
    async () => {
      if (
        !isLoggedIn
      ) {
        router.push(
          "/login",
        );

        return;
      }

      if (
        !isProvider
      ) {
        setAcceptError(
          "Cette action est réservée aux prestataires.",
        );

        setShowAcceptDialog(
          true,
        );

        return;
      }

      if (!canAccept) {
        return;
      }

      setAcceptError(null);
      setAcceptSuccess(null);

      setUseFreeTrial(false);
      setEligibility(null);
      setChecking(true);
      setShowAcceptDialog(true);
      try {
        setEligibility(await getMissionEligibility(missionId));
      } catch (e) {
        setAcceptError(e instanceof Error ? e.message : "Vérification impossible.");
      } finally { setChecking(false); }
    };

  const closeAcceptDialog =
    () => {
      if (accepting || checking) {
        return;
      }

      setShowAcceptDialog(
        false,
      );

      setAcceptError(null);
      setAcceptSuccess(null);
    };

  /*
   * ==========================================================
   * ACCEPTER
   * ==========================================================
   */

  const handleAcceptMission =
    async () => {
      if (
        !mission ||
        !canAccept || !eligibility?.canAccept || checking ||
        accepting
      ) {
        return;
      }

      try {
        setAccepting(true);

        setAcceptError(null);
        setAcceptSuccess(null);

        const response =
          await acceptMission(
            mission.id,
            useFreeTrial,
          );

        /*
         * Mise à jour immédiate du détail.
         */
        setMission(
          response.mission,
        );

        /*
         * Nouveau solde.
         */
        setAvailableBalance(
          response.availableBalance,
        );

        setMissionsDone(
          response.missionsDone,
        );

        /*
         * Le backend peut déjà nous renvoyer
         * le contact.
         */
        if (
          response.clientContact
        ) {
          setContact({
            missionId:
              response.mission.id,

            privateText: response.privateText,
            client: {
              otherContact: response.clientContact.otherContact,
              id:
                response.clientContact
                  .id,

              fullName:
                response.clientContact
                  .fullName,

              phone:
                response.clientContact
                  .phone,

              email:
                response.clientContact
                  .email,
            },
          });
        }

        setAcceptSuccess(
          response.message ||
            "Mission acceptée avec succès.",
        );
      } catch (
        acceptMissionError
      ) {
        console.error(
          "Erreur acceptation mission :",
          acceptMissionError,
        );

        setAcceptError(
          acceptMissionError instanceof
            Error
            ? acceptMissionError.message
            : "Impossible d'accepter cette mission.",
        );
      } finally {
        setAccepting(false);
      }
    };

  /*
   * ==========================================================
   * RETOUR MES MISSIONS
   * ==========================================================
   */

  const handleManageMission =
    () => {
      router.replace(
        "/(tabs)/mission",
      );
    };

  /*
   * ==========================================================
   * LOADING
   * ==========================================================
   */

  if (loading) {
    return (
      <View
        style={
          styles.centerPage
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
            styles.loadingText
          }
        >
          Chargement de la mission...
        </Text>
      </View>
    );
  }

  /*
   * ==========================================================
   * ERREUR
   * ==========================================================
   */

  if (
    error ||
    !mission
  ) {
    return (
      <View
        style={
          styles.centerPage
        }
      >
        <View
          style={
            styles.errorIcon
          }
        >
          <BriefcaseBusiness
            size={28}
            color={
              COLORS.danger
            }
          />
        </View>

        <Text
          style={
            styles.errorTitle
          }
        >
          Mission indisponible
        </Text>

        <Text
          style={
            styles.errorText
          }
        >
          {error ||
            "Cette mission n’existe plus."}
        </Text>

        <TouchableOpacity
          activeOpacity={
            0.85
          }
          style={
            styles.retryButton
          }
          onPress={() =>
            void loadMission()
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

        <TouchableOpacity
          activeOpacity={
            0.8
          }
          style={
            styles.backSecondaryButton
          }
          onPress={() =>
            router.back()
          }
        >
          <Text
            style={
              styles.backSecondaryButtonText
            }
          >
            Retour
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  /*
   * ==========================================================
   * PAGE
   * ==========================================================
   */

  return (
    <SafeAreaView edges={["top"]} style={styles.page}>
      {/* ==================================================== */}
      {/* TOPBAR */}
      {/* ==================================================== */}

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
            router.push("/(tabs)/mission")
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
            Détail de la mission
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
        showsVerticalScrollIndicator={
          false
        }
        refreshControl={
          <RefreshControl
            refreshing={
              refreshing
            }
            onRefresh={() => {
              reloadApproval();
              void loadMission(true);
            }}
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        {/* ================================================== */}
        {/* PRINCIPAL */}
        {/* ================================================== */}

        <View
          style={[styles.heroCard, isCompleted && styles.completedHero]}
        >
          <View
            style={
              styles.heroTopRow
            }
          >
            <View style={[styles.categoryBadge, { backgroundColor: categoryVisual.bg }]}><CategoryIcon size={22} color={categoryVisual.color}/>

              <Text
                style={[styles.categoryBadgeText, { color: categoryVisual.color }]}
                numberOfLines={
                  1
                }
              >
                {
                  mission.category
                }
              </Text>
            </View>

            {mission.status ===
              "COMPLETED" && (
              <View
                style={
                  styles.completedBadge
                }
              >
                <CheckCircle2
                  size={13}
                  color={
                    COLORS.success
                  }
                />

                <Text
                  style={
                    styles.completedBadgeText
                  }
                >
                  Effectuée
                </Text>
              </View>
            )}
            {isInProgress && <View style={styles.completedBadge}><Text style={styles.completedBadgeText}>En cours</Text></View>}
            {mission.status === "CANCELLED" && <View style={styles.completedBadge}><Text style={styles.completedBadgeText}>Annulée</Text></View>}
            {mission.status === "PUBLISHED" && <View style={styles.completedBadge}><Text style={styles.completedBadgeText}>Disponible</Text></View>}
          </View>

          <Text
            style={
              styles.title
            }
          >
            {
              mission.title
            }
          </Text>

          <View
            style={
              styles.locationRow
            }
          >
            <MapPin
              size={15}
              color={
                COLORS.muted
              }
            />

            <Text
              style={
                styles.locationText
              }
              numberOfLines={
                2
              }
            >
              {formatLocation(
                mission,
              )}
            </Text>
          </View>

          <View style={[styles.budgetPanel, isCompleted && styles.completedBudget]}>
            <Text style={styles.heroStatLabel}>Budget proposé</Text>
            <Text style={[styles.budgetValue, isCompleted && {color: COLORS.successDark}]}>{formatPrice(mission.clientTotalAmount ?? mission.budget)}</Text>
          </View>
          <View style={styles.locationRow}><CalendarDays size={15} color={COLORS.muted}/><Text style={styles.locationText}>Publiée le {formatDate(mission.createdAt)}</Text></View>
        </View>

        {/* ================================================== */}
        {/* DESCRIPTION */}
        {/* ================================================== */}

        <MissionPhoto imageUrl={mission.imageUrl} height={240} expandable />
        {isOwner && !mission.assignedProviderId && (mission.status === "PUBLISHED" || mission.status === "DRAFT") && (
          <MissionPhotoEditor key={mission.id} mission={mission} onUpdated={updated => setMission(current => current?.id === updated.id ? updated : current)} />
        )}
        <Text
          style={
            styles.sectionTitle
          }
        >
          Description
        </Text>

        <View
          style={
            styles.descriptionCard
          }
        >
          <Text
            style={
              styles.description
            }
          >
            {
              mission.description
            }
          </Text>
        </View>

        {/* ================================================== */}
        {/* CLIENT */}
        {/* ================================================== */}

        <Text
          style={
            styles.sectionTitle
          }
        >
          Publiée par
        </Text>

        <View
          style={
            styles.clientCard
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
              {clientName
                .trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase()}
            </Text>
          </View>

          <View
            style={
              styles.clientInfo
            }
          >
            <Text
              style={
                styles.clientName
              }
              numberOfLines={
                1
              }
            >
              {clientName}
            </Text>

            <Text
              style={
                styles.clientSubtitle
              }
            >
              Client DAYKARA
            </Text>
          </View>

          
        </View>

        {/* ================================================== */}
        {/* PROPRIÉTAIRE */}
        {/* ================================================== */}

        {isOwner ? (
          <>
            <Text
              style={
                styles.sectionTitle
              }
            >
              Votre mission
            </Text>

            <View
              style={
                styles.ownerCard
              }
            >
              <View
                style={
                  styles.ownerHeader
                }
              >
                <View
                  style={
                    styles.ownerIcon
                  }
                >
                  <Edit3
                    size={20}
                    color={
                      COLORS.primary
                    }
                  />
                </View>

                <View
                  style={
                    styles.ownerContent
                  }
                >
                  <Text
                    style={
                      styles.ownerTitle
                    }
                  >
                    Vous avez publié cette mission
                  </Text>

                  <Text
                    style={
                      styles.ownerDescription
                    }
                  >
                    Vous pouvez la retrouver dans l’onglet
                    « Mes missions ».
                  </Text>
                </View>
              </View>

              {mission.status ===
                "COMPLETED" && (
                <View
                  style={
                    styles.ownerCompletedBox
                  }
                >
                  <CheckCircle2
                    size={18}
                    color={
                      COLORS.success
                    }
                  />

                  <Text
                    style={
                      styles.ownerCompletedText
                    }
                  >
                    Cette mission a été acceptée par un prestataire
                    et est désormais déclarée effectuée.
                  </Text>
                </View>
              )}

              <TouchableOpacity
                activeOpacity={
                  0.85
                }
                style={
                  styles.manageButton
                }
                onPress={
                  handleManageMission
                }
              >
                <Text
                  style={
                    styles.manageButtonText
                  }
                >
                  Gérer mes missions
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <>
            <Text
              style={
                styles.sectionTitle
              }
            >
              Mise en relation
            </Text>

            {/* ================================================ */}
            {/* MISSION DÉJÀ ACCEPTÉE PAR CE PRESTATAIRE */}
            {/* ================================================ */}

            {(isCompleted || isInProgress) &&
            isAssignedProvider ? (
              <View
                style={
                  styles.acceptedCard
                }
              >
                <View
                  style={
                    styles.acceptedHeader
                  }
                >
                  <View
                    style={
                      styles.acceptedIcon
                    }
                  >
                    <CheckCircle2
                      size={24}
                      color={
                        COLORS.success
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.acceptedHeaderText
                    }
                  >
                    <Text
                      style={
                        styles.acceptedTitle
                      }
                    >
                      {isCompleted ? "Mission effectuée" : "Mission en cours"}
                    </Text>

                    <Text
                      style={
                        styles.acceptedDescription
                      }
                    >
                      Vous pouvez contacter le client.
                    </Text>
                  </View>
                </View>

                {loadingContact ? (
                  <View
                    style={
                      styles.contactLoading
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
                        styles.contactLoadingText
                      }
                    >
                      Chargement des coordonnées...
                    </Text>
                  </View>
                ) : contact?.missionId === missionId ? (
                  <View
                    style={
                      styles.unlockedContact
                    }
                  >
                    <View
                      style={
                        styles.unlockedHeader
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

                    <Text
                      style={
                        styles.contactPersonName
                      }
                    >
                      {
                        contact.client
                          .fullName
                      }
                    </Text>

                    {contact.client
                      .phone ? (
                      <View
                        style={
                          styles.contactRow
                        }
                      >
                        <View
                          style={
                            styles.contactRowIcon
                          }
                        >
                          <Phone
                            size={16}
                            color={
                              COLORS.primary
                            }
                          />
                        </View>

                        <View
                          style={
                            styles.contactRowContent
                          }
                        >
                          <Text
                            style={
                              styles.contactRowLabel
                            }
                          >
                            Téléphone
                          </Text>

                          <Text
                            style={
                              styles.contactRowValue
                            }
                          >
                            {
                              contact.client
                                .phone
                            }
                          </Text>
                        </View>
                      </View>
                    ) : null}

                    {contact.client
                      .phone ? (
                      <View
                        style={
                          styles.contactActions
                        }
                      >
                        <TouchableOpacity
                          activeOpacity={
                            0.85
                          }
                          style={
                            styles.callButton
                          }
                          onPress={() =>
                            void handleCallClient()
                          }
                        >
                          <Phone
                            size={16}
                            color={
                              COLORS.primary
                            }
                          />

                          <Text
                            style={
                              styles.callButtonText
                            }
                          >
                            Appeler
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={
                            0.85
                          }
                          style={
                            styles.whatsappButton
                          }
                          onPress={() =>
                            void handleWhatsAppClient()
                          }
                        >
                          <Text
                            style={
                              styles.whatsappButtonText
                            }
                          >
                            WhatsApp
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}

                    {contact.client
                      .email ? (
                      <View
                        style={
                          styles.contactRow
                        }
                      >
                        <View
                          style={
                            styles.contactRowIcon
                          }
                        >
                          <Mail
                            size={16}
                            color={
                              COLORS.primary
                            }
                          />
                        </View>

                        <View
                          style={
                            styles.contactRowContent
                          }
                        >
                          <Text
                            style={
                              styles.contactRowLabel
                            }
                          >
                            E-mail
                          </Text>

                          <Text selectable
                            style={
                              styles.contactRowValue
                            }
                          >
                            {
                              contact.client
                                .email
                            }
                          </Text>
                        </View>
                      </View>
                    ) : null}

                    {contact.client.email ? (
                      <TouchableOpacity
                        style={styles.reloadContactButton}
                        activeOpacity={0.85}
                        onPress={() => void handleEmailClient()}
                      >
                        <Text style={styles.reloadContactButtonText}>Envoyer un e-mail</Text>
                      </TouchableOpacity>
                    ) : null}

                    <PrivateWorkTextCard value={contact.privateText} otherContact={contact.client.otherContact} />
                    <TouchableOpacity style={styles.reloadContactButton} disabled={loadingContact} onPress={() => void loadContact()}>
                      <Text style={styles.reloadContactButtonText}>Actualiser les coordonnées</Text>
                    </TouchableOpacity>
                    {!contact.client
                      .phone &&
                      !contact.client
                        .email && !contact.client.otherContact && !contact.privateText && (
                        <Text
                          style={
                            styles.noContactText
                          }
                        >
                          Le client n’a pas encore renseigné de coordonnées. Actualisez après avoir reçu sa notification.
                        </Text>
                      )}
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={
                      0.85
                    }
                    style={
                      styles.reloadContactButton
                    }
                    onPress={() =>
                      void loadContact()
                    }
                  >
                    <Text
                      style={
                        styles.reloadContactButtonText
                      }
                    >
                      Charger les coordonnées
                    </Text>
                  </TouchableOpacity>
                )}

                {isInProgress && <View style={styles.dialogMissionPreview}>
                  <Text style={styles.dialogMissionTitle}>Commission réservée : {formatPrice(mission.commissionAmount)}</Text>
                  <Text style={styles.dialogMissionTitle}>Total client : {formatPrice(mission.clientTotalAmount)}</Text>
                   <Text style={styles.dialogMissionTitle}>Votre gain net : {formatPrice(mission.serviceAmount)}</Text>
                  {mission.cancellationStatus === "PENDING" ? <Text style={styles.dialogErrorText}>Annulation en attente de validation.</Text> : <TouchableOpacity style={styles.acceptButton} onPress={() => { setCompleteError(null); setShowComplete(true); }}><Text style={styles.acceptButtonText}>Terminer la mission</Text></TouchableOpacity>}
                </View>}
                {availableBalance !==
                  null && (
                  <View
                    style={
                      styles.acceptResultStats
                    }
                  >
                    <View
                      style={
                        styles.acceptResultStat
                      }
                    >
                      <Wallet
                        size={17}
                        color={
                          COLORS.primary
                        }
                      />

                      <Text
                        style={
                          styles.acceptResultLabel
                        }
                      >
                        Solde disponible
                      </Text>

                      <Text
                        style={
                          styles.acceptResultValue
                        }
                      >
                        {formatPrice(availableBalance)}
                      </Text>
                    </View>

                    <View
                      style={
                        styles.acceptResultDivider
                      }
                    />

                    <View
                      style={
                        styles.acceptResultStat
                      }
                    >
                      <BriefcaseBusiness
                        size={17}
                        color={
                          COLORS.success
                        }
                      />

                      <Text
                        style={
                          styles.acceptResultLabel
                        }
                      >
                        Missions
                      </Text>

                      <Text
                        style={
                          styles.acceptResultValue
                        }
                      >
                        {missionsDone ??
                          "-"}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            ) : mission.status !== "PUBLISHED" || mission.assignedProviderId ? (
              /*
               * Mission prise par quelqu'un d'autre.
               */
              <View
                style={
                  styles.unavailableCard
                }
              >
                <CheckCircle2
                  size={22}
                  color={
                    COLORS.success
                  }
                />

                <View
                  style={
                    styles.unavailableContent
                  }
                >
                  <Text
                    style={
                      styles.unavailableTitle
                    }
                  >
                    Mission indisponible
                  </Text>

                  <Text
                    style={
                      styles.unavailableText
                    }
                  >
                    Cette mission n’est plus disponible.
                  </Text>
                </View>
              </View>
            ) : (
              /*
               * Mission encore disponible.
               */
              <View
                style={
                  styles.contactCard
                }
              >
                <View
                  style={
                    styles.contactHeader
                  }
                >
                  <View
                    style={
                      styles.contactIcon
                    }
                  >
                    <LockKeyhole
                      size={22}
                      color={
                        COLORS.primary
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.contactTextBox
                    }
                  >
                    <Text
                      style={
                        styles.contactTitle
                      }
                    >
                      Coordonnées protégées
                    </Text>

                    <Text
                      style={
                        styles.contactDescription
                      }
                    >
                      Accessibles après acceptation.
                    </Text>
                  </View>
                </View>

                {!isLoggedIn ? (
                  <>
                    <View
                      style={
                        styles.noticeWarning
                      }
                    >
                      <UserRound
                        size={17}
                        color={
                          COLORS.warning
                        }
                      />

                      <Text
                        style={
                          styles.noticeWarningText
                        }
                      >
                        Connectez-vous avec votre compte prestataire
                        pour accepter cette mission.
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={
                        0.85
                      }
                      style={
                        styles.loginButton
                      }
                      onPress={() =>
                        router.push(
                          "/login",
                        )
                      }
                    >
                      <Text
                        style={
                          styles.loginButtonText
                        }
                      >
                        Se connecter
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : isProvider && approvalStatus !== "approved" ? (
                  <ProviderApprovalNotice
                    status={approvalStatus}
                    error={approvalError}
                    onRetry={reloadApproval}
                  />
                ) : isProvider && !matchingProfession ? (
                  <View style={styles.noticeWarning}>
                    <Text style={styles.dialogMissionTitle}>Mission réservée au métier : {mission.category}</Text>
                    <Text style={styles.dialogErrorText}>Cette mission ne correspond pas à votre métier validé par DAYKARA.</Text>
                  </View>
                ) : isProvider ? (
                  <>
                    <View
                      style={
                        styles.acceptInfo
                      }
                    >
                      <Wallet
                        size={20}
                        color={
                          COLORS.primary
                        }
                      />

                      <View
                        style={
                          styles.acceptInfoText
                        }
                      >
                        <Text
                          style={
                            styles.acceptInfoTitle
                          }
                        >
                          Commission DAYKARA
                        </Text>

                        <Text
                          style={
                            styles.acceptInfoDescription
                          }
                        >
                          La commission sera réservée à l’acceptation et débitée à la fin.
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      activeOpacity={
                        0.85
                      }
                      style={
                        styles.acceptButton
                      }
                      disabled={!canAccept}
                      onPress={
                        openAcceptDialog
                      }
                    >
                      <Wallet
                        size={18}
                        color={
                          COLORS.white
                        }
                      />

                      <Text
                        style={
                          styles.acceptButtonText
                        }
                      >
                        Accepter la mission
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <View
                    style={
                      styles.noticeWarning
                    }
                  >
                    <ShieldCheck
                      size={17}
                      color={
                        COLORS.warning
                      }
                    />

                    <Text
                      style={
                        styles.noticeWarningText
                      }
                    >
                      Cette action est réservée aux prestataires
                      validés.
                    </Text>
                  </View>
                )}
              </View>
            )}
          </>
        )}

        {/* ================================================== */}
        {/* CONSEIL */}
        {/* ================================================== */}

        
      </ScrollView>

      {/* ==================================================== */}
      {/* MODAL ACCEPTATION */}
      {/* ==================================================== */}

      <Modal
        visible={
          showAcceptDialog
        }
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={
          closeAcceptDialog
        }
      >
        <SafeAreaView edges={["top", "bottom"]}
          style={
            styles.modalOverlay
          }
        >
          <TouchableOpacity
            activeOpacity={1}
            style={
              styles.modalBackdrop
            }
            onPress={
              closeAcceptDialog
            }
          />

          <View
            style={
              styles.acceptDialog
            }
          >
            <TouchableOpacity
              activeOpacity={
                0.8
              }
              style={
                styles.dialogCloseButton
              }
              onPress={
                closeAcceptDialog
              }
              disabled={
                accepting
              }
            >
              <X
                size={19}
                color={
                  COLORS.dark
                }
              />
            </TouchableOpacity>

            <ScrollView style={{width: "100%"}} contentContainerStyle={{alignItems: "center", paddingTop: 24}} keyboardShouldPersistTaps="handled">
            {acceptSuccess ? (
              <>
                <View
                  style={
                    styles.dialogSuccessIcon
                  }
                >
                  <CheckCircle2
                    size={34}
                    color={
                      COLORS.success
                    }
                  />
                </View>

                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Mission acceptée
                </Text>

                <Text
                  style={
                    styles.dialogText
                  }
                >
                  {
                    acceptSuccess
                  }
                </Text>

                <View
                  style={
                    styles.dialogResultBox
                  }
                >
                  <View
                    style={
                      styles.dialogResultItem
                    }
                  >
                    <Wallet
                      size={18}
                      color={
                        COLORS.primary
                      }
                    />

                    <Text
                      style={
                        styles.dialogResultLabel
                      }
                    >
                      Solde disponible
                    </Text>

                    <Text
                      style={
                        styles.dialogResultValue
                      }
                    >
                      {formatPrice(availableBalance)}
                    </Text>
                  </View>

                  <View
                    style={
                      styles.dialogResultDivider
                    }
                  />

                  <View
                    style={
                      styles.dialogResultItem
                    }
                  >
                    <BriefcaseBusiness
                      size={18}
                      color={
                        COLORS.success
                      }
                    />

                    <Text
                      style={
                        styles.dialogResultLabel
                      }
                    >
                      Missions effectuées
                    </Text>

                    <Text
                      style={
                        styles.dialogResultValue
                      }
                    >
                      {missionsDone ??
                        "-"}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={
                    0.85
                  }
                  style={
                    styles.dialogSuccessButton
                  }
                  onPress={() => {
                    setShowAcceptDialog(
                      false,
                    );

                    setAcceptSuccess(
                      null,
                    );

                    setAcceptError(
                      null,
                    );
                  }}
                >
                  <Text
                    style={
                      styles.dialogSuccessButtonText
                    }
                  >
                    Voir les coordonnées
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View
                  style={
                    styles.dialogWalletIcon
                  }
                >
                  <Wallet
                    size={30}
                    color={
                      COLORS.primary
                    }
                  />
                </View>

                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Accepter cette mission ?
                </Text>

                <Text
                  style={
                    styles.dialogText
                  }
                >
                  La mission passera en cours et les coordonnées du client seront débloquées.
                </Text>

                <View
                  style={
                    styles.dialogMissionPreview
                  }
                >
                  <Text
                    style={
                      styles.dialogMissionLabel
                    }
                  >
                    Mission
                  </Text>

                  <Text
                    style={
                      styles.dialogMissionTitle
                    }
                    numberOfLines={
                      2
                    }
                  >
                    {
                      mission.title
                    }
                  </Text>

                  <View
                    style={
                      styles.dialogMissionLocation
                    }
                  >
                    <MapPin
                      size={14}
                      color={
                        COLORS.muted
                      }
                    />

                    <Text
                      style={
                        styles.dialogMissionLocationText
                      }
                    >
                      {formatLocation(
                        mission,
                      )}
                    </Text>
                  </View>
                </View>

                <View
                  style={
                    styles.dialogWarning
                  }
                >
                  <Wallet
                    size={17}
                    color={
                      COLORS.warning
                    }
                  />

                  <Text
                    style={
                      styles.dialogWarningText
                    }
                  >
                    La commission sera débitée uniquement à la fin de la prestation.
                  </Text>
                </View>

                {checking && <ActivityIndicator color={COLORS.primary} />}
                {eligibility && <View style={styles.dialogMissionPreview}>
                  {eligibility.freeTrialAvailable && <FreeTrialChoice selected={useFreeTrial} active={showAcceptDialog} disabled={checking || accepting || !canAccept || eligibility.hasActiveWork} onPress={async () => {
                    const next = !useFreeTrial;
                    setChecking(true); setAcceptError(null);
                    try { const result = await getMissionEligibility(missionId, undefined, next); setEligibility(result); setUseFreeTrial(next); }
                    catch (e) { setEligibility(null); setAcceptError(e instanceof Error ? e.message : "Vérification impossible."); }
                    finally { setChecking(false); }
                  }} />}
                  {eligibility.usesFreeTrial && <Text style={styles.unlockedTitle}>Essai gratuit</Text>}
                  <Text style={styles.dialogMissionTitle}>Budget du client : {formatPrice(eligibility.clientTotalAmount)}</Text>
                  <Text style={styles.dialogMissionTitle}>Commission normale ({eligibility.commissionRateBps / 100} %) : {formatPrice(eligibility.nominalCommission)}</Text>
                  {eligibility.usesFreeTrial && <Text style={styles.unlockedTitle}>Commission entièrement offerte</Text>}
                  <Text style={styles.dialogMissionTitle}>Commission à payer : {formatPrice(eligibility.commissionAmount)}</Text>
                  <Text style={styles.heroStatLabel}>Votre gain net</Text>
                  <Text style={[styles.budgetValue, {color: COLORS.successDark}]}>{formatPrice(eligibility.serviceAmount)}</Text>
                  <Text style={styles.dialogMissionLocationText}>Disponible : {formatPrice(eligibility.availableBalance)}</Text>
                  <Text style={styles.dialogMissionLocationText}>Solde requis : {formatPrice(eligibility.requiredBalance)}</Text>
                  {eligibility.hasActiveWork && <Text style={styles.dialogErrorText}>Terminez votre prestation en cours.</Text>}
                  {eligibility.missingAmount > 0 && <Text style={styles.dialogErrorText}>Solde insuffisant : {formatPrice(eligibility.missingAmount)} manquants.</Text>}
                  {!eligibility.canAccept && !eligibility.hasActiveWork && !eligibility.missingAmount && <Text style={styles.dialogErrorText}>Acceptation indisponible.</Text>}
                </View>}
                {acceptError && (
                  <View
                    style={
                      styles.dialogError
                    }
                  >
                    <Text
                      style={
                        styles.dialogErrorTitle
                      }
                    >
                      Impossible d'accepter
                    </Text>

                    <Text
                      style={
                        styles.dialogErrorText
                      }
                    >
                      {
                        acceptError
                      }
                    </Text>
                  </View>
                )}

                <View
                  style={
                    styles.dialogActions
                  }
                >
                  <TouchableOpacity
                    activeOpacity={
                      0.8
                    }
                    style={
                      styles.dialogCancelButton
                    }
                    onPress={
                      closeAcceptDialog
                    }
                    disabled={
                      accepting
                    }
                  >
                    <Text
                      style={
                        styles.dialogCancelButtonText
                      }
                    >
                      Annuler
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={
                      0.85
                    }
                    style={[
                      styles.dialogAcceptButton,

                      (accepting || checking || !canAccept || !eligibility?.canAccept) &&
                        styles.buttonDisabled,
                    ]}
                    onPress={() =>
                      void handleAcceptMission()
                    }
                    disabled={accepting || checking || !canAccept || !eligibility?.canAccept}
                  >
                    {accepting ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          COLORS.white
                        }
                      />
                    ) : (
                      <>
                        <Wallet
                          size={17}
                          color={
                            COLORS.white
                          }
                        />

                        <Text
                          style={
                            styles.dialogAcceptButtonText
                          }
                        >
                          Confirmer
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
      <Modal visible={showComplete} transparent animationType="fade" onRequestClose={() => { if (!finishing) setShowComplete(false); }}>
        <View style={styles.modalOverlay}><View style={styles.acceptDialog}>
          <CheckCircle2 size={34} color={COLORS.success}/>
          <Text style={styles.dialogTitle}>Terminer cette mission ?</Text>
          <Text style={styles.dialogText}>Confirmez uniquement si la prestation est réellement terminée. {mission.usesFreeTrial ? "Votre essai gratuit sera consommé." : ""} {typeof mission.commissionAmount === "number" && mission.commissionAmount > 0 ? `La commission de ${formatPrice(mission.commissionAmount)} sera débitée.` : ""}</Text>
          {completeError && <Text style={styles.dialogErrorText}>{completeError}</Text>}
          <View style={styles.dialogActions}>
            <TouchableOpacity disabled={finishing} style={styles.dialogCancelButton} onPress={() => setShowComplete(false)}><Text style={styles.dialogCancelButtonText}>Retour</Text></TouchableOpacity>
            <TouchableOpacity disabled={finishing || !isAssignedProvider || !isInProgress || mission.cancellationStatus === "PENDING"} style={styles.dialogAcceptButton} onPress={async () => {
              if (finishing) return;
              setFinishing(true); setCompleteError(null);
              try { const result = await completeMission(mission.id); setMission(result.mission); setAvailableBalance(null); setShowComplete(false); }
              catch(e) { setCompleteError(e instanceof Error ? e.message : "Clôture impossible."); }
              finally { setFinishing(false); }
            }}>{finishing ? <ActivityIndicator color={COLORS.white}/> : <Text style={styles.dialogAcceptButtonText}>Confirmer</Text>}</TouchableOpacity>
          </View>
        </View></View>
      </Modal>
    </SafeAreaView>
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
      overflow: "hidden",
    },

    centerPage: {
      flex: 1,
      paddingHorizontal: 24,
      backgroundColor:
        COLORS.background,
      alignItems: "center",
      justifyContent: "center",
    },

    loadingText: {
      marginTop: 10,
      color: COLORS.muted,
      fontSize: 14,
      fontWeight: "700",
    },

    errorIcon: {
      width: 58,
      height: 58,
      borderRadius: 19,
      backgroundColor:
        COLORS.dangerLight,
      alignItems: "center",
      justifyContent: "center",
    },

    errorTitle: {
      marginTop: 14,
      color: COLORS.dark,
      fontSize: 18,
      fontWeight: "900",
    },

    errorText: {
      maxWidth: 300,
      marginTop: 6,
      color: COLORS.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: "center",
    },

    retryButton: {
      minWidth: 180,
      minHeight: 44,
      marginTop: 16,
      paddingHorizontal: 18,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    retryButtonText: {
      color: COLORS.white,
      fontSize: 14,
      fontWeight: "900",
    },

    backSecondaryButton: {
      minWidth: 180,
      minHeight: 42,
      marginTop: 9,
      paddingHorizontal: 18,
      borderRadius: 14,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems: "center",
      justifyContent: "center",
    },

    backSecondaryButtonText: {
      color: COLORS.text,
      fontSize: 14,
      fontWeight: "900",
    },

    /*
     * ========================================================
     * TOPBAR
     * ========================================================
     */

    topBar: {
      minWidth: 0,
      minHeight: 56,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor:
        COLORS.white,
      borderBottomWidth: 1,
      borderBottomColor:
        COLORS.border,
      flexDirection: "row",
      alignItems: "center",
    },

    backButton: {
      width: 40,
      height: 40,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 14,
      backgroundColor:
        "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
    },

    topBarText: {
      flex: 1,
      minWidth: 0,
    },

    topBarTitle: {
      color: COLORS.dark,
      fontSize: 18,
      fontWeight: "900",
    },


    scrollView: {
      flex: 1,
      minWidth: 0,
    },

    content: {
      minWidth: 0,
      paddingHorizontal: 16,
      paddingTop: 15,
      paddingBottom: 32,
    },

    /*
     * ========================================================
     * HERO
     * ========================================================
     */

    completedHero: { backgroundColor: "#ECFDF5", borderColor: "#86EFAC" },
    budgetPanel: { marginTop: 16, padding: 14, borderRadius: 14, backgroundColor: COLORS.primaryLight },
    completedBudget: { backgroundColor: "#DCFCE7" },
    budgetValue: { fontSize: 25, fontWeight: "900", color: COLORS.primary, marginTop: 4 },
    heroCard: {
      padding: 17,
      borderRadius: 22,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    heroTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
      gap: 8,
    },

    categoryBadge: {
      flexShrink: 1,
      alignSelf: "flex-start",
      minHeight: 42,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    categoryBadgeText: {
      flexShrink: 1,
      color:
        COLORS.primaryDark,
      fontSize: 12,
      fontWeight: "900",
    },

    completedBadge: {
      flexShrink: 0,
      minHeight: 30,
      paddingHorizontal: 9,
      borderRadius: 999,
      backgroundColor:
        COLORS.successLight,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    completedBadgeText: {
      color:
        COLORS.successDark,
      fontSize: 11,
      fontWeight: "900",
    },

    title: {
      marginTop: 13,
      color: COLORS.dark,
      fontSize: 23,
      lineHeight: 32,
      fontWeight: "900",
    },

    locationRow: {
      minWidth: 0,
      marginTop: 9,
      flexDirection: "row",
      alignItems: "center",
    },

    locationText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 5,
      color: COLORS.muted,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "600",
    },




    heroStatLabel: {
      marginTop: 5,
      color:
        COLORS.lightMuted,
      fontSize: 11,
      fontWeight: "700",
    },


    /*
     * ========================================================
     * SECTIONS
     * ========================================================
     */

    sectionTitle: {
      marginTop: 18,
      marginBottom: 10,
      color: COLORS.dark,
      fontSize: 16,
      fontWeight: "900",
    },

    descriptionCard: {
      padding: 15,
      borderRadius: 19,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    description: {
      color: COLORS.text,
      fontSize: 14,
      lineHeight: 23,
      fontWeight: "500",
    },

    /*
     * ========================================================
     * CLIENT
     * ========================================================
     */

    clientCard: {
      minWidth: 0,
      padding: 13,
      borderRadius: 19,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection: "row",
      alignItems: "center",
    },

    clientAvatar: {
      width: 48,
      height: 48,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 16,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    clientAvatarText: {
      color:
        COLORS.primaryDark,
      fontSize: 18,
      fontWeight: "900",
    },

    clientInfo: {
      flex: 1,
      minWidth: 0,
    },

    clientName: {
      color: COLORS.dark,
      fontSize: 16,
      fontWeight: "900",
    },

    clientSubtitle: {
      marginTop: 3,
      color: COLORS.muted,
      fontSize: 12,
      fontWeight: "700",
    },


    /*
     * ========================================================
     * OWNER
     * ========================================================
     */

    ownerCard: {
      padding: 15,
      borderRadius: 20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    ownerHeader: {
      minWidth: 0,
      flexDirection: "row",
      alignItems: "flex-start",
    },

    ownerIcon: {
      width: 43,
      height: 43,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 14,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    ownerContent: {
      flex: 1,
      minWidth: 0,
    },

    ownerTitle: {
      color: COLORS.dark,
      fontSize: 15,
      fontWeight: "900",
    },

    ownerDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: "600",
    },

    ownerCompletedBox: {
      marginTop: 13,
      padding: 11,
      borderRadius: 13,
      backgroundColor:
        COLORS.successLight,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 7,
    },

    ownerCompletedText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.successDark,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "700",
    },

    manageButton: {
      minHeight: 44,
      marginTop: 14,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    manageButtonText: {
      color: COLORS.white,
      fontSize: 14,
      fontWeight: "900",
    },

    /*
     * ========================================================
     * CONTACT AVANT ACCEPTATION
     * ========================================================
     */

    contactCard: {
      padding: 15,
      borderRadius: 20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    contactHeader: {
      minWidth: 0,
      flexDirection: "row",
      alignItems: "flex-start",
    },

    contactIcon: {
      width: 44,
      height: 44,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 15,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    contactTextBox: {
      flex: 1,
      minWidth: 0,
    },

    contactTitle: {
      color: COLORS.dark,
      fontSize: 15,
      fontWeight: "900",
    },

    contactDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: "600",
    },

    noticeWarning: {
      marginTop: 14,
      padding: 11,
      borderRadius: 14,
      backgroundColor:
        COLORS.warningLight,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },

    noticeWarningText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.warningDark,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "600",
    },

    loginButton: {
      minHeight: 46,
      marginTop: 13,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    loginButtonText: {
      color: COLORS.white,
      fontSize: 14,
      fontWeight: "900",
    },

    acceptInfo: {
      marginTop: 14,
      padding: 12,
      borderRadius: 15,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 9,
    },

    acceptInfoText: {
      flex: 1,
      minWidth: 0,
    },

    acceptInfoTitle: {
      color:
        COLORS.primaryDark,
      fontSize: 13,
      fontWeight: "900",
    },

    acceptInfoDescription: {
      marginTop: 3,
      color:
        COLORS.primaryDark,
      fontSize: 11,
      lineHeight: 18,
      fontWeight: "600",
    },

    acceptButton: {
      minHeight: 49,
      marginTop: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },

    acceptButtonText: {
      color: COLORS.white,
      fontSize: 14,
      fontWeight: "900",
    },

    /*
     * ========================================================
     * MISSION ACCEPTÉE
     * ========================================================
     */

    acceptedCard: {
      padding: 15,
      borderRadius: 20,
      backgroundColor:
        COLORS.successLight,
      borderWidth: 1,
      borderColor:
        "#86EFAC",
    },

    acceptedHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
    },

    acceptedIcon: {
      width: 46,
      height: 46,
      flexShrink: 0,
      marginRight: 10,
      borderRadius: 15,
      backgroundColor:
        COLORS.successLight,
      alignItems: "center",
      justifyContent: "center",
    },

    acceptedHeaderText: {
      flex: 1,
      minWidth: 0,
    },

    acceptedTitle: {
      color:
        COLORS.successDark,
      fontSize: 16,
      fontWeight: "900",
    },

    acceptedDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "600",
    },

    contactLoading: {
      marginTop: 14,
      padding: 12,
      borderRadius: 13,
      backgroundColor:
        COLORS.background,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },

    contactLoadingText: {
      color: COLORS.muted,
      fontSize: 12,
      fontWeight: "700",
    },

    unlockedContact: {
      marginTop: 14,
      padding: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor: "#BBF7D0",
    },

    unlockedHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },

    unlockedTitle: {
      color:
        COLORS.successDark,
      fontSize: 12,
      fontWeight: "900",
    },

    contactPersonName: {
      marginTop: 10,
      marginBottom: 4,
      color: COLORS.dark,
      fontSize: 16,
      fontWeight: "900",
    },

    contactRow: {
      minHeight: 49,
      marginTop: 8,
      paddingHorizontal: 10,
      borderRadius: 13,
      backgroundColor:
        COLORS.white,
      flexDirection: "row",
      alignItems: "center",
    },

    contactRowIcon: {
      width: 34,
      height: 34,
      flexShrink: 0,
      marginRight: 9,
      borderRadius: 11,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    contactRowContent: {
      flex: 1,
      minWidth: 0,
    },

    contactRowLabel: {
      color:
        COLORS.lightMuted,
      fontSize: 11,
      fontWeight: "700",
    },

    contactRowValue: {
      marginTop: 2,
      color: COLORS.dark,
      fontSize: 13,
      fontWeight: "900",
    },

    contactActions: {
      marginTop: 12,
      flexDirection: "row",
      gap: 8,
    },

    callButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 43,
      borderRadius: 13,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    callButtonText: {
      color:
        COLORS.primaryDark,
      fontSize: 13,
      fontWeight: "900",
    },

    whatsappButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 43,
      borderRadius: 13,
      backgroundColor:
        COLORS.successDark,
      alignItems: "center",
      justifyContent: "center",
    },

    whatsappButtonText: {
      color:
        COLORS.white,
      fontSize: 13,
      fontWeight: "900",
    },

    noContactText: {
      marginTop: 10,
      color: COLORS.muted,
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "600",
    },

    reloadContactButton: {
      minHeight: 43,
      marginTop: 14,
      borderRadius: 13,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    reloadContactButtonText: {
      color:
        COLORS.primaryDark,
      fontSize: 13,
      fontWeight: "900",
    },

    acceptResultStats: {
      marginTop: 13,
      paddingVertical: 11,
      borderRadius: 14,
      backgroundColor:
        COLORS.background,
      flexDirection: "row",
      alignItems: "center",
    },

    acceptResultStat: {
      flex: 1,
      alignItems: "center",
    },

    acceptResultDivider: {
      width: 1,
      height: 39,
      backgroundColor:
        COLORS.border,
    },

    acceptResultLabel: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 11,
      fontWeight: "700",
    },

    acceptResultValue: {
      marginTop: 2,
      color:
        COLORS.primaryDark,
      fontSize: 16,
      fontWeight: "900",
    },

    unavailableCard: {
      padding: 14,
      borderRadius: 18,
      backgroundColor:
        COLORS.successLight,
      borderWidth: 1,
      borderColor: "#BBF7D0",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },

    unavailableContent: {
      flex: 1,
      minWidth: 0,
    },

    unavailableTitle: {
      color:
        COLORS.successDark,
      fontSize: 14,
      fontWeight: "900",
    },

    unavailableText: {
      marginTop: 4,
      color: "#15803D",
      fontSize: 12,
      lineHeight: 19,
      fontWeight: "600",
    },

    /*
     * ========================================================
     * CONSEIL
     * ========================================================
     */





    /*
     * ========================================================
     * MODAL
     * ========================================================
     */

    modalOverlay: {
      flex: 1,
      paddingHorizontal: 22,
      backgroundColor:
        "rgba(15, 23, 42, 0.58)",
      alignItems: "center",
      justifyContent: "center",
    },

    modalBackdrop: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    acceptDialog: {
      position: "relative",
      width: "100%",
      maxWidth: 410,
      maxHeight: "90%",
      padding: 22,
      borderRadius: 25,
      backgroundColor:
        COLORS.white,
      alignItems: "center",
    },

    dialogCloseButton: {
      position: "absolute",
      zIndex: 2,
      top: 13,
      right: 13,
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor:
        "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
    },

    dialogWalletIcon: {
      width: 64,
      height: 64,
      borderRadius: 21,
      backgroundColor:
        COLORS.primaryLight,
      alignItems: "center",
      justifyContent: "center",
    },

    dialogSuccessIcon: {
      width: 64,
      height: 64,
      borderRadius: 21,
      backgroundColor:
        COLORS.successLight,
      alignItems: "center",
      justifyContent: "center",
    },

    dialogTitle: {
      marginTop: 15,
      color: COLORS.dark,
      fontSize: 18,
      fontWeight: "900",
      textAlign: "center",
    },

    dialogText: {
      maxWidth: 310,
      marginTop: 7,
      color: COLORS.muted,
      fontSize: 13,
      lineHeight: 21,
      textAlign: "center",
      fontWeight: "600",
    },

    dialogMissionPreview: {
      width: "100%",
      marginTop: 16,
      padding: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.background,
    },

    dialogMissionLabel: {
      color:
        COLORS.lightMuted,
      fontSize: 11,
      fontWeight: "800",
    },

    dialogMissionTitle: {
      marginTop: 4,
      color: COLORS.dark,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: "900",
    },

    dialogMissionLocation: {
      marginTop: 7,
      flexDirection: "row",
      alignItems: "center",
    },

    dialogMissionLocationText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 5,
      color: COLORS.muted,
      fontSize: 12,
      fontWeight: "600",
    },

    dialogWarning: {
      width: "100%",
      marginTop: 12,
      padding: 10,
      borderRadius: 13,
      backgroundColor:
        COLORS.warningLight,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 7,
    },

    dialogWarningText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.warningDark,
      fontSize: 11,
      lineHeight: 18,
      fontWeight: "600",
    },

    dialogError: {
      width: "100%",
      marginTop: 12,
      padding: 10,
      borderRadius: 13,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor: "#FECACA",
    },

    dialogErrorTitle: {
      color:
        COLORS.dangerDark,
      fontSize: 12,
      fontWeight: "900",
    },

    dialogErrorText: {
      marginTop: 3,
      color:
        COLORS.dangerDark,
      fontSize: 11,
      lineHeight: 18,
      fontWeight: "600",
    },

    dialogActions: {
      width: "100%",
      marginTop: 17,
      flexDirection: "row",
      gap: 9,
    },

    dialogCancelButton: {
      flex: 1,
      minHeight: 47,
      borderRadius: 14,
      backgroundColor:
        "#F1F5F9",
      alignItems: "center",
      justifyContent: "center",
    },

    dialogCancelButtonText: {
      color: COLORS.text,
      fontSize: 13,
      fontWeight: "900",
    },

    dialogAcceptButton: {
      flex: 1.5,
      minHeight: 47,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    dialogAcceptButtonText: {
      color: COLORS.white,
      fontSize: 13,
      fontWeight: "900",
    },

    buttonDisabled: {
      opacity: 0.6,
    },

    dialogResultBox: {
      width: "100%",
      marginTop: 17,
      paddingVertical: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.background,
      flexDirection: "row",
      alignItems: "center",
    },

    dialogResultItem: {
      flex: 1,
      alignItems: "center",
    },

    dialogResultDivider: {
      width: 1,
      height: 45,
      backgroundColor:
        COLORS.border,
    },

    dialogResultLabel: {
      marginTop: 5,
      color: COLORS.muted,
      fontSize: 11,
      fontWeight: "700",
      textAlign: "center",
    },

    dialogResultValue: {
      marginTop: 3,
      color:
        COLORS.primaryDark,
      fontSize: 15,
      fontWeight: "900",
      textAlign: "center",
    },

    dialogSuccessButton: {
      width: "100%",
      minHeight: 47,
      marginTop: 18,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    dialogSuccessButtonText: {
      color: COLORS.white,
      fontSize: 13,
      fontWeight: "900",
    },
  });