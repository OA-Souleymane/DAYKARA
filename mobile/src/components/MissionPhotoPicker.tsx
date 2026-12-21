import { useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Camera, ImagePlus, Trash2 } from "lucide-react-native";
import { selectMissionPhoto, type MissionPhotoInput } from "../services/mission-photo.service";

type Props = {
  value: MissionPhotoInput | null;
  onChange: (photo: MissionPhotoInput | null) => void;
  onBusyChange: (busy: boolean) => void;
  disabled?: boolean;
};

export default function MissionPhotoPicker({ value, onChange, onBusyChange, disabled = false }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function pick(camera: boolean) {
    if (disabled || lock.current) return;
    lock.current = true;
    setError("");
    setBusy(true);
    onBusyChange(true);
    try {
      const chosen = await selectMissionPhoto(camera);
      if (chosen) onChange(chosen);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de sélectionner une photo.");
    } finally {
      lock.current = false;
      setBusy(false);
      onBusyChange(false);
    }
  }
  const blocked = disabled || busy;
  return <View style={styles.card}>
    <Text style={styles.title}>Photo de la mission (facultative)</Text>
    <Text style={styles.muted}>1 photo maximum. Cette photo sera publique. Évitez les informations personnelles.</Text>
    {value && <>
      <Image source={{ uri: value.uri }} style={styles.preview} resizeMode="contain" accessibilityLabel="Aperçu de la photo" />
      <View style={styles.row}>
        <Text style={styles.muted}>{Math.ceil(value.size / 1024)} Ko avant envoi</Text>
        <Pressable disabled={blocked} onPress={() => { onChange(null); setError(""); }} style={styles.action} accessibilityRole="button">
          <Trash2 size={16} color="#DC2626" /><Text style={styles.remove}>Retirer</Text>
        </Pressable>
      </View>
    </>}
    <View style={styles.row}>
      <Pressable disabled={blocked} onPress={() => void pick(false)} accessibilityRole="button" style={[styles.action, styles.pick, blocked && styles.disabled]}>
        <ImagePlus size={17} color="#005BC4" /><Text style={styles.actionText}>{value ? "Changer" : "Galerie"}</Text>
      </Pressable>
      <Pressable disabled={blocked} onPress={() => void pick(true)} accessibilityRole="button" style={[styles.action, styles.pick, blocked && styles.disabled]}>
        <Camera size={17} color="#005BC4" /><Text style={styles.actionText}>Appareil photo</Text>
      </Pressable>
    </View>
    {busy && <View style={styles.action}><ActivityIndicator color="#005BC4" /><Text style={styles.muted}>Préparation de la photo…</Text></View>}
    {!!error && <Text accessibilityRole="alert" style={styles.remove}>{error}</Text>}
  </View>;
}
const styles = StyleSheet.create({
  card: { marginVertical: 12, padding: 12, borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 16, gap: 10, backgroundColor: "#FFFFFF" },
  title: { fontSize: 14, fontWeight: "800", color: "#0F172A" },
  muted: { fontSize: 12, color: "#64748B", lineHeight: 18, flexShrink: 1 },
  preview: { width: "100%", height: 170, borderRadius: 12, backgroundColor: "#F1F5F9" },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  action: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  pick: { flexGrow: 1, paddingHorizontal: 12, borderRadius: 12, backgroundColor: "#EAF3FC" },
  actionText: { color: "#005BC4", fontWeight: "700", fontSize: 13 },
  remove: { color: "#DC2626", fontSize: 13, fontWeight: "600" },
  disabled: { opacity: .5 },
});
