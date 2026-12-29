import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { syncAndroidPush } from "./android-push.service";

export function useAndroidPush(authLoading: boolean, userId: string | null, refresh: () => Promise<void>) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (Platform.OS !== "android" || authLoading) return;
    let alive = true;
    let cleanup: (() => void) | undefined;
    const sync = () => { if (alive) void syncAndroidPush(userId); };
    sync();
    const app = AppState.addEventListener("change", state => { if (state === "active") sync(); });
    if (userId) void Promise.all([import("expo-notifications"), import("expo-constants")]).then(([Notifications, module]) => {
      if (!alive || module.default.executionEnvironment === "storeClient") return;
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      });
      const received = Notifications.addNotificationReceivedListener(() => { void refreshRef.current(); });
      const opened = Notifications.addNotificationResponseReceivedListener(() => { void refreshRef.current(); });
      const token = Notifications.addPushTokenListener(sync);
      // Tapping opens the app; full details remain behind authenticated in-app bell.
      cleanup = () => { received.remove(); opened.remove(); token.remove(); };
    }).catch(() => undefined);
    return () => { alive = false; app.remove(); cleanup?.(); };
  }, [authLoading, userId]);
}
