import { Platform } from "react-native";
import type { DevicePushToken } from "expo-notifications";
import { API_URL } from "../config/api.config";
import { getToken } from "./auth.storage";

type Registration = { token: string; revokeSecret: string; userId: string };
export type AndroidPushStatus = {
  kind: "idle" | "syncing" | "registered" | "permission" | "error" | "unsupported";
  message: string;
};
export type AndroidPushSyncOptions = { devicePushToken?: DevicePushToken; askPermission?: boolean };
const storageKey = "daykara_android_push_registration_v1";
export const idleAndroidPush: AndroidPushStatus = { kind: "idle", message: "" };
let queue: Promise<AndroidPushStatus> = Promise.resolve(idleAndroidPush);
let desiredUser: string | null = null;
let wantedRevision = 0;
let permissionAsked = false;
const channelId = "daykara";
const vibrationPattern = [0, 250, 180, 250];

type NotificationsModule = typeof import("expo-notifications");

// Android keeps the user's existing channel settings. Only set defaults
// when the channel is first created; do not reset or delete the channel.
async function ensureAndroidChannel(Notifications: NotificationsModule) {
  const existing = await Notifications.getNotificationChannelAsync(channelId);
  if (existing) return existing;
  return Notifications.setNotificationChannelAsync(channelId, {
    name: "Notifications DAYKARA",
    description: "Missions, demandes et validation de profil",
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
    enableVibrate: true,
    vibrationPattern,
    enableLights: true,
    lightColor: "#005BC4",
  });
}

function channelHint(Notifications: NotificationsModule, channel: Awaited<ReturnType<typeof ensureAndroidChannel>>): string {
  if (!channel) return "";
  if (channel.importance === Notifications.AndroidImportance.NONE)
    return " Le canal DAYKARA est désactivé dans les paramètres Android.";
  const options: string[] = [];
  if (channel.sound === null) options.push("son");
  if (!channel.enableVibrate) options.push("vibration");
  if (channel.importance < Notifications.AndroidImportance.HIGH) options.push("bannière");
  return options.length
    ? " Vérifiez les réglages Android : " + options.join(", ") + "."
    : "";
}

// Test the local notification channel only; no API, token, or real mission is involved.
export async function testAndroidNotification(): Promise<string> {
  if (Platform.OS !== "android") return "Ce test est réservé à Android.";
  try {
    const [Notifications, constants] = await Promise.all([
      import("expo-notifications"), import("expo-constants"),
    ]);
    if (constants.default.executionEnvironment === "storeClient")
      return "Utilisez l’APK DAYKARA pour tester les notifications.";
    const channel = await ensureAndroidChannel(Notifications);
    if (!(await Notifications.getPermissionsAsync()).granted)
      return "Autorisez les notifications dans les paramètres Android.";
    if (channel?.importance === Notifications.AndroidImportance.NONE)
      return "Le canal DAYKARA est désactivé. Ouvrez les paramètres Android.";
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "DAYKARA – Test de notification",
        body: "Test local du son, de la vibration et de la bannière.",
        sound: "default",
        vibrate: vibrationPattern,
        data: { localTest: true },
      },
      trigger: { channelId },
    });
    return "Test local demandé. Vérifiez le son, la vibration et la barre de notifications." +
      channelHint(Notifications, channel);
  } catch {
    return "Test local indisponible. Vérifiez les autorisations Android.";
  }
}

class PushHttpError extends Error {
  constructor(readonly status: number) { super("HTTP " + status); }
}

async function request(path: string, registration: Registration, jwt?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(API_URL.replace(/\/+$/, "") + "/notifications/push-devices" + path, {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(jwt ? { Authorization: "Bearer " + jwt } : {}) },
      body: JSON.stringify({ token: registration.token, revokeSecret: registration.revokeSecret }),
    });
    if (!response.ok) throw new PushHttpError(response.status);
  } finally { clearTimeout(timer); }
}

// Never display or log raw exception messages, tokens, keys or JWTs.
function safeErrorCode(error: unknown): string {
  if (error instanceof PushHttpError) return " (HTTP " + error.status + ")";
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  return typeof code === "string" && /^[A-Z_][A-Z0-9_]{1,60}$/.test(code) ? " (" + code + ")" : "";
}

