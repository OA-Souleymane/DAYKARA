// mobile/src/app/login.tsx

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

import { login } from "../services/auth.service";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanEmail = email.trim();
    const cleanPassword = password;

    if (!cleanEmail || !cleanPassword) {
      Alert.alert(
        "Erreur",
        "Veuillez renseigner votre email et votre mot de passe.",
      );
      return;
    }

    if (cleanPassword.length < 8) {
      Alert.alert(
        "Mot de passe invalide",
        "Le mot de passe doit contenir au moins 8 caractères.",
      );
      return;
    }

    try {
      setLoading(true);

      await login(
        cleanEmail,
        cleanPassword,
      );

      router.push({
        pathname: "/verify-otp",
        params: {
          email: cleanEmail,
          mode: "login",
        },
      });
    } catch (error: any) {
      Alert.alert(
        "Erreur",
        error.message ||
          "Impossible de se connecter.",
      );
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
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() =>
                  router.replace("/")
                }
              >
                <ArrowLeft
                  size={24}
                  color="#0F172A"
                />
              </TouchableOpacity>

              <Text style={styles.headerTitle}>
                Connexion
              </Text>

              <View style={{ width: 42 }} />
            </View>

            <Image
              source={require("../../assets/images/logoApp.png")}
              style={styles.logo}
              resizeMode="contain"
            />

            <Text style={styles.subtitle}>
              Connectez-vous pour publier une mission ou gérer
              vos commandes.
            </Text>

            <View style={styles.form}>
              <TextInput
                style={styles.input}
                placeholder="Adresse email"
                placeholderTextColor="#94A3B8"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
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
              />

              <Text style={styles.passwordHint}>
                Minimum 8 caractères.
              </Text>

              <TouchableOpacity
                style={styles.forgotButton}
              >
                <Text style={styles.forgotText}>
                  Mot de passe oublié ?
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  loading &&
                    styles.disabledButton,
                ]}
                onPress={handleLogin}
                disabled={loading}
              >
                <Text
                  style={
                    styles.primaryButtonText
                  }
                >
                  {loading
                    ? "Vérification..."
                    : "Continuer"}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.bottomLink}
              onPress={() =>
                router.push("/register")
              }
            >
              <Text style={styles.bottomText}>
                Pas encore de compte ?{" "}
                <Text
                  style={
                    styles.bottomTextStrong
                  }
                >
                  Créer un compte
                </Text>
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.bottomLink} onPress={() => router.push("/documents-juridiques")} disabled={loading}>
              <Text style={styles.bottomTextStrong}>Documents juridiques</Text>
            </TouchableOpacity>
          </View>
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

  headerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0F172A",
  },

  logo: {
    width: 95,
    height: 68,
    alignSelf: "center",
  },

  subtitle: {
    marginTop: 6,
    color: "#64748B",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },

  form: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 30,
    padding: 16,
    marginTop: 28,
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

  forgotButton: {
    alignSelf: "flex-end",
    marginBottom: 16,
  },

  forgotText: {
    color: "#2563EB",
    fontWeight: "800",
    fontSize: 13,
  },

  primaryButton: {
    backgroundColor: "#2563EB",
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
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
    marginTop: 24,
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