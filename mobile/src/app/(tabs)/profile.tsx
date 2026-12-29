// mobile/src/app/(tabs)/profile.tsx

import { router, useFocusEffect } from "expo-router";
import {
  BadgeCheck,
  BriefcaseBusiness,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserRound,
  WalletCards,
  X,
} from "lucide-react-native";

import {
  useCallback,
  useState,
} from "react";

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

import { getMyWallet, formatWalletAmount, type ProviderWallet } from "../../services/wallet.service";

import { useAuth } from "../../context/AuthContext";

import {
  ProviderProfile,
} from "../../services/provider.service";
import { getMyProviderProfileOrNull, isProviderProfileComplete } from "../../services/provider-profile-completion";

import {
  changeMyPassword,
  updateMyAccount,
} from "../../services/users.service";

/*
 * ============================================================
 * COULEURS
 * ============================================================
 */

const COLORS = {
  background: "#F8FAFC",
  white: "#FFFFFF",

  dark: "#0F172A",
  text: "#334155",

  muted: "#64748B",
  lightMuted: "#94A3B8",

  border: "#E2E8F0",

  primary: "#2563EB",
  primaryDark: "#0A4DA3",
  primaryLight: "#EFF6FF",

  success: "#22C55E",
  successDark: "#15803D",
  successLight: "#ECFDF5",

  warning: "#F59E0B",
  warningDark: "#B45309",
  warningLight: "#FFFBEB",

  danger: "#EF4444",
  dangerDark: "#991B1B",
  dangerLight: "#FEF2F2",
};

type EditAccountForm = {
  fullName: string;
  phone: string;
};

/*
 * ============================================================
 * UTILITAIRES
 * ============================================================
 */

function getInitials(
  fullName?: string,
): string {
  const words = fullName
    ?.trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (!words?.length) {
    return "A";
  }

  return words
    .map((word) =>
      word
        .charAt(0)
        .toUpperCase(),
    )
    .join("");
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
    return "Non renseigné";
  }

  return `${Number(
    value,
  ).toLocaleString(
    "fr-FR",
  )} F CFA`;
}

function formatExperience(
  value?: number | null,
): string {
  if (
    !value ||
    value <= 0
  ) {
    return "Non renseignée";
  }

  return `${value} an${
    value > 1
      ? "s"
      : ""
  }`;
}

function formatRating(
  value?: number | null,
): string {
  const rating =
    Number(
      value ?? 0,
    );

  if (
    Number.isNaN(
      rating,
    ) ||
    rating <= 0
  ) {
    return "Nouveau";
  }

  return `${rating.toFixed(
    1,
  )}/5`;
}

function formatVerificationDate(
  value?: string | null,
): string {
  if (!value) {
    return "";
  }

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
    },
  ).format(date);
}

/*
 * ============================================================
 * PAGE
 * ============================================================
 */

