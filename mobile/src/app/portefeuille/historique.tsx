import {
  useCallback,
  useState,
} from "react";

import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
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
  RefreshCw,
  Wallet,
  ReceiptText,
  Smartphone,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  X,
} from "lucide-react-native";

import {
  getMyWallet,
  getMyWalletTransactions,
  getMyWalletRecharges,
  formatWalletAmount,
  formatWalletDate,
  formatWalletTransactionAmount,
  getWalletTransactionLabel,
  getWalletRechargeStatusLabel,
  type ProviderWallet,
  type WalletTransaction,
  type WalletRecharge,
  type WalletPagination,
  type WalletTransactionType,
  type WalletRechargeStatus,
} from "./../../services/wallet.service";

// =====================================================
// COULEURS
// =====================================================

const C = {
  primary: "#005BC4",
  navy: "#082354",
  orange: "#FF7800",
  background: "#F8FAFC",
  white: "#FFFFFF",
  border: "#E2E8F0",
  muted: "#64748B",
  green: "#059669",
  greenLight: "#ECFDF5",
  red: "#DC2626",
  redLight: "#FEF2F2",
  blueLight: "#EAF3FC",
  amber: "#D97706",
  amberLight: "#FFF7ED",
};

// =====================================================
// TYPES
// =====================================================

type Tab = "transactions" | "recharges";

type TransactionFilter =
  | "ALL"
  | WalletTransactionType;

type RechargeFilter =
  | "ALL"
  | WalletRechargeStatus;

type HistoryItem =
  | {
      kind: "transaction";
      data: WalletTransaction;
    }
  | {
      kind: "recharge";
      data: WalletRecharge;
    };

const PAGE_SIZE = 20;

// =====================================================
// FILTRES
// =====================================================

const TRANSACTION_FILTERS: {
  value: TransactionFilter;
  label: string;
}[] = [
  { value: "ALL", label: "Tout" },
  { value: "RECHARGE", label: "Rechargements" },
  { value: "COMMISSION", label: "Commissions" },
  { value: "ADMIN_CREDIT", label: "Crédits" },
  { value: "ADMIN_DEBIT", label: "Débits" },
  { value: "REFUND", label: "Remboursements" },
];

const RECHARGE_FILTERS: {
  value: RechargeFilter;
  label: string;
}[] = [
  { value: "ALL", label: "Tout" },
  { value: "SUCCEEDED", label: "Réussis" },
  { value: "TEST_CONFIRMED", label: "Tests" },
  { value: "PENDING", label: "En attente" },
  { value: "FAILED", label: "Échoués" },
  { value: "CANCELLED", label: "Annulés" },
];

// =====================================================
// COULEURS DES STATUTS
// =====================================================

function getRechargeColor(
  status: WalletRechargeStatus,
) {
  switch (status) {
    case "SUCCEEDED":
      return C.green;

    case "PENDING":
      return C.amber;

    case "FAILED":
      return C.red;

    default:
      return C.muted;
  }
}

// =====================================================
// LIGNE DE DÉTAIL
// =====================================================

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>
        {label}
      </Text>

      <Text
        selectable
        style={styles.detailValue}
      >
        {value}
      </Text>
    </View>
  );
}

// =====================================================
// PAGE PRINCIPALE
// =====================================================

