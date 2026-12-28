import { useEffect, useRef, useState } from "react";
import { AppState, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { router, usePathname } from "expo-router";
import { BriefcaseBusiness, X } from "lucide-react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import { getMyProviderProfileOrNull, isProviderProfileComplete } from "../services/provider-profile-completion";

// Une seule vérification par compte et ouverture de l'application.
// Le rappel attend la fin du contrôle juridique (enabled).
export default function ProviderProfileReminder({ enabled }: { enabled: boolean }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const id = !loading && user?.role === "PROVIDER" && user.isEmailVerified ? user.id : null;
  const [opening, setOpening] = useState(0);
  const [active, setActive] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const [prompt, setPrompt] = useState<string | null>(null);
  const checked = useRef<string | null>(null);
  const backgrounded = useRef(AppState.currentState === "background");
  const key = id ? id + ":" + opening : null;
  const inEditor = pathname === "/create-provider-profile";
  // Ne pas ouvrir la boîte par-dessus OTP, connexion, inscription ou documents.
  const blockedRoute = !pathname || ["/login", "/register", "/verify-otp"].includes(pathname) ||
    pathname.startsWith("/documents-juridiques");

  useEffect(() => {
    checked.current = null;
    setPrompt(null);
  }, [id]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", next => {
      if (next === "background") {
        backgrounded.current = true;
        setActive(false);
        setPrompt(null);
      } else if (next === "active") {
        if (backgrounded.current) {
          backgrounded.current = false;
          setOpening(n => n + 1);
        }
        setActive(true);
      } else {
        // Une interruption système (ex. permission GPS) n'est pas
        // automatiquement considérée comme une nouvelle ouverture.
        setActive(false);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!key || !enabled || !active) return;
    if (inEditor) {
      // Déjà en train de compléter le profil, ne pas interrompre.
      checked.current = key;
      setPrompt(null);
      return;
    }
    if (blockedRoute || checked.current === key) return;
    let cancelled = false;
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    void getMyProviderProfileOrNull().then(profile => {
      if (cancelled) return;
      if (isProviderProfileComplete(profile)) {
        checked.current = key;
        setPrompt(null);
        return;
      }
      // Laisser la fenêtre juridique se fermer avant de présenter une autre Modal.
      showTimer = setTimeout(() => {
        if (cancelled) return;
        checked.current = key;
        setPrompt(key);
      }, 350);
    }).catch(() => {
      if (cancelled) return;
      // Une panne ou un 401 n'est pas la preuve d'un profil incomplet.
      checked.current = key;
      setPrompt(null);
    });
    return () => {
      cancelled = true;
      if (showTimer !== undefined) clearTimeout(showTimer);
    };
  }, [key, enabled, active, inEditor, blockedRoute]);

  const visible = !!key && prompt === key && enabled && active && !inEditor && !blockedRoute;

  function dismiss() {
    setPrompt(null);
  }

  function openEditor() {
    dismiss();
    router.push("/create-provider-profile");
  }

  return (
    <Modal visible={visible} transparent animationType="fade"
      statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
      <SafeAreaProvider style={styles.provider}>
        <SafeAreaView style={styles.overlay} edges={["top", "bottom", "left", "right"]}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.center}
            keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.card} accessibilityViewIsModal>
              <TouchableOpacity style={styles.close} onPress={dismiss} accessibilityRole="button"
                accessibilityLabel="Fermer le rappel">
                <X size={21} color="#475569" />
              </TouchableOpacity>
              <View style={styles.icon}><BriefcaseBusiness size={27} color="#005BC4" /></View>
              <Text style={styles.title}>Votre profil est incomplet</Text>
              <Text style={styles.text}>Renseignez votre activité pour soumettre votre profil à la validation de DAYKARA.</Text>
              <TouchableOpacity style={styles.primary} onPress={openEditor} accessibilityRole="button">
                <Text style={styles.primaryText}>Compléter mon profil</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.later} onPress={dismiss} accessibilityRole="button">
                <Text style={styles.laterText}>Plus tard</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
const styles = StyleSheet.create({
  provider: { flex: 1 },
  overlay: { flex: 1, backgroundColor: "rgba(15,23,42,0.44)" },
  scroll: { flex: 1 },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  card: { width: "100%", maxWidth: 400, borderRadius: 24, backgroundColor: "#FFFFFF", padding: 22, gap: 10, alignItems: "center" },
  close: { position: "absolute", right: 11, top: 11, width: 39, height: 39, borderRadius: 20, backgroundColor: "#F1F5F9", alignItems: "center", justifyContent: "center" },
  icon: { width: 58, height: 58, borderRadius: 19, backgroundColor: "#EAF3FC", alignItems: "center", justifyContent: "center", marginTop: 8 },
  title: { fontWeight: "900", fontSize: 20, color: "#0F172A", textAlign: "center" },
  text: { color: "#64748B", fontSize: 14, lineHeight: 21, textAlign: "center", marginBottom: 6 },
  primary: { width: "100%", minHeight: 48, padding: 12, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#005BC4" },
  primaryText: { fontSize: 14, fontWeight: "800", color: "#FFFFFF", textAlign: "center" },
  later: { width: "100%", minHeight: 43, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: "#F1F5F9" },
  laterText: { color: "#475569", fontSize: 14, fontWeight: "700" },
});
