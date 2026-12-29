import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function FreeTrialChoice({ selected, disabled, active, onPress }: {
  selected: boolean; disabled?: boolean; active: boolean; onPress: () => void;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReduceMotion(value); }).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { alive = false; sub.remove(); };
  }, []);
  useEffect(() => {
    opacity.setValue(1);
    if (!active || disabled || selected || reduceMotion) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.60, duration: 900, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]));
    animation.start();
    return () => { animation.stop(); opacity.setValue(1); };
  }, [active, disabled, selected, reduceMotion, opacity]);
  return <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: !!disabled }}
    disabled={disabled} onPress={onPress} style={[styles.card, disabled && { opacity: 0.65 }]}>
    <View style={[styles.check, selected && { backgroundColor: "#B91C1C" }]}><Text style={styles.tick}>{selected ? "✓" : ""}</Text></View>
    <Animated.Text style={[styles.label, { opacity }]}>Utiliser mon essai gratuit</Animated.Text>
  </TouchableOpacity>;
}
const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: "#FCA5A5", borderRadius: 14, backgroundColor: "#FEF2F2", padding: 12, marginVertical: 6 },
  check: { width: 23, height: 23, borderRadius: 6, borderColor: "#B91C1C", borderWidth: 2, alignItems: "center", justifyContent: "center" },
  tick: { color: "#FFF", fontWeight: "900", fontSize: 15 },
  label: { flex: 1, color: "#B91C1C", fontSize: 15, fontWeight: "800" },
});
