// mobile/src/app/(tabs)/provider/[id].tsx

import {
  router,
  useLocalSearchParams,
} from "expo-router";

import {
  ArrowLeft,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LockKeyhole,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  UserRound,
  WalletCards,
  X,
} from "lucide-react-native";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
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

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useAuth,
} from "../../../context/AuthContext";

import {
  createContactRequest,
  ContactRequestApiError,
} from "../../../services/contact-request.service";

import {
  getProviderById,
  ProviderProfile,
  isProviderAvailable,
  getProviderAvailabilityLabel,
} from "../../../services/provider.service";

/*
 * ============================================================
 * COULEURS
 * ============================================================
 */

import { getPlatformSettings, calculateCommission } from "../../../services/platform-settings.service";

import LegalAcceptance from "../../../components/LegalAcceptance";
import { getLegalDocuments, LEGAL_TYPES } from "../../../services/legal-documents.service";

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",

  dark: "#0F172A",
  text: "#334155",

  muted: "#64748B",
  lightMuted: "#94A3B8",

  border: "#E2E8F0",

  primary: "#5572B8",
  primaryDark: "#3659B8",
  primaryLight: "#EEF2FF",

  success: "#16A34A",
  successDark: "#166534",
  successLight: "#ECFDF5",
  successBorder: "#BBF7D0",

  warning: "#F59E0B",
  warningDark: "#92400E",
  warningLight: "#FFFBEB",

  danger: "#EF4444",
  dangerDark: "#991B1B",
  dangerLight: "#FEF2F2",
};

/*
 * ============================================================
 * TYPE FORMULAIRE
 * ============================================================
 */

type ContactForm = {
  /*
   * Pour le client connecté :
   * le nom est prérempli depuis son compte.
   *
   * Pour l'invité :
   * il le renseigne.
   */
  clientName: string;

  /*
   * Coordonnées confidentielles.
   *
   * Pour un client connecté elles viennent du compte
   * et ne sont donc pas saisies ici.
   *
   * Pour un invité, téléphone ou email est requis.
   */
  guestPhone: string;
  guestEmail: string;

  /*
   * Mission
   */
  title: string;
  description: string;

  /*
   * Adresse / localisation de la mission
   */
  city: string;
  district: string;

  budget: string;
};

/*
 * ============================================================
 * UTILITAIRES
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

function formatRating(
  rating?: number | null,
): string {
  const value =
    Number(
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

function formatExperience(
  experience?: number | null,
): string {
  if (
    experience === undefined ||
    experience === null ||
    experience <= 0
  ) {
    return "Non renseignée";
  }

  return `${experience} an${
    experience > 1
      ? "s"
      : ""
  }`;
}

function getInitials(
  fullName?: string,
): string {
  const value =
    fullName?.trim();

  if (!value) {
    return "A";
  }

  const words =
    value
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);

  return words
    .map(
      (word) =>
        word
          .charAt(0)
          .toUpperCase(),
    )
    .join("");
}

/*
 * ============================================================
 * PAGE
 * ============================================================
 */

