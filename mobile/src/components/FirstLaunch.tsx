import { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useRouter } from "expo-router";
import { ArrowRight, ArrowLeft } from "lucide-react-native";

import { useAuth } from "../context/AuthContext";

const KEY = "daykara_onboarding_v1";
const STARTUP_MIN_MS = 850;

// true : afficher les interfaces en développement.
// false : afficher uniquement au premier démarrage.
const FORCE_ONBOARDING = __DEV__ && true;

const COLORS = {
  primary: "#3659B8",
  dark: "#082354",
  muted: "#64748B",
  white: "#FFFFFF",
  background: "#F8FAFC",
  light: "#EEF2FF",
  border: "#E2E8F0",
};

const slides = [
  {
    image: require("../../assets/images/logoApp.png"),
    title: "Bienvenue sur DAYKARA",
    text: "Le travail à portée de main.",
  },
  {
    image: require("../../assets/images/tablette.png"),
    title: "Trouvez le bon prestataire",
    text: "Découvrez les professionnels et les services disponibles près de chez vous.",
  },
  {
    image: require("../../assets/images/wax.png"),
    title: "Développez votre activité",
    text: "Recevez des missions, trouvez de nouveaux clients et valorisez vos compétences.",
  },
];

type FirstLaunchProps = {
  onReady: () => void;
};

