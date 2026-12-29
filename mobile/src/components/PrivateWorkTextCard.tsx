import { StyleSheet, Text, View } from "react-native";
type PrivateText = Partial<Record<"title" | "description" | "category" | "city" | "district", string>>;
const labels = {title: "Titre original", description: "Description originale", category: "Catégorie originale", city: "Ville originale", district: "Quartier original"} as const;

export default function PrivateWorkTextCard({ value, otherContact }: { value?: PrivateText | null; otherContact?: string | null }) {
  if (!value && !otherContact) return null;
  return <View style={styles.box}>
    <Text style={styles.title}>Informations privées du client</Text>
    <Text style={styles.note}>Visibles uniquement après acceptation de la prestation.</Text>
    {!!otherContact && <><Text style={styles.label}>Contact ajouté par le client</Text><Text selectable style={styles.text}>{otherContact}</Text></>}
    {(Object.keys(labels) as (keyof PrivateText)[]).map(key => value?.[key] ? <View key={key}>
      <Text style={styles.label}>{labels[key]}</Text><Text selectable style={styles.text}>{value[key]}</Text>
    </View> : null)}
  </View>;
}
const styles = StyleSheet.create({
  box: { padding: 12, backgroundColor: "#F0F9FF", borderColor: "#BFDBFE", borderWidth: 1, borderRadius: 12, marginVertical: 8, gap: 5 },
  title: { fontWeight: "800", color: "#0F172A", fontSize: 15 },
  note: { color: "#64748B", fontSize: 12, lineHeight: 17 },
  label: { fontWeight: "700", color: "#075985", fontSize: 12, marginTop: 5 },
  text: { color: "#0F172A", fontSize: 14, lineHeight: 20 },
});
