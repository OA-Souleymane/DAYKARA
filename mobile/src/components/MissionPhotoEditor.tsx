import { useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Edit3, Trash2 } from "lucide-react-native";
import MissionPhotoPicker from "./MissionPhotoPicker";
import { updateMission, type Mission } from "../services/missions.service";
import type { MissionPhotoInput } from "../services/mission-photo.service";

export default function MissionPhotoEditor({ mission, onUpdated }: { mission: Mission; onUpdated: (mission: Mission) => void }) {
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState<MissionPhotoInput | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function save(remove = false) {
    if (lock.current || photoBusy || (!photo && !remove)) return;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const updated = await updateMission(mission.id, remove ? { removePhoto: true } : { photo: photo! });
      onUpdated(updated);
      setEditing(false);
      setPhoto(null);
      setConfirmRemove(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de modifier la photo.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  const blocked = saving || photoBusy;
  return <View style={styles.card}>
    {!editing ? <Pressable style={styles.action} accessibilityRole="button" onPress={() => { setEditing(true); setError(""); }}>
      <Edit3 size={16} color="#005BC4" /><Text style={styles.link}>{mission.imageUrl ? "Modifier la photo" : "Ajouter une photo"}</Text>
    </Pressable> : <>
      <MissionPhotoPicker value={photo} onChange={setPhoto} onBusyChange={setPhotoBusy} disabled={saving} />
      <Pressable disabled={blocked || !photo} style={[styles.primary, (blocked || !photo) && styles.disabled]} onPress={() => void save()} accessibilityRole="button">
        <Text style={styles.white}>Enregistrer la photo</Text>
      </Pressable>
      {mission.imageUrl && <Pressable disabled={blocked} style={styles.action} accessibilityRole="button" onPress={() => { if (confirmRemove) void save(true); else setConfirmRemove(true); }}>
        <Trash2 size={16} color="#DC2626" /><Text style={styles.danger}>{confirmRemove ? "Confirmer la suppression" : "Supprimer la photo actuelle"}</Text>
      </Pressable>}
      <Pressable disabled={blocked} style={styles.action} onPress={() => { setEditing(false); setPhoto(null); setConfirmRemove(false); setError(""); }} accessibilityRole="button"><Text style={styles.link}>Annuler</Text></Pressable>
      {saving && <ActivityIndicator color="#005BC4" />}
      {!!error && <Text accessibilityRole="alert" style={styles.danger}>{error}</Text>}
    </>}
  </View>;
}
const styles = StyleSheet.create({
  card: { marginBottom: 10, gap: 5 },
  action: { flexDirection: "row", flexWrap: "wrap", gap: 6, padding: 12, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: "#005BC4", padding: 14, alignItems: "center", borderRadius: 12 },
  link: { color: "#005BC4", fontWeight: "700" },
  white: { color: "#FFFFFF", fontWeight: "800" },
  danger: { color: "#DC2626", fontWeight: "600" },
  disabled: { opacity: .5 },
});
