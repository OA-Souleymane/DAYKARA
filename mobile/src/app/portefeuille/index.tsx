import PaySiraRechargeModal from "../../components/PaySiraRechargeModal";
import {
  useCallback,
  useState,
} from "react";

import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  router,
  useFocusEffect,
} from "expo-router";

import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Eye,
  EyeOff,
  PlusCircle,
  Percent,
  Gift,
  Clock,
  ChevronRight,
  History,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  X,
  ReceiptText,
} from "lucide-react-native";

import {
  getMyWallet,
  getMyWalletTransactions,
  formatWalletAmount,
  formatWalletDate,
  formatWalletTransactionAmount,
  getWalletTransactionLabel,
  type ProviderWallet,
  type WalletTransaction,
} from "./../../services/wallet.service";

// =====================================================
// COULEURS
// =====================================================

const COLORS = {
  primary: "#005BC4",
  navy: "#082354",
  orange: "#FF7800",
  background: "#F8FAFC",
  white: "#FFFFFF",
  border: "#E2E8F0",
  text: "#334155",
  muted: "#64748B",
  green: "#059669",
  greenLight: "#ECFDF5",
  red: "#DC2626",
  redLight: "#FEF2F2",
  purple: "#7C3AED",
  purpleLight: "#F5F3FF",
  blueLight: "#EAF3FC",
  amber: "#D97706",
  amberLight: "#FFF7ED",
};

// =====================================================
// TRANSACTION
// =====================================================

