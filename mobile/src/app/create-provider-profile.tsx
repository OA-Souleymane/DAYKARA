import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, BriefcaseBusiness, CheckCircle2, MapPin, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";

import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationsContext";
import { createProviderProfile, updateMyProviderProfile, type ProviderProfile } from "../services/provider.service";
import {
  emptyProviderForm, getMyProviderProfileOrNull, providerFormFromProfile,
  validateProviderForm, isProviderProfileComplete, type ProviderProfileForm,
} from "../services/provider-profile-completion";

const C = {
  bg: "#F8FAFC", white: "#FFFFFF", navy: "#0F172A", text: "#334155",
  muted: "#64748B", border: "#E2E8F0", blue: "#005BC4", light: "#EFF6FF",
};
const categories = [
  "Nettoyage", "Climatisation", "Électricité", "Plomberie", "Vulcanisateur",
  "Mécanique", "Photographie", "Menuiserie", "Maçonnerie", "Jardinage",
  "Peinture", "Développement", "Graphisme", "Transport", "Déménagement", "Formation",
];
type Coordinates = { latitude: number; longitude: number };

export default function CreateProviderProfileScreen() {
  const { user, loading: authLoading } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();
  const params = useLocalSearchParams<{ welcome?: string }>();
  const welcome = params.welcome === "1";
  const id = !authLoading && user?.role === "PROVIDER" ? user.id : null;

  const [form, setForm] = useState<ProviderProfileForm>(emptyProviderForm);
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [success, setSuccess] = useState("");
  const saveLock = useRef(false);
  const generation = useRef(0);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    const seq = ++generation.current;
    setLoadedId(null);
    setProfile(null);
    setForm(emptyProviderForm());
    setCoords(null);
    setLoadError("");
    setError("");
    setSuccess("");
    setLocating(false);
    setSaving(false);
    saveLock.current = false;
    setLoading(!!id);
    if (!id) return;
    void getMyProviderProfileOrNull().then(result => {
      if (generation.current !== seq) return;
      setProfile(result);
      setForm(providerFormFromProfile(result));
      setCoords(result?.latitude != null && result.longitude != null
        ? { latitude: result.latitude, longitude: result.longitude } : null);
      setLoadedId(id);
    }).catch(e => {
      if (generation.current === seq) setLoadError(e instanceof Error ? e.message : "Profil indisponible.");
    }).finally(() => {
      if (generation.current === seq) setLoading(false);
    });
    return () => { ++generation.current; };
  }, [id, retry]);

  const busy = saving || locating;
  const editing = !!profile;
  const needsCompletion = !isProviderProfileComplete(profile);
  const title = editing && !needsCompletion ? "Modifier mon profil" : "Compléter mon profil";

  function goToProfile() {
    if (busy || saveLock.current) return;
    // Ne pas revenir à l'écran OTP ou à l'inscription après la création.
    if (!user) router.replace("/login");
    else router.replace("/(tabs)/profile");
  }

  function setField<K extends keyof ProviderProfileForm>(key: K, value: ProviderProfileForm[K]) {
    setForm(previous => ({ ...previous, [key]: value }));
    if (error) setError("");
  }

  async function getPosition() {
    if (!id || loadedId !== id || busy || saveLock.current) return;
    const seq = generation.current;
    setLocating(true);
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") throw new Error("Autorisez la localisation ou continuez sans position GPS.");
      const { coords: position } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (generation.current === seq) setCoords({ latitude: position.latitude, longitude: position.longitude });
    } catch (e) {
      if (generation.current === seq) setError(e instanceof Error ? e.message : "Position indisponible.");
    } finally {
      if (generation.current === seq) setLocating(false);
    }
  }

  async function save() {
    if (!id || loadedId !== id || busy || saveLock.current || success) return;
    setError("");
    let fields: ReturnType<typeof validateProviderForm>;
    try {
      fields = validateProviderForm(form);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vérifiez les champs.");
      return;
    }
    Keyboard.dismiss();
    saveLock.current = true;
    setSaving(true);
    const seq = generation.current;
    try {
      const { experience, priceFrom, ...textFields } = fields;
      const result = profile
        ? await updateMyProviderProfile({
            ...textFields, experience, priceFrom,
            latitude: coords?.latitude ?? null, longitude: coords?.longitude ?? null,
          })
        : await createProviderProfile({
            ...textFields,
            ...(experience !== null ? { experience } : {}),
            ...(priceFrom !== null ? { priceFrom } : {}),
            ...(coords ?? {}),
          });
      if (generation.current !== seq) return;
      if (!result?.id) throw new Error("Réponse du serveur invalide. Réessayez en rechargeant le profil.");
      setProfile(result);
      void refreshNotifications();
      setSuccess(result.verificationStatus === "PENDING"
        ? "Votre profil professionnel est enregistré et en attente de validation. Nous vous informerons de la décision dans vos notifications DAYKARA."
        : "Les informations de votre profil professionnel ont été enregistrées.");
    } catch (e) {
      if (generation.current === seq) setError(e instanceof Error ? e.message : "Enregistrement impossible.");
    } finally {
      if (generation.current === seq) {
        saveLock.current = false;
        setSaving(false);
      }
    }
  }

  const formReady = !!id && loadedId === id && !loading && !loadError;

  return (
    <SafeAreaView style={styles.page} edges={["top", "bottom", "left", "right"]}>
      <KeyboardAvoidingView style={styles.layout}
        behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.back} onPress={goToProfile} disabled={busy}
            accessibilityRole="button" accessibilityLabel="Retour au profil">
            <ArrowLeft size={22} color={C.navy} />
          </TouchableOpacity>
          <Text style={styles.headerText}>{title}</Text>
          <View style={styles.headerSpacer} />
        </View>

        {authLoading || (!!id && loading) ? (
          <View style={styles.center}>
            <ActivityIndicator color={C.blue} size="large" />
            <Text style={styles.muted}>Chargement du profil professionnel...</Text>
          </View>
        ) : !id ? (
          <View style={styles.center}>
            <BriefcaseBusiness size={36} color={C.blue} />
            <Text style={styles.sectionTitle}>Espace prestataire</Text>
            <Text style={styles.muted}>Connectez-vous avec un compte prestataire.</Text>
            <TouchableOpacity style={styles.primary} onPress={goToProfile} accessibilityRole="button">
              <Text style={styles.primaryText}>{user ? "Retour" : "Se connecter"}</Text>
            </TouchableOpacity>
          </View>
        ) : loadError ? (
          <View style={styles.center}>
            <Text style={styles.sectionTitle}>Impossible de charger le profil</Text>
            <Text style={styles.muted}>{loadError}</Text>
            <TouchableOpacity style={styles.primary} onPress={() => setRetry(n => n + 1)} accessibilityRole="button">
              <Text style={styles.primaryText}>Réessayer</Text>
            </TouchableOpacity>
          </View>
        ) : success ? (
          <View style={styles.center}>
            <CheckCircle2 size={52} color="#16A34A" />
            <Text style={styles.sectionTitle}>Profil enregistré</Text>
            <Text style={styles.muted}>{success}</Text>
            <TouchableOpacity style={styles.primary} onPress={goToProfile} accessibilityRole="button">
              <Text style={styles.primaryText}>Voir mon profil</Text>
            </TouchableOpacity>
          </View>
        ) : formReady ? (
          <>
            <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.intro}>
                <View style={styles.introIcon}><BriefcaseBusiness size={25} color={C.blue} /></View>
                <View style={styles.introContent}>
                  <Text style={styles.sectionTitle}>{welcome ? "Compte créé avec succès !" : needsCompletion ? "Votre profil professionnel" : "Vos informations professionnelles"}</Text>
                  <Text style={styles.introText}>
                    {needsCompletion
                      ? "Renseignez votre métier, votre catégorie et votre ville. DAYKARA examinera votre profil avant sa visibilité publique."
                      : "Mettez à jour les informations qui seront présentées à vos futurs clients."}
                  </Text>
                </View>
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Votre activité</Text>
                <Field label="Métier *" value={form.jobTitle} onChange={v => setField("jobTitle", v)}
                  placeholder="Ex. Électricien bâtiment" maxLength={120} disabled={busy} />
                <Field label="Catégorie *" value={form.category} onChange={v => setField("category", v)}
                  placeholder="Sélectionnez ou saisissez une catégorie" maxLength={100} disabled={busy} />
                <View style={styles.chips}>
                  {categories.map(category => (
                    <TouchableOpacity key={category} accessibilityRole="button"
                      accessibilityState={{ selected: form.category === category, disabled: busy }}
                      disabled={busy} onPress={() => setField("category", category)}
                      style={[styles.chip, form.category === category && styles.chipSelected]}>
                      <Text style={[styles.chipText, form.category === category && styles.chipTextSelected]}>{category}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Field label="Expérience (années)" value={form.experience}
                  onChange={v => setField("experience", v)} placeholder="Ex. 5" numeric maxLength={10} disabled={busy} />
                <Field label="Tarif à partir de (F CFA)" value={form.priceFrom}
                  onChange={v => setField("priceFrom", v)} placeholder="Ex. 5000" numeric maxLength={10} disabled={busy} />
                <Field label="Présentation" value={form.description} onChange={v => setField("description", v)}
                  placeholder="Décrivez vos compétences et vos services." maxLength={3000} multiline disabled={busy} />
              </View>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Localisation professionnelle</Text>
                <Field label="Ville *" value={form.city} onChange={v => setField("city", v)}
                  placeholder="Ex. Bamako" maxLength={100} disabled={busy} />
                <Field label="Quartier" value={form.district} onChange={v => setField("district", v)}
                  placeholder="Ex. Hamdallaye" maxLength={120} disabled={busy} />
                <Text style={styles.hint}>La position GPS est facultative. N’indiquez que votre lieu d’activité si vous souhaitez être trouvé à proximité.</Text>
                <TouchableOpacity style={styles.location} onPress={() => void getPosition()} disabled={busy} accessibilityRole="button">
                  {locating ? <ActivityIndicator size="small" color={C.blue} /> : <MapPin size={19} color={C.blue} />}
                  <Text style={styles.locationText}>{locating ? "Localisation..." : coords ? "Actualiser ma position professionnelle" : "Utiliser ma position actuelle"}</Text>
                </TouchableOpacity>
                {coords && <TouchableOpacity style={styles.clearLocation} disabled={busy}
                  onPress={() => setCoords(null)} accessibilityRole="button">
                  <X size={15} color={C.muted} /><Text style={styles.hint}>Retirer la position</Text>
                </TouchableOpacity>}
              </View>
              <Text style={styles.hint}>* Champs obligatoires</Text>
            </ScrollView>
            <View style={styles.footer}>
              {!!error && <Text accessibilityRole="alert" style={styles.error} numberOfLines={4}>{error}</Text>}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.secondary} disabled={busy} onPress={goToProfile} accessibilityRole="button">
                  <Text style={styles.secondaryText}>{needsCompletion ? "Plus tard" : "Annuler"}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primary, styles.saveButton, busy && styles.disabled]}
                  disabled={busy} onPress={() => void save()} accessibilityRole="button">
                  {saving ? <ActivityIndicator color={C.white} size="small" /> : null}
                  <Text style={styles.primaryText}>{saving ? "Enregistrement..." : "Enregistrer"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type FieldProps = {
  label: string; value: string; onChange: (value: string) => void;
  placeholder: string; maxLength: number; disabled: boolean; numeric?: boolean; multiline?: boolean;
};
function Field({ label, value, onChange, placeholder, maxLength, disabled, numeric, multiline }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor="#94A3B8" maxLength={maxLength} editable={!disabled}
        keyboardType={numeric ? "number-pad" : "default"} multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"} accessibilityLabel={label}
        style={[styles.input, multiline && styles.textarea]} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  layout: { flex: 1, minHeight: 0 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, gap: 10, backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.border },
  back: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  headerText: { flex: 1, minWidth: 0, fontSize: 18, fontWeight: "800", color: C.navy, textAlign: "center" },
  headerSpacer: { width: 42 },
  scroll: { flex: 1, minHeight: 0 },
  body: { padding: 18, gap: 14, paddingBottom: 24 },
  intro: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: C.light, borderRadius: 18, padding: 15 },
  introIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  introContent: { flex: 1, minWidth: 0, gap: 5 },
  introText: { color: C.text, fontSize: 13, lineHeight: 20 },
  sectionTitle: { fontWeight: "800", fontSize: 16, color: C.navy },
  card: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 15, gap: 12 },
  field: { gap: 6, minWidth: 0 },
  label: { fontWeight: "700", fontSize: 13, color: C.text },
  input: { minHeight: 48, minWidth: 0, borderWidth: 1, borderColor: C.border, borderRadius: 13, backgroundColor: C.bg, paddingHorizontal: 13, paddingVertical: 12, color: C.navy, fontSize: 15 },
  textarea: { minHeight: 112 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderColor: C.border, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 7, maxWidth: "100%" },
  chipSelected: { backgroundColor: C.blue, borderColor: C.blue },
  chipText: { color: C.text, fontSize: 12, fontWeight: "700" },
  chipTextSelected: { color: C.white },
  hint: { color: C.muted, fontSize: 12, lineHeight: 18 },
  location: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.light, borderRadius: 13, padding: 12 },
  locationText: { flex: 1, minWidth: 0, color: C.blue, fontWeight: "700", fontSize: 13 },
  clearLocation: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 6 },
  footer: { flexShrink: 0, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, backgroundColor: C.white, borderTopWidth: 1, borderColor: C.border, gap: 8 },
  actions: { flexDirection: "row", gap: 10 },
  primary: { minHeight: 49, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 15, borderRadius: 15, backgroundColor: C.blue, gap: 8 },
  primaryText: { color: C.white, fontWeight: "800", fontSize: 14, flexShrink: 1, textAlign: "center" },
  saveButton: { flex: 1.4 },
  secondary: { flex: 1, minWidth: 0, minHeight: 49, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", backgroundColor: C.bg, borderRadius: 15 },
  secondaryText: { color: C.text, fontWeight: "700", fontSize: 14, textAlign: "center" },
  disabled: { opacity: 0.65 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 25, gap: 14 },
  muted: { color: C.muted, lineHeight: 22, textAlign: "center" },
  error: { color: "#B91C1C", backgroundColor: "#FEF2F2", borderRadius: 10, padding: 9, fontSize: 13, lineHeight: 19 },
});
