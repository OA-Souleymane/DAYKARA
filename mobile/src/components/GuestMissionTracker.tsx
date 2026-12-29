import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { sendGuestMissionContact } from "../services/guest-mission-tracking";

import { useNotifications } from "../context/NotificationsContext";

export default function GuestMissionTracker({ refreshKey }: { refreshKey: number }) {
  const { guestSnapshot, refreshGuest: refresh } = useNotifications();
  const { rows, total, error } = guestSnapshot;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const mounted = useRef(false);
  const lock = useRef(false);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => { mounted.current = false; };
  }, [refresh, refreshKey]);
  async function submit(id: string) {
    const value = drafts[id]?.trim() || "";
    if (lock.current || value.length < 3) return;
    lock.current = true; setBusy(id); setMessage("");
    try {
      await sendGuestMissionContact(id, value);
      if (mounted.current) {
        setDrafts(old => ({ ...old, [id]: "" }));
        await refresh();
        if (mounted.current) setMessage("Coordonnées transmises au prestataire.");
      }
    } catch (e) {
      if (mounted.current) setMessage(e instanceof Error ? e.message : "Envoi impossible.");
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(null);
    }
  }
  if (!total && !rows.length && !message && !error) return null;
  return <View style={styles.box}>
    <View style={styles.header}><Text style={styles.title}>Mes missions sans compte</Text><TouchableOpacity onPress={() => void refresh()}><Text style={styles.link}>Actualiser</Text></TouchableOpacity></View>
    <Text style={styles.note}>Suivi privé sur cet appareil. Ne supprimez pas les données de l’application.</Text>
    {rows.map(row => <View key={row.id} style={styles.row}>
      <Text style={styles.name}>{row.title}</Text>
      <Text style={[styles.status, row.status === "IN_PROGRESS" && { color: "#15803d" }]}>
        {row.status === "PUBLISHED" ? "En attente d’un prestataire" : row.status === "IN_PROGRESS" ? "Mission acceptée !" : row.status === "COMPLETED" ? "Mission terminée" : row.status === "CANCELLED" ? "Mission annulée" : "En attente"}
      </Text>
      {row.needsContact && <>
        <Text style={styles.note}>Un prestataire a accepté votre mission. Indiquez comment il peut vous joindre si nécessaire.</Text>
        <TextInput style={styles.input} value={drafts[row.id] ?? ""} onChangeText={text => setDrafts(old => ({ ...old, [row.id]: text }))}
          placeholder="Téléphone, email, WhatsApp ou autre…" placeholderTextColor="#64748B" multiline maxLength={500} editable={!busy}
          accessibilityLabel="Coordonnées privées pour le prestataire" />
        <TouchableOpacity disabled={!!busy || (drafts[row.id]?.trim().length ?? 0) < 3} onPress={() => void submit(row.id)}
          style={[styles.button, (!!busy || (drafts[row.id]?.trim().length ?? 0) < 3) && { opacity: 0.5 }]}>
          <Text style={styles.buttonText}>{busy === row.id ? "Envoi…" : "Transmettre mes coordonnées"}</Text>
        </TouchableOpacity>
      </>}
    </View>)}
    {!!(message || error) && <Text accessibilityRole="alert" style={styles.note}>{message || error}</Text>}
  </View>;
}
const styles = StyleSheet.create({
  box: { marginBottom: 14, borderRadius: 18, padding: 14, backgroundColor: "#fff", borderWidth: 1, borderColor: "#DCE7F2", gap: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 16, fontWeight: "800", color: "#0F172A", flex: 1 },
  link: { color: "#005BC4", fontWeight: "700", paddingVertical: 5 },
  note: { color: "#64748B", fontSize: 13, lineHeight: 19 },
  row: { backgroundColor: "#F8FAFC", borderRadius: 14, padding: 12, gap: 7 },
  name: { fontSize: 15, color: "#0F172A", fontWeight: "700" },
  status: { color: "#005BC4", fontWeight: "800" },
  input: { backgroundColor: "#fff", borderColor: "#CBD5E1", borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 66, textAlignVertical: "top", color: "#0F172A" },
  button: { backgroundColor: "#005BC4", borderRadius: 12, alignItems: "center", padding: 12 },
  buttonText: { color: "#fff", fontWeight: "800" },
});
