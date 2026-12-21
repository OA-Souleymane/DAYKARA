import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { missionPhotoUrl } from "../services/missions.service";

export default function MissionPhoto({ imageUrl, height = 145, expandable = false }: {
  imageUrl?: string | null;
  height?: number;
  expandable?: boolean;
}) {
  const uri = missionPhotoUrl(imageUrl);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  if (!uri || failedUri === uri) return null;
  const image = <Image source={{ uri }} style={[styles.image, { height }]} resizeMode={expandable ? "contain" : "cover"}
    accessibilityLabel="Photo de la mission" onError={() => setFailedUri(uri)} />;
  if (!expandable) return image;
  return <View>
    <Pressable onPress={() => setOpened(true)} accessibilityRole="button" accessibilityLabel="Agrandir la photo de la mission">
      {image}
      <Text style={styles.hint}>Toucher pour agrandir</Text>
    </Pressable>
    <Modal visible={opened} animationType="fade" onRequestClose={() => setOpened(false)}>
      <SafeAreaView style={styles.fullscreen}>
        <Pressable onPress={() => setOpened(false)} accessibilityRole="button" accessibilityLabel="Fermer la photo" style={styles.close}>
          <X color="#FFFFFF" size={28} />
        </Pressable>
        <Image source={{ uri }} resizeMode="contain" style={styles.fullImage} />
      </SafeAreaView>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  image: { width: "100%", borderRadius: 14, backgroundColor: "#F1F5F9", marginVertical: 8 },
  hint: { color: "#64748B", fontSize: 12, textAlign: "center", marginBottom: 8 },
  fullscreen: { flex: 1, backgroundColor: "#0F172A", padding: 12 },
  close: { alignSelf: "flex-end", padding: 12 },
  fullImage: { flex: 1, width: "100%" },
});
