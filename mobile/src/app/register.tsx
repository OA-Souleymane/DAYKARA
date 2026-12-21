// mobile/src/app/register.tsx

import { router } from "expo-router";
import { useState } from "react";
import { ArrowLeft } from "lucide-react-native";

import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { getRequiredLegalTypes } from "../services/legal-documents.service";
import LegalAcceptance from "../components/LegalAcceptance";
import { register } from "../services/auth.service";

type RegisterRole = "CLIENT" | "PROVIDER";

export default function RegisterScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [role, setRole] =
    useState<RegisterRole>("CLIENT");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [documentIds, setDocumentIds] = useState<string[]>([]);
  const [legalRefresh, setLegalRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const requiredCount = getRequiredLegalTypes(role).length;

  function changeRole(next: RegisterRole) {
    if (loading || next === role) return;
    setDocumentIds([]);
    setRole(next);
    setLegalRefresh(n => n + 1);
  }

  const handleRegister = async () => {
    if (loading) {
      return;
    }

    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (
      !cleanFullName ||
      !cleanEmail ||
      !cleanPhone ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert(
        "Erreur",
        "Veuillez remplir tous les champs.",
      );

      return;
    }

    if (password.length < 8) {
      Alert.alert(
        "Mot de passe trop court",
        "Le mot de passe doit contenir au moins 8 caractères.",
      );

      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(
        "Erreur",
        "Les mots de passe ne correspondent pas.",
      );

      return;
    }

    if (documentIds.length !== requiredCount) {
      Alert.alert("Documents juridiques", "Veuillez valider tous les documents obligatoires.");
      return;
    }

    try {
      setLoading(true);

      await register({
        fullName: cleanFullName,
        email: cleanEmail,
        phone: cleanPhone,
        password,
        role,
        documentIds,
      });

      router.push({
        pathname: "/verify-otp",
        params: {
          email: cleanEmail,
          role,
          mode: "register",
        },
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Impossible de créer le compte.";

      setDocumentIds([]);
      setLegalRefresh(n => n + 1);
      Alert.alert("Erreur", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={styles.page}
      edges={["top", "bottom", "left", "right"]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <ScrollView
          style={styles.scroll}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.replace("/")}
              accessibilityRole="button"
              accessibilityLabel="Retour"
            >
              <ArrowLeft
                size={22}
                color="#0F172A"
              />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>
              Créer un compte
            </Text>

            <View style={styles.headerPlaceholder} />
          </View>

          <Image
            source={require("../../assets/images/logoApp.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <Text style={styles.subtitle}>
            Rejoignez DAYKARA et trouvez ou proposez des
            services facilement.
          </Text>

          <View style={styles.roleBox}>
            <TouchableOpacity
              style={[
                styles.roleButton,
                role === "CLIENT" &&
                  styles.roleButtonActive,
              ]}
              onPress={() => changeRole("CLIENT")}
              disabled={loading}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "CLIENT" &&
                    styles.roleTextActive,
                ]}
              >
                Client
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roleButton,
                role === "PROVIDER" &&
                  styles.roleButtonActive,
              ]}
              onPress={() => changeRole("PROVIDER")}
              disabled={loading}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "PROVIDER" &&
                    styles.roleTextActive,
                ]}
              >
                Prestataire
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Nom complet"
              placeholderTextColor="#94A3B8"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
              editable={!loading}
            />

            <TextInput
              style={styles.input}
              placeholder="Adresse email"
              placeholderTextColor="#94A3B8"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />

            <TextInput
              style={styles.input}
              placeholder="Téléphone"
              placeholderTextColor="#94A3B8"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              editable={!loading}
            />

            <TextInput
              style={styles.input}
              placeholder="Mot de passe"
              placeholderTextColor="#94A3B8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />

            <Text style={styles.passwordHint}>
              Minimum 8 caractères.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Confirmer le mot de passe"
              placeholderTextColor="#94A3B8"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              onSubmitEditing={() =>
                void handleRegister()
              }
            />

            <LegalAcceptance key={`${role}-${legalRefresh}`} role={role} onChange={setDocumentIds} disabled={loading} />

            <TouchableOpacity
              style={[
                styles.primaryButton,
                (loading || documentIds.length !== requiredCount) && styles.disabledButton,
              ]}
              onPress={() => void handleRegister()}
              disabled={loading || documentIds.length !== requiredCount}
            >
              <Text style={styles.primaryButtonText}>
                {loading
                  ? "Création..."
                  : "Créer mon compte"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.bottomLink}
            onPress={() => router.push("/login")}
            disabled={loading}
          >
            <Text style={styles.bottomText}>
              Déjà un compte ?{" "}
              <Text style={styles.bottomTextStrong}>
                Se connecter
              </Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },

  keyboardArea: {
    flex: 1,
  },

  scroll: {
    flex: 1,
  },

  container: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 40,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },

  headerPlaceholder: {
    width: 42,
    height: 42,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0F172A",
  },

  logo: {
    width: 95,
    height: 65,
    alignSelf: "center",
  },

  subtitle: {
    marginTop: 6,
    color: "#64748B",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },

  roleBox: {
    marginTop: 26,
    flexDirection: "row",
    backgroundColor: "#EAF2FF",
    padding: 5,
    borderRadius: 22,
  },

  roleButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 18,
    alignItems: "center",
  },

  roleButtonActive: {
    backgroundColor: "#2563EB",
  },

  roleText: {
    color: "#2563EB",
    fontWeight: "900",
  },

  roleTextActive: {
    color: "#FFFFFF",
  },

  form: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 30,
    padding: 16,
    marginTop: 22,
  },

  input: {
    backgroundColor: "#F8FAFC",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    color: "#0F172A",
    marginBottom: 12,
  },

  passwordHint: {
    marginTop: -4,
    marginBottom: 12,
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
  },

  primaryButton: {
    backgroundColor: "#2563EB",
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
  },

  disabledButton: {
    opacity: 0.6,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 16,
  },

  bottomLink: {
    marginTop: 22,
    alignItems: "center",
  },

  bottomText: {
    color: "#64748B",
    fontWeight: "700",
  },

  bottomTextStrong: {
    color: "#2563EB",
    fontWeight: "900",
  },
});