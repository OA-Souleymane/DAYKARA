import { Platform } from "react-native";
import { API_URL } from "../config/api.config";
import { getToken } from "./auth.storage";

type Registration = { token: string; revokeSecret: string; userId: string };
const storageKey = "daykara_android_push_registration_v1";
let queue: Promise<void> = Promise.resolve();
let desiredUser: string | null = null;
let wantedRevision = 0;
let permissionAsked = false;

async function request(path: string, registration: Registration, jwt?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(API_URL + "/notifications/push-devices" + path, {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(jwt ? { Authorization: "Bearer " + jwt } : {}) },
      body: JSON.stringify({ token: registration.token, revokeSecret: registration.revokeSecret }),
    });
    if (!response.ok) throw new Error("Push indisponible.");
  } finally { clearTimeout(timer); }
}

async function synchronize(userId: string | null, revision: number) {
  if (Platform.OS !== "android") return;
  const [Notifications, SecureStore, Crypto, constants] = await Promise.all([
    import("expo-notifications"), import("expo-secure-store"), import("expo-crypto"), import("expo-constants"),
  ]);
  const Constants = constants.default;
  // Native push requires a standalone / development build, not Expo Go.
  if (Constants.executionEnvironment === "storeClient") return;
  const saved = await SecureStore.getItemAsync(storageKey);
  let old: Registration | null = null;
  try { old = saved ? JSON.parse(saved) as Registration : null; } catch { /* invalid local data */ }
  const revoke = async () => {
    if (!old) return;
    await request("/revoke", old);
    await SecureStore.deleteItemAsync(storageKey);
    old = null;
  };
  if (old && (!userId || old.userId !== userId)) await revoke();
  if (!userId || desiredUser !== userId || revision !== wantedRevision) return;
  await Notifications.setNotificationChannelAsync("daykara", {
    name: "Notifications DAYKARA",
    importance: Notifications.AndroidImportance.HIGH,
  });
  let permission = (await Notifications.getPermissionsAsync()).status;
  if (permission === "undetermined" && !permissionAsked) {
    permissionAsked = true;
    permission = (await Notifications.requestPermissionsAsync()).status;
  }
  if (permission !== "granted") { await revoke(); return; }
  if (desiredUser !== userId || revision !== wantedRevision) return;
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  if (desiredUser !== userId || revision !== wantedRevision) return;
  if (old && old.token !== token) await revoke();
  const jwt = await getToken();
  if (!jwt || desiredUser !== userId || revision !== wantedRevision) return;
  const registration = old ?? {
    userId, token, revokeSecret: Array.from(await Crypto.getRandomBytesAsync(32), value => value.toString(16).padStart(2, "0")).join(""),
  };
  // Persist before sending so a failed request can be retried/revoked.
  await SecureStore.setItemAsync(storageKey, JSON.stringify(registration));
  if (desiredUser !== userId || revision !== wantedRevision) return;
  await request("", registration, jwt);
}

export function syncAndroidPush(userId: string | null) {
  desiredUser = userId;
  const revision = ++wantedRevision;
  queue = queue.catch(() => undefined).then(async () => {
    if (revision === wantedRevision) await synchronize(userId, revision);
  }).catch(() => undefined);
  return queue;
}