export default function ProviderDetailsScreen() {
  const {
    user,
    isLoggedIn,
  } = useAuth();

  const params =
    useLocalSearchParams<{
      id?:
        | string
        | string[];
    }>();

  const providerId =
    getParamValue(
      params.id,
    );

  /*
   * ==========================================================
   * PRESTATAIRE
   * ==========================================================
   */

  const [
    provider,
    setProvider,
  ] =
    useState<ProviderProfile | null>(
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
   * DIALOGUE CONTACT
   * ==========================================================
   */

  const [
    showContactModal,
    setShowContactModal,
  ] =
    useState(false);

  const [
    sendingContact,
    setSendingContact,
  ] =
    useState(false);

  const [
    contactError,
    setContactError,
  ] =
    useState<string | null>(
      null,
    );

  const [
    contactSuccess,
    setContactSuccess,
  ] =
    useState<string | null>(
      null,
    );

  const [
    contactForm,
    setContactForm,
  ] =
    useState<ContactForm>({
      clientName: "",

      guestPhone: "",
      guestEmail: "",

      title: "",
      description: "",

      city: "",
      district: "",

      budget: "",
    });

  /*
   * ==========================================================
   * MODAL INFORMATION
   * ==========================================================
   */

  const [
    showInfoModal,
    setShowInfoModal,
  ] =
    useState(false);

  /*
   * ==========================================================
   * CHARGER LE PRESTATAIRE
   * ==========================================================
   */

  const loadProvider =
    async (
      refresh = false,
    ) => {
      if (!providerId) {
        setError(
          "Identifiant du prestataire manquant.",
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
          await getProviderById(
            providerId,
          );

        setProvider(data);
      } catch (
        loadError
      ) {
        console.error(
          "Erreur chargement du prestataire :",
          loadError,
        );

        setProvider(null);

        setError(
          loadError instanceof Error
            ? loadError.message
            : "Impossible de récupérer le profil du prestataire.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };

  useEffect(() => {
    void loadProvider();
  }, [
    providerId,
  ]);

  /*
   * ==========================================================
   * VALEURS CALCULÉES
   * ==========================================================
   */

  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const [legalRevision, setLegalRevision] = useState(0);
  const legalReady = isLoggedIn || (documentIds.length === 3 && new Set(documentIds).size === 3);

  const [commissionRate, setCommissionRate] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    getPlatformSettings(controller.signal).then(settings => setCommissionRate(settings.commissionRate)).catch(() => setCommissionRate(null));
    return () => controller.abort();
  }, [providerId]);
  const available = provider !== null && isProviderAvailable(provider);
  const canRequest = available && (!isLoggedIn || user?.role === "CLIENT");
  const baseAmount = Number(contactForm.budget.replace(/\s/g, ""));
  const estimate = commissionRate !== null && Number.isSafeInteger(baseAmount) && baseAmount > 0 && baseAmount <= 2147483647 ? calculateCommission(baseAmount, commissionRate) : null;

  const rating =
    useMemo(
      () =>
        formatRating(
          provider?.rating,
        ),
      [
        provider?.rating,
      ],
    );

  const location =
    useMemo(
      () => {
        if (!provider) {
          return "";
        }

        if (
          provider.district?.trim()
        ) {
          return `${provider.city}, ${provider.district}`;
        }

        return provider.city;
      },
      [
        provider,
      ],
    );

  /*
   * ==========================================================
   * OUVRIR LA DEMANDE
   * ==========================================================
   */

  const openContactModal =
    () => {
      if (!provider || !canRequest) {
        return;
      }

      setContactError(null);
      setContactSuccess(null);

      setContactForm({
        /*
         * Nom connu automatiquement
         * pour le client connecté.
         */
        clientName:
          isLoggedIn
            ? user?.fullName ||
              ""
            : "",

        guestPhone: "",
        guestEmail: "",

        title: "",
        description: "",

        /*
         * On prend la localisation du prestataire
         * comme suggestion.
         *
         * Le client peut la modifier,
         * car la mission peut être ailleurs.
         */
        city:
          provider.city ||
          "",

        district:
          provider.district ||
          "",

        budget: "",
      });

      setDocumentIds([]);
      setLegalRevision(n => n + 1);
      setShowContactModal(true);
    };

  const closeContactModal =
    () => {
      if (sendingContact) {
        return;
      }

      setShowContactModal(false);

      setContactError(null);
      setContactSuccess(null);
    };

  /*
   * ==========================================================
   * ENVOYER LA DEMANDE
   * ==========================================================
   */

  const handleSendContactRequest =
    async () => {
      if (
        !provider ||
        !canRequest ||
        sendingContact
      ) {
        return;
      }

      if (!legalReady) {
        setContactError("Veuillez valider les trois documents juridiques.");
        return;
      }

      const cleanName =
        contactForm.clientName.trim();

      const cleanPhone =
        contactForm.guestPhone.trim();

      const cleanEmail =
        contactForm.guestEmail.trim();

      const cleanTitle =
        contactForm.title.trim();

      const cleanDescription =
        contactForm.description.trim();

      const cleanCity =
        contactForm.city.trim();

      const cleanDistrict =
        contactForm.district.trim();

      /*
       * ======================================================
       * NOM
       * ======================================================
       */

      if (
        cleanName.length < 2
      ) {
        setContactError(
          "Veuillez renseigner votre nom.",
        );

        return;
      }

      /*
       * ======================================================
       * INVITÉ
       * ======================================================
       *
       * Il faut conserver une coordonnée
       * pour pouvoir la révéler uniquement
       * après acceptation.
       */

      if (!isLoggedIn) {
        if (
          !cleanPhone &&
          !cleanEmail
        ) {
          setContactError(
            "Veuillez renseigner votre téléphone ou votre adresse e-mail. Cette information restera confidentielle tant que le prestataire n'aura pas accepté votre demande.",
          );

          return;
        }

        if (
          cleanPhone &&
          cleanPhone.length < 8
        ) {
          setContactError(
            "Le numéro de téléphone semble trop court.",
          );

          return;
        }

        if (
          cleanEmail &&
          !cleanEmail.includes(
            "@",
          )
        ) {
          setContactError(
            "L'adresse e-mail semble invalide.",
          );

          return;
        }
      }

      /*
       * ======================================================
       * TITRE
       * ======================================================
       */

      if (
        cleanTitle.length < 3
      ) {
        setContactError(
          "Veuillez renseigner un titre d'au moins 3 caractères.",
        );

        return;
      }

      /*
       * ======================================================
       * DESCRIPTION
       * ======================================================
       */

      if (
        cleanDescription.length < 10
      ) {
        setContactError(
          "Veuillez décrire votre besoin avec au moins 10 caractères.",
        );

        return;
      }

      /*
       * ======================================================
       * ADRESSE
       * ======================================================
       */

      if (!cleanCity) {
        setContactError(
          "Veuillez renseigner la ville où le service doit être réalisé.",
        );

        return;
      }

      /*
       * ======================================================
       * BUDGET
       * ======================================================
       */

      let budget:
        | number
        | undefined;

      const cleanBudget =
        contactForm.budget
          .replace(
            /\s/g,
            "",
          )
          .trim();

      if (!cleanBudget) {
        setContactError("Veuillez renseigner le montant de la prestation.");
        return;
      }
      if (cleanBudget) {
        const parsedBudget =
          Number(
            cleanBudget,
          );

        if (
          !Number.isInteger(
            parsedBudget,
          ) ||
          parsedBudget <= 0 || parsedBudget > 2147483647
        ) {
          setContactError(
            "Le budget saisi est invalide.",
          );

          return;
        }

        budget =
          parsedBudget;
      }

      /*
       * ======================================================
       * ENVOI
       * ======================================================
       */

      try {
        setSendingContact(true);

        setContactError(null);
        setContactSuccess(null);

        const latest = await getProviderById(provider.id);
        if (!isProviderAvailable(latest)) {
          setContactError("Ce prestataire est actuellement indisponible.");
          return;
        }
        const settings = await getPlatformSettings();
        if (budget === undefined || budget > 2147483647) {
          setContactError("Montant total trop élevé.");
          return;
        }
        if (commissionRate !== settings.commissionRate) {
          setCommissionRate(settings.commissionRate);
          setContactError("Le tarif DAYKARA a été actualisé. Vérifiez le montant avant de renvoyer.");
          return;
        }
        if (!isLoggedIn) {
          const documents = await getLegalDocuments();
          const current = LEGAL_TYPES.map(type => documents.find(d => d.type === type)?.id);
          if (current.some(id => !id || !documentIds.includes(id))) {
            setDocumentIds([]);
            setLegalRevision(n => n + 1);
            setContactError("Les documents juridiques ont changé ou sont indisponibles. Veuillez les consulter et les valider à nouveau.");
            return;
          }
        }
        const response =
          await createContactRequest({
            documentIds: !isLoggedIn ? documentIds : undefined,
            providerId:
              provider.id,

            /*
             * CLIENT INVITÉ
             *
             * Pour un client connecté,
             * le backend récupère directement :
             *
             * - son ID
             * - son nom
             * - son téléphone
             * - son email
             *
             * depuis le compte.
             */
            guestName:
              !isLoggedIn
                ? cleanName
                : undefined,

            guestPhone:
              !isLoggedIn &&
              cleanPhone
                ? cleanPhone
                : undefined,

            guestEmail:
              !isLoggedIn &&
              cleanEmail
                ? cleanEmail
                : undefined,

            title:
              cleanTitle,

            description:
              cleanDescription,

            city:
              cleanCity,

            district:
              cleanDistrict ||
              undefined,

            budget,
          });

        setContactSuccess(
          response.message ||
            "Votre demande a été envoyée au prestataire.",
        );
      } catch (
        sendError
      ) {
        if (!isLoggedIn && sendError instanceof ContactRequestApiError && sendError.status === 409) {
          setDocumentIds([]);
          setLegalRevision(n => n + 1);
        }
        console.error(
          "Erreur envoi demande :",
          sendError,
        );

        setContactError(
          sendError instanceof Error
            ? sendError.message
            : "Impossible d'envoyer votre demande.",
        );
      } finally {
        setSendingContact(false);
      }
    };

  /*
   * ==========================================================
   * LOADING
   * ==========================================================
   */

  if (loading) {
    return (
      <SafeAreaView
        style={
          styles.safeArea
        }
        edges={[
          "top",
        ]}
      >
        <View
          style={
            styles.loadingPage
          }
        >
          <ActivityIndicator
            size="large"
            color={
              COLORS.primary
            }
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Chargement du profil...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  /*
   * ==========================================================
   * ERREUR PROFIL
   * ==========================================================
   */

  if (
    error ||
    !provider
  ) {
    return (
      <SafeAreaView
        style={
          styles.safeArea
        }
        edges={[
          "top",
        ]}
      >
        <View
          style={
            styles.errorPage
          }
        >
          <View
            style={
              styles.errorIconBox
            }
          >
            <UserRound
              size={32}
              color={
                COLORS.primary
              }
            />
          </View>

          <Text
            style={
              styles.errorTitle
            }
          >
            Profil indisponible
          </Text>

          <Text
            style={
              styles.errorText
            }
          >
            {error ||
              "Ce profil prestataire est introuvable."}
          </Text>

          <TouchableOpacity
            activeOpacity={
              0.85
            }
            style={
              styles.retryButton
            }
            onPress={() =>
              void loadProvider()
            }
          >
            <RefreshCw
              size={17}
              color={
                COLORS.white
              }
            />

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
              styles.backHomeButton
            }
            onPress={() =>
              router.back()
            }
          >
            <Text
              style={
                styles.backHomeButtonText
              }
            >
              Retour
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /*
   * ==========================================================
   * PAGE
   * ==========================================================
   */

  return (
    <SafeAreaView
      style={
        styles.safeArea
      }
      edges={[
        "top",
      ]}
    >
      <View
        style={
          styles.page
        }
      >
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
              router.back()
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
              Profil du prestataire
            </Text>

            <Text
              style={
                styles.topBarSubtitle
              }
              numberOfLines={
                1
              }
            >
              Le travail à portée de main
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
              onRefresh={() =>
                void loadProvider(
                  true,
                )
              }
              tintColor={
                COLORS.primary
              }
            />
          }
        >
          {/* ================================================== */}
          {/* PROFIL */}
          {/* ================================================== */}

          <View
            style={
              styles.profileCard
            }
          >
            <View
              style={
                styles.profileHeader
              }
            >
              <View
                style={
                  styles.avatar
                }
              >
                <Text
                  style={
                    styles.avatarText
                  }
                >
                  {getInitials(
                    provider.user
                      .fullName,
                  )}
                </Text>
              </View>

              <View
                style={
                  styles.profileMain
                }
              >
                <View
                  style={
                    styles.nameRow
                  }
                >
                  <Text
                    style={
                      styles.providerName
                    }
                    numberOfLines={
                      2
                    }
                  >
                    {
                      provider.user
                        .fullName
                    }
                  </Text>

                  {provider.isVerified && (
                    <BadgeCheck
                      size={19}
                      color={
                        COLORS.success
                      }
                      fill={
                        COLORS.successLight
                      }
                    />
                  )}
                </View>

                <Text
                  style={
                    styles.jobTitle
                  }
                  numberOfLines={
                    2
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
                    size={14}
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
                    {location}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.verifiedBox, !available && { backgroundColor: COLORS.warningLight, borderColor: COLORS.warning }]}>
              <Clock3 size={18} color={available ? COLORS.success : COLORS.warningDark} />
              <Text style={[styles.verifiedTitle, { flex: 1, marginLeft: 8, color: available ? COLORS.successDark : COLORS.warningDark }]}>
                {getProviderAvailabilityLabel(provider)}
              </Text>
            </View>

            {/* STATS */}

            <View
              style={
                styles.profileStats
              }
            >
              <View
                style={
                  styles.statItem
                }
              >
                <View
                  style={
                    styles.statIconBox
                  }
                >
                  <Star
                    size={17}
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
                </View>

                <Text
                  style={
                    styles.statValue
                  }
                >
                  {rating}
                </Text>

                <Text
                  style={
                    styles.statLabel
                  }
                >
                  Note
                </Text>
              </View>

              <View
                style={
                  styles.statDivider
                }
              />

              <View
                style={
                  styles.statItem
                }
              >
                <View
                  style={
                    styles.statIconBox
                  }
                >
                  <BriefcaseBusiness
                    size={17}
                    color={
                      COLORS.primary
                    }
                  />
                </View>

                <Text
                  style={
                    styles.statValue
                  }
                >
                  {
                    provider.missionsDone
                  }
                </Text>

                <Text
                  style={
                    styles.statLabel
                  }
                >
                  Missions
                </Text>
              </View>

              <View
                style={
                  styles.statDivider
                }
              />

              <View
                style={
                  styles.statItem
                }
              >
                <View
                  style={
                    styles.statIconBox
                  }
                >
                  <Clock3
                    size={17}
                    color={
                      COLORS.success
                    }
                  />
                </View>

                <Text
                  style={
                    styles.statValue
                  }
                  numberOfLines={
                    1
                  }
                >
                  {formatExperience(
                    provider.experience,
                  )}
                </Text>

                <Text
                  style={
                    styles.statLabel
                  }
                >
                  Expérience
                </Text>
              </View>
            </View>

            {/* VALIDATION */}

            {provider.isVerified && (
              <View
                style={
                  styles.verifiedBox
                }
              >
                <ShieldCheck
                  size={20}
                  color={
                    COLORS.success
                  }
                />

                <View
                  style={
                    styles.verifiedTextBox
                  }
                >
                  <Text
                    style={
                      styles.verifiedTitle
                    }
                  >
                    Profil vérifié
                  </Text>

                  <Text
                    style={
                      styles.verifiedDescription
                    }
                  >
                    Les informations de ce prestataire ont été
                    validées par DAYKARA.
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* ================================================== */}
          {/* À PROPOS */}
          {/* ================================================== */}

          <View
            style={
              styles.section
            }
          >
            <Text
              style={
                styles.sectionTitle
              }
            >
              À propos
            </Text>

            <Text
              style={
                styles.description
              }
            >
              {provider.description?.trim() ||
                "Ce prestataire n’a pas encore ajouté de présentation."}
            </Text>
          </View>

          {/* ================================================== */}
          {/* INFORMATIONS */}
          {/* ================================================== */}

          <View
            style={
              styles.section
            }
          >
            <Text
              style={
                styles.sectionTitle
              }
            >
              Informations professionnelles
            </Text>

            <InformationRow
              icon={
                <BriefcaseBusiness
                  size={19}
                  color={
                    COLORS.primary
                  }
                />
              }
              label="Catégorie"
              value={
                provider.category
              }
            />

            <InformationRow
              icon={
                <MapPin
                  size={19}
                  color={
                    COLORS.primary
                  }
                />
              }
              label="Localisation"
              value={
                location
              }
            />

            <InformationRow
              icon={
                <Clock3
                  size={19}
                  color={
                    COLORS.primary
                  }
                />
              }
              label="Expérience"
              value={formatExperience(
                provider.experience,
              )}
            />

            <InformationRow
              icon={
                <WalletCards
                  size={19}
                  color={
                    COLORS.primary
                  }
                />
              }
              label="Tarif de départ"
              value={formatPrice(
                provider.priceFrom,
              )}
              isLast
            />
          </View>

          {/* ================================================== */}
          {/* TARIF */}
          {/* ================================================== */}

          <View
            style={
              styles.priceCard
            }
          >
            <View
              style={
                styles.priceIcon
              }
            >
              <WalletCards
                size={23}
                color={
                  COLORS.primary
                }
              />
            </View>

            <View
              style={
                styles.priceContent
              }
            >
              <Text
                style={
                  styles.priceLabel
                }
              >
                Tarif à partir de
              </Text>

              <Text
                style={
                  styles.priceValue
                }
              >
                {formatPrice(
                  provider.priceFrom,
                )}
              </Text>

              <Text
                style={
                  styles.priceDescription
                }
              >
                Tarif indicatif. Le montant final est celui proposé et accepté pour la mission.
              </Text>
            </View>
          </View>

          {/* ================================================== */}
          {/* ACTION */}
          {/* ================================================== */}

          <View
            style={
              styles.actions
            }
          >
            <TouchableOpacity
              activeOpacity={
                0.85
              }
              style={
                [styles.primaryButton, !canRequest && styles.disabledButton]
              }
              disabled={!canRequest}
              onPress={
                openContactModal
              }
            >
              <CalendarDays
                size={18}
                color={
                  COLORS.white
                }
              />

              <Text
                style={
                  styles.primaryButtonText
                }
              >
                {canRequest ? "Contacter pour une mission" : !available ? "Prestataire indisponible" : "Compte client requis"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={
                0.85
              }
              style={
                styles.infoButton
              }
              onPress={() =>
                setShowInfoModal(
                  true,
                )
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
                  styles.infoButtonText
                }
              >
                Comment fonctionne la mise en relation ?
              </Text>

              <ChevronRight
                size={16}
                color={
                  COLORS.primary
                }
              />
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* ==================================================== */}
        {/* MODAL CONTACT */}
        {/* ==================================================== */}

        <Modal
          visible={
            showContactModal
          }
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={
            closeContactModal
          }
        >
          <KeyboardAvoidingView
            style={
              styles.modalRoot
            }
            behavior={
              Platform.OS === "ios"
                ? "padding"
                : undefined
            }
          >
            <TouchableOpacity
              activeOpacity={1}
              style={
                styles.modalBackdrop
              }
              onPress={
                closeContactModal
              }
            />

            <View
              style={
                styles.contactDialog
              }
            >
              <View
                style={
                  styles.modalHandle
                }
              />

              {/* HEADER */}

              <View
                style={
                  styles.contactDialogHeader
                }
              >
                <View
                  style={
                    styles.contactDialogIcon
                  }
                >
                  <MessageCircle
                    size={22}
                    color={
                      COLORS.primary
                    }
                  />
                </View>

                <View
                  style={
                    styles.contactDialogTitleBox
                  }
                >
                  <Text
                    style={
                      styles.contactDialogTitle
                    }
                  >
                    Envoyer une demande
                  </Text>

                  <Text
                    style={
                      styles.contactDialogSubtitle
                    }
                    numberOfLines={
                      1
                    }
                  >
                    {
                      provider.user
                        .fullName
                    }
                  </Text>
                </View>

                <TouchableOpacity
                  activeOpacity={
                    0.8
                  }
                  style={
                    styles.modalCloseButton
                  }
                  onPress={
                    closeContactModal
                  }
                  disabled={
                    sendingContact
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

              {/* =============================================== */}
              {/* SUCCÈS */}
              {/* =============================================== */}

              {contactSuccess ? (
                <View
                  style={
                    styles.successContent
                  }
                >
                  <View
                    style={
                      styles.successIcon
                    }
                  >
                    <CheckCircle2
                      size={32}
                      color={
                        COLORS.success
                      }
                    />
                  </View>

                  <Text
                    style={
                      styles.successTitle
                    }
                  >
                    Demande envoyée
                  </Text>

                  <Text
                    style={
                      styles.successText
                    }
                  >
                    {
                      contactSuccess
                    }
                  </Text>

                  <View
                    style={
                      styles.successPrivacyBox
                    }
                  >
                    <LockKeyhole
                      size={18}
                      color={
                        COLORS.primary
                      }
                    />

                    <Text
                      style={
                        styles.successPrivacyText
                      }
                    >
                      Vos coordonnées restent masquées. Elles ne
                      seront communiquées au prestataire que s’il
                      accepte votre demande.
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={
                      0.85
                    }
                    style={
                      styles.successButton
                    }
                    onPress={
                      closeContactModal
                    }
                  >
                    <Text
                      style={
                        styles.successButtonText
                      }
                    >
                      Fermer
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <ScrollView
                    style={
                      styles.contactFormScroll
                    }
                    contentContainerStyle={
                      styles.contactFormContent
                    }
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={
                      false
                    }
                  >
                    {/* ========================================= */}
                    {/* CONFIDENTIALITÉ */}
                    {/* ========================================= */}

                    <View
                      style={
                        styles.privacyNotice
                      }
                    >
                      <View
                        style={
                          styles.privacyNoticeIcon
                        }
                      >
                        <LockKeyhole
                          size={18}
                          color={
                            COLORS.primary
                          }
                        />
                      </View>

                      <View
                        style={
                          styles.privacyNoticeContent
                        }
                      >
                        <Text
                          style={
                            styles.privacyNoticeTitle
                          }
                        >
                          Vos coordonnées restent privées
                        </Text>

                        <Text
                          style={
                            styles.privacyNoticeText
                          }
                        >
                          Le prestataire verra votre nom, votre
                          adresse et votre besoin. Votre téléphone
                          et votre e-mail ne lui seront communiqués
                          qu’après acceptation de la demande.
                        </Text>
                      </View>
                    </View>

                    {/* ========================================= */}
                    {/* NOM */}
                    {/* ========================================= */}

                    <FormLabel>
                      Votre nom *
                    </FormLabel>

                    <View
                      style={[
                        styles.inputBox,

                        isLoggedIn &&
                          styles.readOnlyInputBox,
                      ]}
                    >
                      <UserRound
                        size={17}
                        color={
                          COLORS.muted
                        }
                      />

                      <TextInput
                        value={
                          contactForm.clientName
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              clientName:
                                value,
                            }),
                          )
                        }
                        style={[
                          styles.input,

                          isLoggedIn &&
                            styles.readOnlyInput,
                        ]}
                        placeholder="Votre nom"
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        editable={
                          !isLoggedIn &&
                          !sendingContact
                        }
                      />

                      {isLoggedIn && (
                        <BadgeCheck
                          size={17}
                          color={
                            COLORS.success
                          }
                        />
                      )}
                    </View>

                    {/* ========================================= */}
                    {/* COORDONNÉES INVITÉ */}
                    {/* ========================================= */}

                    {!isLoggedIn && (
                      <>
                        <Text
                          style={
                            styles.formSubTitle
                          }
                        >
                          Coordonnée confidentielle
                        </Text>

                        <Text
                          style={
                            styles.protectedContactText
                          }
                        >
                          Indiquez un téléphone ou un e-mail. Cette
                          information sera conservée par DAYKARA
                          mais ne sera pas affichée au prestataire
                          avant son acceptation.
                        </Text>

                        <FormLabel>
                          Téléphone
                        </FormLabel>

                        <View
                          style={
                            styles.inputBox
                          }
                        >
                          <Phone
                            size={17}
                            color={
                              COLORS.muted
                            }
                          />

                          <TextInput
                            value={
                              contactForm.guestPhone
                            }
                            onChangeText={(
                              value,
                            ) =>
                              setContactForm(
                                (
                                  current,
                                ) => ({
                                  ...current,

                                  guestPhone:
                                    value,
                                }),
                              )
                            }
                            style={
                              styles.input
                            }
                            placeholder="Ex. 76 12 34 56"
                            placeholderTextColor={
                              COLORS.lightMuted
                            }
                            keyboardType="phone-pad"
                            editable={
                              !sendingContact
                            }
                          />

                          <LockKeyhole
                            size={15}
                            color={
                              COLORS.lightMuted
                            }
                          />
                        </View>

                        <View
                          style={
                            styles.orRow
                          }
                        >
                          <View
                            style={
                              styles.orLine
                            }
                          />

                          <Text
                            style={
                              styles.orText
                            }
                          >
                            OU
                          </Text>

                          <View
                            style={
                              styles.orLine
                            }
                          />
                        </View>

                        <FormLabel>
                          Adresse e-mail
                        </FormLabel>

                        <View
                          style={
                            styles.inputBox
                          }
                        >
                          <Mail
                            size={17}
                            color={
                              COLORS.muted
                            }
                          />

                          <TextInput
                            value={
                              contactForm.guestEmail
                            }
                            onChangeText={(
                              value,
                            ) =>
                              setContactForm(
                                (
                                  current,
                                ) => ({
                                  ...current,

                                  guestEmail:
                                    value,
                                }),
                              )
                            }
                            style={
                              styles.input
                            }
                            placeholder="Ex. client@email.com"
                            placeholderTextColor={
                              COLORS.lightMuted
                            }
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={
                              false
                            }
                            editable={
                              !sendingContact
                            }
                          />

                          <LockKeyhole
                            size={15}
                            color={
                              COLORS.lightMuted
                            }
                          />
                        </View>
                      </>
                    )}

                    {/* ========================================= */}
                    {/* ADRESSE */}
                    {/* ========================================= */}

                    <Text
                      style={
                        styles.formSectionTitle
                      }
                    >
                      Adresse de la mission
                    </Text>

                    <FormLabel>
                      Ville *
                    </FormLabel>

                    <View
                      style={
                        styles.inputBox
                      }
                    >
                      <MapPin
                        size={17}
                        color={
                          COLORS.muted
                        }
                      />

                      <TextInput
                        value={
                          contactForm.city
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              city:
                                value,
                            }),
                          )
                        }
                        style={
                          styles.input
                        }
                        placeholder="Ex. Bamako"
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        editable={
                          !sendingContact
                        }
                      />
                    </View>

                    <FormLabel>
                      Quartier
                    </FormLabel>

                    <View
                      style={
                        styles.inputBox
                      }
                    >
                      <MapPin
                        size={17}
                        color={
                          COLORS.muted
                        }
                      />

                      <TextInput
                        value={
                          contactForm.district
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              district:
                                value,
                            }),
                          )
                        }
                        style={
                          styles.input
                        }
                        placeholder="Ex. Sotuba"
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        editable={
                          !sendingContact
                        }
                      />
                    </View>

                    {/* ========================================= */}
                    {/* BESOIN */}
                    {/* ========================================= */}

                    <Text
                      style={
                        styles.formSectionTitle
                      }
                    >
                      Votre besoin
                    </Text>

                    <FormLabel>
                      Titre *
                    </FormLabel>

                    <View
                      style={
                        styles.inputBox
                      }
                    >
                      <BriefcaseBusiness
                        size={17}
                        color={
                          COLORS.muted
                        }
                      />

                      <TextInput
                        value={
                          contactForm.title
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              title:
                                value,
                            }),
                          )
                        }
                        style={
                          styles.input
                        }
                        placeholder="Ex. Installation électrique"
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        editable={
                          !sendingContact
                        }
                      />
                    </View>

                    <FormLabel>
                      Description *
                    </FormLabel>

                    <View
                      style={[
                        styles.inputBox,
                        styles.textAreaBox,
                      ]}
                    >
                      <TextInput
                        value={
                          contactForm.description
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              description:
                                value,
                            }),
                          )
                        }
                        style={[
                          styles.input,
                          styles.textArea,
                        ]}
                        placeholder="Décrivez clairement le travail que vous souhaitez faire réaliser..."
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        multiline
                        textAlignVertical="top"
                        maxLength={
                          3000
                        }
                        editable={
                          !sendingContact
                        }
                      />
                    </View>

                    <Text
                      style={
                        styles.characterCount
                      }
                    >
                      {
                        contactForm.description
                          .length
                      }
                      /3000
                    </Text>

                    {/* ========================================= */}
                    {/* BUDGET */}
                    {/* ========================================= */}

                    <FormLabel>
                      Montant de la prestation *
                    </FormLabel>

                    <View
                      style={
                        styles.inputBox
                      }
                    >
                      <WalletCards
                        size={17}
                        color={
                          COLORS.muted
                        }
                      />

                      <TextInput
                        value={
                          contactForm.budget
                        }
                        onChangeText={(
                          value,
                        ) =>
                          setContactForm(
                            (
                              current,
                            ) => ({
                              ...current,

                              budget:
                                value.replace(
                                  /[^0-9]/g,
                                  "",
                                ),
                            }),
                          )
                        }
                        style={
                          styles.input
                        }
                        placeholder="Ex. 50000"
                        placeholderTextColor={
                          COLORS.lightMuted
                        }
                        keyboardType="numeric"
                        editable={
                          !sendingContact
                        }
                      />

                      <Text
                        style={
                          styles.currencyText
                        }
                      >
                        F CFA
                      </Text>
                    </View>

                    <Text
                      style={
                        styles.contactHint
                      }
                    >
                      Montant total proposé au prestataire, commission DAYKARA comprise.
                    </Text>

                    <View style={styles.priceCard}>
                      <View style={styles.priceContent}>
                        <Text style={styles.priceLabel}>Montant total à payer par le client</Text>
                        <Text style={styles.priceValue}>{estimate === null ? "Non disponible" : formatPrice(baseAmount)}</Text>
                        <Text style={styles.priceDescription}>{estimate === null ? "Saisissez un montant valide. Le taux doit être chargé." : `Commission normale DAYKARA (${commissionRate} %) : ${formatPrice(estimate)} · Net prestataire : ${formatPrice(baseAmount - estimate)}`}</Text>
                        <Text style={styles.priceDescription}>Un essai gratuit éligible peut exonérer entièrement le prestataire, sans modifier le montant client.</Text>
                      </View>
                    </View>
                    {/* ========================================= */}
                    {/* ERREUR */}
                    {/* ========================================= */}

                    {!isLoggedIn && showContactModal && (
                      <LegalAcceptance
                        key={legalRevision}
                        onChange={setDocumentIds}
                        disabled={sendingContact}
                      />
                    )}

                    {contactError && (
                      <View
                        style={
                          styles.contactError
                        }
                      >
                        <Text
                          style={
                            styles.contactErrorTitle
                          }
                        >
                          Impossible d'envoyer la demande
                        </Text>

                        <Text
                          style={
                            styles.contactErrorText
                          }
                        >
                          {
                            contactError
                          }
                        </Text>
                      </View>
                    )}
                  </ScrollView>

                  {/* =========================================== */}
                  {/* FOOTER */}
                  {/* =========================================== */}

                  <View
                    style={
                      styles.contactDialogFooter
                    }
                  >
                    <TouchableOpacity
                      activeOpacity={
                        0.8
                      }
                      style={
                        styles.cancelContactButton
                      }
                      onPress={
                        closeContactModal
                      }
                      disabled={
                        sendingContact
                      }
                    >
                      <Text
                        style={
                          styles.cancelContactButtonText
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
                        styles.sendContactButton,

                        (sendingContact || !legalReady) &&
                          styles.disabledButton,
                      ]}
                      onPress={() =>
                        void handleSendContactRequest()
                      }
                      disabled={sendingContact || !legalReady}
                    >
                      {sendingContact ? (
                        <ActivityIndicator
                          size="small"
                          color={
                            COLORS.white
                          }
                        />
                      ) : (
                        <>
                          <Send
                            size={17}
                            color={
                              COLORS.white
                            }
                          />

                          <Text
                            style={
                              styles.sendContactButtonText
                            }
                          >
                            Envoyer
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* ==================================================== */}
        {/* MODAL EXPLICATION */}
        {/* ==================================================== */}

        <Modal
          visible={
            showInfoModal
          }
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() =>
            setShowInfoModal(
              false,
            )
          }
        >
          <View
            style={
              styles.infoModalRoot
            }
          >
            <TouchableOpacity
              activeOpacity={1}
              style={
                styles.infoModalBackdrop
              }
              onPress={() =>
                setShowInfoModal(
                  false,
                )
              }
            />

            <View
              style={
                styles.infoDialog
              }
            >
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.infoDialogClose
                }
                onPress={() =>
                  setShowInfoModal(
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

              <View
                style={
                  styles.infoDialogIcon
                }
              >
                <LockKeyhole
                  size={27}
                  color={
                    COLORS.primary
                  }
                />
              </View>

              <Text
                style={
                  styles.infoDialogTitle
                }
              >
                Mise en relation sécurisée
              </Text>

              <Text
                style={
                  styles.infoDialogText
                }
              >
                Lorsque vous envoyez une demande, le prestataire
                voit votre nom, l’adresse de la mission et la
                description de votre besoin.
              </Text>

              <View
                style={
                  styles.infoStep
                }
              >
                <View
                  style={
                    styles.infoStepNumber
                  }
                >
                  <Text
                    style={
                      styles.infoStepNumberText
                    }
                  >
                    1
                  </Text>
                </View>

                <Text
                  style={
                    styles.infoStepText
                  }
                >
                  Votre demande arrive au prestataire avec le statut
                  « En attente ».
                </Text>
              </View>

              <View
                style={
                  styles.infoStep
                }
              >
                <View
                  style={
                    styles.infoStepNumber
                  }
                >
                  <Text
                    style={
                      styles.infoStepNumberText
                    }
                  >
                    2
                  </Text>
                </View>

                <Text
                  style={
                    styles.infoStepText
                  }
                >
                  Votre téléphone et votre e-mail restent masqués.
                </Text>
              </View>

              <View
                style={
                  styles.infoStep
                }
              >
                <View
                  style={
                    styles.infoStepNumber
                  }
                >
                  <Text
                    style={
                      styles.infoStepNumberText
                    }
                  >
                    3
                  </Text>
                </View>

                <Text
                  style={
                    styles.infoStepText
                  }
                >
                  À l’acceptation, vos coordonnées deviennent accessibles. Les frais DAYKARA éventuels sont réservés puis débités du portefeuille du prestataire à la fin de la mission.
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={
                  0.85
                }
                style={
                  [styles.infoDialogButton, !canRequest && styles.disabledButton]
                }
                disabled={!canRequest}
                onPress={() => {
                  setShowInfoModal(
                    false,
                  );

                  openContactModal();
                }}
              >
                <Text
                  style={
                    styles.infoDialogButtonText
                  }
                >
                  Envoyer une demande
                </Text>

                <ChevronRight
                  size={17}
                  color={
                    COLORS.white
                  }
                />
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

/*
 * ============================================================
 * LABEL
 * ============================================================
 */

function FormLabel({
  children,
}: {
  children:
    React.ReactNode;
}) {
  return (
    <Text
      style={
        styles.formLabel
      }
    >
      {children}
    </Text>
  );
}

/*
 * ============================================================
 * INFORMATION ROW
 * ============================================================
 */

function InformationRow({
  icon,
  label,
  value,
  isLast = false,
}: {
  icon:
    React.ReactNode;

  label:
    string;

  value:
    string;

  isLast?:
    boolean;
}) {
  return (
    <View
      style={[
        styles.informationRow,

        isLast &&
          styles.informationRowLast,
      ]}
    >
      <View
        style={
          styles.informationIcon
        }
      >
        {icon}
      </View>

      <View
        style={
          styles.informationText
        }
      >
        <Text
          style={
            styles.informationLabel
          }
        >
          {label}
        </Text>

        <Text
          style={
            styles.informationValue
          }
          numberOfLines={
            2
          }
        >
          {value ||
            "Non renseigné"}
        </Text>
      </View>

      <ChevronRight
        size={18}
        color="#CBD5E1"
      />
    </View>
  );
}

/*
 * ============================================================
 * STYLES
 * ============================================================
 */

const styles =
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor:
        COLORS.white,
    },

    page: {
      flex: 1,
      minWidth: 0,
      backgroundColor:
        COLORS.background,
      overflow:
        "hidden",
    },

    topBar: {
      minHeight: 64,
      paddingHorizontal:
        16,
      paddingVertical:
        10,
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
      marginRight: 10,
      borderRadius:
        14,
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
      fontSize: 16,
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
    },

    content: {
      paddingHorizontal:
        16,
      paddingTop: 15,
      paddingBottom:
        120,
    },

    profileCard: {
      padding: 16,
      borderRadius:
        23,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    profileHeader: {
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    avatar: {
      width: 68,
      height: 68,
      marginRight: 13,
      borderRadius:
        23,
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
      fontSize: 23,
      fontWeight:
        "900",
    },

    profileMain: {
      flex: 1,
      minWidth: 0,
    },

    nameRow: {
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 6,
    },

    providerName: {
      flexShrink: 1,
      color:
        COLORS.dark,
      fontSize: 18,
      lineHeight: 23,
      fontWeight:
        "900",
    },

    jobTitle: {
      marginTop: 4,
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "800",
    },

    locationRow: {
      marginTop: 7,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    locationText: {
      flex: 1,
      marginLeft: 5,
      color:
        COLORS.muted,
      fontSize: 11,
      lineHeight: 16,
      fontWeight:
        "600",
    },

    profileStats: {
      marginTop: 18,
      paddingVertical:
        13,
      borderRadius:
        17,
      backgroundColor:
        "#F8FAFC",
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    statItem: {
      flex: 1,
      minWidth: 0,
      alignItems:
        "center",
    },

    statIconBox: {
      height: 20,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    statValue: {
      marginTop: 5,
      color:
        COLORS.dark,
      fontSize: 12,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    statLabel: {
      marginTop: 2,
      color:
        COLORS.muted,
      fontSize: 9,
      fontWeight:
        "600",
      textAlign:
        "center",
    },

    statDivider: {
      width: 1,
      height: 35,
      backgroundColor:
        COLORS.border,
    },

    verifiedBox: {
      marginTop: 14,
      padding: 12,
      borderRadius:
        15,
      backgroundColor:
        COLORS.successLight,
      borderWidth: 1,
      borderColor:
        COLORS.successBorder,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    verifiedTextBox: {
      flex: 1,
      minWidth: 0,
      marginLeft: 9,
    },

    verifiedTitle: {
      color:
        COLORS.successDark,
      fontSize: 11,
      fontWeight:
        "900",
    },

    verifiedDescription: {
      marginTop: 2,
      color:
        "#15803D",
      fontSize: 9,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    section: {
      marginTop: 13,
      padding: 16,
      borderRadius:
        21,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    sectionTitle: {
      marginBottom:
        12,
      color:
        COLORS.dark,
      fontSize: 15,
      fontWeight:
        "900",
    },

    description: {
      color:
        COLORS.text,
      fontSize: 12,
      lineHeight: 20,
      fontWeight:
        "500",
    },

    informationRow: {
      minHeight: 60,
      paddingVertical:
        10,
      borderBottomWidth:
        1,
      borderBottomColor:
        "#F1F5F9",
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    informationRowLast: {
      borderBottomWidth:
        0,
    },

    informationIcon: {
      width: 39,
      height: 39,
      marginRight: 11,
      borderRadius:
        13,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    informationText: {
      flex: 1,
      minWidth: 0,
    },

    informationLabel: {
      color:
        COLORS.lightMuted,
      fontSize: 9,
      fontWeight:
        "700",
    },

    informationValue: {
      marginTop: 3,
      color:
        COLORS.dark,
      fontSize: 11,
      lineHeight: 16,
      fontWeight:
        "800",
    },

    priceCard: {
      marginTop: 13,
      padding: 16,
      borderRadius:
        21,
      backgroundColor:
        COLORS.primaryLight,
      borderWidth: 1,
      borderColor:
        "#C7D2FE",
      flexDirection:
        "row",
    },

    priceIcon: {
      width: 44,
      height: 44,
      marginRight: 12,
      borderRadius:
        15,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    priceContent: {
      flex: 1,
      minWidth: 0,
    },

    priceLabel: {
      color:
        COLORS.muted,
      fontSize: 10,
      fontWeight:
        "700",
    },

    priceValue: {
      marginTop: 3,
      color:
        COLORS.primaryDark,
      fontSize: 18,
      fontWeight:
        "900",
    },

    priceDescription: {
      marginTop: 5,
      color:
        COLORS.muted,
      fontSize: 9,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    actions: {
      marginTop: 16,
    },

    primaryButton: {
      minHeight: 50,
      borderRadius:
        16,
      backgroundColor:
        COLORS.primary,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 8,
    },

    primaryButtonText: {
      color:
        COLORS.white,
      fontSize: 12,
      fontWeight:
        "900",
    },

    infoButton: {
      minHeight: 46,
      marginTop: 9,
      paddingHorizontal:
        12,
      borderRadius:
        15,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 7,
    },

    infoButtonText: {
      flexShrink: 1,
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "800",
      textAlign:
        "center",
    },

    loadingPage: {
      flex: 1,
      backgroundColor:
        COLORS.background,
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 12,
    },

    loadingText: {
      color:
        COLORS.muted,
      fontSize: 12,
      fontWeight:
        "700",
    },

    errorPage: {
      flex: 1,
      paddingHorizontal:
        24,
      backgroundColor:
        COLORS.background,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    errorIconBox: {
      width: 64,
      height: 64,
      borderRadius:
        21,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    errorTitle: {
      marginTop: 16,
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
    },

    errorText: {
      maxWidth: 290,
      marginTop: 7,
      color:
        COLORS.muted,
      fontSize: 11,
      lineHeight: 18,
      textAlign:
        "center",
    },

    retryButton: {
      minHeight: 44,
      marginTop: 17,
      paddingHorizontal:
        18,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primary,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 7,
    },

    retryButtonText: {
      color:
        COLORS.white,
      fontSize: 11,
      fontWeight:
        "900",
    },

    backHomeButton: {
      marginTop: 10,
      minHeight: 42,
      paddingHorizontal:
        18,
      borderRadius:
        14,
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

    backHomeButtonText: {
      color:
        COLORS.dark,
      fontSize: 11,
      fontWeight:
        "900",
    },

    /*
     * ========================================================
     * MODAL CONTACT
     * ========================================================
     */

    modalRoot: {
      flex: 1,
      justifyContent:
        "flex-end",
      backgroundColor:
        "rgba(15, 23, 42, 0.45)",
    },

    modalBackdrop: {
      position:
        "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        "rgba(15, 23, 42, 0.35)",
    },

    contactDialog: {
      width: "100%",
      maxHeight: "92%",
      borderTopLeftRadius:
        27,
      borderTopRightRadius:
        27,
      backgroundColor:
        COLORS.white,
      overflow:
        "hidden",
    },

    modalHandle: {
      width: 44,
      height: 4,
      marginTop: 8,
      marginBottom:
        6,
      borderRadius:
        999,
      backgroundColor:
        "#CBD5E1",
      alignSelf:
        "center",
    },

    contactDialogHeader: {
      paddingHorizontal:
        17,
      paddingTop: 8,
      paddingBottom:
        14,
      borderBottomWidth:
        1,
      borderBottomColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    contactDialogIcon: {
      width: 43,
      height: 43,
      flexShrink: 0,
      marginRight: 10,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    contactDialogTitleBox: {
      flex: 1,
      minWidth: 0,
    },

    contactDialogTitle: {
      color:
        COLORS.dark,
      fontSize: 16,
      fontWeight:
        "900",
    },

    contactDialogSubtitle: {
      marginTop: 3,
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "700",
    },

    modalCloseButton: {
      width: 37,
      height: 37,
      flexShrink: 0,
      marginLeft: 8,
      borderRadius:
        12,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    contactFormScroll: {
      maxHeight: 560,
    },

    contactFormContent: {
      paddingHorizontal:
        17,
      paddingTop: 16,
      paddingBottom:
        25,
    },

    privacyNotice: {
      marginBottom:
        17,
      padding: 12,
      borderRadius:
        15,
      backgroundColor:
        COLORS.primaryLight,
      borderWidth: 1,
      borderColor:
        "#C7D2FE",
      flexDirection:
        "row",
      alignItems:
        "flex-start",
    },

    privacyNoticeIcon: {
      width: 38,
      height: 38,
      flexShrink: 0,
      marginRight: 9,
      borderRadius:
        12,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    privacyNoticeContent: {
      flex: 1,
      minWidth: 0,
    },

    privacyNoticeTitle: {
      color:
        COLORS.primaryDark,
      fontSize: 10,
      fontWeight:
        "900",
    },

    privacyNoticeText: {
      marginTop: 4,
      color:
        COLORS.primaryDark,
      fontSize: 8,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    formSectionTitle: {
      marginTop: 9,
      marginBottom:
        14,
      color:
        COLORS.dark,
      fontSize: 14,
      fontWeight:
        "900",
    },

    formSubTitle: {
      marginTop: 5,
      color:
        COLORS.dark,
      fontSize: 12,
      fontWeight:
        "900",
    },

    protectedContactText: {
      marginTop: 4,
      marginBottom:
        13,
      color:
        COLORS.muted,
      fontSize: 8,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    formLabel: {
      marginBottom: 7,
      color:
        COLORS.dark,
      fontSize: 10,
      fontWeight:
        "900",
    },

    inputBox: {
      minWidth: 0,
      minHeight: 49,
      marginBottom:
        14,
      paddingHorizontal:
        12,
      borderRadius:
        14,
      backgroundColor:
        COLORS.background,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 8,
    },

    readOnlyInputBox: {
      backgroundColor:
        COLORS.successLight,
      borderColor:
        COLORS.successBorder,
    },

    input: {
      flex: 1,
      minWidth: 0,
      minHeight: 47,
      paddingVertical: 0,
      color:
        COLORS.dark,
      fontSize: 11,
      fontWeight:
        "600",
    },

    readOnlyInput: {
      color:
        COLORS.successDark,
      fontWeight:
        "800",
    },

    textAreaBox: {
      minHeight: 115,
      alignItems:
        "flex-start",
      paddingTop: 10,
      paddingBottom:
        10,
    },

    textArea: {
      minHeight: 95,
      paddingTop: 0,
      paddingBottom: 0,
    },

    characterCount: {
      marginTop: -8,
      marginBottom:
        14,
      color:
        COLORS.lightMuted,
      fontSize: 8,
      fontWeight:
        "700",
      textAlign:
        "right",
    },

    currencyText: {
      flexShrink: 0,
      color:
        COLORS.muted,
      fontSize: 9,
      fontWeight:
        "800",
    },

    contactHint: {
      marginTop: -7,
      marginBottom:
        15,
      color:
        COLORS.lightMuted,
      fontSize: 8,
      lineHeight: 13,
      fontWeight:
        "600",
    },

    orRow: {
      marginTop: -2,
      marginBottom:
        12,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 9,
    },

    orLine: {
      flex: 1,
      height: 1,
      backgroundColor:
        COLORS.border,
    },

    orText: {
      color:
        COLORS.lightMuted,
      fontSize: 8,
      fontWeight:
        "900",
    },

    contactError: {
      marginTop: 4,
      padding: 11,
      borderRadius:
        13,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor:
        "#FECACA",
    },

    contactErrorTitle: {
      color:
        COLORS.dangerDark,
      fontSize: 9,
      fontWeight:
        "900",
    },

    contactErrorText: {
      marginTop: 3,
      color:
        COLORS.dangerDark,
      fontSize: 8,
      lineHeight: 13,
      fontWeight:
        "600",
    },

    contactDialogFooter: {
      paddingHorizontal:
        17,
      paddingTop: 12,
      paddingBottom:
        22,
      borderTopWidth:
        1,
      borderTopColor:
        COLORS.border,
      flexDirection:
        "row",
      gap: 9,
    },

    cancelContactButton: {
      flex: 1,
      minHeight: 47,
      borderRadius:
        14,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    cancelContactButtonText: {
      color:
        COLORS.text,
      fontSize: 10,
      fontWeight:
        "900",
    },

    sendContactButton: {
      flex: 1.45,
      minHeight: 47,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primary,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 6,
    },

    sendContactButtonText: {
      color:
        COLORS.white,
      fontSize: 10,
      fontWeight:
        "900",
    },

    disabledButton: {
      opacity: 0.6,
    },

    /*
     * ========================================================
     * SUCCÈS
     * ========================================================
     */

    successContent: {
      paddingHorizontal:
        22,
      paddingTop: 30,
      paddingBottom:
        30,
      alignItems:
        "center",
    },

    successIcon: {
      width: 65,
      height: 65,
      borderRadius:
        22,
      backgroundColor:
        COLORS.successLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    successTitle: {
      marginTop: 15,
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    successText: {
      marginTop: 7,
      color:
        COLORS.text,
      fontSize: 11,
      lineHeight: 18,
      textAlign:
        "center",
    },

    successPrivacyBox: {
      width: "100%",
      marginTop: 14,
      padding: 11,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection:
        "row",
      alignItems:
        "flex-start",
      gap: 8,
    },

    successPrivacyText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.primaryDark,
      fontSize: 8,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    successButton: {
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

    successButtonText: {
      color:
        COLORS.white,
      fontSize: 11,
      fontWeight:
        "900",
    },

    /*
     * ========================================================
     * MODAL EXPLICATION
     * ========================================================
     */

    infoModalRoot: {
      flex: 1,
      paddingHorizontal:
        22,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    infoModalBackdrop: {
      position:
        "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        "rgba(15, 23, 42, 0.60)",
    },

    infoDialog: {
      position:
        "relative",
      width: "100%",
      maxWidth: 410,
      padding: 22,
      borderRadius:
        24,
      backgroundColor:
        COLORS.white,
      alignItems:
        "center",
    },

    infoDialogClose: {
      position:
        "absolute",
      top: 13,
      right: 13,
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

    infoDialogIcon: {
      width: 60,
      height: 60,
      borderRadius:
        20,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    infoDialogTitle: {
      marginTop: 15,
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    infoDialogText: {
      marginTop: 7,
      marginBottom:
        17,
      color:
        COLORS.muted,
      fontSize: 10,
      lineHeight: 17,
      textAlign:
        "center",
    },

    infoStep: {
      width: "100%",
      minWidth: 0,
      marginBottom:
        10,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    infoStepNumber: {
      width: 30,
      height: 30,
      flexShrink: 0,
      marginRight: 9,
      borderRadius:
        10,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    infoStepNumberText: {
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "900",
    },

    infoStepText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.text,
      fontSize: 9,
      lineHeight: 15,
      fontWeight:
        "600",
    },

    infoDialogButton: {
      width: "100%",
      minHeight: 47,
      marginTop: 9,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primary,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 6,
    },

    infoDialogButtonText: {
      color:
        COLORS.white,
      fontSize: 10,
      fontWeight:
        "900",
    },
  });