async function synchronize(userId: string | null, revision: number, options: AndroidPushSyncOptions): Promise<AndroidPushStatus> {
  if (Platform.OS !== "android") return idleAndroidPush;
  const current = () => desiredUser === userId && revision === wantedRevision;
  let stage = "Chargement des notifications";
  try {
    const [Notifications, SecureStore, Crypto, constants] = await Promise.all([
      import("expo-notifications"), import("expo-secure-store"), import("expo-crypto"), import("expo-constants"),
    ]);
    const Constants = constants.default;
    if (Constants.executionEnvironment === "storeClient")
      return { kind: "unsupported", message: "Les notifications système nécessitent l’APK DAYKARA." };

    stage = "Stockage sécurisé";
    const saved = await SecureStore.getItemAsync(storageKey);
    let old: Registration | null = null;
    try {
      const parsed = saved ? JSON.parse(saved) : null;
      if (parsed && typeof parsed.userId === "string" && typeof parsed.token === "string" && typeof parsed.revokeSecret === "string") old = parsed;
    } catch { /* invalid local data */ }
    const revoke = async () => {
      if (!old) return;
      await request("/revoke", old);
      await SecureStore.deleteItemAsync(storageKey);
      old = null;
    };

    stage = "Désactivation de l’ancien appareil";
    if (old && (!userId || old.userId !== userId)) await revoke();
    if (!userId || !current()) return idleAndroidPush;

    stage = "Canal Android";
    const channel = await ensureAndroidChannel(Notifications);
    stage = "Autorisation Android";
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain && (!permissionAsked || options.askPermission)) {
      permissionAsked = true;
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) {
      stage = "Désactivation des notifications";
      await revoke();
      return { kind: "permission", message: "Autorisez les notifications DAYKARA dans les paramètres Android." };
    }
    if (!current()) return idleAndroidPush;

    stage = "Configuration Expo (projectId)";
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return { kind: "error", message: "Identifiant du projet Expo manquant dans cet APK." };

    // A token-change listener must reuse the token it received. Calling
    // getDevicePushTokenAsync from that listener can trigger it again.
    stage = "Jeton Firebase (FCM)";
    const devicePushToken = options.devicePushToken ?? await Notifications.getDevicePushTokenAsync();
    if (!current()) return idleAndroidPush;
    stage = "Enregistrement auprès d’Expo";
    const token = (await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data;
    if (!current()) return idleAndroidPush;

    stage = "Désactivation de l’ancien jeton";
    if (old && old.token !== token) await revoke();
    stage = "Session DAYKARA";
    const jwt = await getToken();
    if (!current()) return idleAndroidPush;
    if (!jwt) return { kind: "error", message: "Session DAYKARA indisponible. Reconnectez-vous." };

    stage = "Stockage sécurisé";
    const registration = old ?? {
      userId, token, revokeSecret: Array.from(await Crypto.getRandomBytesAsync(32), value => value.toString(16).padStart(2, "0")).join(""),
    };
    // Persist first so a failed registration can still be retried/revoked.
    await SecureStore.setItemAsync(storageKey, JSON.stringify(registration));
    if (!current()) return idleAndroidPush;

    stage = "Enregistrement auprès de DAYKARA";
    await request("", registration, jwt);
    return current()
      ? { kind: "registered", message: "Cet appareil est enregistré pour les notifications Android." + channelHint(Notifications, channel) }
      : idleAndroidPush;
  } catch (error) {
    return current()
      ? { kind: "error", message: "Échec : " + stage + safeErrorCode(error) + ". Réessayez." }
      : idleAndroidPush;
  }
}

export function syncAndroidPush(userId: string | null, options: AndroidPushSyncOptions = {}): Promise<AndroidPushStatus> {
  desiredUser = userId;
  const revision = ++wantedRevision;
  queue = queue.catch(() => idleAndroidPush).then(() =>
    revision === wantedRevision ? synchronize(userId, revision, options) : idleAndroidPush,
  );
  return queue;
}
