// mobile/src/app/(tabs)/mission/_layout.tsx

import { Stack } from "expo-router";

export default function MissionLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: "#F8FAFC",
        },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="[id]"
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="demande/[id]"
        options={{
          headerShown: false,
        }}
      />
    </Stack>
  );
}