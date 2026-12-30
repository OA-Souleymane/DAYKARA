import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { idleAndroidPush, syncAndroidPush, type AndroidPushStatus, type AndroidPushSyncOptions } from "./android-push.service";

export function useAndroidPush(authLoading: boolean, userId: string | null, refresh: () => Promise<void>) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const [snapshot, setSnapshot] = useState<{ userId: string | null; status: AndroidPushStatus }>({
    userId: null, status: idleAndroidPush,
  });
  const retryRef = useRef<() => void>(() => undefined);
  const retryAndroidPush = useCallback(() => retryRef.current(), []);

  useEffect(() => {
    if (Platform.OS !== "android" || authLoading) return;
    let alive = true;
    let cleanup: (() => void) | undefined;
    let sequence = 0;
    let running = false;
    let lastStatus = idleAndroidPush;
    const sync = (options: AndroidPushSyncOptions = {}) => {
      if (!alive || (running && !options.devicePushToken)) return;
      const seq = ++sequence;
      running = true;
      if (userId) setSnapshot({ userId, status: { kind: "syncing", message: "Enregistrement des notifications Android…" } });
      void syncAndroidPush(userId, options).then(status => {
        if (!alive || seq !== sequence) return;
        running = false;
        lastStatus = status;
        setSnapshot({ userId, status });
      });
    };

    retryRef.current = () => sync({ askPermission: true });
    const app = AppState.addEventListener("change", state => {
      if (state === "active") sync();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active" && lastStatus.kind === "error") sync();
    }, 60000);

    // Install the handler before asking for a token.
    if (userId) {
      void Promise.all([import("expo-notifications"), import("expo-constants")]).then(([Notifications, module]) => {
        if (!alive || module.default.executionEnvironment === "storeClient") return;
        Notifications.setNotificationHandler({
          handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
        });
        const received = Notifications.addNotificationReceivedListener(() => { void refreshRef.current(); });
        const opened = Notifications.addNotificationResponseReceivedListener(() => { void refreshRef.current(); });
        // Reuse the native token supplied by this event; never fetch it recursively.
        const token = Notifications.addPushTokenListener(devicePushToken => sync({ devicePushToken }));
        cleanup = () => { received.remove(); opened.remove(); token.remove(); };
      }).catch(() => undefined).finally(() => {
        if (alive) sync();
      });
    } else {
      sync();
    }
    return () => {
      alive = false;
      retryRef.current = () => undefined;
      app.remove();
      clearInterval(timer);
      cleanup?.();
    };
  }, [authLoading, userId]);

  return {
    androidPushStatus: !authLoading && userId && snapshot.userId === userId ? snapshot.status : idleAndroidPush,
    retryAndroidPush,
  };
}
