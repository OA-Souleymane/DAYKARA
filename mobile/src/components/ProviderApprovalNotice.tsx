import { router } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import type { ProviderApprovalCheck } from "../hooks/useProviderApproval";

const COPY: Record<Exclude<ProviderApprovalCheck, "approved" | "checking" | "error">, { title: string; text: string }> = {
  incomplete: {
    title: "Votre profil est incomplet",
    text: "Complétez votre profil professionnel. Une validation par DAYKARA est nécessaire avant de recevoir ou d’accepter des missions.",
  },
  pending: {
    title: "Profil en attente de validation",
    text: "Vous pourrez recevoir des demandes et accepter des missions après la validation de votre profil par DAYKARA.",
  },
  rejected: {
    title: "Profil non validé",
    text: "Consultez le motif du refus et corrigez votre profil avant de le soumettre à une nouvelle validation.",
  },
  hidden: {
    title: "Profil masqué",
    text: "Vous ne pouvez pas recevoir de nouvelles demandes ni accepter de nouvelles missions tant que votre profil est masqué.",
  },
};

export default function ProviderApprovalNotice({
  status, error, onRetry,
}: {
  status: ProviderApprovalCheck;
  error?: string;
  onRetry: () => void;
}) {
  if (status === "approved") return null;
  if (status === "checking") return (
    <View style={styles.card}>
      <ActivityIndicator color="#005BC4" />
      <Text style={styles.text}>Vérification de votre profil...</Text>
    </View>
  );
  const copy = status === "error" ? {
    title: "Validation du profil indisponible",
    text: error || "Impossible de vérifier votre profil. Réessayez avant d’accepter une mission.",
  } : COPY[status];
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <ShieldCheck size={21} color="#B45309" />
        <Text style={styles.title}>{copy.title}</Text>
      </View>
      <Text style={styles.text}>{copy.text}</Text>
      {status === "incomplete" || status === "rejected" ? (
        <TouchableOpacity style={styles.button} onPress={() => router.push("/create-provider-profile")} accessibilityRole="button">
          <Text style={styles.buttonText}>{status === "incomplete" ? "Compléter mon profil" : "Corriger mon profil"}</Text>
        </TouchableOpacity>
      ) : status === "pending" || status === "error" ? (
        <TouchableOpacity style={styles.button} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.buttonText}>{status === "pending" ? "Actualiser le statut" : "Réessayer"}</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.button} onPress={() => router.push("/(tabs)/profile")} accessibilityRole="button">
          <Text style={styles.buttonText}>Voir mon profil</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginVertical: 10, minWidth: 0, borderWidth: 1, borderColor: "#FDE68A", backgroundColor: "#FFFBEB", borderRadius: 15, padding: 14, gap: 8 },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, minWidth: 0, color: "#92400E", fontWeight: "800", fontSize: 15 },
  text: { color: "#78350F", fontSize: 13, lineHeight: 19 },
  button: { alignSelf: "flex-start", maxWidth: "100%", borderRadius: 11, paddingHorizontal: 14, paddingVertical: 10, minHeight: 42, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#FDE68A" },
  buttonText: { color: "#92400E", fontSize: 13, fontWeight: "800", textAlign: "center" },
});
