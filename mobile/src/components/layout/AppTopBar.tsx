import { Href, router } from "expo-router";
import {
  Bell,
  EyeOff,
  Wallet,
  Settings,
  Headphones,
  Info,
  LogOut,
  LogIn,
  ChevronRight,
  Menu,
  UserRound,
  X,
} from "lucide-react-native";

import { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../../context/AuthContext";

import { useNotifications } from "../../context/NotificationsContext";

import type { Notification } from "../../services/notifications.service";
import { testAndroidNotification } from "../../services/android-push.service";

const logo = require("../../../assets/images/logoApp.png");

const COLORS = {
  primary: "#005BC4",
  dark: "#082354",
  muted: "#64748B",
  white: "#FFFFFF",
  light: "#EAF3FC",
  border: "#E8EDF4",
  background: "#F8FAFC",
};

type AppTopBarProps = {
  title?: string;
  isHome?: boolean;
};

type DialogType =
  | "LOGO"
  | "MENU"
  | "NOTIFICATIONS"
  | "SETTINGS"
  | "HELP"
  | "LOGOUT"
  | null;

function notificationDestination(item: Notification, role?: string): string | undefined {
  const data = item.data;
  if (!data) return;
  const uuid = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  if (role === "PROVIDER") {
    if (["PROVIDER_PROFILE_APPROVED", "PROVIDER_PROFILE_REJECTED", "PROVIDER_PROFILE_SUBMITTED"].includes(data.kind ?? "")) return "/(tabs)/profile";
    if (["MATCHING_MISSION_PUBLISHED", "GUEST_CONTACT_ADDED"].includes(data.kind ?? "") && uuid(data.missionId)) return `/(tabs)/mission/${data.missionId}`;
    if (data.kind === "CONTACT_REQUEST_RECEIVED" && uuid(data.contactRequestId)) return `/(tabs)/mission/demande/${data.contactRequestId}`;
  }
  if (role === "CLIENT") {
    if (data.kind === "MISSION_ACCEPTED" && uuid(data.missionId)) return `/mes-prestations/${data.missionId}?type=mission`;
    if (data.kind === "CONTACT_REQUEST_ACCEPTED" && uuid(data.contactRequestId)) return `/mes-prestations/${data.contactRequestId}?type=direct`;
  }
}
export default function AppTopBar({
  title,
  isHome = false,
}: AppTopBarProps) {
  const [dialog, setDialog] =
    useState<DialogType>(null);

  const { user, isLoggedIn, logoutUser } = useAuth();
  const { list, hidden, reason, loading, error, refresh, mark, guestSnapshot, refreshGuest, markGuest, androidPushStatus, retryAndroidPush } = useNotifications();
  useEffect(() => { if (dialog === "NOTIFICATIONS") { if (isLoggedIn) void refresh(); else void refreshGuest(); } }, [dialog, isLoggedIn, refresh, refreshGuest]);
  const unreadCount = isLoggedIn ? list.unreadCount : guestSnapshot.unread;
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [testingNotification, setTestingNotification] = useState(false);
  const [notificationTestMessage, setNotificationTestMessage] = useState("");

  const runNotificationTest = async () => {
    if (testingNotification) return;
    setTestingNotification(true);
    setNotificationTestMessage("");
    try {
      setNotificationTestMessage(await testAndroidNotification());
    } finally {
      setTestingNotification(false);
    }
  };

  const confirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logoutUser();
      setDialog(null);
      router.replace("/(tabs)" as Href);
    } catch {
      setLogoutError("Impossible de se déconnecter. Réessayez.");
    } finally {
      setLoggingOut(false);
    }
  };

  const closeDialog = () => {
    setDialog(null);
  };

  const navigateTo = (route: string) => {
    closeDialog();
    router.navigate(route as Href);
  };

  return (
    <>
      <SafeAreaView
        style={styles.safeArea}
        edges={["top"]}
      >
        <View style={styles.container}>
          {/* MENU */}

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.menuButton}
            accessibilityLabel="Ouvrir le menu"
            accessibilityRole="button"
            onPress={() => setDialog("MENU")}
          >
            <Menu
              size={26}
              strokeWidth={2}
              color={COLORS.dark}
            />
          </TouchableOpacity>

          {/* LOGO ET TITRE */}

          {isHome ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.brandContainer}
              onPress={() => setDialog("LOGO")}
            >
              <Image
                source={logo}
                style={styles.logo}
                resizeMode="contain"
              />

              <View style={styles.brandBlock}>
                <Text
                  style={styles.brand}
                  numberOfLines={1}
                >
                  DAYKARA
                </Text>

                <Text
                  style={styles.slogan}
                  numberOfLines={1}
                >
                  Le travail à portée de main
                </Text>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.pageTitleContainer}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setDialog("LOGO")}
              >
                <Image
                  source={logo}
                  style={styles.logoSmall}
                  resizeMode="contain"
                />
              </TouchableOpacity>

              <Text
                style={styles.title}
                numberOfLines={1}
              >
                {title || "DAYKARA"}
              </Text>
            </View>
          )}

          {/* NOTIFICATIONS */}

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.notificationButton}
            accessibilityLabel="Notifications"
            accessibilityRole="button"
            onPress={() =>
              setDialog("NOTIFICATIONS")
            }
          >
            <Bell
              size={22}
              strokeWidth={1.9}
              color={COLORS.dark}
            />
            {unreadCount > 0 && <View style={styles.unreadBadge}><Text style={styles.unreadText}>{unreadCount > 99 ? "99+" : unreadCount}</Text></View>}
          </TouchableOpacity>
        </View>
        {isLoggedIn && user?.role === "PROVIDER" && hidden && <View style={styles.hiddenBanner}>
          <View style={{flexDirection: "row", alignItems: "center", gap: 8}}><EyeOff size={18} color="#991B1B"/><Text style={styles.hiddenTitle}>Votre profil est masqué</Text></View>
          {!!reason && <Text style={styles.hiddenText}>{reason}</Text>}
          <Text style={styles.hiddenText}>Vous pouvez terminer vos prestations en cours.</Text>
          <TouchableOpacity onPress={() => navigateTo("/contact")}><Text style={styles.hiddenTitle}>Contacter l’assistance</Text></TouchableOpacity>
        </View>}
      </SafeAreaView>

      {/* MENU LATERAL */}

      <Modal
        visible={dialog === "MENU"}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <View style={styles.drawerOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={closeDialog}
          />

          <SafeAreaView
            style={styles.drawer}
            edges={["top", "bottom"]}
          >
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.drawerContent}>
              <TouchableOpacity style={styles.accountRow} onPress={() => navigateTo(isLoggedIn ? "/(tabs)/profile" : "/login")}>
                <View style={styles.accountAvatar}><UserRound size={30} color={COLORS.primary} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.accountName} numberOfLines={2}>{isLoggedIn ? user?.fullName || "Mon compte" : "Mon compte"}</Text>
                  <Text style={styles.accountSubtitle}>{isLoggedIn ? "Gérer mon profil" : "Se connecter"}</Text>
                </View>
                <ChevronRight size={18} color={COLORS.muted} />
              </TouchableOpacity>
              <View style={styles.separator} />
              {[
                { title: "Mon profil", icon: UserRound, action: () => navigateTo(isLoggedIn ? "/(tabs)/profile" : "/login") },
                ...(isLoggedIn && user?.role === "PROVIDER" ? [{ title: "Mon portefeuille", icon: Wallet, action: () => navigateTo("/portefeuille") }] : []),
                { title: "Notifications", icon: Bell, action: () => setDialog("NOTIFICATIONS") },
                { title: "Paramètres", icon: Settings, action: () => setDialog("SETTINGS") },
                { title: "Aide et assistance", icon: Headphones, action: () => setDialog("HELP") },
                { title: "À propos de DAYKARA", icon: Info, action: () => setDialog("LOGO") },
              ].map(({title, icon: Icon, action}) => (
                <TouchableOpacity key={title} style={styles.drawerItem} onPress={action} activeOpacity={0.7}>
                  <Icon size={21} color={COLORS.primary} strokeWidth={1.9} />
                  <Text style={styles.drawerItemText}>{title}</Text>
                  <ChevronRight size={17} color="#94A3B8" />
                </TouchableOpacity>
              ))}
              <View style={styles.separator} />
              <TouchableOpacity style={styles.drawerItem} onPress={() => { if (isLoggedIn) { setLogoutError(""); setDialog("LOGOUT"); } else navigateTo("/login"); }}>
                {isLoggedIn ? <LogOut size={21} color="#DC2626" /> : <LogIn size={21} color={COLORS.primary} />}
                <Text style={[styles.drawerItemText, {color: isLoggedIn ? "#DC2626" : COLORS.primary}]}>{isLoggedIn ? "Déconnexion" : "Connexion"}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>

      {/* AGRANDISSEMENT DU LOGO */}

      <Modal
        visible={dialog === "LOGO"}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={closeDialog}
          />

          <View style={styles.logoModal}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.closeButton}
              onPress={closeDialog}
            >
              <X
                size={22}
                color={COLORS.dark}
              />
            </TouchableOpacity>

            <Image
              source={logo}
              style={styles.largeLogo}
              resizeMode="contain"
            />

            <Text style={styles.modalBrand}>
              DAYKARA
            </Text>

            <Text style={styles.modalSlogan}>
              Solutions technologiques et logistiques
            </Text>
          </View>
        </View>
      </Modal>

      {/* NOTIFICATIONS */}

      <Modal
        visible={dialog === "NOTIFICATIONS"}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDialog}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={closeDialog}
          />

          <View style={styles.notificationModal}>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.closeButton}
              onPress={closeDialog}
            >
              <X
                size={21}
                color={COLORS.dark}
              />
            </TouchableOpacity>

            <Text style={styles.notificationTitle}>
              Notifications
            </Text>

            {!isLoggedIn ? <View style={styles.notificationEmpty}>
              {!!guestSnapshot.error && <Text style={styles.hiddenText}>{guestSnapshot.error}</Text>}
              {guestSnapshot.notices.length === 0 ? <Text style={styles.emptyText}>Aucune mission acceptée sur cet appareil.</Text> : <ScrollView style={{maxHeight: 270}}>
                {guestSnapshot.notices.map(item => <TouchableOpacity key={item.id} style={styles.notificationRow} onPress={() => { void markGuest(item.id); navigateTo("/(tabs)/mission"); }}>
                  <Text style={styles.emptyTitle}>Votre mission a été acceptée</Text>
                  <Text style={styles.emptyText}>{item.title}</Text>
                  <Text style={styles.notificationAction}>{item.needsContact ? "Renseigner mes coordonnées" : "Suivre ma mission"}</Text>
                </TouchableOpacity>)}
              </ScrollView>}<TouchableOpacity onPress={() => navigateTo("/(tabs)/mission")}><Text style={styles.notificationAction}>Suivre mes missions sans compte</Text></TouchableOpacity><TouchableOpacity onPress={() => navigateTo("/login")}><Text style={styles.notificationAction}>Se connecter</Text></TouchableOpacity></View> : <>
              <View style={{flexDirection: "row", justifyContent: "space-between", marginVertical: 12}}>
                <TouchableOpacity onPress={() => void refresh()}><Text style={styles.notificationAction}>Actualiser</Text></TouchableOpacity>
                {list.unreadCount > 0 && <TouchableOpacity onPress={() => void mark()}><Text style={styles.notificationAction}>Tout marquer comme lu</Text></TouchableOpacity>}
              </View>
              {!!error && <Text style={styles.hiddenText}>{error}</Text>}
              {loading && <ActivityIndicator color={COLORS.primary}/>}
              <ScrollView style={{maxHeight: 360}}>
                {Platform.OS === "android" && (user?.role === "CLIENT" || user?.role === "PROVIDER") && androidPushStatus.kind !== "idle" && (
                  <View style={styles.notificationRow}>
                    <Text style={styles.emptyTitle}>Notifications Android</Text>
                    <Text style={[styles.emptyText, { marginTop: 5, color: androidPushStatus.kind === "error" || androidPushStatus.kind === "permission" ? "#991B1B" : COLORS.muted }]}>
                      {androidPushStatus.message}
                    </Text>
                    {androidPushStatus.kind === "syncing" && <ActivityIndicator size="small" color={COLORS.primary} />}
                    {androidPushStatus.kind !== "unsupported" && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => void Linking.openSettings().catch(() => Alert.alert("Notifications", "Ouvrez les paramètres Android de DAYKARA."))}
                      >
                        <Text style={styles.notificationAction}>Paramètres Android (son et vibration)</Text>
                      </TouchableOpacity>
                    )}
                    {(androidPushStatus.kind === "registered" || androidPushStatus.kind === "error") && (
                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={testingNotification}
                        onPress={() => void runNotificationTest()}
                      >
                        <Text style={styles.notificationAction}>
                          {testingNotification ? "Test en cours…" : "Tester le son et la vibration"}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {!!notificationTestMessage && (
                      <Text accessibilityLiveRegion="polite" style={styles.emptyText}>{notificationTestMessage}</Text>
                    )}
                    {(androidPushStatus.kind === "error" || androidPushStatus.kind === "permission") && (
                      <TouchableOpacity onPress={retryAndroidPush}>
                        <Text style={styles.notificationAction}>Réessayer l’enregistrement</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
                {!loading && !error && list.notifications.length === 0 && <Text style={styles.emptyText}>Aucune notification.</Text>}
                {list.notifications.map(item => {
                  const destination = notificationDestination(item, user?.role);
                  return <TouchableOpacity key={item.id} disabled={!!item.readAt && !destination} onPress={() => { if (!item.readAt) void mark(item.id); if (destination) navigateTo(destination); }} style={[styles.notificationRow, !item.readAt && {backgroundColor: COLORS.light}]}>
                  <Text style={styles.emptyTitle}>{item.title}{!item.readAt ? " •" : ""}</Text>
                  <Text style={{color: COLORS.dark, fontSize: 13, marginTop: 5}}>{item.message}</Text>
                  <Text style={{color: COLORS.muted, fontSize: 11, marginTop: 7}}>{new Date(item.createdAt).toLocaleString("fr-FR")}{destination ? " · Ouvrir" : !item.readAt ? " · Marquer comme lue" : ""}</Text>
                </TouchableOpacity>; })}
              </ScrollView>
            </>}
          </View>
        </View>
      </Modal>
      <Modal visible={dialog === "SETTINGS" || dialog === "HELP" || dialog === "LOGOUT"} transparent animationType="fade" onRequestClose={() => { if (!loggingOut) closeDialog(); }}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => { if (!loggingOut) closeDialog(); }} />
          <View style={styles.notificationModal}>
            <Text style={styles.notificationTitle}>{dialog === "LOGOUT" ? "Déconnexion" : dialog === "SETTINGS" ? "Paramètres" : "Aide et assistance"}</Text>
            <Text style={styles.dialogMessage}>{dialog === "LOGOUT" ? "Voulez-vous vraiment vous déconnecter ?" : "Cette rubrique sera disponible prochainement."}</Text>
            {!!logoutError && dialog === "LOGOUT" && <Text style={{color: "#DC2626", marginBottom: 12}}>{logoutError}</Text>}
            <View style={styles.dialogActions}>
              <TouchableOpacity disabled={loggingOut} style={styles.cancelButton} onPress={closeDialog}><Text style={{color: COLORS.dark, fontWeight: "600"}}>{dialog === "LOGOUT" ? "Annuler" : "Fermer"}</Text></TouchableOpacity>
              {dialog === "LOGOUT" && <TouchableOpacity disabled={loggingOut} style={styles.logoutButton} onPress={() => void confirmLogout()}><Text style={{color: "#FFFFFF", fontWeight: "700"}}>{loggingOut ? "Patientez…" : "Déconnexion"}</Text></TouchableOpacity>}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  unreadBadge: { position: "absolute", top: 0, right: 0, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  unreadText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  hiddenBanner: { backgroundColor: "#FFF1F2", padding: 10, gap: 4, borderBottomWidth: 1, borderBottomColor: "#FECACA" },
  hiddenTitle: { color: "#991B1B", fontWeight: "700", fontSize: 13 },
  hiddenText: { color: "#991B1B", fontSize: 12 },
  notificationAction: { color: COLORS.primary, fontWeight: "600", fontSize: 12, paddingVertical: 6 },
  notificationRow: { padding: 12, borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  safeArea: {
    backgroundColor: COLORS.white,
  },

  container: {
    minHeight: 64,

    flexDirection: "row",
    alignItems: "center",

    paddingHorizontal: 12,
    paddingVertical: 8,

    gap: 10,

    backgroundColor: COLORS.white,

    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  menuButton: {
    width: 40,
    height: 44,

    flexShrink: 0,

    alignItems: "center",
    justifyContent: "center",
  },

  brandContainer: {
    flex: 1,
    minWidth: 0,

    flexDirection: "row",
    alignItems: "center",

    gap: 7,
  },

  logo: {
    width: 45,
    height: 45,
    flexShrink: 0,
  },

  brandBlock: {
    flex: 1,
    minWidth: 0,
  },

  brand: {
    color: COLORS.dark,

    fontSize: 21,
    fontWeight: "900",

    letterSpacing: 0.3,
  },

  slogan: {
    marginTop: 2,

    color: COLORS.muted,

    fontSize: 9,
    fontWeight: "500",
  },

  notificationButton: {
    width: 42,
    height: 42,

    flexShrink: 0,

    borderRadius: 21,

    backgroundColor: COLORS.light,

    alignItems: "center",
    justifyContent: "center",
  },

  pageTitleContainer: {
    flex: 1,
    minWidth: 0,

    flexDirection: "row",
    alignItems: "center",

    gap: 8,
  },

  logoSmall: {
    width: 34,
    height: 34,
  },

  title: {
    flex: 1,

    color: COLORS.dark,

    fontSize: 18,
    fontWeight: "800",
  },

  /* MENU LATERAL */

  drawerOverlay: {
    flex: 1,

    flexDirection: "row",

    backgroundColor: "rgba(8,35,84,0.45)",
  },

  drawer: {
    width: "82%",
    maxWidth: 330,

    backgroundColor: COLORS.white,

    elevation: 15,
  },

  drawerContent: { paddingHorizontal: 16, paddingVertical: 18 },
  accountRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  accountAvatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: COLORS.light, alignItems: "center", justifyContent: "center" },
  accountName: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
  accountSubtitle: { fontSize: 13, color: COLORS.muted, marginTop: 4 },
  separator: { height: 1, backgroundColor: COLORS.border, marginVertical: 14 },
  drawerItem: { minHeight: 49, flexDirection: "row", alignItems: "center", gap: 12 },
  drawerItemText: { flex: 1, fontSize: 15, color: "#0F172A", fontWeight: "500" },
  dialogMessage: { fontSize: 15, color: COLORS.muted, marginVertical: 20, lineHeight: 22 },
  dialogActions: { flexDirection: "row", gap: 10 },
  cancelButton: { flex: 1, backgroundColor: "#F1F5F9", borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },
  logoutButton: { flex: 1, backgroundColor: "#DC2626", borderRadius: 12, minHeight: 46, alignItems: "center", justifyContent: "center" },

  /* BOITES DE DIALOGUE */

  modalOverlay: {
    flex: 1,

    alignItems: "center",
    justifyContent: "center",

    paddingHorizontal: 20,

    backgroundColor: "rgba(8,35,84,0.50)",
  },

  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },

  closeButton: {
    position: "absolute",
    top: 12,
    right: 12,

    width: 38,
    height: 38,

    borderRadius: 19,

    backgroundColor: "#F1F5F9",

    alignItems: "center",
    justifyContent: "center",

    zIndex: 10,
  },

  logoModal: {
    width: "100%",
    maxWidth: 360,

    paddingHorizontal: 22,
    paddingTop: 48,
    paddingBottom: 25,

    borderRadius: 24,

    backgroundColor: COLORS.white,

    alignItems: "center",

    elevation: 12,

    shadowColor: "#0F172A",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },

  largeLogo: {
    width: "100%",
    maxWidth: 240,
    height: 220,
  },

  modalBrand: {
    marginTop: 5,

    color: COLORS.dark,

    fontSize: 25,
    fontWeight: "900",

    letterSpacing: 0.5,
  },

  modalSlogan: {
    marginTop: 6,

    color: COLORS.muted,

    fontSize: 12,
    fontWeight: "500",

    textAlign: "center",
  },

  /* NOTIFICATIONS */

  notificationModal: {
    width: "100%",
    maxWidth: 380,

    padding: 20,

    borderRadius: 22,

    backgroundColor: COLORS.white,
  },

  notificationTitle: {
    paddingRight: 40,

    color: COLORS.dark,

    fontSize: 19,
    fontWeight: "800",
  },

  notificationEmpty: {
    paddingVertical: 30,

    alignItems: "center",
  },

  emptyIcon: {
    width: 66,
    height: 66,

    marginBottom: 15,

    borderRadius: 33,

    backgroundColor: COLORS.light,

    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    color: COLORS.dark,

    fontSize: 15,
    fontWeight: "800",

    textAlign: "center",
  },

  emptyText: {
    marginTop: 7,

    color: COLORS.muted,

    fontSize: 12,
    lineHeight: 19,

    textAlign: "center",
  },
});