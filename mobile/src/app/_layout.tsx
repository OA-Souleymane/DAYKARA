// mobile/src/app/_layout.tsx

import { useState, useCallback } from "react";
import FirstLaunch from "../components/FirstLaunch";
import LegalGuard from "../components/LegalGuard";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "../context/AuthContext";

import { NotificationsProvider } from "../context/NotificationsContext";

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <SafeAreaProvider>
      <AuthProvider>
      <NotificationsProvider>
        <StatusBar style="dark" />

        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: "#F8FAFC",
            },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="verify-otp" />
          <Stack.Screen name="create-provider-profile" />
          <Stack.Screen name="gems" />
          <Stack.Screen name="documents-juridiques/index" />
          <Stack.Screen name="documents-juridiques/[type]" />
        </Stack>
        <FirstLaunch onReady={onReady} />
        {ready && <LegalGuard />}
      </NotificationsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}