function TransactionItem({
  transaction,
  last,
}: {
  transaction: WalletTransaction;
  last: boolean;
}) {
  const credit =
    transaction.direction === "CREDIT";

  const Icon = credit
    ? ArrowDownLeft
    : ArrowUpRight;

  const color = credit
    ? COLORS.green
    : COLORS.red;

  return (
    <View
      style={[
        styles.transactionItem,
        !last && styles.transactionBorder,
      ]}
    >
      <View
        style={[
          styles.transactionIcon,
          {
            backgroundColor: credit
              ? COLORS.greenLight
              : COLORS.redLight,
          },
        ]}
      >
        <Icon size={20} color={color} />
      </View>

      <View style={styles.transactionContent}>
        <Text
          numberOfLines={1}
          style={styles.transactionTitle}
        >
          {getWalletTransactionLabel(
            transaction.type,
          )}
        </Text>

        <Text style={styles.transactionDate}>
          {formatWalletDate(
            transaction.createdAt,
          )}
        </Text>
      </View>

      <Text
        style={[
          styles.transactionAmount,
          { color },
        ]}
      >
        {formatWalletTransactionAmount(
          transaction,
        )}
      </Text>
    </View>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function WalletScreen() {
  const [wallet, setWallet] =
    useState<ProviderWallet | null>(null);

  const [transactions, setTransactions] =
    useState<WalletTransaction[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [transactionsError, setTransactionsError] =
    useState("");

  const [showBalance, setShowBalance] =
    useState(true);

  const [rechargeModal, setRechargeModal] =
    useState(false);

  const [reloadKey, setReloadKey] =
    useState(0);

  // ===================================================
  // CHARGEMENT DES DONNÉES
  // ===================================================

  const loadWallet = useCallback(
    async (signal: AbortSignal) => {
      setError("");
      setTransactionsError("");

      try {
        const result =
          await getMyWallet(signal);

        if (signal.aborted) {
          return;
        }

        setWallet(result);

        try {
          const history =
            await getMyWalletTransactions(
              1,
              5,
              signal,
            );

          if (!signal.aborted) {
            setTransactions(Array.isArray(history.data) ? history.data : []);
          }
        } catch (error) {
          if (!signal.aborted) {
            setTransactions([]);
            setTransactionsError(
              error instanceof Error
                ? error.message
                : "Impossible de charger les transactions.",
            );
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          setWallet(null);
          setTransactions([]);

          setError(
            error instanceof Error
              ? error.message
              : "Impossible de charger votre portefeuille.",
          );
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  // ===================================================
  // ACTUALISATION AU RETOUR SUR LA PAGE
  // ===================================================

  useFocusEffect(
    useCallback(() => {
      const controller =
        new AbortController();

      void loadWallet(controller.signal);

      return () => {
        controller.abort();
      };
    }, [loadWallet, reloadKey]),
  );

  function refresh() {
    setRefreshing(true);

    setReloadKey(
      (previous) => previous + 1,
    );
  }

  function retry() {
    setLoading(true);

    setReloadKey(
      (previous) => previous + 1,
    );
  }

  // ===================================================
  // VISIBILITÉ DU PROFIL
  // ===================================================

  const isVisible =
    wallet !== null &&
    wallet.isApproved &&
    wallet.availableBalance >=
      Math.max(
        1,
        wallet.minimumWalletBalance,
      );

  const missingAmount = wallet
    ? Math.max(
        0,
        Math.max(
          1,
          wallet.minimumWalletBalance,
        ) - wallet.availableBalance,
      )
    : 0;

  // ===================================================
  // ESSAI GRATUIT
  // ===================================================

  function getFreeTrialStatus() {
    if (!wallet) {
      return "";
    }

    if (wallet.freeTrial.used) {
      return "Déjà utilisé";
    }

    if (!wallet.freeTrial.enabled) {
      return "Désactivé";
    }

    if (!wallet.isApproved) {
      return "En attente de validation";
    }

    if (
      wallet.freeTrial.temporarilyUnavailable ||
      wallet.hasActiveWork
    ) {
      return "Temporairement indisponible";
    }

    if (wallet.freeTrial.available) {
      return "Disponible";
    }

    return "Indisponible";
  }

  // ===================================================
  // FORMATAGE DES SOLDES
  // ===================================================

  function displayAmount(
    amount: number,
    currency = true,
  ) {
    if (!showBalance) {
      return "••••••";
    }

    return formatWalletAmount(
      amount,
      currency,
    );
  }

  // ===================================================
  // AFFICHAGE
  // ===================================================

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >

      {/* EN-TÊTE */}

      <View style={styles.header}>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/");
            }
          }}
          style={styles.headerButton}
        >
          <ArrowLeft
            size={22}
            color={COLORS.navy}
          />
        </Pressable>

        <View style={styles.headerContent}>

          <Text style={styles.headerTitle}>
            Mon portefeuille
          </Text>

          <Text style={styles.headerSubtitle}>
            Gérez votre compte DAYKARA
          </Text>

        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Historique"
          onPress={() =>
            router.push("/portefeuille/historique")
          }
          style={styles.headerButton}
        >
          <History
            size={21}
            color={COLORS.navy}
          />
        </Pressable>

      </View>

      {/* CHARGEMENT */}

      {loading ? (

        <View style={styles.centerContent}>

          <ActivityIndicator
            size="large"
            color={COLORS.primary}
          />

          <Text style={styles.loadingText}>
            Chargement du portefeuille...
          </Text>

        </View>

      ) : error ? (

        /* ERREUR */

        <View style={styles.centerContent}>

          <View style={styles.errorIcon}>
            <AlertCircle
              size={32}
              color={COLORS.red}
            />
          </View>

          <Text style={styles.errorTitle}>
            Chargement impossible
          </Text>

          <Text style={styles.errorText}>
            {error}
          </Text>

          <Pressable
            onPress={retry}
            style={styles.retryButton}
          >
            <RefreshCw
              size={17}
              color={COLORS.white}
            />

            <Text style={styles.retryText}>
              Réessayer
            </Text>
          </Pressable>

        </View>

      ) : wallet ? (

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={
            styles.scrollContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        >

          {/* CARTE PRINCIPALE */}

          <View style={styles.balanceCard}>

            <View style={styles.balanceDecoration} />

            <View style={styles.balanceHeader}>

              <View style={styles.balanceLabelRow}>

                <Wallet
                  size={18}
                  color="#CBD5E1"
                />

                <Text style={styles.balanceLabel}>
                  Solde total
                </Text>

              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showBalance
                    ? "Masquer les soldes"
                    : "Afficher les soldes"
                }
                onPress={() =>
                  setShowBalance(
                    (previous) => !previous,
                  )
                }
                style={styles.eyeButton}
              >

                {showBalance ? (

                  <Eye
                    size={20}
                    color={COLORS.white}
                  />

                ) : (

                  <EyeOff
                    size={20}
                    color={COLORS.white}
                  />

                )}

              </Pressable>

            </View>

            <View style={styles.mainAmountRow}>

              <Text
                style={styles.mainAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {displayAmount(
                  wallet.balance,
                  false,
                )}
              </Text>

              <Text style={styles.currency}>
                FCFA
              </Text>

            </View>

            <View style={styles.balanceDivider} />

            <View style={styles.balanceDetails}>

              <View style={styles.balanceColumn}>

                <View style={styles.smallLabelRow}>

                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          "#34D399",
                      },
                    ]}
                  />

                  <Text style={styles.smallBalanceLabel}>
                    Disponible
                  </Text>

                </View>

                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={styles.availableAmount}
                >
                  {displayAmount(
                    wallet.availableBalance,
                  )}
                </Text>

              </View>

              <View style={styles.verticalDivider} />

              <View style={styles.balanceColumn}>

                <View style={styles.smallLabelRow}>

                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          "#FFB85C",
                      },
                    ]}
                  />

                  <Text style={styles.smallBalanceLabel}>
                    Réservé
                  </Text>

                </View>

                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={styles.reservedAmount}
                >
                  {displayAmount(
                    wallet.reservedBalance,
                  )}
                </Text>

              </View>

            </View>

            <Pressable
              onPress={() =>
                setRechargeModal(true)
              }
              style={({ pressed }) => [
                styles.rechargeButton,
                pressed && styles.pressed,
              ]}
            >

              <PlusCircle
                size={20}
                color={COLORS.white}
              />

              <Text style={styles.rechargeButtonText}>
                Recharger mon compte
              </Text>

            </Pressable>

          </View>

          {/* PARAMÈTRES FINANCIERS */}

          <View style={styles.statsRow}>

            <View style={styles.statCard}>

              <View
                style={[
                  styles.statIcon,
                  {
                    backgroundColor:
                      COLORS.blueLight,
                  },
                ]}
              >
                <Percent
                  size={19}
                  color={COLORS.primary}
                />
              </View>

              <Text style={styles.statValue}>
                {wallet.commissionRate} %
              </Text>

              <Text style={styles.statLabel}>
                Commission DAYKARA
              </Text>

            </View>

            <View style={styles.statCard}>

              <View
                style={[
                  styles.statIcon,
                  {
                    backgroundColor:
                      COLORS.greenLight,
                  },
                ]}
              >
                <Wallet
                  size={19}
                  color={COLORS.green}
                />
              </View>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.statValue}
              >
                {formatWalletAmount(
                  wallet.minimumWalletBalance,
                )}
              </Text>

              <Text style={styles.statLabel}>
                Solde minimum
              </Text>

            </View>

          </View>

          {/* VISIBILITÉ */}

          <View style={styles.infoCard}>

            <View
              style={[
                styles.infoIcon,
                {
                  backgroundColor: isVisible
                    ? COLORS.greenLight
                    : COLORS.amberLight,
                },
              ]}
            >

              {isVisible ? (

                <Eye
                  size={22}
                  color={COLORS.green}
                />

              ) : (

                <EyeOff
                  size={22}
                  color={COLORS.amber}
                />

              )}

            </View>

            <View style={styles.infoContent}>

              <Text
                style={[
                  styles.infoTitle,
                  {
                    color: isVisible
                      ? COLORS.green
                      : COLORS.amber,
                  },
                ]}
              >
                {isVisible
                  ? "Profil visible"
                  : "Profil non visible"}
              </Text>

              <Text style={styles.infoDescription}>

                {!wallet.isApproved

                  ? "Votre profil doit être validé par l'administration."

                  : isVisible

                    ? "Votre profil remplit les conditions de visibilité dans la recherche."

                    : showBalance

                      ? `Rechargez au moins ${formatWalletAmount(
                          missingAmount,
                        )} pour atteindre le solde requis.`

                      : "Votre solde disponible est insuffisant."}

              </Text>

            </View>

          </View>

          {/* ESSAI GRATUIT */}

          <View style={styles.trialCard}>

            <View style={styles.trialHeader}>

              <View style={styles.trialIcon}>
                <Gift
                  size={24}
                  color={COLORS.purple}
                />
              </View>

              <View style={styles.infoContent}>

                <Text style={styles.trialTitle}>
                  Votre essai gratuit
                </Text>

                <Text style={styles.trialDescription}>

                  {wallet.freeTrial.used

                    ? "Vous avez déjà bénéficié de votre prestation sans commission."

                    : !wallet.freeTrial.enabled

                      ? "L'essai gratuit est actuellement désactivé."

                      : `Bénéficiez d'une prestation sans commission, dans la limite de ${formatWalletAmount(
                          wallet.freeTrial.maximumCommission,
                        )}.`}

                </Text>

              </View>

            </View>

            <View style={styles.trialFooter}>

              <View
                style={[
                  styles.trialBadge,
                  {
                    backgroundColor:
                      getFreeTrialStatus() ===
                      "Disponible"
                        ? "#DCFCE7"
                        : "#EDE9FE",
                  },
                ]}
              >

                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor:
                        getFreeTrialStatus() ===
                        "Disponible"
                          ? COLORS.green
                          : COLORS.purple,
                    },
                  ]}
                />

                <Text
                  style={[
                    styles.trialBadgeText,
                    {
                      color:
                        getFreeTrialStatus() ===
                        "Disponible"
                          ? COLORS.green
                          : COLORS.purple,
                    },
                  ]}
                >
                  {getFreeTrialStatus()}
                </Text>

              </View>

              {wallet.freeTrial.usedAt && (

                <Text style={styles.trialUsedDate}>
                  {formatWalletDate(
                    wallet.freeTrial.usedAt,
                  )}
                </Text>

              )}

            </View>

          </View>

          {/* PRESTATION EN COURS */}

          {wallet.hasActiveWork && (

            <View style={styles.activeWorkCard}>

              <View style={styles.activeWorkIcon}>

                <Clock
                  size={23}
                  color={COLORS.amber}
                />

              </View>

              <View style={styles.infoContent}>

                <Text style={styles.activeWorkTitle}>
                  Prestation en cours
                </Text>

                <Text style={styles.activeWorkDescription}>
                  Terminez votre prestation avant
                  d&apos;en accepter une autre.
                </Text>

                {wallet.activeWork?.startedAt && (

                  <Text style={styles.activeWorkDate}>

                    Depuis le{" "}

                    {formatWalletDate(
                      wallet.activeWork.startedAt,
                    )}

                  </Text>

                )}

              </View>

            </View>

          )}

          {/* TRANSACTIONS */}

          <View style={styles.sectionHeader}>

            <Text style={styles.sectionTitle}>
              Dernières transactions
            </Text>

            <Pressable
              onPress={() =>
                router.push("/portefeuille/historique")
              }
              style={styles.seeAllButton}
            >

              <Text style={styles.seeAllText}>
                Voir tout
              </Text>

              <ChevronRight
                size={16}
                color={COLORS.primary}
              />

            </Pressable>

          </View>

          <View style={styles.transactionsCard}>

            {transactionsError ? (

              <View style={styles.emptyTransactions}>

                <AlertCircle
                  size={27}
                  color={COLORS.amber}
                />

                <Text style={styles.emptyTitle}>
                  Historique indisponible
                </Text>

                <Text style={styles.emptyDescription}>
                  {transactionsError}
                </Text>

                <Pressable onPress={refresh}>

                  <Text style={styles.seeAllText}>
                    Réessayer
                  </Text>

                </Pressable>

              </View>

            ) : transactions.length === 0 ? (

              <View style={styles.emptyTransactions}>

                <ReceiptText
                  size={32}
                  color="#94A3B8"
                  strokeWidth={1.5}
                />

                <Text style={styles.emptyTitle}>
                  Aucune transaction
                </Text>

                <Text style={styles.emptyDescription}>
                  Vos opérations financières
                  apparaîtront ici.
                </Text>

              </View>

            ) : (

              transactions.map(
                (transaction, index) => (

                  <TransactionItem
                    key={transaction.id}
                    transaction={transaction}
                    last={
                      index ===
                      transactions.length - 1
                    }
                  />

                ),
              )

            )}

          </View>

          {/* INFORMATIONS */}

          <View style={styles.securityCard}>

            <ShieldCheck
              size={20}
              color={COLORS.primary}
            />

            <Text style={styles.securityText}>
              Les commissions sont réservées lors
              de l&apos;acceptation et débitées
              uniquement à la fin de la prestation.
            </Text>

          </View>

        </ScrollView>

      ) : null}

      <PaySiraRechargeModal visible={rechargeModal} onClose={() => setRechargeModal(false)} onRefresh={refresh} />

    </SafeAreaView>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 11,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.white,
  },

  headerContent: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.navy,
  },

  headerSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 3,
  },

  scrollContent: {
    padding: 15,
    paddingBottom: 30,
    gap: 13,
  },

  // CARTE DU SOLDE

  balanceCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 21,
    padding: 18,
    overflow: "hidden",
  },

  balanceDecoration: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#FFFFFF08",
    right: -65,
    top: -85,
  },

  balanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  balanceLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  balanceLabel: {
    color: "#CBD5E1",
    fontSize: 13,
    fontWeight: "500",
  },

  eyeButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFFFFF15",
    alignItems: "center",
    justifyContent: "center",
  },

  mainAmountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
    marginTop: 10,
  },

  mainAmount: {
    flexShrink: 1,
    fontSize: 35,
    fontWeight: "800",
    color: COLORS.white,
    letterSpacing: -1,
  },

  currency: {
    fontSize: 13,
    fontWeight: "600",
    color: "#CBD5E1",
  },

  balanceDivider: {
    height: 1,
    backgroundColor: "#FFFFFF20",
    marginVertical: 17,
  },

  balanceDetails: {
    flexDirection: "row",
    alignItems: "center",
  },

  balanceColumn: {
    flex: 1,
    minWidth: 0,
  },

  smallLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  smallBalanceLabel: {
    color: "#CBD5E1",
    fontSize: 11,
  },

  availableAmount: {
    color: COLORS.white,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 7,
  },

  reservedAmount: {
    color: "#FFB85C",
    fontSize: 19,
    fontWeight: "700",
    marginTop: 7,
  },

  verticalDivider: {
    width: 1,
    height: 37,
    backgroundColor: "#FFFFFF20",
    marginHorizontal: 15,
  },

  rechargeButton: {
    marginTop: 20,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.orange,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  rechargeButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },

  pressed: {
    opacity: 0.8,
  },

  // STATISTIQUES

  statsRow: {
    flexDirection: "row",
    gap: 11,
  },

  statCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 13,
  },

  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  statValue: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 10,
  },

  statLabel: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },

  // VISIBILITÉ

  infoCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  infoIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  infoContent: {
    flex: 1,
    minWidth: 0,
  },

  infoTitle: {
    fontSize: 13,
    fontWeight: "700",
  },

  infoDescription: {
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 17,
    marginTop: 4,
  },

  // ESSAI GRATUIT

  trialCard: {
    backgroundColor: COLORS.purpleLight,
    borderWidth: 1,
    borderColor: "#E9D5FF",
    borderRadius: 16,
    padding: 13,
  },

  trialHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },

  trialIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },

  trialTitle: {
    color: "#6D28D9",
    fontSize: 13,
    fontWeight: "700",
  },

  trialDescription: {
    fontSize: 11,
    lineHeight: 17,
    color: "#7C3AED",
    marginTop: 4,
  },

  trialFooter: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
  },

  trialBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  trialBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },

  trialUsedDate: {
    fontSize: 10,
    color: COLORS.purple,
  },

  // PRESTATION EN COURS

  activeWorkCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: COLORS.amberLight,
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 15,
    padding: 13,
  },

  activeWorkIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
  },

  activeWorkTitle: {
    color: "#9A3412",
    fontSize: 13,
    fontWeight: "700",
  },

  activeWorkDescription: {
    color: "#C2410C",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  activeWorkDate: {
    color: COLORS.amber,
    fontSize: 10,
    marginTop: 6,
  },

  // TRANSACTIONS

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 5,
    gap: 8,
  },

  sectionTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.navy,
  },

  seeAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },

  seeAllText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },

  transactionsCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingHorizontal: 12,
  },

  transactionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    gap: 10,
  },

  transactionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  transactionIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },

  transactionContent: {
    flex: 1,
    minWidth: 0,
  },

  transactionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.navy,
  },

  transactionDate: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },

  transactionAmount: {
    fontSize: 12,
    fontWeight: "800",
  },

  emptyTransactions: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 12,
    gap: 8,
  },

  emptyTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "700",
  },

  emptyDescription: {
    fontSize: 11,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 17,
  },

  // INFORMATIONS

  securityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.blueLight,
    padding: 13,
    borderRadius: 13,
  },

  securityText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.primary,
    lineHeight: 17,
  },

  // CHARGEMENT ET ERREUR

  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },

  loadingText: {
    marginTop: 13,
    fontSize: 13,
    color: COLORS.muted,
  },

  errorIcon: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: COLORS.redLight,
    alignItems: "center",
    justifyContent: "center",
  },

  errorTitle: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.navy,
  },

  errorText: {
    marginTop: 8,
    color: COLORS.muted,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 20,
  },

  retryButton: {
    marginTop: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
  },

  retryText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.white,
  },

  // MODALES

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },

  modalCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: COLORS.white,
    borderRadius: 23,
    padding: 23,
    alignItems: "center",
  },

  modalClose: {
    position: "absolute",
    right: 13,
    top: 13,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: COLORS.background,
  },

  modalIcon: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: COLORS.blueLight,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },

  modalTitle: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 17,
  },

  modalDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 9,
  },

  modalNotice: {
    width: "100%",
    backgroundColor: COLORS.amberLight,
    borderRadius: 12,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 17,
  },

  modalNoticeText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.amber,
    lineHeight: 17,
  },

  modalButton: {
    width: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    height: 46,
    marginTop: 20,
  },

  modalButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
});