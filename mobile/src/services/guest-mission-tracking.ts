import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { API_URL } from "../config/api.config";

const INDEX = "daykara_guest_mission_ids_v1";
const key = (id: string) => "daykara_guest_" + id;
const validId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
const getSecret = (id: string) => Platform.OS === "web" ? AsyncStorage.getItem(key(id)) : SecureStore.getItemAsync(key(id));
const setSecret = (id: string, token: string) => Platform.OS === "web" ? AsyncStorage.setItem(key(id), token) : SecureStore.setItemAsync(key(id), token);

export type GuestMissionStatus = { id: string; title: string; status: string; needsContact: boolean };

export async function listGuestMissionIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(INDEX);
  const ids: unknown = raw ? JSON.parse(raw) : [];
  return Array.isArray(ids) ? ids.filter(validId) : [];
}

export async function rememberGuestMission(id: string, token: string) {
  if (!validId(id) || !/^[a-f0-9]{64}$/.test(token)) throw new Error("Suivi privé indisponible.");
  await setSecret(id, token);
  const previous = await listGuestMissionIds();
  await AsyncStorage.setItem(INDEX, JSON.stringify([id, ...previous.filter(x => x !== id)]));
}

async function request<T>(id: string, path: string, body?: { contact: string }, signal?: AbortSignal): Promise<T> {
  if (!validId(id)) throw new Error("Mission introuvable.");
  const token = await getSecret(id);
  if (!token) throw new Error("Accès privé indisponible sur cet appareil.");
  const response = await fetch(`${API_URL}/missions/guest/${encodeURIComponent(id)}/${path}`, {
    method: body ? "PATCH" : "GET", signal,
    headers: { Accept: "application/json", Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(response.status === 404 ? "Suivi invité introuvable." : "Impossible de mettre à jour le suivi. Réessayez.");
  return response.json() as Promise<T>;
}
export const getGuestMissionStatus = (id: string, signal?: AbortSignal) => request<GuestMissionStatus>(id, "status", undefined, signal);
export const sendGuestMissionContact = (id: string, contact: string) => request<{ message: string }>(id, "contact", { contact });

const SEEN = "daykara_guest_accepted_seen_v1";
async function seenIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(SEEN);
  const value: unknown = raw ? JSON.parse(raw) : [];
  return Array.isArray(value) ? value.filter(validId) : [];
}
export async function getGuestMissionNotices(signal?: AbortSignal) {
  const ids = await listGuestMissionIds();
  const seen = new Set(await seenIds());
  const results = await Promise.allSettled(ids.map(id => getGuestMissionStatus(id, signal)));
  const rows = results.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
  const notices = rows.filter(row => row.status === "IN_PROGRESS" || row.status === "COMPLETED");
  return { rows, total: ids.length, notices, unread: notices.filter(row => !seen.has(row.id)).length,
    error: results.some(r => r.status === "rejected") ? "Certains suivis sont momentanément indisponibles." : "" };
}
export async function markGuestMissionSeen(id: string) {
  if (!validId(id)) return;
  const old = await seenIds();
  await AsyncStorage.setItem(SEEN, JSON.stringify([...new Set([...old, id])]));
}
