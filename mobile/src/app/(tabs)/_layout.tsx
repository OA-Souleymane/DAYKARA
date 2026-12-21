// mobile/src/app/(tabs)/_layout.tsx

import { Tabs, usePathname } from "expo-router";
import {
  BriefcaseBusiness,
  House,
  Search,
  LayoutGrid,
} from "lucide-react-native";
import { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AppTopBar from "../../components/layout/AppTopBar";

const ACTIVE_COLOR = "#3659B8";
const INACTIVE_COLOR = "#94A3B8";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const bottomInset = Math.max(insets.bottom, 8);

  const isMissionRoute =
    pathname === "/mission" ||
    pathname.startsWith("/mission/");

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerShadowVisible: false,

        tabBarHideOnKeyboard: true,

        tabBarActiveTintColor: ACTIVE_COLOR,
        tabBarInactiveTintColor: INACTIVE_COLOR,

        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,

        tabBarStyle: [
          styles.tabBar,
          {
            height: 62 + bottomInset,
            paddingBottom: bottomInset,
          },
        ],

        sceneStyle: styles.scene,
      }}
    >
      {/* ACCUEIL */}

      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",

          header: () => (
            <AppTopBar isHome />
          ),

          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <House
                size={22}
                color={color}
                strokeWidth={focused ? 2.8 : 2.1}
              />
            </TabIcon>
          ),
        }}
      />

      {/* RECHERCHE */}

      <Tabs.Screen
        name="search"
        options={{
          title: "Recherche",

          header: () => (
            <AppTopBar title="Rechercher un prestataire" />
          ),

          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <Search
                size={22}
                color={color}
                strokeWidth={focused ? 2.8 : 2.1}
              />
            </TabIcon>
          ),
        }}
      />

      {/* MISSIONS */}

      <Tabs.Screen
        name="mission"
        options={{
          title: "Missions",

          header: () => (
            <AppTopBar title="Missions" />
          ),

          tabBarLabel: ({ focused }) => {
            const active = focused || isMissionRoute;

            return (
              <Text
                style={[
                  styles.tabBarLabel,
                  {
                    color: active
                      ? ACTIVE_COLOR
                      : INACTIVE_COLOR,
                  },
                ]}
              >
                Missions
              </Text>
            );
          },

          tabBarIcon: ({ color, focused }) => {
            const active = focused || isMissionRoute;

            return (
              <TabIcon focused={active}>
                <BriefcaseBusiness
                  size={22}
                  color={active ? ACTIVE_COLOR : color}
                  strokeWidth={active ? 2.8 : 2.1}
                />
              </TabIcon>
            );
          },
        }}
      />

      {/* OUTILS */}

      <Tabs.Screen
        name="outils"
        options={{
          title: "Outils",

          header: () => (
            <AppTopBar title="Mes outils" />
          ),

          tabBarIcon: ({ color, focused }) => (
            <TabIcon focused={focused}>
              <LayoutGrid
                size={22}
                color={color}
                strokeWidth={focused ? 2.8 : 2.1}
              />
            </TabIcon>
          ),
        }}
      />

      {/* PROFIL : MASQUÉ DANS LA BARRE DE NAVIGATION */}

      <Tabs.Screen
        name="profile"
        options={{
          href: null,

          title: "Mon profil",

          header: () => (
            <AppTopBar title="Mon profil" />
          ),
        }}
      />

      {/* ROUTE INTERNE PRESTATAIRE */}

      <Tabs.Screen
        name="provider"
        options={{
          href: null,
          headerShown: false,
        }}
      />

      {/* RÉSULTATS DE RECHERCHE */}

      <Tabs.Screen
        name="search/resultats"
        options={{
          href: null,
          headerShown: false,
        }}
      />
    </Tabs>
  );
}

function TabIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.iconBox,
        focused && styles.activeIconBox,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#F8FAFC",
    overflow: "hidden",
  },

  tabBar: {
    backgroundColor: "#FFFFFF",

    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",

    paddingTop: 6,

    overflow: "hidden",

    elevation: 12,

    shadowColor: "#0F172A",

    shadowOffset: {
      width: 0,
      height: -2,
    },

    shadowOpacity: 0.07,
    shadowRadius: 8,
  },

  tabBarItem: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
  },

  tabBarLabel: {
    fontSize: 10,
    fontWeight: "800",
    marginTop: 1,
    textAlign: "center",
  },

  iconBox: {
    width: 40,
    height: 29,
    borderRadius: 13,

    alignItems: "center",
    justifyContent: "center",
  },

  activeIconBox: {
    backgroundColor: "#EEF2FF",
  },
});