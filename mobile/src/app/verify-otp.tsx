// mobile/src/app/verify-otp.tsx

import {
  router,
  useLocalSearchParams,
} from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useState } from "react";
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
import { useAuth } from "../context/AuthContext";
import {
  resendLoginOtp,
  resendOtp,
  verifyLoginOtp,
  verifyOtp,
} from "../services/auth.service";

export default function VerifyOtpScreen() {
  const params =
    useLocalSearchParams<{
      email?: string | string[];
      mode?: string | string[];
    }>();

  const rawEmail =
    Array.isArray(params.email)
      ? params.email[0]
      : params.email;

  const rawMode =
    Array.isArray(params.mode)
      ? params.mode[0]
      : params.mode;

  const email =
    rawEmail?.trim().toLowerCase() || "";

  const isLoginMode =
    rawMode === "login";

  const { loginUser } = useAuth();

  const [otp, setOtp] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [resending, setResending] =
    useState(false);

  const handleVerify = async () => {
    const cleanOtp =
      otp.trim();

    if (!email) {
      Alert.alert(
        "Erreur",
        "Email introuvable.",
      );

      return;
    }

    if (
      !cleanOtp ||
      cleanOtp.length !== 6
    ) {
      Alert.alert(
        "Code incomplet",
        "Veuillez saisir le code OTP à 6 chiffres.",
      );

      return;
    }

    try {
      setLoading(true);

      /*
       * =====================================
       * CONNEXION
       * =====================================
       *
       * Login
       * -> mot de passe correct
       * -> OTP
       * -> JWT
       * -> connexion dans AuthContext
       */
      if (isLoginMode) {
        const data =
          await verifyLoginOtp(
            email,
            cleanOtp,
          );

        await loginUser(
          data.accessToken,
          data.user,
        );

        if (data.user.role !== "PROVIDER") {
          Alert.alert(
            "Connexion réussie",
            "Votre compte DAYKARA est maintenant actif.",
          );
        }

        router.replace("/");

        return;
      }

      /*
       * =====================================
       * INSCRIPTION
       * =====================================
       *
       * Register
       * -> OTP
       * -> email vérifié
       * -> JWT
       * -> connexion automatique
       */
      const data =
        await verifyOtp(
          email,
          cleanOtp,
        );

      await loginUser(
        data.accessToken,
        data.user,
      );

      if (data.user.role === "PROVIDER") {
        // Le rôle retourné par le serveur fait foi, pas le paramètre d'URL.
        router.replace({
          pathname: "/create-provider-profile",
          params: { welcome: "1" },
        });
        return;
      }

      Alert.alert(
        "Compte vérifié",
        "Votre compte DAYKARA est maintenant actif.",
      );

      router.replace("/");
    } catch (error) {
      Alert.alert(
        "Vérification impossible",
        error instanceof Error
          ? error.message
          : "Code OTP invalide.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend =
    async () => {
      if (!email) {
        Alert.alert(
          "Erreur",
          "Email introuvable.",
        );

        return;
      }

      try {
        setResending(true);

        if (isLoginMode) {
          await resendLoginOtp(
            email,
          );
        } else {
          await resendOtp(
            email,
          );
        }

        setOtp("");

        Alert.alert(
          "Code envoyé",
          "Un nouveau code OTP a été généré.",
        );
      } catch (error) {
        Alert.alert(
          "Envoi impossible",
          error instanceof Error
            ? error.message
            : "Impossible de renvoyer le code.",
        );
      } finally {
        setResending(false);
      }
    };

  const handleBack = () => {
    if (isLoginMode) {
      router.replace(
        "/login",
      );

      return;
    }

    router.replace(
      "/register",
    );
  };

  return (
    <SafeAreaView style={styles.page} edges={["top", "bottom", "left", "right"]}>
    <KeyboardAvoidingView
      style={styles.page}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : undefined
      }
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={styles.container}
        >
          <View
            style={styles.header}
          >
            <TouchableOpacity
              style={
                styles.backButton
              }
              onPress={
                handleBack
              }
            >
              <ArrowLeft
                size={24}
                color="#0F172A"
              />
            </TouchableOpacity>

            <Text
              style={
                styles.headerTitle
              }
            >
              Vérification
            </Text>

            <View
              style={{
                width: 42,
              }}
            />
          </View>

          <Image
            source={require("../../assets/images/logoApp.png")}
            style={styles.logo}
            resizeMode="contain"
          />

          <View
            style={styles.iconBox}
          >
            <Text
              style={styles.icon}
            >
              ✉️
            </Text>
          </View>

          <Text
            style={styles.title}
          >
            {isLoginMode
              ? "Confirmez votre connexion"
              : "Vérifiez votre email"}
          </Text>

          <Text
            style={styles.subtitle}
          >
            {isLoginMode
              ? "Pour sécuriser votre compte, saisissez le code envoyé à :"
              : "Pour activer votre compte, saisissez le code envoyé à :"}
          </Text>

          <Text
            style={styles.email}
          >
            {email}
          </Text>

          <View
            style={styles.form}
          >
            <TextInput
              style={
                styles.otpInput
              }
              placeholder="000000"
              placeholderTextColor="#CBD5E1"
              value={otp}
              onChangeText={(
                value,
              ) => {
                /*
                 * On garde uniquement
                 * les chiffres.
                 */
                const clean =
                  value.replace(
                    /\D/g,
                    "",
                  );

                setOtp(clean);
              }}
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
              autoFocus
              editable={!loading}
            />

            <TouchableOpacity
              style={[
                styles.primaryButton,

                loading &&
                  styles.disabledButton,
              ]}
              onPress={
                handleVerify
              }
              disabled={
                loading ||
                resending
              }
            >
              <Text
                style={
                  styles.primaryButtonText
                }
              >
                {loading
                  ? "Vérification..."
                  : isLoginMode
                    ? "Valider la connexion"
                    : "Vérifier mon compte"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={
                styles.resendButton
              }
              onPress={
                handleResend
              }
              disabled={
                resending ||
                loading
              }
            >
              <Text
                style={
                  styles.resendText
                }
              >
                {resending
                  ? "Envoi..."
                  : "Renvoyer le code"}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={
              styles.bottomLink
            }
            onPress={
              handleBack
            }
          >
            <Text
              style={
                styles.bottomText
              }
            >
              {isLoginMode
                ? "Retour à la connexion"
                : "Retour à l'inscription"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles =
  StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor:
        "#F8FAFC",
    },

    container: {
      paddingHorizontal: 22,
      paddingTop: 14,
      paddingBottom: 40,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent:
        "space-between",
      marginBottom: 12,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor:
        "#FFFFFF",
      borderWidth: 1,
      borderColor:
        "#E2E8F0",
      alignItems: "center",
      justifyContent:
        "center",
    },

    headerTitle: {
      fontSize: 20,
      fontWeight: "900",
      color: "#0F172A",
    },

    logo: {
      width: 170,
      height: 120,
      alignSelf: "center",
    },

    iconBox: {
      marginTop: 10,
      alignSelf: "center",
      width: 82,
      height: 82,
      borderRadius: 30,
      backgroundColor:
        "#EFF6FF",
      alignItems: "center",
      justifyContent:
        "center",
    },

    icon: {
      fontSize: 36,
    },

    title: {
      marginTop: 24,
      fontSize: 28,
      fontWeight: "900",
      color: "#0F172A",
      textAlign: "center",
    },

    subtitle: {
      marginTop: 10,
      color: "#64748B",
      fontSize: 15,
      lineHeight: 22,
      textAlign: "center",
    },

    email: {
      marginTop: 6,
      color: "#2563EB",
      fontSize: 15,
      fontWeight: "900",
      textAlign: "center",
    },

    form: {
      backgroundColor:
        "#FFFFFF",
      borderWidth: 1,
      borderColor:
        "#E2E8F0",
      borderRadius: 30,
      padding: 18,
      marginTop: 28,
    },

    otpInput: {
      backgroundColor:
        "#F8FAFC",
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 18,
      fontSize: 28,
      color: "#0F172A",
      fontWeight: "900",
      letterSpacing: 8,
      marginBottom: 16,
    },

    primaryButton: {
      backgroundColor:
        "#2563EB",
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

    resendButton: {
      marginTop: 16,
      alignItems: "center",
    },

    resendText: {
      color: "#0A4DA3",
      fontWeight: "900",
    },

    bottomLink: {
      marginTop: 24,
      alignItems: "center",
    },

    bottomText: {
      color: "#64748B",
      fontWeight: "800",
    },
  });