export default function WalletHistoryScreen() {
  const [tab, setTab] =
    useState<Tab>("transactions");

  const [wallet, setWallet] =
    useState<ProviderWallet | null>(null);

  const [transactions, setTransactions] =
    useState<WalletTransaction[]>([]);

  const [recharges, setRecharges] =
    useState<WalletRecharge[]>([]);

  const [transactionFilter, setTransactionFilter] =
    useState<TransactionFilter>("ALL");

  const [rechargeFilter, setRechargeFilter] =
    useState<RechargeFilter>("ALL");

  const [page, setPage] =
    useState(1);

  const [meta, setMeta] =
    useState<WalletPagination | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [walletError, setWalletError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [selected, setSelected] =
    useState<HistoryItem | null>(null);

  // ===================================================
  // CHARGEMENT DU PORTEFEUILLE
  // ===================================================

  useFocusEffect(
    useCallback(() => {
      const controller =
        new AbortController();

      setWalletError("");

      getMyWallet(controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) {
            setWallet(result);
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            setWallet(null);

            setWalletError(
              error instanceof Error
                ? error.message
                : "Solde indisponible.",
            );
          }
        });

      return () => controller.abort();
    }, [reloadKey]),
  );

  // ===================================================
  // CHARGEMENT DE L'HISTORIQUE
  // ===================================================

  const loadHistory = useCallback(
    async (signal: AbortSignal) => {
      setError("");

      try {
        if (tab === "transactions") {
          const result =
            await getMyWalletTransactions(
              page,
              PAGE_SIZE,
              signal,
            );

          if (!signal.aborted) {
            setTransactions(result.data);

            setMeta(result.meta);
          }
        } else {
          const result =
            await getMyWalletRecharges(
              page,
              PAGE_SIZE,
              signal,
            );

          if (!signal.aborted) {
            setRecharges(result.data);

            setMeta(result.meta);
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          setError(
            error instanceof Error
              ? error.message
              : "Impossible de charger l'historique.",
          );

          setMeta(null);
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);

          setRefreshing(false);
        }
      }
    },
    [tab, page],
  );

  useFocusEffect(
    useCallback(() => {
      const controller =
        new AbortController();

      void loadHistory(
        controller.signal,
      );

      return () => controller.abort();
    }, [loadHistory, reloadKey]),
  );

  // ===================================================
  // ACTUALISATION
  // ===================================================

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
  // CHANGEMENT D'ONGLET
  // ===================================================

  function changeTab(value: Tab) {
    if (value === tab) {
      return;
    }

    setLoading(true);

    setMeta(null);

    setPage(1);

    setTransactionFilter("ALL");

    setRechargeFilter("ALL");

    setTab(value);
  }

  // ===================================================
  // PAGINATION
  // ===================================================

  function changePage(value: number) {
    if (
      value < 1 ||
      !meta ||
      value > meta.totalPages ||
      value === page
    ) {
      return;
    }

    setLoading(true);

    setPage(value);
  }

  // ===================================================
  // FILTRAGE DE LA PAGE COURANTE
  // ===================================================

  const filteredTransactions =
    transactions.filter(
      (transaction) =>
        transactionFilter === "ALL" ||
        transaction.type === transactionFilter,
    );

  const filteredRecharges =
    recharges.filter(
      (recharge) =>
        rechargeFilter === "ALL" ||
        recharge.status === rechargeFilter,
    );

  const items: HistoryItem[] =
    tab === "transactions"
      ? filteredTransactions.map(
          (data) => ({
            kind: "transaction" as const,
            data,
          }),
        )
      : filteredRecharges.map(
          (data) => ({
            kind: "recharge" as const,
            data,
          }),
        );

  const filterActive =
    tab === "transactions"
      ? transactionFilter !== "ALL"
      : rechargeFilter !== "ALL";

  // ===================================================
  // CARTE D'UNE TRANSACTION
  // ===================================================

  function renderTransaction(
    transaction: WalletTransaction,
  ) {
    const credit =
      transaction.direction === "CREDIT";

    const Icon = credit
      ? ArrowDownLeft
      : ArrowUpRight;

    const color = credit
      ? C.green
      : C.red;

    return (
      <Pressable
        onPress={() =>
          setSelected({
            kind: "transaction",
            data: transaction,
          })
        }
        style={({ pressed }) => [
          styles.itemCard,
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[
            styles.itemIcon,
            {
              backgroundColor: credit
                ? C.greenLight
                : C.redLight,
            },
          ]}
        >
          <Icon
            size={21}
            color={color}
          />
        </View>

        <View style={styles.itemContent}>
          <Text
            numberOfLines={2}
            style={styles.itemTitle}
          >
            {getWalletTransactionLabel(
              transaction.type,
            )}
          </Text>

          <Text style={styles.itemDate}>
            {formatWalletDate(
              transaction.createdAt,
            )}
          </Text>
        </View>

        <Text
          style={[
            styles.itemAmount,
            { color },
          ]}
        >
          {formatWalletTransactionAmount(
            transaction,
          )}
        </Text>

        <ChevronRight
          size={15}
          color="#94A3B8"
        />
      </Pressable>
    );
  }

  // ===================================================
  // CARTE D'UN RECHARGEMENT
  // ===================================================

  function renderRecharge(
    recharge: WalletRecharge,
  ) {
    const color = getRechargeColor(
      recharge.status,
    );

    return (
      <Pressable
        onPress={() =>
          setSelected({
            kind: "recharge",
            data: recharge,
          })
        }
        style={({ pressed }) => [
          styles.itemCard,
          pressed && styles.pressed,
        ]}
      >
        <View
          style={[
            styles.itemIcon,
            {
              backgroundColor:
                C.blueLight,
            },
          ]}
        >
          <Smartphone
            size={21}
            color={C.primary}
          />
        </View>

        <View style={styles.itemContent}>
          <Text style={styles.itemTitle}>
            {recharge.operator}
          </Text>

          <Text style={styles.itemDate}>
            {formatWalletDate(
              recharge.createdAt,
            )}
          </Text>
        </View>

        <View style={styles.rechargeRight}>
          <Text
            style={[
              styles.itemAmount,
              { color: C.navy },
            ]}
          >
            {formatWalletAmount(
              recharge.amount,
            )}
          </Text>

          <Text
            style={[
              styles.rechargeStatus,
              { color },
            ]}
          >
            {getWalletRechargeStatusLabel(
              recharge.status,
            )}
          </Text>
        </View>

        <ChevronRight
          size={15}
          color="#94A3B8"
        />
      </Pressable>
    );
  }

  // ===================================================
  // EN-TÊTE DE LA LISTE
  // ===================================================

  function renderListHeader() {
    return (
      <View style={styles.listHeader}>

        {/* SOLDE */}

        {wallet ? (
          <View style={styles.balanceCard}>
            <View style={styles.balanceHeader}>
              <Text style={styles.balanceLabel}>
                Solde disponible
              </Text>

              <Wallet
                size={21}
                color="#CBD5E1"
              />
            </View>

            <Text style={styles.balanceAmount}>
              {formatWalletAmount(
                wallet.availableBalance,
              )}
            </Text>

            <View style={styles.balanceDivider} />

            <View style={styles.balanceBottom}>
              <Text style={styles.balanceLabel}>
                Solde réservé
              </Text>

              <Text style={styles.reservedAmount}>
                {formatWalletAmount(
                  wallet.reservedBalance,
                )}
              </Text>
            </View>
          </View>
        ) : walletError ? (
          <View style={styles.notice}>
            <AlertCircle
              size={17}
              color={C.amber}
            />

            <Text style={styles.noticeText}>
              {walletError}
            </Text>
          </View>
        ) : null}

        {/* ONGLETS */}

        <View style={styles.tabs}>

          <Pressable
            onPress={() =>
              changeTab("transactions")
            }
            style={[
              styles.tab,
              tab === "transactions" &&
                styles.activeTab,
            ]}
          >
            <ReceiptText
              size={17}
              color={
                tab === "transactions"
                  ? C.white
                  : C.muted
              }
            />

            <Text
              style={[
                styles.tabText,
                tab === "transactions" &&
                  styles.activeTabText,
              ]}
            >
              Transactions
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              changeTab("recharges")
            }
            style={[
              styles.tab,
              tab === "recharges" &&
                styles.activeTab,
            ]}
          >
            <Smartphone
              size={17}
              color={
                tab === "recharges"
                  ? C.white
                  : C.muted
              }
            />

            <Text
              style={[
                styles.tabText,
                tab === "recharges" &&
                  styles.activeTabText,
              ]}
            >
              Rechargements
            </Text>
          </Pressable>

        </View>

        {/* FILTRES */}

        <Text style={styles.filterLabel}>
          Filtrer les opérations
        </Text>

        <View style={styles.filters}>

          {tab === "transactions"
            ? TRANSACTION_FILTERS.map(
                (filter) => {
                  const active =
                    transactionFilter ===
                    filter.value;

                  return (
                    <Pressable
                      key={filter.value}
                      onPress={() =>
                        setTransactionFilter(
                          filter.value,
                        )
                      }
                      style={[
                        styles.filter,
                        active &&
                          styles.activeFilter,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          active &&
                            styles.activeFilterText,
                        ]}
                      >
                        {filter.label}
                      </Text>
                    </Pressable>
                  );
                },
              )
            : RECHARGE_FILTERS.map(
                (filter) => {
                  const active =
                    rechargeFilter ===
                    filter.value;

                  return (
                    <Pressable
                      key={filter.value}
                      onPress={() =>
                        setRechargeFilter(
                          filter.value,
                        )
                      }
                      style={[
                        styles.filter,
                        active &&
                          styles.activeFilter,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          active &&
                            styles.activeFilterText,
                        ]}
                      >
                        {filter.label}
                      </Text>
                    </Pressable>
                  );
                },
              )}

        </View>

        {filterActive && (
          <Text style={styles.filterNotice}>
            Le filtre s&apos;applique aux
            opérations de la page actuelle.
          </Text>
        )}

        {/* NOMBRE D'OPÉRATIONS */}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {tab === "transactions"
              ? "Mes transactions"
              : "Mes rechargements"}
          </Text>

          {meta && !loading && (
            <Text style={styles.totalLabel}>
              {meta.total} opération(s)
            </Text>
          )}
        </View>

      </View>
    );
  }

  // ===================================================
  // ÉTAT VIDE / CHARGEMENT / ERREUR
  // ===================================================

  function renderEmpty() {
    if (loading) {
      return (
        <View style={styles.empty}>
          <ActivityIndicator
            size="large"
            color={C.primary}
          />

          <Text style={styles.emptyDescription}>
            Chargement...
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.empty}>
          <AlertCircle
            size={32}
            color={C.red}
          />

          <Text style={styles.emptyTitle}>
            Chargement impossible
          </Text>

          <Text style={styles.emptyDescription}>
            {error}
          </Text>

          <Pressable
            onPress={retry}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>
              Réessayer
            </Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <ReceiptText
            size={30}
            color="#94A3B8"
          />
        </View>

        <Text style={styles.emptyTitle}>
          Aucune opération
        </Text>

        <Text style={styles.emptyDescription}>
          {filterActive
            ? "Aucune opération ne correspond à ce filtre sur cette page."
            : "Vos opérations financières apparaîtront ici."}
        </Text>
      </View>
    );
  }

  // ===================================================
  // PAGINATION
  // ===================================================

  function renderFooter() {
    if (
      loading ||
      error ||
      !meta ||
      meta.totalPages <= 1
    ) {
      return null;
    }

    return (
      <View style={styles.pagination}>

        <Pressable
          disabled={!meta.hasPreviousPage}
          onPress={() =>
            changePage(page - 1)
          }
          style={[
            styles.paginationButton,
            !meta.hasPreviousPage &&
              styles.disabled,
          ]}
        >
          <ChevronLeft
            size={18}
            color={C.primary}
          />
        </Pressable>

        <Text style={styles.paginationText}>
          Page {meta.page} sur {meta.totalPages}
        </Text>

        <Pressable
          disabled={!meta.hasNextPage}
          onPress={() =>
            changePage(page + 1)
          }
          style={[
            styles.paginationButton,
            !meta.hasNextPage &&
              styles.disabled,
          ]}
        >
          <ChevronRight
            size={18}
            color={C.primary}
          />
        </Pressable>

      </View>
    );
  }

  // ===================================================
  // DÉTAIL D'UNE OPÉRATION
  // ===================================================

  function renderDetails() {
    if (!selected) {
      return null;
    }

    if (selected.kind === "transaction") {
      const transaction = selected.data;

      const credit =
        transaction.direction === "CREDIT";

      return (
        <>
          <View
            style={[
              styles.detailIcon,
              {
                backgroundColor: credit
                  ? C.greenLight
                  : C.redLight,
              },
            ]}
          >
            {credit ? (
              <ArrowDownLeft
                size={29}
                color={C.green}
              />
            ) : (
              <ArrowUpRight
                size={29}
                color={C.red}
              />
            )}
          </View>

          <Text style={styles.modalTitle}>
            {getWalletTransactionLabel(
              transaction.type,
            )}
          </Text>

          <Text
            style={[
              styles.detailAmount,
              {
                color: credit
                  ? C.green
                  : C.red,
              },
            ]}
          >
            {formatWalletTransactionAmount(
              transaction,
            )}
          </Text>

          <View style={styles.detailsBox}>

            <DetailRow
              label="Date"
              value={formatWalletDate(
                transaction.createdAt,
              )}
            />

            <DetailRow
              label="Type"
              value={
                credit ? "Crédit" : "Débit"
              }
            />

            <DetailRow
              label="Solde avant"
              value={formatWalletAmount(
                transaction.balanceBefore,
              )}
            />

            <DetailRow
              label="Solde après"
              value={formatWalletAmount(
                transaction.balanceAfter,
              )}
            />

            <DetailRow
              label="Référence"
              value={transaction.id}
            />

            {transaction.missionId && (
              <DetailRow
                label="Mission"
                value={transaction.missionId}
              />
            )}

            {transaction.contactRequestId && (
              <DetailRow
                label="Demande directe"
                value={
                  transaction.contactRequestId
                }
              />
            )}

            {transaction.description && (
              <View style={styles.descriptionBox}>
                <Text style={styles.detailLabel}>
                  Description
                </Text>

                <Text style={styles.descriptionText}>
                  {transaction.description}
                </Text>
              </View>
            )}

          </View>
        </>
      );
    }

    const recharge = selected.data;

    return (
      <>
        <View
          style={[
            styles.detailIcon,
            {
              backgroundColor: C.blueLight,
            },
          ]}
        >
          <Smartphone
            size={29}
            color={C.primary}
          />
        </View>

        <Text style={styles.modalTitle}>
          Rechargement
        </Text>

        <Text
          style={[
            styles.detailAmount,
            { color: C.navy },
          ]}
        >
          {formatWalletAmount(
            recharge.amount,
          )}
        </Text>

        <Text
          style={[
            styles.detailStatus,
            {
              color: getRechargeColor(
                recharge.status,
              ),
            },
          ]}
        >
          {getWalletRechargeStatusLabel(
            recharge.status,
          )}
        </Text>

        <View style={styles.detailsBox}>

          <DetailRow
            label="Opérateur"
            value={recharge.operator}
          />

          <DetailRow
            label="Référence"
            value={recharge.reference}
          />

          <DetailRow
            label="Date de création"
            value={formatWalletDate(
              recharge.createdAt,
            )}
          />

          <DetailRow
            label="Date de paiement"
            value={formatWalletDate(
              recharge.paidAt,
            )}
          />

          <DetailRow
            label="Statut"
            value={getWalletRechargeStatusLabel(
              recharge.status,
            )}
          />

        </View>
      </>
    );
  }

  // ===================================================
  // AFFICHAGE PRINCIPAL
  // ===================================================

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "bottom"]}
    >

      {/* HEADER */}

      <View style={styles.header}>

        <Pressable
          accessibilityLabel="Retour"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("./portefeuille");
            }
          }}
          style={styles.headerButton}
        >
          <ArrowLeft
            size={22}
            color={C.navy}
          />
        </Pressable>

        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>
            Historique
          </Text>

          <Text style={styles.headerSubtitle}>
            Mes opérations financières
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Actualiser"
          onPress={refresh}
          disabled={refreshing}
          style={styles.headerButton}
        >
          {refreshing ? (
            <ActivityIndicator
              size="small"
              color={C.primary}
            />
          ) : (
            <RefreshCw
              size={19}
              color={C.primary}
            />
          )}
        </Pressable>

      </View>

      {/* LISTE */}

      <FlatList<HistoryItem>
        data={
          loading || error
            ? []
            : items
        }
        keyExtractor={(item) =>
          `${item.kind}-${item.data.id}`
        }
        renderItem={({ item }) =>
          item.kind === "transaction"
            ? renderTransaction(item.data)
            : renderRecharge(item.data)
        }
        ListHeaderComponent={
          renderListHeader()
        }
        ListEmptyComponent={
          renderEmpty()
        }
        ListFooterComponent={
          renderFooter()
        }
        contentContainerStyle={
          styles.listContent
        }
        ItemSeparatorComponent={() => (
          <View style={styles.separator} />
        )}
        refreshing={refreshing}
        onRefresh={refresh}
        showsVerticalScrollIndicator={false}
      />

      {/* DÉTAILS */}

      <Modal
        visible={selected !== null}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setSelected(null)
        }
      >
        <View style={styles.modalOverlay}>

          <View style={styles.modalCard}>

            <Pressable
              accessibilityLabel="Fermer"
              onPress={() =>
                setSelected(null)
              }
              style={styles.modalClose}
            >
              <X
                size={22}
                color={C.muted}
              />
            </Pressable>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={
                styles.modalContent
              }
            >
              {renderDetails()}
            </ScrollView>

            <Pressable
              onPress={() =>
                setSelected(null)
              }
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>
                Fermer
              </Text>
            </Pressable>

          </View>

        </View>
      </Modal>

    </SafeAreaView>
  );
}

