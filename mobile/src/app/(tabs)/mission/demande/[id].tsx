import FreeTrialChoice from "../../../../components/FreeTrialChoice";
import PrivateWorkTextCard from "../../../../components/PrivateWorkTextCard";
// mobile/src/app/(tabs)/mission/demande/[id].tsx

import {
  router,
  useLocalSearchParams,
} from "expo-router";

import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Wallet,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react-native";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActivityIndicator,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  useAuth,
} from "../../../../context/AuthContext";

import {
  acceptContactRequest,
  ContactRequest,
  getReceivedContactRequests,
  getContactRequestEligibility,
  completeContactRequest,
  canCompleteContactRequest,
  type ContactRequestEligibility,
  rejectContactRequest,
} from "../../../../services/contact-request.service";

import { SafeAreaView } from "react-native-safe-area-context";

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

  warning: "#D97706",
  warningDark: "#92400E",
  warningLight: "#FFFBEB",

  danger: "#DC2626",
  dangerDark: "#991B1B",
  dangerLight: "#FEF2F2",
};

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
    Number.isNaN(Number(value))
  ) {
    return "À discuter";
  }

  return `${Number(value).toLocaleString(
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

function getClientName(
  request: ContactRequest,
): string {
  return (
    request.clientName ||
    request.client?.fullName ||
    request.guestName ||
    "Client DAYKARA"
  );
}

function getClientPhone(
  request: ContactRequest,
): string | null {
  return (
    request.clientPhone ||
    request.client?.phone ||
    request.guestPhone ||
    null
  );
}

function getClientEmail(
  request: ContactRequest,
): string | null {
  return (
    request.clientEmail ||
    request.client?.email ||
    request.guestEmail ||
    null
  );
}

function getLocation(
  request: ContactRequest,
): string {
  const values = [
    request.city,
    request.district,
  ].filter(Boolean);

  if (values.length === 0) {
    return "Adresse non précisée";
  }

  return values.join(", ");
}

export default function DirectRequestDetailsScreen() {
  const params =
    useLocalSearchParams<{
      id?:
        | string
        | string[];
    }>();

  const requestId =
    getParamValue(
      params.id,
    );

  const {
    user,
    isLoggedIn,
  } = useAuth();

  const [
    request,
    setRequest,
  ] =
    useState<ContactRequest | null>(
      null,
    );

  const [
    availableBalance,
    setAvailableBalance,
  ] =
    useState(0);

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

  const [
    showAcceptDialog,
    setShowAcceptDialog,
  ] =
    useState(false);

  const [
    showRejectDialog,
    setShowRejectDialog,
  ] =
    useState(false);

  const [
    processing,
    setProcessing,
  ] =
    useState(false);

  const [
    actionError,
    setActionError,
  ] =
    useState<string | null>(
      null,
    );

  const [
    actionSuccess,
    setActionSuccess,
  ] =
    useState<string | null>(
      null,
    );

  const isProvider =
    user?.role ===
    "PROVIDER";

  const isPending =
    request?.status ===
    "PENDING";

  const isAccepted =
    request?.status ===
    "ACCEPTED";

  const isCompleted = request?.status === "COMPLETED";
  const [eligibility, setEligibility] = useState<ContactRequestEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const canAccept = isPending && eligibility?.canAccept === true;
  const [useFreeTrial, setUseFreeTrial] = useState(false);
  const [changingTrial, setChangingTrial] = useState(false);
  const canOpenAcceptDialog = isPending && (canAccept || (!!eligibility?.freeTrialAvailable && !eligibility.hasActiveWork));
  const isRejected =
    request?.status ===
    "REJECTED";

  const isCancelled =
    request?.status ===
    "CANCELLED";

  const clientName =
    useMemo(() => {
      if (!request) {
        return "Client DAYKARA";
      }

      return getClientName(
        request,
      );
    }, [
      request,
    ]);

  const clientPhone =
    useMemo(() => {
      if (!request) {
        return null;
      }

      if (!isAccepted && !isCompleted) {
        return null;
      }

      return getClientPhone(
        request,
      );
    }, [
      request,
      isAccepted,
      isCompleted,
    ]);

  const clientEmail =
    useMemo(() => {
      if (!request) {
        return null;
      }

      if (!isAccepted && !isCompleted) {
        return null;
      }

      return getClientEmail(
        request,
      );
    }, [
      request,
      isAccepted,
      isCompleted,
    ]);

  const loadRequest =
    useCallback(
      async (
        refresh = false,
      ) => {
        if (!requestId) {
          setError(
            "Demande introuvable.",
          );

          setLoading(false);
          return;
        }

        if (
          !isLoggedIn ||
          !isProvider
        ) {
          setError(
            "Cette page est réservée aux prestataires connectés.",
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
          setEligibility(null);
          setEligibilityError(null);

          const response =
            await getReceivedContactRequests();

          setAvailableBalance(
            response.availableBalance,
          );

          const found =
            response.requests.find(
              (item) =>
                item.id ===
                requestId,
            );

          if (!found) {
            setRequest(null);

            setError(
              "Cette demande est introuvable ou ne vous appartient pas.",
            );

            return;
          }

          setRequest(found);
          setUseFreeTrial(false);
          setEligibility(null);
          setEligibilityError(null);
          if (found.status === "PENDING") {
            try {
              const result = await getContactRequestEligibility(found.id);
              setEligibility(result);
              setAvailableBalance(result.availableBalance);
            } catch (e) {
              setEligibilityError(e instanceof Error ? e.message : "Vérification impossible.");
            }
          }
        } catch (
          loadError
        ) {
          console.error(
            "Erreur chargement demande directe :",
            loadError,
          );

          setRequest(null);

          setError(
            loadError instanceof Error
              ? loadError.message
              : "Impossible de charger cette demande.",
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [
        requestId,
        isLoggedIn,
        isProvider,
      ],
    );

  useEffect(() => {
    void loadRequest();
  }, [
    loadRequest,
  ]);

  const closeAcceptDialog =
    () => {
      if (processing || changingTrial) {
        return;
      }

      setShowAcceptDialog(
        false,
      );

      setActionError(null);
      setActionSuccess(null);
    };

  const closeRejectDialog =
    () => {
      if (processing) {
        return;
      }

      setShowRejectDialog(
        false,
      );

      setActionError(null);
      setActionSuccess(null);
    };

  const handleAccept =
    async () => {
      if (
        !request ||
        !canAccept ||
        processing || changingTrial
      ) {
        return;
      }

      try {
        setProcessing(true);
        setActionError(null);
        setActionSuccess(null);

        const fresh = await getContactRequestEligibility(request.id, useFreeTrial);
        setEligibility(fresh);
        setAvailableBalance(fresh.availableBalance);
        if (!fresh.canAccept) throw new Error("Les conditions d’acceptation ne sont plus remplies.");
        if (fresh.commissionAmount !== eligibility?.commissionAmount || fresh.clientTotalAmount !== eligibility?.clientTotalAmount || fresh.usesFreeTrial !== eligibility?.usesFreeTrial) {
          throw new Error("Les conditions financières ont changé. Vérifiez les nouveaux montants puis confirmez à nouveau.");
        }
        const response =
          await acceptContactRequest(
            request.id, useFreeTrial,
          );

        setAvailableBalance(
          response.availableBalance,
        );

        setRequest(
          response.contactRequest,
        );

        setActionSuccess(
          response.message ||
            "Demande acceptée avec succès.",
        );
      } catch (
        acceptError
      ) {
        setActionError(
          acceptError instanceof Error
            ? acceptError.message
            : "Impossible d'accepter cette demande.",
        );
      } finally {
        setProcessing(false);
      }
    };

  const handleReject =
    async () => {
      if (
        !request ||
        processing
      ) {
        return;
      }

      try {
        setProcessing(true);
        setActionError(null);
        setActionSuccess(null);

        const response =
          await rejectContactRequest(
            request.id,
          );

        setAvailableBalance(
          response.availableBalance,
        );

        setRequest(
          response.contactRequest,
        );

        setActionSuccess(
          response.message ||
            "Demande refusée.",
        );
      } catch (
        rejectError
      ) {
        setActionError(
          rejectError instanceof Error
            ? rejectError.message
            : "Impossible de refuser cette demande.",
        );
      } finally {
        setProcessing(false);
      }
    };

  const handleComplete = async () => {
    if (!request || processing || !canCompleteContactRequest(request)) return;
    setProcessing(true);
    setActionError(null);
    try {
      const result = await completeContactRequest(request.id);
      setRequest(result.contactRequest);
      if (typeof result.availableBalance === "number") setAvailableBalance(result.availableBalance);
      setActionSuccess(result.message || "Prestation terminée.");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Finalisation impossible.");
    } finally { setProcessing(false); }
  };

  const handleCall =
    async () => {
      const phone =
        clientPhone?.trim();

      if (!phone) {
        return;
      }

      try {
        await Linking.openURL(
          `tel:${phone}`,
        );
      } catch (
        callError
      ) {
        console.error(
          "Impossible d'ouvrir l'appel :",
          callError,
        );
      }
    };

  const handleWhatsApp =
    async () => {
      const phone =
        clientPhone?.trim();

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
          `Bonjour ${clientName}, je vous contacte concernant votre demande "${request?.title || ""}" sur DAYKARA.`,
        );

      try {
        await Linking.openURL(
          `https://wa.me/${normalizedPhone}?text=${message}`,
        );
      } catch (
        whatsappError
      ) {
        console.error(
          "Impossible d'ouvrir WhatsApp :",
          whatsappError,
        );
      }
    };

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
          Chargement de la demande...
        </Text>
      </View>
    );
  }

  if (
    error ||
    !request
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
          <XCircle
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
          Demande indisponible
        </Text>

        <Text
          style={
            styles.errorText
          }
        >
          {error ||
            "Cette demande n’existe plus."}
        </Text>

        <TouchableOpacity
          activeOpacity={
            0.85
          }
          style={
            styles.retryButton
          }
          onPress={() =>
            void loadRequest()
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

  return (
    <SafeAreaView style={styles.page} edges={["top"]}>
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
            Demande directe
          </Text>

          <Text
            style={
              styles.topBarSubtitle
            }
          >
            Demande reçue depuis votre profil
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
              void loadRequest(
                true,
              )
            }
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        <View
          style={
            styles.heroCard
          }
        >
          <View
            style={
              styles.heroTopRow
            }
          >
            <View
              style={
                styles.categoryBadge
              }
            >
              <BriefcaseBusiness
                size={14}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={
                  styles.categoryBadgeText
                }
              >
                Demande directe
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,

                isPending &&
                  styles.statusPending,

                (isAccepted || isCompleted) &&
                  styles.statusAccepted,

                isRejected &&
                  styles.statusRejected,

                isCancelled &&
                  styles.statusCancelled,
              ]}
            >
              <Text
                style={[
                  styles.statusText,

                  isPending &&
                    styles.statusPendingText,

                  (isAccepted || isCompleted) &&
                    styles.statusAcceptedText,

                  isRejected &&
                    styles.statusRejectedText,

                  isCancelled &&
                    styles.statusCancelledText,
                ]}
              >
                {isPending
                  ? "En attente"
                  : isAccepted
                    ? "En cours"
                    : isCompleted ? "Effectuée" : isRejected
                      ? "Refusée"
                      : "Annulée"}
              </Text>
            </View>
          </View>

          <Text
            style={
              styles.title
            }
          >
            {
              request.title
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
            >
              {getLocation(
                request,
              )}
            </Text>
          </View>

          <View
            style={
              styles.heroStats
            }
          >
            <View
              style={
                styles.heroStat
              }
            >
              <CircleDollarSign
                size={18}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={
                  styles.heroStatLabel
                }
              >
                Budget
              </Text>

              <Text
                style={
                  styles.heroStatValue
                }
              >
                {formatPrice(
                  request.budget,
                )}
              </Text>
            </View>

            <View
              style={
                styles.statDivider
              }
            />

            <View
              style={
                styles.heroStat
              }
            >
              <CalendarDays
                size={18}
                color={
                  COLORS.primary
                }
              />

              <Text
                style={
                  styles.heroStatLabel
                }
              >
                Reçue
              </Text>

              <Text
                style={
                  styles.heroStatValue
                }
              >
                {formatDate(
                  request.createdAt,
                )}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Informations financières</Text>
        <View style={styles.descriptionCard}>
          <Text style={styles.description}>Prestation : {formatPrice(eligibility?.serviceAmount ?? request.serviceAmount ?? request.budget)}</Text>
          {(eligibility || request.commissionAmount != null) && <>
            <Text style={styles.description}>Commission ({(eligibility?.commissionRateBps ?? request.commissionRateBps ?? 0) / 100} %) : {formatPrice(eligibility?.commissionAmount ?? request.commissionAmount)}</Text>
            <Text style={styles.clientName}>Total client : {formatPrice(eligibility?.clientTotalAmount ?? request.clientTotalAmount)}</Text>
            {(eligibility?.usesFreeTrial || request.usesFreeTrial) && <Text style={styles.acceptedTitle}>{isPending ? "Essai gratuit disponible" : "Essai gratuit appliqué"} • Commission normale : {formatPrice(eligibility?.nominalCommission ?? request.nominalCommission)}</Text>}
            {!isPending && <Text style={styles.description}>{request.commissionStatus === "RESERVED" ? "Commission réservée" : request.commissionStatus === "DEBITED" ? "Commission débitée" : request.commissionStatus === "RELEASED" ? "Commission libérée" : ""}</Text>}
          </>}
        </View>
        {request.cancellationStatus && request.cancellationStatus !== "NONE" && <View style={styles.walletWarning}>
          <Text style={styles.walletWarningTitle}>{request.cancellationStatus === "PENDING" ? "Annulation en attente de validation" : request.cancellationStatus === "APPROVED" ? "Annulation approuvée" : "Annulation refusée"}</Text>
          <Text style={styles.description}>{request.cancellationReason}</Text>
        </View>}
        <Text
          style={
            styles.sectionTitle
          }
        >
          Client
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
                .charAt(0)
                .toUpperCase()}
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

          <ShieldCheck
            size={20}
            color={
              COLORS.success
            }
          />
        </View>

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
              request.description
            }
          </Text>
        </View>

        <Text
          style={
            styles.sectionTitle
          }
        >
          Mise en relation
        </Text>

        {(isAccepted || isCompleted) ? (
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
              <CheckCircle2
                size={22}
                color={
                  COLORS.success
                }
              />

              <View
                style={
                  styles.acceptedText
                }
              >
                <Text
                  style={
                    styles.acceptedTitle
                  }
                >
                  {isCompleted ? "Prestation effectuée" : "Prestation en cours"}
                </Text>

                <Text
                  style={
                    styles.acceptedDescription
                  }
                >
                  Vous avez accepté cette demande.
                  Les coordonnées du client sont maintenant disponibles.
                </Text>
              </View>
            </View>

            <View
              style={
                styles.contactCard
              }
            >
              <Text
                style={
                  styles.contactCardTitle
                }
              >
                Coordonnées débloquées
              </Text>

              <PrivateWorkTextCard value={request.privateText} />
              {clientPhone ? (
                <View
                  style={
                    styles.contactRow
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
                      styles.contactValue
                    }
                  >
                    {clientPhone}
                  </Text>
                </View>
              ) : null}

              {clientEmail ? (
                <View
                  style={
                    styles.contactRow
                  }
                >
                  <Mail
                    size={16}
                    color={
                      COLORS.primary
                    }
                  />

                  <Text
                    style={
                      styles.contactValue
                    }
                  >
                    {clientEmail}
                  </Text>
                </View>
              ) : null}

              {!clientPhone &&
              !clientEmail ? (
                <Text
                  style={
                    styles.noContactText
                  }
                >
                  Aucune coordonnée supplémentaire disponible.
                </Text>
              ) : null}

              {clientPhone ? (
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
                      void handleCall()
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
                      void handleWhatsApp()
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
            </View>
            {canCompleteContactRequest(request) && <TouchableOpacity style={styles.dialogPrimaryButton} onPress={() => { setActionError(null); setActionSuccess(null); setShowCompleteDialog(true); }}><Text style={styles.dialogPrimaryButtonText}>Terminer la prestation</Text></TouchableOpacity>}
          </View>
        ) : isPending ? (
          <View
            style={
              styles.pendingCard
            }
          >
            <View
              style={
                styles.lockedHeader
              }
            >
              <LockKeyhole
                size={21}
                color={
                  COLORS.primary
                }
              />

              <View
                style={
                  styles.lockedText
                }
              >
                <Text
                  style={
                    styles.lockedTitle
                  }
                >
                  Coordonnées protégées
                </Text>

                <Text
                  style={
                    styles.lockedDescription
                  }
                >
                  Le téléphone et l’e-mail du client seront visibles uniquement après acceptation.
                </Text>
              </View>
            </View>

            <View style={styles.walletInfo}>
              <Wallet size={20} color={COLORS.primary} />
              <View style={styles.walletInfoText}>
                <Text style={styles.walletInfoTitle}>Solde disponible : {formatPrice(availableBalance)}</Text>
                {eligibility && <Text style={styles.walletInfoDescription}>Solde réservé : {formatPrice(eligibility.reservedBalance)} • Solde requis : {formatPrice(eligibility.requiredBalance)}</Text>}
              </View>
            </View>
            {!canOpenAcceptDialog && <View style={styles.walletWarning}>
              <Text style={styles.walletWarningTitle}>Acceptation indisponible</Text>
              <Text style={styles.walletWarningText}>{eligibilityError || (eligibility?.hasActiveWork ? "Terminez votre prestation en cours." : eligibility && eligibility.missingAmount > 0 ? `Montant manquant : ${formatPrice(eligibility.missingAmount)}` : "Conditions non remplies ou vérification en cours.")}</Text>
              {!!eligibility?.missingAmount && !eligibility.hasActiveWork && <TouchableOpacity style={styles.retryButton} onPress={() => router.push("./portefeuille")}><Text style={styles.retryButtonText}>Mon portefeuille</Text></TouchableOpacity>}
            </View>}

            <View
              style={
                styles.actions
              }
            >
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.rejectButton
                }
                onPress={() => {
                  setActionError(null);
                  setActionSuccess(null);
                  setShowRejectDialog(
                    true,
                  );
                }}
              >
                <XCircle
                  size={17}
                  color={
                    COLORS.danger
                  }
                />

                <Text
                  style={
                    styles.rejectButtonText
                  }
                >
                  Refuser
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={
                  0.85
                }
                style={[
                  styles.acceptButton,

                  !canOpenAcceptDialog &&
                    styles.disabledButton,
                ]}
                disabled={
                  !canOpenAcceptDialog
                }
                onPress={() => {
                  setActionError(null);
                  setActionSuccess(null);
                  setShowAcceptDialog(
                    true,
                  );
                }}
              >
                <Wallet
                  size={17}
                  color={
                    COLORS.white
                  }
                />

                <Text
                  style={
                    styles.acceptButtonText
                  }
                >
                  Accepter
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View
            style={
              styles.closedCard
            }
          >
            <XCircle
              size={22}
              color={
                isRejected
                  ? COLORS.danger
                  : COLORS.muted
              }
            />

            <View
              style={
                styles.closedText
              }
            >
              <Text
                style={
                  styles.closedTitle
                }
              >
                {isRejected
                  ? "Demande refusée"
                  : "Demande annulée"}
              </Text>

              <Text
                style={
                  styles.closedDescription
                }
              >
                Cette demande n’est plus disponible.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      <Modal visible={showCompleteDialog} transparent animationType="fade" onRequestClose={() => { if (!processing) setShowCompleteDialog(false); }}>
        <View style={styles.modalOverlay}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>{actionSuccess ? "Prestation terminée" : "Terminer la prestation ?"}</Text>
            <Text style={styles.dialogText}>{actionSuccess || (request.usesFreeTrial ? "Votre essai gratuit sera consommé." : `La commission de ${formatPrice(request.commissionAmount)} sera débitée.`)}</Text>
            {actionError && <Text style={styles.dialogErrorText}>{actionError}</Text>}
            {!actionSuccess && <TouchableOpacity disabled={processing} style={styles.dialogPrimaryButton} onPress={() => void handleComplete()}><Text style={styles.dialogPrimaryButtonText}>{processing ? "Traitement..." : "Confirmer"}</Text></TouchableOpacity>}
            <TouchableOpacity disabled={processing} style={styles.backSecondaryButton} onPress={() => { setShowCompleteDialog(false); setActionSuccess(null); setActionError(null); }}><Text style={styles.backSecondaryButtonText}>{actionSuccess ? "Fermer" : "Annuler"}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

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
              styles.dialog
            }
          >
            <TouchableOpacity
              activeOpacity={
                0.8
              }
              style={
                styles.dialogClose
              }
              onPress={
                closeAcceptDialog
              }
              disabled={
                processing || changingTrial
              }
            >
              <X
                size={19}
                color={
                  COLORS.dark
                }
              />
            </TouchableOpacity>

            <ScrollView style={{ width: "100%", flexGrow: 0 }} contentContainerStyle={{ alignItems: "center", paddingTop: 24 }} keyboardShouldPersistTaps="handled">
            {actionSuccess ? (
              <>
                <View
                  style={
                    styles.dialogSuccessIcon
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
                    styles.dialogTitle
                  }
                >
                  Demande acceptée
                </Text>

                <Text
                  style={
                    styles.dialogText
                  }
                >
                  {actionSuccess}
                </Text>

                <TouchableOpacity
                  activeOpacity={
                    0.85
                  }
                  style={
                    styles.dialogPrimaryButton
                  }
                  onPress={() => {
                    setShowAcceptDialog(
                      false,
                    );

                    setActionSuccess(
                      null,
                    );

                    setActionError(
                      null,
                    );
                  }}
                >
                  <Text
                    style={
                      styles.dialogPrimaryButtonText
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
                  Accepter cette demande ?
                </Text>

                {eligibility?.freeTrialAvailable && <FreeTrialChoice selected={useFreeTrial} active={showAcceptDialog}
                  disabled={processing || changingTrial || eligibility.hasActiveWork}
                  onPress={async () => {
                    if (!request || changingTrial) return;
                    const next = !useFreeTrial;
                    setChangingTrial(true); setActionError(null);
                    try {
                      const result = await getContactRequestEligibility(request.id, next);
                      setEligibility(result); setUseFreeTrial(next);
                      setAvailableBalance(result.availableBalance);
                    } catch (e) { setActionError(e instanceof Error ? e.message : "Vérification impossible."); }
                    finally { setChangingTrial(false); }
                  }} />}
                <Text
                  style={
                    styles.dialogText
                  }
                >
                  La commission de {formatPrice(eligibility?.commissionAmount)} sera réservée puis débitée uniquement à la finalisation. Total client : {formatPrice(eligibility?.clientTotalAmount)}. Les coordonnées du client seront débloquées.
                </Text>

                <View
                  style={
                    styles.walletPreview
                  }
                >
                  <View>
                    <Text
                      style={
                        styles.walletPreviewLabel
                      }
                    >
                      Solde actuel
                    </Text>

                    <Text
                      style={
                        styles.walletPreviewValue
                      }
                    >
                      {formatPrice(availableBalance)}
                    </Text>
                  </View>

                  <View>
                    <Text
                      style={
                        styles.walletPreviewLabel
                      }
                    >
                      Après
                    </Text>

                    <Text
                      style={
                        styles.walletPreviewValue
                      }
                    >
                      {formatPrice(Math.max(availableBalance - (eligibility?.commissionAmount ?? 0), 0))}
                    </Text>
                  </View>
                </View>

                {actionError && (
                  <View
                    style={
                      styles.dialogError
                    }
                  >
                    <Text
                      style={
                        styles.dialogErrorText
                      }
                    >
                      {actionError}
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
                      processing || changingTrial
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

                      (processing || changingTrial || !canAccept) &&
                        styles.disabledButton,
                    ]}
                    onPress={() =>
                      void handleAccept()
                    }
                    disabled={
                      processing || changingTrial || !canAccept
                    }
                  >
                    {processing ? (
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
                          Accepter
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

      {/* ==================================================== */}
      {/* MODAL REFUS */}
      {/* ==================================================== */}

      <Modal
        visible={
          showRejectDialog
        }
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={
          closeRejectDialog
        }
      >
        <View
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
              closeRejectDialog
            }
          />

          <View
            style={
              styles.dialog
            }
          >
            <TouchableOpacity
              activeOpacity={
                0.8
              }
              style={
                styles.dialogClose
              }
              onPress={
                closeRejectDialog
              }
              disabled={
                processing
              }
            >
              <X
                size={19}
                color={
                  COLORS.dark
                }
              />
            </TouchableOpacity>

            {actionSuccess ? (
              <>
                <View
                  style={
                    styles.dialogRejectIcon
                  }
                >
                  <XCircle
                    size={32}
                    color={
                      COLORS.danger
                    }
                  />
                </View>

                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Demande refusée
                </Text>

                <Text
                  style={
                    styles.dialogText
                  }
                >
                  {actionSuccess}
                </Text>

                <TouchableOpacity
                  activeOpacity={
                    0.85
                  }
                  style={
                    styles.dialogPrimaryButton
                  }
                  onPress={() => {
                    setShowRejectDialog(
                      false,
                    );

                    setActionSuccess(
                      null,
                    );

                    setActionError(
                      null,
                    );
                  }}
                >
                  <Text
                    style={
                      styles.dialogPrimaryButtonText
                    }
                  >
                    Fermer
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View
                  style={
                    styles.dialogRejectIcon
                  }
                >
                  <XCircle
                    size={30}
                    color={
                      COLORS.danger
                    }
                  />
                </View>

                <Text
                  style={
                    styles.dialogTitle
                  }
                >
                  Refuser cette demande ?
                </Text>

                <Text
                  style={
                    styles.dialogText
                  }
                >
                  Aucun montant ne sera débité. La demande sera simplement marquée comme refusée.
                </Text>

                {actionError && (
                  <View
                    style={
                      styles.dialogError
                    }
                  >
                    <Text
                      style={
                        styles.dialogErrorText
                      }
                    >
                      {actionError}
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
                      closeRejectDialog
                    }
                    disabled={
                      processing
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
                      styles.dialogRejectButton,

                      processing &&
                        styles.disabledButton,
                    ]}
                    onPress={() =>
                      void handleReject()
                    }
                    disabled={
                      processing
                    }
                  >
                    {processing ? (
                      <ActivityIndicator
                        size="small"
                        color={
                          COLORS.white
                        }
                      />
                    ) : (
                      <>
                        <XCircle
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
                          Refuser
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles =
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor:
        COLORS.background,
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
      fontSize: 11,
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
      fontSize: 17,
      fontWeight: "900",
    },

    errorText: {
      maxWidth: 300,
      marginTop: 6,
      color: COLORS.muted,
      fontSize: 11,
      lineHeight: 17,
      textAlign: "center",
    },

    retryButton: {
      minWidth: 180,
      minHeight: 44,
      marginTop: 16,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    retryButtonText: {
      color: COLORS.white,
      fontSize: 11,
      fontWeight: "900",
    },

    backSecondaryButton: {
      minWidth: 180,
      minHeight: 42,
      marginTop: 9,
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
      fontSize: 11,
      fontWeight: "900",
    },

    topBar: {
      minHeight: 70,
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
      fontSize: 17,
      fontWeight: "900",
    },

    topBarSubtitle: {
      marginTop: 2,
      color:
        COLORS.primaryDark,
      fontSize: 10,
      fontWeight: "700",
    },

    scrollView: {
      flex: 1,
    },

    content: {
      paddingHorizontal: 16,
      paddingTop: 15,
      paddingBottom: 120,
    },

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
      minHeight: 31,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },

    categoryBadgeText: {
      color:
        COLORS.primaryDark,
      fontSize: 9,
      fontWeight: "900",
    },

    statusBadge: {
      flexShrink: 0,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 999,
    },

    statusText: {
      fontSize: 8,
      fontWeight: "900",
    },

    statusPending: {
      backgroundColor:
        COLORS.warningLight,
    },

    statusPendingText: {
      color:
        COLORS.warning,
    },

    statusAccepted: {
      backgroundColor:
        COLORS.successLight,
    },

    statusAcceptedText: {
      color:
        COLORS.success,
    },

    statusRejected: {
      backgroundColor:
        COLORS.dangerLight,
    },

    statusRejectedText: {
      color:
        COLORS.danger,
    },

    statusCancelled: {
      backgroundColor:
        "#F1F5F9",
    },

    statusCancelledText: {
      color:
        COLORS.muted,
    },

    title: {
      marginTop: 13,
      color: COLORS.dark,
      fontSize: 20,
      lineHeight: 28,
      fontWeight: "900",
    },

    locationRow: {
      marginTop: 9,
      flexDirection: "row",
      alignItems: "center",
    },

    locationText: {
      flex: 1,
      marginLeft: 5,
      color: COLORS.muted,
      fontSize: 11,
      fontWeight: "600",
    },

    heroStats: {
      marginTop: 17,
      paddingVertical: 13,
      borderRadius: 16,
      backgroundColor:
        COLORS.background,
      flexDirection: "row",
      alignItems: "center",
    },

    heroStat: {
      flex: 1,
      alignItems: "center",
    },

    statDivider: {
      width: 1,
      height: 44,
      backgroundColor:
        COLORS.border,
    },

    heroStatLabel: {
      marginTop: 5,
      color:
        COLORS.lightMuted,
      fontSize: 8,
      fontWeight: "700",
    },

    heroStatValue: {
      marginTop: 3,
      color:
        COLORS.primaryDark,
      fontSize: 10,
      fontWeight: "900",
      textAlign: "center",
    },

    sectionTitle: {
      marginTop: 23,
      marginBottom: 10,
      color: COLORS.dark,
      fontSize: 15,
      fontWeight: "900",
    },

    clientCard: {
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
      fontSize: 13,
      fontWeight: "900",
    },

    clientSubtitle: {
      marginTop: 3,
      color: COLORS.muted,
      fontSize: 9,
      fontWeight: "700",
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
      fontSize: 11,
      lineHeight: 19,
      fontWeight: "500",
    },

    pendingCard: {
      padding: 15,
      borderRadius: 20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    lockedHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    lockedText: {
      flex: 1,
      marginLeft: 9,
    },

    lockedTitle: {
      color: COLORS.dark,
      fontSize: 12,
      fontWeight: "900",
    },

    lockedDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 9,
      lineHeight: 15,
      fontWeight: "600",
    },

    walletInfo: {
      marginTop: 14,
      padding: 12,
      borderRadius: 14,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    walletInfoText: {
      flex: 1,
      marginLeft: 8,
    },

    walletInfoTitle: {
      color:
        COLORS.primaryDark,
      fontSize: 10,
      fontWeight: "900",
    },

    walletInfoDescription: {
      marginTop: 3,
      color: COLORS.muted,
      fontSize: 9,
      fontWeight: "600",
    },

    walletWarning: {
      marginTop: 12,
      padding: 11,
      borderRadius: 13,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor:
        "#FECACA",
    },

    walletWarningTitle: {
      color:
        COLORS.dangerDark,
      fontSize: 9,
      fontWeight: "900",
    },

    walletWarningText: {
      marginTop: 3,
      color:
        COLORS.danger,
      fontSize: 8,
      lineHeight: 14,
      fontWeight: "600",
    },

    actions: {
      marginTop: 14,
      flexDirection: "row",
      gap: 8,
    },

    rejectButton: {
      flex: 1,
      minHeight: 45,
      borderRadius: 14,
      backgroundColor:
        COLORS.dangerLight,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    rejectButtonText: {
      color:
        COLORS.danger,
      fontSize: 10,
      fontWeight: "900",
    },

    acceptButton: {
      flex: 1.4,
      minHeight: 45,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    acceptButtonText: {
      color: COLORS.white,
      fontSize: 10,
      fontWeight: "900",
    },

    disabledButton: {
      opacity: 0.45,
    },

    acceptedCard: {
      padding: 15,
      borderRadius: 20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    acceptedHeader: {
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    acceptedText: {
      flex: 1,
      marginLeft: 9,
    },

    acceptedTitle: {
      color:
        COLORS.successDark,
      fontSize: 12,
      fontWeight: "900",
    },

    acceptedDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 9,
      lineHeight: 15,
      fontWeight: "600",
    },

    contactCard: {
      marginTop: 14,
      padding: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.successLight,
      borderWidth: 1,
      borderColor:
        "#BBF7D0",
    },

    contactCardTitle: {
      color:
        COLORS.successDark,
      fontSize: 10,
      fontWeight: "900",
    },

    contactRow: {
      marginTop: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },

    contactValue: {
      flex: 1,
      color: COLORS.dark,
      fontSize: 10,
      fontWeight: "800",
    },

    noContactText: {
      marginTop: 8,
      color: COLORS.muted,
      fontSize: 9,
      lineHeight: 14,
    },

    contactActions: {
      marginTop: 12,
      flexDirection: "row",
      gap: 8,
    },

    callButton: {
      flex: 1,
      minHeight: 43,
      borderRadius: 13,
      backgroundColor:
        COLORS.white,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    callButtonText: {
      color:
        COLORS.primaryDark,
      fontSize: 10,
      fontWeight: "900",
    },

    whatsappButton: {
      flex: 1,
      minHeight: 43,
      borderRadius: 13,
      backgroundColor:
        "#DCFCE7",
      alignItems: "center",
      justifyContent: "center",
    },

    whatsappButtonText: {
      color:
        "#166534",
      fontSize: 10,
      fontWeight: "900",
    },

    closedCard: {
      padding: 14,
      borderRadius: 18,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection: "row",
      alignItems:
        "flex-start",
    },

    closedText: {
      flex: 1,
      marginLeft: 9,
    },

    closedTitle: {
      color: COLORS.dark,
      fontSize: 11,
      fontWeight: "900",
    },

    closedDescription: {
      marginTop: 4,
      color: COLORS.muted,
      fontSize: 9,
      lineHeight: 14,
    },

    modalOverlay: {
      flex: 1,
      paddingHorizontal: 22,
      backgroundColor:
        "rgba(15,23,42,0.58)",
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

    dialog: {
      position: "relative",
      width: "100%",
      maxWidth: 410,
      maxHeight: "92%",
      padding: 22,
      borderRadius: 25,
      backgroundColor:
        COLORS.white,
      alignItems: "center",
    },

    dialogClose: {
      position: "absolute",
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

    dialogRejectIcon: {
      width: 64,
      height: 64,
      borderRadius: 21,
      backgroundColor:
        COLORS.dangerLight,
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
      marginTop: 7,
      color: COLORS.muted,
      fontSize: 10,
      lineHeight: 17,
      textAlign: "center",
      fontWeight: "600",
    },

    walletPreview: {
      width: "100%",
      marginTop: 16,
      padding: 13,
      borderRadius: 15,
      backgroundColor:
        COLORS.background,
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
    },

    walletPreviewLabel: {
      color: COLORS.muted,
      fontSize: 8,
      fontWeight: "700",
    },

    walletPreviewValue: {
      marginTop: 3,
      color:
        COLORS.primaryDark,
      fontSize: 13,
      fontWeight: "900",
    },

    dialogError: {
      width: "100%",
      marginTop: 12,
      padding: 10,
      borderRadius: 13,
      backgroundColor:
        COLORS.dangerLight,
    },

    dialogErrorText: {
      color:
        COLORS.danger,
      fontSize: 9,
      lineHeight: 14,
      fontWeight: "700",
      textAlign: "center",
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
      fontSize: 10,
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

    dialogRejectButton: {
      flex: 1.5,
      minHeight: 47,
      borderRadius: 14,
      backgroundColor:
        COLORS.danger,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },

    dialogAcceptButtonText: {
      color: COLORS.white,
      fontSize: 10,
      fontWeight: "900",
    },

    dialogPrimaryButton: {
      width: "100%",
      minHeight: 47,
      marginTop: 18,
      borderRadius: 14,
      backgroundColor:
        COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    dialogPrimaryButtonText: {
      color: COLORS.white,
      fontSize: 10,
      fontWeight: "900",
    },
  });