export default function FirstLaunch({
  onReady,
}: FirstLaunchProps) {
  const router = useRouter();

  const { user, loading } = useAuth();

  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [stage, setStage] = useState(-1);

  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);

  const [initialized, setInitialized] = useState(false);
  const [splashElapsed, setSplashElapsed] = useState(false);

  // Laisser brièvement le logo visible, sans ralentir une initialisation déjà longue.
  useEffect(() => {
    const timer = setTimeout(() => setSplashElapsed(true), STARTUP_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  // Vérification du premier démarrage

  useEffect(() => {
    if (loading || initialized || !splashElapsed) return;

    let active = true;

    async function initialize() {
      try {
        const value = await AsyncStorage.getItem(KEY);

        if (!active) return;

        if (FORCE_ONBOARDING) {
          setStage(0);
        } else if (value || user) {
          setStage(slides.length + 1);
          onReady();
        } else {
          setStage(0);
        }

        setInitialized(true);
      } catch {
        if (active) {
          setError(
            "Impossible de lire les préférences. Réessayez."
          );
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [loading, user, retry, onReady, initialized, splashElapsed]);

  // Terminer le premier démarrage

  async function finish(
    route: "/register" | "/login" | "/(tabs)"
  ) {
    try {
      await AsyncStorage.setItem(KEY, "true");
    } catch {
      setError("Impossible de sauvegarder les préférences. Réessayez.");
      return;
    }

    setStage(slides.length + 1);

    onReady();

    router.replace(route);
  }

  // Navigation entre les interfaces

  function nextSlide() {
    setStage((current) =>
      Math.min(current + 1, slides.length)
    );
  }

  function previousSlide() {
    setStage((current) =>
      Math.max(current - 1, 0)
    );
  }

  function skipSlides() {
    setStage(slides.length);
  }

  const slide =
    stage >= 0 && stage < slides.length
      ? slides[stage]
      : null;

  // Les quatre pages s'adaptent à la hauteur utile de l'écran.
  const isWelcome = stage === slides.length;
  const isSlide = slide !== null;
  const availableHeight = Math.max(0, height - insets.top - insets.bottom);
  const compactWelcome = availableHeight < 600;
  const compactSlide = availableHeight < 600;

  // Réserver de la place au titre, au texte, aux indicateurs et au footer.
  // La mise à l'échelle des caractères du système reste autorisée.
  const textReserve = Math.max(0, fontScale - 1) * 140;
  const imageHeight = Math.max(
    48,
    Math.min(
      280,
      Math.max(1, width - 36) * 9 / 16,
      availableHeight * (compactSlide ? 0.33 : 0.39),
      availableHeight - (compactSlide ? 280 : 330) - textReserve,
    ),
  );
  const introLogoHeight = Math.min(
    imageHeight,
    compactSlide ? 108 : 155,
  );

  // Écran de chargement vertical, distinct du splash natif Android.
  if (stage === -1) {
    return (
      <Modal
        visible
        animationType="none"
        presentationStyle="fullScreen"
        onRequestClose={() => {}}
      >
        <SafeAreaView style={styles.startupPage}>
          <View style={styles.startupContent}>
            <Image
              source={require("../../assets/images/splash-daykara-vertical.png")}
              style={styles.startupLogo}
              resizeMode="contain"
              accessibilityLabel="Logo DAYKARA"
            />
            {!!error && (
              <View style={styles.startupError}>
                <Text style={styles.error}>{error}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    setError("");
                    setRetry((n) => n + 1);
                  }}
                >
                  <Text style={styles.link}>Réessayer</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
          {splashElapsed && !error && (
            <View style={styles.startupProgress}>
              <ActivityIndicator
                size="small"
                color={COLORS.primary}
                accessibilityLabel="Chargement de DAYKARA"
              />
            </View>
          )}
        </SafeAreaView>
      </Modal>
    );
  }

  return (
    <Modal
      visible={stage !== slides.length + 1}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={() => {}}
    >
      <SafeAreaView style={styles.page}>
        {/* EN-TÊTE */}

        <View style={[
          styles.header,
          isWelcome && styles.welcomeHeader,
          isWelcome && compactWelcome && styles.welcomeHeaderCompact,
          isSlide && styles.slideHeader,
          isSlide && compactSlide && styles.slideHeaderCompact,
        ]}>
          <View style={styles.headerLeft}>
            {slide && stage > 0 && (
              <TouchableOpacity
                style={styles.backButton}
                onPress={previousSlide}
                activeOpacity={0.7}
                accessibilityLabel="Précédent"
              >
                <ArrowLeft
                  size={23}
                  color={COLORS.dark}
                />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.brandRow}>
            {stage === slides.length && (
              <Image
                source={require("../../assets/images/logoApp.png")}
                style={styles.headerLogo}
                resizeMode="contain"
                accessibilityLabel="Logo DAYKARA"
              />
            )}
            <Text style={styles.brand}>DAYKARA</Text>
          </View>

          <View style={styles.headerRight}>
            {slide && (
              <TouchableOpacity
                onPress={skipSlides}
                activeOpacity={0.7}
              >
                <Text style={styles.skipText}>
                  Passer
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.body,
            isWelcome && styles.welcomeBody,
            isWelcome && compactWelcome && styles.welcomeBodyCompact,
            isSlide && styles.onboardingBody,
            isSlide && compactSlide && styles.onboardingBodyCompact,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {slide ? (
            /* LES TROIS INTERFACES */

            <>
              <View
                style={[
                  styles.art,
                  { height: stage === 0 ? introLogoHeight : imageHeight },
                  stage === 0 && { backgroundColor: COLORS.white },
                  stage !== 0 && {
                    // Garder la proportion panoramique même sur écran large.
                    width: Math.min(Math.max(1, width - 36), imageHeight * 16 / 9),
                  },
                ]}
              >
                <Image
                  source={slide.image}
                  style={[styles.slideImage, stage === 0 && styles.introLogo]}
                  resizeMode={stage === 0 ? "contain" : "cover"}
                  accessibilityLabel={slide.title}
                />
              </View>

              <View style={[
                styles.slideContent,
                compactSlide && styles.slideContentCompact,
              ]}>
                <Text style={[
                  styles.title,
                  styles.slideTitle,
                  compactSlide && styles.slideTitleCompact,
                ]}>
                  {slide.title}
                </Text>

                <Text style={[
                  styles.description,
                  styles.slideDescription,
                ]}>
                  {slide.text}
                </Text>
              </View>

              {/* INDICATEURS */}

              <View style={styles.pagination}>
                {slides.map((_, index) => (
                  <TouchableOpacity
                    key={index}
                    onPress={() => setStage(index)}
                    accessibilityLabel={`Interface ${index + 1}`}
                    style={styles.dotTouch}
                  >
                    <View
                      style={[
                        styles.dot,
                        stage === index &&
                          styles.activeDot,
                      ]}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : stage === slides.length ? (
            /* PAGE DE BIENVENUE — format compact et adaptatif */

            <View style={[
              styles.welcomeContainer,
              compactWelcome && styles.welcomeContainerCompact,
            ]}>
              <Image
                source={require("../../assets/images/logoApp.png")}
                style={[
                  styles.welcomeLogo,
                  compactWelcome && styles.welcomeLogoCompact,
                ]}
                resizeMode="contain"
                accessibilityLabel="Logo DAYKARA"
              />

              <Text style={[
                styles.title,
                styles.welcomeTitle,
                compactWelcome && styles.welcomeTitleCompact,
              ]}>
                Bienvenue sur DAYKARA
              </Text>

              <Text style={[styles.description, styles.welcomeDescription]}>
                Le travail à portée de main.
              </Text>

              {!!error && <Text style={styles.error}>{error}</Text>}

              <View style={[
                styles.welcomeActions,
                compactWelcome && styles.welcomeActionsCompact,
              ]}>
                {!user && (
                  <>
                    <TouchableOpacity
                      style={[
                        styles.button,
                        styles.welcomeButton,
                        compactWelcome && styles.welcomeButtonCompact,
                      ]}
                      onPress={() => finish("/register")}
                      accessibilityRole="button"
                    >
                      <Text style={styles.buttonText}>
                        Créer un compte
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.outlineButton,
                        styles.welcomeButton,
                        compactWelcome && styles.welcomeButtonCompact,
                      ]}
                      onPress={() => finish("/login")}
                      accessibilityRole="button"
                    >
                      <Text style={styles.outlineText}>
                        Se connecter
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                <TouchableOpacity
                  onPress={() => finish("/(tabs)")}
                  accessibilityRole="button"
                  style={
                    user
                      ? [
                          styles.button,
                          styles.welcomeButton,
                          compactWelcome && styles.welcomeButtonCompact,
                        ]
                      : styles.welcomeGuestButton
                  }
                >
                  <Text
                    style={
                      user
                        ? styles.buttonText
                        : [styles.link, styles.welcomeGuestLink]
                    }
                  >
                    {user
                      ? "Accéder à l'accueil"
                      : "Continuer sans compte"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* BOUTON DE NAVIGATION */}

        {slide && (
          <View style={[
            styles.footer,
            compactSlide && styles.footerCompact,
          ]}>
            <TouchableOpacity
              style={[
                styles.nextButton,
                compactSlide && styles.nextButtonCompact,
              ]}
              activeOpacity={0.85}
              onPress={nextSlide}
            >
              <Text style={styles.buttonText}>
                {stage === slides.length - 1
                  ? "Commencer"
                  : "Suivant"}
              </Text>

              <ArrowRight
                size={21}
                color={COLORS.white}
                strokeWidth={2.3}
              />
            </TouchableOpacity>

            <Text style={styles.footerText}>
              Le travail à portée de main
            </Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  startupPage: {
    flex: 1,
    backgroundColor: "#FEFEFE",
  },

  startupContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },

  startupLogo: {
    width: "94%",
    maxWidth: 420,
    aspectRatio: 1,
  },

  startupError: {
    width: "100%",
    maxWidth: 420,
    marginTop: 20,
    alignItems: "center",
    gap: 8,
  },

  startupProgress: {
    position: "absolute",
    bottom: 64,
    left: 0,
    right: 0,
    alignItems: "center",
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  header: {
    minHeight: 65,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerLeft: {
    width: 65,
    alignItems: "flex-start",
  },

  headerRight: {
    width: 65,
    alignItems: "flex-end",
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  headerLogo: {
    width: 32,
    height: 32,
  },

  brand: {
    fontSize: 25,
    fontWeight: "900",
    color: COLORS.primary,
    letterSpacing: 0.5,
    textAlign: "center",
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.light,
    alignItems: "center",
    justifyContent: "center",
  },

  skipText: {
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: "600",
    paddingVertical: 12,
  },

  scroll: {
    flex: 1,
  },

  body: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
    justifyContent: "center",
    gap: 24,
  },

  art: {
    width: "100%",
    alignSelf: "center",
    borderRadius: 22,
    backgroundColor: COLORS.light,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },

  slideImage: {
    width: "100%",
    height: "100%",
  },

  introLogo: {
    width: "85%",
    height: "100%",
  },

  slideContent: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 5,
  },

  slideContentCompact: {
    gap: 5,
  },

  slideTitle: {
    fontSize: 26,
    lineHeight: 33,
  },

  slideTitleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },

  slideDescription: {
    fontSize: 15,
    lineHeight: 22,
  },

  title: {
    fontSize: 28,
    lineHeight: 35,
    fontWeight: "800",
    color: COLORS.dark,
    textAlign: "center",
  },

  description: {
    fontSize: 15,
    lineHeight: 24,
    color: COLORS.muted,
    textAlign: "center",
  },

  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginVertical: 0,
  },

  dotTouch: {
    paddingHorizontal: 5,
    paddingVertical: 8,
  },

  dot: {
    width: 9,
    height: 9,
    borderRadius: 10,
    backgroundColor: "#CBD5E1",
  },

  activeDot: {
    width: 28,
    backgroundColor: COLORS.primary,
  },

  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 6,
  },

  footerCompact: {
    paddingTop: 4,
    paddingBottom: 6,
    gap: 4,
  },

  nextButton: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },

  nextButtonCompact: {
    minHeight: 48,
  },

  button: {
    minHeight: 54,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
    textAlign: "center",
  },

  outlineButton: {
    minHeight: 54,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  outlineText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "700",
  },

  link: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    padding: 12,
  },

  footerText: {
    fontSize: 11,
    color: COLORS.muted,
    textAlign: "center",
  },

  // Styles des trois premières pages.
  slideHeader: {
    minHeight: 56,
  },

  slideHeaderCompact: {
    minHeight: 50,
  },

  onboardingBody: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    gap: 14,
  },

  onboardingBodyCompact: {
    paddingVertical: 6,
    gap: 10,
  },

  // Styles réservés à la quatrième page.
  welcomeHeader: {
    minHeight: 56,
  },

  welcomeHeaderCompact: {
    minHeight: 50,
  },

  welcomeBody: {
    paddingVertical: 12,
    gap: 0,
    justifyContent: "center",
  },

  welcomeBodyCompact: {
    paddingVertical: 6,
  },

  welcomeContainer: {
    gap: 14,
    justifyContent: "center",
  },

  welcomeContainerCompact: {
    gap: 8,
  },

  welcomeLogo: {
    width: 115,
    height: 115,
    alignSelf: "center",
    marginBottom: 0,
  },

  welcomeLogoCompact: {
    width: 90,
    height: 90,
  },

  welcomeTitle: {
    fontSize: 26,
    lineHeight: 33,
  },

  welcomeTitleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },

  welcomeDescription: {
    fontSize: 15,
    lineHeight: 22,
  },

  welcomeActions: {
    gap: 10,
    marginTop: 8,
  },

  welcomeActionsCompact: {
    gap: 8,
    marginTop: 4,
  },

  welcomeButton: {
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },

  welcomeButtonCompact: {
    minHeight: 48,
    paddingVertical: 8,
  },

  welcomeGuestButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },

  welcomeGuestLink: {
    padding: 0,
  },

  error: {
    color: "#B91C1C",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
});