// =====================================================
// STYLES
// =====================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: C.background,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 11,
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.navy,
  },

  headerSubtitle: {
    fontSize: 11,
    color: C.muted,
    marginTop: 3,
  },

  listContent: {
    padding: 15,
    paddingBottom: 30,
  },

  listHeader: {
    gap: 13,
    marginBottom: 12,
  },

  // SOLDE

  balanceCard: {
    backgroundColor: C.navy,
    borderRadius: 18,
    padding: 17,
  },

  balanceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  balanceLabel: {
    color: "#CBD5E1",
    fontSize: 12,
  },

  balanceAmount: {
    color: C.white,
    fontSize: 29,
    fontWeight: "800",
    marginTop: 9,
  },

  balanceDivider: {
    height: 1,
    backgroundColor: "#FFFFFF20",
    marginVertical: 12,
  },

  balanceBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  reservedAmount: {
    color: "#FFB85C",
    fontSize: 13,
    fontWeight: "700",
  },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: C.amberLight,
    borderRadius: 12,
  },

  noticeText: {
    flex: 1,
    fontSize: 11,
    color: C.amber,
  },

  // ONGLETS

  tabs: {
    flexDirection: "row",
    padding: 4,
    backgroundColor: "#E8EEF5",
    borderRadius: 13,
    gap: 4,
  },

  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 12,
    borderRadius: 10,
  },

  activeTab: {
    backgroundColor: C.primary,
  },

  tabText: {
    fontSize: 11,
    fontWeight: "600",
    color: C.muted,
  },

  activeTabText: {
    color: C.white,
  },

  // FILTRES

  filterLabel: {
    fontSize: 12,
    color: C.navy,
    fontWeight: "700",
  },

  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },

  filter: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },

  activeFilter: {
    backgroundColor: C.blueLight,
    borderColor: C.primary,
  },

  filterText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "500",
  },

  activeFilterText: {
    color: C.primary,
    fontWeight: "700",
  },

  filterNotice: {
    fontSize: 10,
    color: C.muted,
    lineHeight: 15,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 3,
    gap: 8,
  },

  sectionTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "800",
  },

  totalLabel: {
    color: C.muted,
    fontSize: 11,
  },

  // OPÉRATIONS

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 11,
    gap: 9,
  },

  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  itemContent: {
    flex: 1,
    minWidth: 0,
  },

  itemTitle: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "700",
  },

  itemDate: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },

  itemAmount: {
    fontSize: 12,
    fontWeight: "800",
  },

  rechargeRight: {
    alignItems: "flex-end",
    gap: 4,
  },

  rechargeStatus: {
    fontSize: 10,
    fontWeight: "600",
  },

  separator: {
    height: 9,
  },

  pressed: {
    opacity: 0.7,
  },

  // PAGINATION

  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 18,
    marginTop: 20,
  },

  paginationButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },

  paginationText: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "600",
  },

  disabled: {
    opacity: 0.35,
  },

  // ÉTAT VIDE

  empty: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 25,
    alignItems: "center",
    gap: 10,
  },

  emptyIcon: {
    width: 60,
    height: 60,
    backgroundColor: C.background,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "700",
  },

  emptyDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },

  // MODAL

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  modalCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "88%",
    backgroundColor: C.white,
    borderRadius: 22,
    padding: 19,
  },

  modalClose: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },

  modalContent: {
    alignItems: "center",
    paddingTop: 8,
  },

  detailIcon: {
    width: 62,
    height: 62,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 13,
    textAlign: "center",
  },

  detailAmount: {
    fontSize: 26,
    fontWeight: "800",
    marginTop: 9,
  },

  detailStatus: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 7,
  },

  detailsBox: {
    width: "100%",
    backgroundColor: C.background,
    borderRadius: 13,
    paddingHorizontal: 12,
    marginTop: 19,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },

  detailLabel: {
    color: C.muted,
    fontSize: 11,
    flexShrink: 0,
  },

  detailValue: {
    flex: 1,
    color: C.navy,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
  },

  descriptionBox: {
    paddingVertical: 12,
    gap: 7,
  },

  descriptionText: {
    color: C.navy,
    fontSize: 12,
    lineHeight: 18,
  },

  primaryButton: {
    backgroundColor: C.primary,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    paddingHorizontal: 20,
    marginTop: 15,
  },

  primaryButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "700",
  },
});