export default function ProfileScreen() {
  const {
    user,
    isLoggedIn,
    logoutUser,
    refreshUser,
  } = useAuth();

  const [
    providerProfile,
    setProviderProfile,
  ] =
    useState<ProviderProfile | null>(
      null,
    );

  const [wallet, setWallet] = useState<ProviderWallet | null>(null);
  const [walletError, setWalletError] = useState(false);

  const loadWallet = useCallback(async (signal?: AbortSignal) => {
    setWallet(null);
    setWalletError(false);
    if (!isLoggedIn || user?.role !== "PROVIDER") return;
    try {
      const data = await getMyWallet(signal);
      if (!signal?.aborted) setWallet(data);
    } catch {
      if (!signal?.aborted) setWalletError(true);
    }
  }, [isLoggedIn, user?.role, user?.id]);

  const [
    loadingProvider,
    setLoadingProvider,
  ] = useState(false);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    providerError,
    setProviderError,
  ] =
    useState<string | null>(
      null,
    );

  /*
   * MODIFICATION COMPTE
   */

  const [
    showEditModal,
    setShowEditModal,
  ] = useState(false);

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    form,
    setForm,
  ] =
    useState<EditAccountForm>({
      fullName: "",
      phone: "",
    });

  /*
   * MOT DE PASSE
   */

  const [
    showPasswordModal,
    setShowPasswordModal,
  ] = useState(false);

  const [
    changingPassword,
    setChangingPassword,
  ] = useState(false);

  const [
    currentPassword,
    setCurrentPassword,
  ] = useState("");

  const [
    newPassword,
    setNewPassword,
  ] = useState("");

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  const [
    showCurrentPassword,
    setShowCurrentPassword,
  ] = useState(false);

  const [
    showNewPassword,
    setShowNewPassword,
  ] = useState(false);

  const [
    showConfirmPassword,
    setShowConfirmPassword,
  ] = useState(false);

  /*
   * DÉCONNEXION
   */

  const [
    showLogoutModal,
    setShowLogoutModal,
  ] = useState(false);

  const [
    logoutLoading,
    setLogoutLoading,
  ] = useState(false);

  const [
    logoutError,
    setLogoutError,
  ] =
    useState<string | null>(
      null,
    );

  const isProvider =
    user?.role ===
    "PROVIDER";

  /*
   * ============================================================
   * CHARGER PROFIL PRESTATAIRE
   * ============================================================
   */

  const loadProviderProfile =
    useCallback(
      async () => {
        if (
          !isLoggedIn ||
          !isProvider
        ) {
          setProviderProfile(
            null,
          );

          setProviderError(
            null,
          );

          return;
        }

        try {
          setLoadingProvider(
            true,
          );

          setProviderError(
            null,
          );

          const data =
            await getMyProviderProfileOrNull();

          setProviderProfile(
            data,
          );
        } catch (
          error
        ) {
          setProviderProfile(
            null,
          );

          setProviderError(
            error instanceof
              Error
              ? error.message
              : "Impossible de récupérer le profil professionnel.",
          );
        } finally {
          setLoadingProvider(
            false,
          );
        }
      },
      [
        isLoggedIn,
        isProvider,
        user?.id,
      ],
    );

  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    void loadProviderProfile();
    void loadWallet(controller.signal);
    return () => controller.abort();
  }, [loadProviderProfile, loadWallet]));

  /*
   * ============================================================
   * ACTUALISATION
   * ============================================================
   */

  const handleRefresh =
    async () => {
      try {
        setRefreshing(
          true,
        );

        await refreshUser?.();

        if (
          isProvider
        ) {
          await Promise.all([loadProviderProfile(), loadWallet()]);
        }
      } finally {
        setRefreshing(
          false,
        );
      }
    };

  /*
   * ============================================================
   * MODIFIER COMPTE
   * ============================================================
   */

  const openEditModal =
    () => {
      if (!user) {
        return;
      }

      setForm({
        fullName:
          user.fullName ||
          "",

        phone:
          user.phone ||
          "",
      });

      setShowEditModal(
        true,
      );
    };

  const closeEditModal =
    () => {
      if (saving) {
        return;
      }

      setShowEditModal(
        false,
      );
    };

  const handleSaveAccount =
    async () => {
      const fullName =
        form.fullName.trim();

      const phone =
        form.phone.trim();

      if (!fullName) {
        Alert.alert(
          "Nom obligatoire",
          "Veuillez renseigner votre nom complet.",
        );

        return;
      }

      if (
        fullName.length <
        3
      ) {
        Alert.alert(
          "Nom invalide",
          "Le nom doit contenir au moins 3 caractères.",
        );

        return;
      }

      if (!phone) {
        Alert.alert(
          "Téléphone obligatoire",
          "Veuillez renseigner votre numéro de téléphone.",
        );

        return;
      }

      try {
        setSaving(
          true,
        );

        await updateMyAccount({
          fullName,
          phone,
        });

        await refreshUser?.();

        setShowEditModal(
          false,
        );

        Alert.alert(
          "Profil modifié",
          "Vos informations ont été mises à jour avec succès.",
        );
      } catch (
        error
      ) {
        Alert.alert(
          "Modification impossible",

          error instanceof
            Error
            ? error.message
            : "Une erreur est survenue.",
        );
      } finally {
        setSaving(
          false,
        );
      }
    };

  /*
   * ============================================================
   * MOT DE PASSE
   * ============================================================
   */

  const openPasswordModal =
    () => {
      setCurrentPassword(
        "",
      );

      setNewPassword(
        "",
      );

      setConfirmPassword(
        "",
      );

      setShowCurrentPassword(
        false,
      );

      setShowNewPassword(
        false,
      );

      setShowConfirmPassword(
        false,
      );

      setShowPasswordModal(
        true,
      );
    };

  const closePasswordModal =
    () => {
      if (
        changingPassword
      ) {
        return;
      }

      setShowPasswordModal(
        false,
      );
    };

  const handleChangePassword =
    async () => {
      const current =
        currentPassword.trim();

      const next =
        newPassword.trim();

      const confirmation =
        confirmPassword.trim();

      if (
        !current ||
        !next ||
        !confirmation
      ) {
        Alert.alert(
          "Champs obligatoires",
          "Veuillez remplir tous les champs.",
        );

        return;
      }

      if (
        next.length <
        8
      ) {
        Alert.alert(
          "Mot de passe trop court",
          "Le nouveau mot de passe doit contenir au moins 8 caractères.",
        );

        return;
      }

      if (
        next !==
        confirmation
      ) {
        Alert.alert(
          "Confirmation incorrecte",
          "Les nouveaux mots de passe ne correspondent pas.",
        );

        return;
      }

      if (
        current ===
        next
      ) {
        Alert.alert(
          "Mot de passe invalide",
          "Le nouveau mot de passe doit être différent de l’ancien.",
        );

        return;
      }

      try {
        setChangingPassword(
          true,
        );

        const response =
          await changeMyPassword({
            currentPassword:
              current,

            newPassword:
              next,
          });

        setShowPasswordModal(
          false,
        );

        setCurrentPassword(
          "",
        );

        setNewPassword(
          "",
        );

        setConfirmPassword(
          "",
        );

        Alert.alert(
          "Mot de passe modifié",

          response.message ||
            "Votre mot de passe a été modifié avec succès.",
        );
      } catch (
        error
      ) {
        Alert.alert(
          "Modification impossible",

          error instanceof
            Error
            ? error.message
            : "Une erreur est survenue.",
        );
      } finally {
        setChangingPassword(
          false,
        );
      }
    };

  /*
   * ============================================================
   * DÉCONNEXION
   * ============================================================
   */

  const performLogout =
    async () => {
      try {
        setLogoutLoading(
          true,
        );

        setLogoutError(
          null,
        );

        await logoutUser();

        setShowLogoutModal(
          false,
        );

        router.dismissAll();

        router.replace(
          "/login",
        );
      } catch (
        error
      ) {
        console.error(
          "Erreur de déconnexion :",
          error,
        );

        setLogoutError(
          error instanceof
            Error
            ? error.message
            : "Impossible de vous déconnecter.",
        );
      } finally {
        setLogoutLoading(
          false,
        );
      }
    };

  const handleLogout =
    () => {
      setLogoutError(
        null,
      );

      setShowLogoutModal(
        true,
      );
    };

  const closeLogoutModal =
    () => {
      if (
        logoutLoading
      ) {
        return;
      }

      setShowLogoutModal(
        false,
      );

      setLogoutError(
        null,
      );
    };

  /*
   * ============================================================
   * INVITÉ
   * ============================================================
   */

  if (
    !isLoggedIn ||
    !user
  ) {
    return (
      <View
        style={
          styles.guestPage
        }
      >
        <View
          style={
            styles.guestIcon
          }
        >
          <UserRound
            size={34}
            color={
              COLORS.primary
            }
          />
        </View>

        <Text
          style={
            styles.guestTitle
          }
        >
          Vous n’êtes pas connecté
        </Text>

        <Text
          style={
            styles.guestText
          }
        >
          Connectez-vous pour consulter et gérer votre profil
          DAYKARA.
        </Text>

        <TouchableOpacity
          activeOpacity={
            0.85
          }
          style={
            styles.guestPrimaryButton
          }
          onPress={() =>
            router.push(
              "/login",
            )
          }
        >
          <Text
            style={
              styles.guestPrimaryButtonText
            }
          >
            Se connecter
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={
            0.8
          }
          style={
            styles.guestSecondaryButton
          }
          onPress={() =>
            router.push(
              "/register",
            )
          }
        >
          <Text
            style={
              styles.guestSecondaryButtonText
            }
          >
            Créer un compte
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  /*
   * ============================================================
   * VALEURS CALCULÉES
   * ============================================================
   */

  const roleLabel =
    user.role ===
    "PROVIDER"
      ? "Prestataire"
      : user.role ===
          "ADMIN"
        ? "Administrateur"
        : "Client";

  const hasInsufficientBalance = isProvider && wallet?.isApproved === true &&
    wallet.availableBalance < Math.max(1, wallet.minimumWalletBalance);

  /*
   * ============================================================
   * PAGE
   * ============================================================
   */

  return (
    <View
      style={
        styles.page
      }
    >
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
              void handleRefresh()
            }
            tintColor={
              COLORS.primary
            }
          />
        }
      >
        {isProvider && wallet?.freeTrial?.enabled && !wallet.freeTrial.used && (
          <TouchableOpacity
            accessibilityRole="button"
            disabled={!wallet.canAcceptFreeTrialMission}
            onPress={() => router.push("/(tabs)/mission")}
            style={{ backgroundColor: "#FEF2F2", borderColor: "#FCA5A5", borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 12 }}
          >
            <Text style={{ color: "#B91C1C", fontSize: 17, fontWeight: "900" }}>Votre essai gratuit</Text>
            <Text style={{ color: "#991B1B", marginTop: 5, lineHeight: 20 }}>
              {!wallet.isApproved ? "Disponible après validation de votre profil." :
                wallet.hasActiveWork || wallet.freeTrial.temporarilyUnavailable ? "Disponible après votre prestation en cours." :
                wallet.freeTrial.available ? "Vous avez encore un essai gratuit !" : "Essai gratuit non consommé."}
            </Text>
            <Text style={{ color: "#991B1B", marginTop: 4 }}>
              Commission offerte jusqu’à {formatWalletAmount(wallet.freeTrial.maximumCommission)}.
            </Text>
            {wallet.canAcceptFreeTrialMission && <Text style={{ color: "#B91C1C", marginTop: 8, fontWeight: "800" }}>Voir les missions disponibles →</Text>}
          </TouchableOpacity>
        )}
        {hasInsufficientBalance && wallet && (
          <View style={styles.walletWarning}>
            <View style={styles.walletWarningTop}>
              <View style={styles.walletWarningIcon}>
                <ShieldAlert size={20} color={COLORS.danger} />
              </View>
              <View style={styles.walletWarningContent}>
                <Text style={styles.walletWarningTitle}>Votre profil n’est plus visible</Text>
                <Text style={styles.walletWarningText}>
                  Solde disponible insuffisant. Minimum requis : {formatWalletAmount(Math.max(1, wallet.minimumWalletBalance))}.
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.walletWarningButton} onPress={() => router.push("../portefeuille")}>
              <WalletCards size={17} color={COLORS.white} />
              <Text style={styles.walletWarningButtonText}>Ouvrir mon portefeuille</Text>
              <ChevronRight size={17} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}
        {isProvider && providerProfile && (
          <TouchableOpacity activeOpacity={0.85} style={[styles.walletBalanceCard, hasInsufficientBalance && styles.walletBalanceCardEmpty]} onPress={() => router.push("../portefeuille")}>
            <View style={[styles.walletBalanceIcon, hasInsufficientBalance && styles.walletBalanceIconEmpty]}>
              <WalletCards size={22} color={hasInsufficientBalance ? COLORS.danger : COLORS.primary} />
            </View>
            <View style={styles.walletBalanceContent}>
              <Text style={styles.walletBalanceLabel}>Mon portefeuille DAYKARA</Text>
              <Text style={[styles.walletBalanceValue, hasInsufficientBalance && styles.walletBalanceValueEmpty]}>
                {wallet ? formatWalletAmount(wallet.availableBalance) : walletError ? "Indisponible" : "Chargement…"}
              </Text>
              <Text style={styles.walletBalanceHint}>
                {wallet ? `Solde disponible • Réservé : ${formatWalletAmount(wallet.reservedBalance)}` : walletError ? "Impossible de récupérer le solde." : "Récupération du solde"}
              </Text>
            </View>
            <View style={styles.walletBalanceAction}>
              <Text style={styles.walletBalanceActionText}>Voir</Text>
              <ChevronRight size={17} color={COLORS.primary} />
            </View>
          </TouchableOpacity>
        )}

        {/* ==================================================== */}
        {/* PROFIL PRINCIPAL */}
        {/* ==================================================== */}

        <View
          style={
            styles.profileHero
          }
        >
          <View
            style={
              styles.heroTop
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
                  user.fullName,
                )}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={
                0.8
              }
              style={
                styles.editIconButton
              }
              onPress={
                openEditModal
              }
            >
              <Edit3
                size={18}
                color={
                  COLORS.primary
                }
              />
            </TouchableOpacity>
          </View>

          <Text
            style={
              styles.profileName
            }
          >
            {
              user.fullName
            }
          </Text>

          <Text
            style={
              styles.profileEmail
            }
          >
            {user.email}
          </Text>

          <View
            style={
              styles.profileBadges
            }
          >
            <View
              style={
                styles.roleBadge
              }
            >
              <CircleUserRound
                size={13}
                color={
                  COLORS.primaryDark
                }
              />

              <Text
                style={
                  styles.roleBadgeText
                }
              >
                {roleLabel}
              </Text>
            </View>

            <View
              style={[
                styles.verificationBadge,

                !user.isEmailVerified &&
                  styles.unverifiedBadge,
              ]}
            >
              {user.isEmailVerified ? (
                <BadgeCheck
                  size={13}
                  color={
                    COLORS.successDark
                  }
                />
              ) : (
                <ShieldCheck
                  size={13}
                  color={
                    COLORS.warning
                  }
                />
              )}

              <Text
                style={[
                  styles.verificationBadgeText,

                  !user.isEmailVerified &&
                    styles.unverifiedBadgeText,
                ]}
              >
                {user.isEmailVerified
                  ? "Compte vérifié"
                  : "Non vérifié"}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={
              0.85
            }
            style={
              styles.editProfileButton
            }
            onPress={
              openEditModal
            }
          >
            <Edit3
              size={17}
              color={
                COLORS.white
              }
            />

            <Text
              style={
                styles.editProfileButtonText
              }
            >
              Modifier mes informations
            </Text>
          </TouchableOpacity>
        </View>

        {/* ==================================================== */}
        {/* INFORMATIONS PERSONNELLES */}
        {/* ==================================================== */}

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
            Informations personnelles
          </Text>
        </View>

        <View
          style={
            styles.informationCard
          }
        >
          <InformationRow
            icon={
              <UserRound
                size={19}
                color={
                  COLORS.primary
                }
              />
            }
            label="Nom complet"
            value={
              user.fullName
            }
          />

          <InformationRow
            icon={
              <Mail
                size={19}
                color={
                  COLORS.primary
                }
              />
            }
            label="Adresse email"
            value={
              user.email
            }
          />

          <InformationRow
            icon={
              <Phone
                size={19}
                color={
                  COLORS.primary
                }
              />
            }
            label="Téléphone"
            value={
              user.phone ||
              "Non renseigné"
            }
          />

          <InformationRow
            icon={
              <CircleUserRound
                size={19}
                color={
                  COLORS.primary
                }
              />
            }
            label="Type de compte"
            value={
              roleLabel
            }
            isLast
          />
        </View>

        {/* ==================================================== */}
        {/* SÉCURITÉ */}
        {/* ==================================================== */}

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
            Sécurité
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={
            0.85
          }
          style={
            styles.securityCard
          }
          onPress={
            openPasswordModal
          }
        >
          <View
            style={
              styles.securityIcon
            }
          >
            <KeyRound
              size={20}
              color={
                COLORS.primary
              }
            />
          </View>

          <View
            style={
              styles.securityContent
            }
          >
            <Text
              style={
                styles.securityTitle
              }
            >
              Modifier mon mot de passe
            </Text>

            <Text
              style={
                styles.securityText
              }
            >
              Changez votre mot de passe pour mieux protéger votre
              compte.
            </Text>
          </View>

          <ChevronRight
            size={19}
            color="#CBD5E1"
          />
        </TouchableOpacity>

        {/* ==================================================== */}
        {/* PROFIL PROFESSIONNEL */}
        {/* ==================================================== */}

        {isProvider && (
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
                Profil professionnel
              </Text>

              {providerProfile && (
                <TouchableOpacity
                  activeOpacity={
                    0.8
                  }
                  onPress={() =>
                    router.push(
                      "/create-provider-profile",
                    )
                  }
                >
                  <Text
                    style={
                      styles.sectionAction
                    }
                  >
                    Modifier
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {loadingProvider ? (
              <View
                style={
                  styles.loadingCard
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
                  Chargement du profil professionnel...
                </Text>
              </View>
            ) : providerProfile ? (
              <>
                <ProviderVerificationCard
                  profile={
                    providerProfile
                  }
                />

                <View
                  style={
                    styles.providerCard
                  }
                >
                  <View
                    style={
                      styles.providerHeader
                    }
                  >
                    <View
                      style={
                        styles.providerIcon
                      }
                    >
                      <BriefcaseBusiness
                        size={22}
                        color={
                          COLORS.primary
                        }
                      />
                    </View>

                    <View
                      style={
                        styles.providerHeaderText
                      }
                    >
                      <View
                        style={
                          styles.providerTitleRow
                        }
                      >
                        <Text
                          style={
                            styles.jobTitle
                          }
                          numberOfLines={
                            2
                          }
                        >
                          {
                            providerProfile.jobTitle
                          }
                        </Text>

                        {providerProfile.verificationStatus ===
                          "APPROVED" &&
                          providerProfile.isVerified && (
                            <BadgeCheck
                              size={18}
                              color={
                                COLORS.success
                              }
                            />
                          )}
                      </View>

                      <Text
                        style={
                          styles.providerCategory
                        }
                        numberOfLines={
                          1
                        }
                      >
                        {
                          providerProfile.category
                        }
                      </Text>

                      <View
                        style={
                          styles.providerLocation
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
                            styles.providerLocationText
                          }
                          numberOfLines={
                            1
                          }
                        >
                          {
                            providerProfile.city
                          }

                          {providerProfile.district
                            ? `, ${providerProfile.district}`
                            : ""}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* =========================================== */}
                  {/* STATISTIQUES */}
                  {/* =========================================== */}

                  <View
                    style={
                      styles.providerStats
                    }
                  >
                    <ProviderStat
                      icon={
                        <BriefcaseBusiness
                          size={17}
                          color={
                            COLORS.primary
                          }
                        />
                      }
                      value={formatExperience(
                        providerProfile.experience,
                      )}
                      label="Expérience"
                    />

                    <View
                      style={
                        styles.statDivider
                      }
                    />

                    <ProviderStat
                      icon={
                        <WalletCards
                          size={17}
                          color={
                            COLORS.primary
                          }
                        />
                      }
                      value={formatPrice(
                        providerProfile.priceFrom,
                      )}
                      label="Tarif"
                    />

                    <View
                      style={
                        styles.statDivider
                      }
                    />

                    <ProviderStat
                      icon={
                        <Star
                          size={17}
                          color={
                            COLORS.warning
                          }
                        />
                      }
                      value={formatRating(
                        providerProfile.rating,
                      )}
                      label="Note"
                    />

                    <View
                      style={
                        styles.statDivider
                      }
                    />

                    <ProviderStat
                      icon={<BriefcaseBusiness size={17} color={COLORS.primary} />}
                      value={String(providerProfile.missionsDone ?? 0)}
                      label="Terminées"
                    />
                  </View>

                  {/* DESCRIPTION */}

                  {providerProfile.description?.trim() ? (
                    <Text
                      style={
                        styles.providerDescription
                      }
                    >
                      {
                        providerProfile.description
                      }
                    </Text>
                  ) : (
                    <Text
                      style={
                        styles.emptyDescription
                      }
                    >
                      Ajoutez une présentation pour mieux informer
                      vos futurs clients.
                    </Text>
                  )}

                  <TouchableOpacity
                    activeOpacity={
                      0.85
                    }
                    style={
                      styles.providerEditButton
                    }
                    onPress={() =>
                      router.push(
                        "/create-provider-profile",
                      )
                    }
                  >
                    <Edit3
                      size={17}
                      color={
                        COLORS.primary
                      }
                    />

                    <Text
                      style={
                        styles.providerEditButtonText
                      }
                    >
                      {isProviderProfileComplete(providerProfile) ? "Modifier mon profil professionnel" : "Compléter mon profil"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View
                style={
                  styles.noProviderCard
                }
              >
                <View
                  style={
                    styles.noProviderIcon
                  }
                >
                  <BriefcaseBusiness
                    size={28}
                    color={
                      COLORS.primary
                    }
                  />
                </View>

                <Text
                  style={
                    styles.noProviderTitle
                  }
                >
                  {providerError ? "Profil professionnel indisponible" : "Profil professionnel incomplet"}
                </Text>

                <Text
                  style={
                    styles.noProviderText
                  }
                >
                  {providerError ? "Le profil n’a pas pu être chargé. Réessayez." : "Complétez votre profil professionnel. Après envoi, il sera examiné par l’administration DAYKARA avant d’être visible publiquement."}
                </Text>

                {providerError && (
                  <Text
                    style={
                      styles.providerError
                    }
                  >
                    {
                      providerError
                    }
                  </Text>
                )}

                <TouchableOpacity
                  activeOpacity={
                    0.85
                  }
                  style={
                    styles.createProviderButton
                  }
                  onPress={() =>
                    router.push(
                      "/create-provider-profile",
                    )
                  }
                >
                  <Text
                    style={
                      styles.createProviderButtonText
                    }
                  >
                    Compléter mon profil
                  </Text>

                  <ChevronRight
                    size={18}
                    color={
                      COLORS.white
                    }
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={
                    0.8
                  }
                  style={
                    styles.retryProviderButton
                  }
                  onPress={() =>
                    void loadProviderProfile()
                  }
                >
                  <RefreshCw
                    size={15}
                    color={
                      COLORS.primary
                    }
                  />

                  <Text
                    style={
                      styles.retryProviderButtonText
                    }
                  >
                    Réessayer
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {/* ==================================================== */}
        {/* DÉCONNEXION */}
        {/* ==================================================== */}

        <TouchableOpacity
          style={
            styles.logoutButton
          }
          onPress={
            handleLogout
          }
          activeOpacity={
            0.8
          }
        >
          <Text
            style={
              styles.logoutText
            }
          >
            Se déconnecter
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ====================================================== */}
      {/* MODAL MODIFIER COMPTE */}
      {/* ====================================================== */}

      <Modal
        visible={
          showEditModal
        }
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={
          closeEditModal
        }
      >
        <KeyboardAvoidingView
          style={
            styles.modalOverlay
          }
          behavior={
            Platform.OS ===
            "ios"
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
              closeEditModal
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
                  Modifier mon profil
                </Text>

                <Text
                  style={
                    styles.modalSubtitle
                  }
                >
                  Mettez à jour vos informations personnelles.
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
                  closeEditModal
                }
                disabled={
                  saving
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
              contentContainerStyle={
                styles.formContent
              }
              showsVerticalScrollIndicator={
                false
              }
              keyboardShouldPersistTaps="handled"
            >
              <Text
                style={
                  styles.formLabel
                }
              >
                Nom complet
              </Text>

              <View
                style={
                  styles.inputBox
                }
              >
                <UserRound
                  size={18}
                  color={
                    COLORS.muted
                  }
                />

                <TextInput
                  value={
                    form.fullName
                  }
                  onChangeText={(
                    value,
                  ) =>
                    setForm(
                      (
                        current,
                      ) => ({
                        ...current,

                        fullName:
                          value,
                      }),
                    )
                  }
                  style={
                    styles.input
                  }
                  placeholder="Votre nom complet"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  editable={
                    !saving
                  }
                />
              </View>

              <Text
                style={
                  styles.formLabel
                }
              >
                Téléphone
              </Text>

              <View
                style={
                  styles.inputBox
                }
              >
                <Phone
                  size={18}
                  color={
                    COLORS.muted
                  }
                />

                <TextInput
                  value={
                    form.phone
                  }
                  onChangeText={(
                    value,
                  ) =>
                    setForm(
                      (
                        current,
                      ) => ({
                        ...current,

                        phone:
                          value,
                      }),
                    )
                  }
                  style={
                    styles.input
                  }
                  placeholder="Votre téléphone"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  keyboardType="phone-pad"
                  editable={
                    !saving
                  }
                />
              </View>

              <Text
                style={
                  styles.formLabel
                }
              >
                Adresse email
              </Text>

              <View
                style={[
                  styles.inputBox,
                  styles.disabledInputBox,
                ]}
              >
                <Mail
                  size={18}
                  color={
                    COLORS.lightMuted
                  }
                />

                <TextInput
                  value={
                    user.email
                  }
                  style={[
                    styles.input,
                    styles.disabledInput,
                  ]}
                  editable={
                    false
                  }
                />
              </View>

              <Text
                style={
                  styles.emailNotice
                }
              >
                L’adresse email ne peut pas être modifiée depuis
                cette page.
              </Text>
            </ScrollView>

            <View
              style={
                styles.modalFooter
              }
            >
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.cancelButton
                }
                onPress={
                  closeEditModal
                }
                disabled={
                  saving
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
                activeOpacity={
                  0.85
                }
                style={[
                  styles.saveButton,

                  saving &&
                    styles.disabledButton,
                ]}
                onPress={
                  handleSaveAccount
                }
                disabled={
                  saving
                }
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      COLORS.white
                    }
                  />
                ) : (
                  <Text
                    style={
                      styles.saveButtonText
                    }
                  >
                    Enregistrer
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ====================================================== */}
      {/* MODAL MOT DE PASSE */}
      {/* ====================================================== */}

      <Modal
        visible={
          showPasswordModal
        }
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={
          closePasswordModal
        }
      >
        <KeyboardAvoidingView
          style={
            styles.modalOverlay
          }
          behavior={
            Platform.OS ===
            "ios"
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
              closePasswordModal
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
                  Modifier mon mot de passe
                </Text>

                <Text
                  style={
                    styles.modalSubtitle
                  }
                >
                  Saisissez votre mot de passe actuel puis
                  choisissez un nouveau mot de passe.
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
                  closePasswordModal
                }
                disabled={
                  changingPassword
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
              contentContainerStyle={
                styles.formContent
              }
              showsVerticalScrollIndicator={
                false
              }
              keyboardShouldPersistTaps="handled"
            >
              <Text
                style={
                  styles.formLabel
                }
              >
                Mot de passe actuel
              </Text>

              <View
                style={
                  styles.inputBox
                }
              >
                <KeyRound
                  size={18}
                  color={
                    COLORS.muted
                  }
                />

                <TextInput
                  value={
                    currentPassword
                  }
                  onChangeText={
                    setCurrentPassword
                  }
                  style={
                    styles.input
                  }
                  placeholder="Votre mot de passe actuel"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  secureTextEntry={
                    !showCurrentPassword
                  }
                  autoCapitalize="none"
                  autoCorrect={
                    false
                  }
                  editable={
                    !changingPassword
                  }
                />

                <TouchableOpacity
                  activeOpacity={
                    0.7
                  }
                  style={
                    styles.eyeButton
                  }
                  onPress={() =>
                    setShowCurrentPassword(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                >
                  {showCurrentPassword ? (
                    <EyeOff
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  ) : (
                    <Eye
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  )}
                </TouchableOpacity>
              </View>

              <Text
                style={
                  styles.formLabel
                }
              >
                Nouveau mot de passe
              </Text>

              <View
                style={
                  styles.inputBox
                }
              >
                <KeyRound
                  size={18}
                  color={
                    COLORS.muted
                  }
                />

                <TextInput
                  value={
                    newPassword
                  }
                  onChangeText={
                    setNewPassword
                  }
                  style={
                    styles.input
                  }
                  placeholder="Minimum 8 caractères"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  secureTextEntry={
                    !showNewPassword
                  }
                  autoCapitalize="none"
                  autoCorrect={
                    false
                  }
                  editable={
                    !changingPassword
                  }
                />

                <TouchableOpacity
                  activeOpacity={
                    0.7
                  }
                  style={
                    styles.eyeButton
                  }
                  onPress={() =>
                    setShowNewPassword(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                >
                  {showNewPassword ? (
                    <EyeOff
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  ) : (
                    <Eye
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  )}
                </TouchableOpacity>
              </View>

              <Text
                style={
                  styles.formLabel
                }
              >
                Confirmer le nouveau mot de passe
              </Text>

              <View
                style={
                  styles.inputBox
                }
              >
                <ShieldCheck
                  size={18}
                  color={
                    COLORS.muted
                  }
                />

                <TextInput
                  value={
                    confirmPassword
                  }
                  onChangeText={
                    setConfirmPassword
                  }
                  style={
                    styles.input
                  }
                  placeholder="Confirmez le nouveau mot de passe"
                  placeholderTextColor={
                    COLORS.lightMuted
                  }
                  secureTextEntry={
                    !showConfirmPassword
                  }
                  autoCapitalize="none"
                  autoCorrect={
                    false
                  }
                  editable={
                    !changingPassword
                  }
                />

                <TouchableOpacity
                  activeOpacity={
                    0.7
                  }
                  style={
                    styles.eyeButton
                  }
                  onPress={() =>
                    setShowConfirmPassword(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  ) : (
                    <Eye
                      size={18}
                      color={
                        COLORS.muted
                      }
                    />
                  )}
                </TouchableOpacity>
              </View>

              <View
                style={
                  styles.passwordNotice
                }
              >
                <ShieldCheck
                  size={17}
                  color={
                    COLORS.primary
                  }
                />

                <Text
                  style={
                    styles.passwordNoticeText
                  }
                >
                  Votre nouveau mot de passe doit contenir au
                  minimum 8 caractères et être différent de
                  l’ancien.
                </Text>
              </View>
            </ScrollView>

            <View
              style={
                styles.modalFooter
              }
            >
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.cancelButton
                }
                onPress={
                  closePasswordModal
                }
                disabled={
                  changingPassword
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
                activeOpacity={
                  0.85
                }
                style={[
                  styles.saveButton,

                  changingPassword &&
                    styles.disabledButton,
                ]}
                onPress={
                  handleChangePassword
                }
                disabled={
                  changingPassword
                }
              >
                {changingPassword ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      COLORS.white
                    }
                  />
                ) : (
                  <Text
                    style={
                      styles.saveButtonText
                    }
                  >
                    Modifier
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ====================================================== */}
      {/* MODAL DÉCONNEXION */}
      {/* ====================================================== */}

      <Modal
        visible={
          showLogoutModal
        }
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={
          closeLogoutModal
        }
      >
        <View
          style={
            styles.logoutModalRoot
          }
        >
          <TouchableOpacity
            activeOpacity={1}
            style={
              styles.logoutModalBackdrop
            }
            onPress={
              closeLogoutModal
            }
            disabled={
              logoutLoading
            }
          />

          <View
            style={
              styles.logoutDialog
            }
          >
            <View
              style={
                styles.logoutDialogIcon
              }
            >
              <LogOut
                size={27}
                color={
                  COLORS.danger
                }
              />
            </View>

            <Text
              style={
                styles.logoutDialogTitle
              }
            >
              Se déconnecter ?
            </Text>

            <Text
              style={
                styles.logoutDialogText
              }
            >
              Voulez-vous vraiment vous déconnecter de votre
              compte DAYKARA ?
            </Text>

            {logoutError ? (
              <Text
                style={
                  styles.logoutDialogError
                }
              >
                {
                  logoutError
                }
              </Text>
            ) : null}

            <View
              style={
                styles.logoutDialogActions
              }
            >
              <TouchableOpacity
                activeOpacity={
                  0.8
                }
                style={
                  styles.logoutCancelButton
                }
                onPress={
                  closeLogoutModal
                }
                disabled={
                  logoutLoading
                }
              >
                <Text
                  style={
                    styles.logoutCancelButtonText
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
                  styles.logoutConfirmButton,

                  logoutLoading &&
                    styles.disabledButton,
                ]}
                onPress={() =>
                  void performLogout()
                }
                disabled={
                  logoutLoading
                }
              >
                {logoutLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      COLORS.white
                    }
                  />
                ) : (
                  <>
                    <LogOut
                      size={17}
                      color={
                        COLORS.white
                      }
                    />

                    <Text
                      style={
                        styles.logoutConfirmButtonText
                      }
                    >
                      Se déconnecter
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  icon: React.ReactNode;
  label: string;
  value: string;
  isLast?: boolean;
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
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

/*
 * ============================================================
 * STATUT VALIDATION
 * ============================================================
 */

function ProviderVerificationCard({
  profile,
}: {
  profile: ProviderProfile;
}) {
  if (
    profile.verificationStatus ===
    "APPROVED"
  ) {
    return (
      <View
        style={[
          styles.providerStatusCard,
          styles.approvedStatusCard,
        ]}
      >
        <View
          style={[
            styles.providerStatusIcon,
            styles.approvedStatusIcon,
          ]}
        >
          <BadgeCheck
            size={23}
            color={
              COLORS.successDark
            }
          />
        </View>

        <View
          style={
            styles.providerStatusContent
          }
        >
          <Text
            style={[
              styles.providerStatusTitle,
              {
                color:
                  COLORS.successDark,
              },
            ]}
          >
            Prestataire validé
          </Text>

          <Text
            style={
              styles.providerStatusText
            }
          >
            Votre profil a été approuvé par DAYKARA. Sa visibilité dépend aussi du solde disponible.
          </Text>

          {profile.verifiedAt ? (
            <Text
              style={
                styles.providerStatusDate
              }
            >
              Validé le{" "}
              {formatVerificationDate(
                profile.verifiedAt,
              )}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  if (
    profile.verificationStatus ===
    "REJECTED"
  ) {
    return (
      <View
        style={[
          styles.providerStatusCard,
          styles.rejectedStatusCard,
        ]}
      >
        <View
          style={[
            styles.providerStatusIcon,
            styles.rejectedStatusIcon,
          ]}
        >
          <ShieldAlert
            size={23}
            color={
              COLORS.danger
            }
          />
        </View>

        <View
          style={
            styles.providerStatusContent
          }
        >
          <Text
            style={[
              styles.providerStatusTitle,
              {
                color:
                  COLORS.danger,
              },
            ]}
          >
            Profil refusé
          </Text>

          <Text
            style={
              styles.providerStatusText
            }
          >
            Votre profil professionnel doit être corrigé avant
            validation.
          </Text>

          {profile.rejectionReason?.trim() ? (
            <View
              style={
                styles.rejectionBox
              }
            >
              <Text
                style={
                  styles.rejectionLabel
                }
              >
                Motif du refus
              </Text>

              <Text
                style={
                  styles.rejectionText
                }
              >
                {
                  profile.rejectionReason
                }
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            activeOpacity={
              0.85
            }
            style={
              styles.correctProfileButton
            }
            onPress={() =>
              router.push(
                "/create-provider-profile",
              )
            }
          >
            <Edit3
              size={15}
              color={
                COLORS.white
              }
            />

            <Text
              style={
                styles.correctProfileButtonText
              }
            >
              Corriger mon profil
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.providerStatusCard,
        styles.pendingStatusCard,
      ]}
    >
      <View
        style={[
          styles.providerStatusIcon,
          styles.pendingStatusIcon,
        ]}
      >
        <Clock3
          size={23}
          color={
            COLORS.warning
          }
        />
      </View>

      <View
        style={
          styles.providerStatusContent
        }
      >
        <Text
          style={[
            styles.providerStatusTitle,
            {
              color:
                COLORS.warningDark,
            },
          ]}
        >
          En attente de validation
        </Text>

        <Text
          style={
            styles.providerStatusText
          }
        >
          Votre profil a bien été enregistré. L’administration
          DAYKARA doit maintenant le vérifier avant sa
          publication.
        </Text>

        <View
          style={
            styles.pendingInfoBox
          }
        >
          <ShieldCheck
            size={14}
            color={
              COLORS.warningDark
            }
          />

          <Text
            style={
              styles.pendingInfoText
            }
          >
            Vous pouvez encore modifier vos informations pendant
            l’attente.
          </Text>
        </View>
      </View>
    </View>
  );
}

/*
 * ============================================================
 * STAT
 * ============================================================
 */

function ProviderStat({
  icon,
  value,
  label,
  danger = false,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  danger?: boolean;
}) {
  return (
    <View
      style={
        styles.statItem
      }
    >
      {icon}

      <Text
        style={[
          styles.statValue,

          danger &&
            styles.statValueDanger,
        ]}
        numberOfLines={
          1
        }
      >
        {value}
      </Text>

      <Text
        style={[
          styles.statLabel,

          danger &&
            styles.statLabelDanger,
        ]}
      >
        {label}
      </Text>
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
    page: {
      flex: 1,
      minWidth: 0,
      backgroundColor:
        COLORS.background,
      overflow:
        "hidden",
    },

    scrollView: {
      flex: 1,
      minWidth: 0,
    },

    content: {
      minWidth: 0,
      paddingHorizontal:
        17,
      paddingTop: 15,
      paddingBottom:
        120,
    },

    /*
     * ALERTE PORTEFEUILLE
     */

    walletWarning: {
      width: "100%",
      minWidth: 0,
      marginBottom:
        12,
      padding: 14,
      borderRadius:
        18,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor:
        "#FECACA",
    },

    walletWarningTop: {
      flexDirection:
        "row",
      alignItems:
        "flex-start",
      minWidth: 0,
    },

    walletWarningIcon: {
      width: 42,
      height: 42,
      flexShrink: 0,
      marginRight: 10,
      borderRadius:
        14,
      backgroundColor:
        "#FEE2E2",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    walletWarningContent: {
      flex: 1,
      minWidth: 0,
    },

    walletWarningTitle: {
      color:
        COLORS.dangerDark,
      fontSize: 12,
      fontWeight:
        "900",
    },

    walletWarningText: {
      marginTop: 4,
      color:
        COLORS.dangerDark,
      fontSize: 9,
      lineHeight: 15,
      fontWeight:
        "600",
    },

    walletWarningButton: {
      width: "100%",
      minHeight: 43,
      marginTop: 12,
      borderRadius:
        13,
      backgroundColor:
        COLORS.danger,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 7,
    },

    walletWarningButtonText: {
      color:
        COLORS.white,
      fontSize: 10,
      fontWeight:
        "900",
    },

    /*
     * SOLDE PORTEFEUILLE
     */

    walletBalanceCard: {
      width: "100%",
      minWidth: 0,
      minHeight: 70,
      marginBottom:
        12,
      padding: 12,
      borderRadius:
        18,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    walletBalanceCardEmpty: {
      borderColor:
        "#FECACA",
    },

    walletBalanceIcon: {
      width: 46,
      height: 46,
      flexShrink: 0,
      marginRight: 10,
      borderRadius:
        15,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    walletBalanceIconEmpty: {
      backgroundColor:
        COLORS.dangerLight,
    },

    walletBalanceContent: {
      flex: 1,
      minWidth: 0,
    },

    walletBalanceLabel: {
      color:
        COLORS.muted,
      fontSize: 9,
      fontWeight:
        "700",
    },

    walletBalanceValue: {
      marginTop: 2,
      color:
        COLORS.primaryDark,
      fontSize: 16,
      fontWeight:
        "900",
    },

    walletBalanceValueEmpty: {
      color:
        COLORS.danger,
    },

    walletBalanceHint: {
      marginTop: 3,
      color:
        COLORS.lightMuted,
      fontSize: 8,
      lineHeight: 12,
      fontWeight:
        "600",
    },

    walletBalanceAction: {
      flexShrink: 0,
      marginLeft: 8,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 2,
    },

    walletBalanceActionText: {
      color:
        COLORS.primary,
      fontSize: 9,
      fontWeight:
        "900",
    },

    /*
     * INVITÉ
     */

    guestPage: {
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

    guestIcon: {
      width: 68,
      height: 68,
      borderRadius:
        23,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    guestTitle: {
      marginTop: 17,
      color:
        COLORS.dark,
      fontSize: 20,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    guestText: {
      maxWidth: 300,
      marginTop: 8,
      color:
        COLORS.muted,
      fontSize: 12,
      lineHeight: 19,
      textAlign:
        "center",
    },

    guestPrimaryButton: {
      width: "100%",
      maxWidth: 330,
      minHeight: 49,
      marginTop: 20,
      borderRadius:
        16,
      backgroundColor:
        COLORS.primary,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    guestPrimaryButtonText: {
      color:
        COLORS.white,
      fontSize: 13,
      fontWeight:
        "900",
    },

    guestSecondaryButton: {
      width: "100%",
      maxWidth: 330,
      minHeight: 47,
      marginTop: 9,
      borderRadius:
        16,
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

    guestSecondaryButtonText: {
      color:
        COLORS.primary,
      fontSize: 12,
      fontWeight:
        "900",
    },

    /*
     * HERO
     */

    profileHero: {
      padding: 20,
      borderRadius:
        26,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems:
        "center",
    },

    heroTop: {
      position:
        "relative",
    },

    avatar: {
      width: 82,
      height: 82,
      borderRadius:
        28,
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
      fontSize: 29,
      fontWeight:
        "900",
    },

    editIconButton: {
      position:
        "absolute",
      right: -8,
      bottom: -5,
      width: 32,
      height: 32,
      borderRadius:
        12,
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

    profileName: {
      marginTop: 14,
      color:
        COLORS.dark,
      fontSize: 21,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    profileEmail: {
      marginTop: 5,
      color:
        COLORS.muted,
      fontSize: 11,
      fontWeight:
        "700",
    },

    profileBadges: {
      marginTop: 13,
      flexDirection:
        "row",
      flexWrap:
        "wrap",
      justifyContent:
        "center",
      gap: 7,
    },

    roleBadge: {
      minHeight: 30,
      paddingHorizontal:
        10,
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

    roleBadgeText: {
      color:
        COLORS.primaryDark,
      fontSize: 9,
      fontWeight:
        "900",
    },

    verificationBadge: {
      minHeight: 30,
      paddingHorizontal:
        10,
      borderRadius:
        999,
      backgroundColor:
        COLORS.successLight,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 5,
    },

    verificationBadgeText: {
      color:
        COLORS.successDark,
      fontSize: 9,
      fontWeight:
        "900",
    },

    unverifiedBadge: {
      backgroundColor:
        COLORS.warningLight,
    },

    unverifiedBadgeText: {
      color:
        COLORS.warning,
    },

    editProfileButton: {
      width: "100%",
      minHeight: 46,
      marginTop: 17,
      borderRadius:
        15,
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

    editProfileButtonText: {
      color:
        COLORS.white,
      fontSize: 11,
      fontWeight:
        "900",
    },

    /*
     * SECTIONS
     */

    sectionHeader: {
      minWidth: 0,
      marginTop: 23,
      marginBottom:
        10,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    sectionTitle: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.dark,
      fontSize: 16,
      fontWeight:
        "900",
    },

    sectionAction: {
      marginLeft: 10,
      color:
        COLORS.primary,
      fontSize: 11,
      fontWeight:
        "900",
    },

    /*
     * INFORMATIONS
     */

    informationCard: {
      paddingHorizontal:
        15,
      borderRadius:
        21,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    informationRow: {
      minWidth: 0,
      minHeight: 67,
      paddingVertical:
        11,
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
      flexShrink: 0,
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
      marginTop: 4,
      color:
        COLORS.dark,
      fontSize: 12,
      lineHeight: 17,
      fontWeight:
        "800",
    },

    /*
     * SÉCURITÉ
     */

    securityCard: {
      minWidth: 0,
      minHeight: 72,
      padding: 14,
      borderRadius:
        20,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    securityIcon: {
      width: 43,
      height: 43,
      flexShrink: 0,
      marginRight: 11,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    securityContent: {
      flex: 1,
      minWidth: 0,
    },

    securityTitle: {
      color:
        COLORS.dark,
      fontSize: 12,
      fontWeight:
        "900",
    },

    securityText: {
      marginTop: 4,
      color:
        COLORS.muted,
      fontSize: 9,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    /*
     * STATUT PRESTATAIRE
     */

    providerStatusCard: {
      minWidth: 0,
      marginBottom:
        12,
      padding: 14,
      borderRadius:
        20,
      borderWidth: 1,
      flexDirection:
        "row",
      alignItems:
        "flex-start",
    },

    providerStatusIcon: {
      width: 46,
      height: 46,
      flexShrink: 0,
      marginRight: 11,
      borderRadius:
        15,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    providerStatusContent: {
      flex: 1,
      minWidth: 0,
    },

    providerStatusTitle: {
      fontSize: 12,
      fontWeight:
        "900",
    },

    providerStatusText: {
      marginTop: 4,
      color:
        COLORS.muted,
      fontSize: 9,
      lineHeight: 15,
      fontWeight:
        "600",
    },

    pendingStatusCard: {
      backgroundColor:
        COLORS.warningLight,
      borderColor:
        "#FDE68A",
    },

    pendingStatusIcon: {
      backgroundColor:
        "#FEF3C7",
    },

    approvedStatusCard: {
      backgroundColor:
        COLORS.successLight,
      borderColor:
        "#BBF7D0",
    },

    approvedStatusIcon: {
      backgroundColor:
        "#DCFCE7",
    },

    rejectedStatusCard: {
      backgroundColor:
        COLORS.dangerLight,
      borderColor:
        "#FECACA",
    },

    rejectedStatusIcon: {
      backgroundColor:
        "#FEE2E2",
    },

    providerStatusDate: {
      marginTop: 7,
      color:
        COLORS.successDark,
      fontSize: 8,
      fontWeight:
        "800",
    },

    pendingInfoBox: {
      minWidth: 0,
      marginTop: 9,
      padding: 9,
      borderRadius:
        11,
      backgroundColor:
        "rgba(255,255,255,0.7)",
      flexDirection:
        "row",
      alignItems:
        "flex-start",
      gap: 6,
    },

    pendingInfoText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.warningDark,
      fontSize: 8,
      lineHeight: 13,
      fontWeight:
        "700",
    },

    rejectionBox: {
      marginTop: 10,
      padding: 10,
      borderRadius:
        12,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        "#FECACA",
    },

    rejectionLabel: {
      color:
        COLORS.danger,
      fontSize: 8,
      fontWeight:
        "900",
    },

    rejectionText: {
      marginTop: 4,
      color:
        COLORS.dangerDark,
      fontSize: 9,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    correctProfileButton: {
      alignSelf:
        "flex-start",
      minHeight: 39,
      marginTop: 11,
      paddingHorizontal:
        12,
      borderRadius:
        12,
      backgroundColor:
        COLORS.danger,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 6,
    },

    correctProfileButtonText: {
      color:
        COLORS.white,
      fontSize: 9,
      fontWeight:
        "900",
    },

    /*
     * PRESTATAIRE
     */

    loadingCard: {
      minHeight: 130,
      padding: 20,
      borderRadius:
        21,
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

    loadingText: {
      color:
        COLORS.muted,
      fontSize: 10,
      fontWeight:
        "700",
    },

    providerCard: {
      padding: 16,
      borderRadius:
        22,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
    },

    providerHeader: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    providerIcon: {
      width: 48,
      height: 48,
      flexShrink: 0,
      marginRight: 11,
      borderRadius:
        16,
      backgroundColor:
        COLORS.primaryLight,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    providerHeaderText: {
      flex: 1,
      minWidth: 0,
    },

    providerTitleRow: {
      minWidth: 0,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 5,
    },

    jobTitle: {
      flexShrink: 1,
      color:
        COLORS.dark,
      fontSize: 15,
      lineHeight: 20,
      fontWeight:
        "900",
    },

    providerCategory: {
      marginTop: 3,
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "800",
    },

    providerLocation: {
      minWidth: 0,
      marginTop: 5,
      flexDirection:
        "row",
      alignItems:
        "center",
    },

    providerLocationText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 4,
      color:
        COLORS.muted,
      fontSize: 9,
      fontWeight:
        "600",
    },

    providerStats: {
      minWidth: 0,
      marginTop: 16,
      paddingVertical:
        12,
      borderRadius:
        16,
      backgroundColor:
        COLORS.background,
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

    statDivider: {
      width: 1,
      height: 38,
      backgroundColor:
        COLORS.border,
    },

    statValue: {
      maxWidth:
        "100%",
      marginTop: 5,
      paddingHorizontal:
        2,
      color:
        COLORS.primaryDark,
      fontSize: 9,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    statLabel: {
      marginTop: 3,
      color:
        COLORS.lightMuted,
      fontSize: 7,
      fontWeight:
        "700",
      textAlign:
        "center",
    },

    statValueDanger: {
      color:
        COLORS.danger,
    },

    statLabelDanger: {
      color:
        COLORS.danger,
    },

    providerDescription: {
      marginTop: 14,
      color:
        COLORS.text,
      fontSize: 11,
      lineHeight: 18,
    },

    emptyDescription: {
      marginTop: 14,
      color:
        COLORS.muted,
      fontSize: 10,
      lineHeight: 16,
      fontStyle:
        "italic",
    },

    providerEditButton: {
      minHeight: 45,
      marginTop: 15,
      borderRadius:
        14,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 7,
    },

    providerEditButtonText: {
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "900",
    },

    /*
     * PAS DE PROFIL
     */

    noProviderCard: {
      padding: 19,
      borderRadius:
        22,
      backgroundColor:
        COLORS.white,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems:
        "center",
    },

    noProviderIcon: {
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

    noProviderTitle: {
      marginTop: 14,
      color:
        COLORS.dark,
      fontSize: 15,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    noProviderText: {
      marginTop: 7,
      color:
        COLORS.muted,
      fontSize: 10,
      lineHeight: 17,
      textAlign:
        "center",
    },

    providerError: {
      marginTop: 8,
      color:
        COLORS.danger,
      fontSize: 9,
      lineHeight: 14,
      textAlign:
        "center",
    },

    createProviderButton: {
      width: "100%",
      minHeight: 46,
      marginTop: 16,
      paddingHorizontal:
        14,
      borderRadius:
        15,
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

    createProviderButtonText: {
      color:
        COLORS.white,
      fontSize: 11,
      fontWeight:
        "900",
    },

    retryProviderButton: {
      minHeight: 40,
      marginTop: 8,
      paddingHorizontal:
        15,
      borderRadius:
        13,
      backgroundColor:
        COLORS.primaryLight,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 6,
    },

    retryProviderButtonText: {
      color:
        COLORS.primary,
      fontSize: 10,
      fontWeight:
        "900",
    },

    /*
     * LOGOUT
     */

    logoutButton: {
      minHeight: 50,
      marginTop: 24,
      borderRadius:
        16,
      backgroundColor:
        COLORS.dangerLight,
      borderWidth: 1,
      borderColor:
        "#FECACA",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    logoutText: {
      color:
        COLORS.danger,
      fontSize: 12,
      fontWeight:
        "900",
    },

    logoutModalRoot: {
      flex: 1,
      paddingHorizontal:
        22,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    logoutModalBackdrop: {
      position:
        "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor:
        "rgba(15, 23, 42, 0.58)",
    },

    logoutDialog: {
      width: "100%",
      maxWidth: 420,
      padding: 24,
      borderRadius:
        28,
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
        0.2,

      shadowRadius:
        24,

      elevation: 14,
    },

    logoutDialogIcon: {
      width: 58,
      height: 58,
      marginBottom:
        17,
      borderRadius:
        29,
      backgroundColor:
        "#FEE2E2",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    logoutDialogTitle: {
      color:
        COLORS.dark,
      fontSize: 22,
      fontWeight:
        "900",
      textAlign:
        "center",
    },

    logoutDialogText: {
      marginTop: 10,
      color:
        COLORS.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign:
        "center",
    },

    logoutDialogError: {
      width: "100%",
      marginTop: 13,
      padding: 10,
      borderRadius:
        12,
      color:
        COLORS.dangerDark,
      backgroundColor:
        COLORS.dangerLight,
      fontSize: 10,
      lineHeight: 15,
      fontWeight:
        "700",
      textAlign:
        "center",
    },

    logoutDialogActions: {
      width: "100%",
      marginTop: 24,
      flexDirection:
        "row",
      gap: 12,
    },

    logoutCancelButton: {
      flex: 1,
      minHeight: 52,
      borderRadius:
        16,
      backgroundColor:
        COLORS.background,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    logoutCancelButtonText: {
      color:
        COLORS.text,
      fontSize: 13,
      fontWeight:
        "900",
    },

    logoutConfirmButton: {
      flex: 1.35,
      minHeight: 52,
      borderRadius:
        16,
      backgroundColor:
        COLORS.danger,
      flexDirection:
        "row",
      alignItems:
        "center",
      justifyContent:
        "center",
      gap: 7,
    },

    logoutConfirmButtonText: {
      color:
        COLORS.white,
      fontSize: 12,
      fontWeight:
        "900",
    },

    /*
     * MODALS
     */

    modalOverlay: {
      flex: 1,
      justifyContent:
        "flex-end",
      backgroundColor:
        "rgba(15,23,42,0.45)",
    },

    modalBackdrop: {
      position:
        "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    },

    modalContainer: {
      maxHeight:
        "88%",
      paddingTop: 8,
      borderTopLeftRadius:
        28,
      borderTopRightRadius:
        28,
      backgroundColor:
        COLORS.white,
    },

    modalHandle: {
      width: 44,
      height: 4,
      marginBottom:
        10,
      borderRadius:
        999,
      backgroundColor:
        "#CBD5E1",
      alignSelf:
        "center",
    },

    modalHeader: {
      minWidth: 0,
      paddingHorizontal:
        18,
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

    modalHeaderText: {
      flex: 1,
      minWidth: 0,
    },

    modalTitle: {
      color:
        COLORS.dark,
      fontSize: 18,
      fontWeight:
        "900",
    },

    modalSubtitle: {
      marginTop: 3,
      color:
        COLORS.muted,
      fontSize: 10,
      lineHeight: 15,
      fontWeight:
        "600",
    },

    modalCloseButton: {
      width: 38,
      height: 38,
      flexShrink: 0,
      marginLeft: 10,
      borderRadius:
        13,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    formContent: {
      paddingHorizontal:
        18,
      paddingTop: 18,
      paddingBottom:
        26,
    },

    formLabel: {
      marginBottom: 7,
      color:
        COLORS.dark,
      fontSize: 11,
      fontWeight:
        "900",
    },

    inputBox: {
      minWidth: 0,
      height: 50,
      marginBottom:
        16,
      paddingHorizontal:
        13,
      borderRadius:
        15,
      backgroundColor:
        COLORS.background,
      borderWidth: 1,
      borderColor:
        COLORS.border,
      flexDirection:
        "row",
      alignItems:
        "center",
      gap: 9,
    },

    input: {
      flex: 1,
      minWidth: 0,
      height: "100%",
      paddingVertical:
        0,
      color:
        COLORS.dark,
      fontSize: 12,
      fontWeight:
        "600",
    },

    eyeButton: {
      width: 30,
      height: 30,
      flexShrink: 0,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    disabledInputBox: {
      backgroundColor:
        "#F1F5F9",
    },

    disabledInput: {
      color:
        COLORS.muted,
    },

    emailNotice: {
      marginTop: -9,
      color:
        COLORS.lightMuted,
      fontSize: 9,
      lineHeight: 14,
    },

    passwordNotice: {
      minWidth: 0,
      padding: 12,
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

    passwordNoticeText: {
      flex: 1,
      minWidth: 0,
      color:
        COLORS.primaryDark,
      fontSize: 9,
      lineHeight: 14,
      fontWeight:
        "600",
    },

    modalFooter: {
      minWidth: 0,
      paddingHorizontal:
        18,
      paddingTop: 12,
      paddingBottom:
        24,
      borderTopWidth:
        1,
      borderTopColor:
        COLORS.border,
      flexDirection:
        "row",
      gap: 10,
    },

    cancelButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 48,
      borderRadius:
        15,
      backgroundColor:
        "#F1F5F9",
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    cancelButtonText: {
      color:
        COLORS.text,
      fontSize: 11,
      fontWeight:
        "900",
    },

    saveButton: {
      flex: 1.35,
      minWidth: 0,
      minHeight: 48,
      borderRadius:
        15,
      backgroundColor:
        COLORS.primary,
      alignItems:
        "center",
      justifyContent:
        "center",
    },

    saveButtonText: {
      color:
        COLORS.white,
      fontSize: 11,
      fontWeight:
        "900",
    },

    disabledButton: {
      opacity:
        0.65,
    },
  });