// mobile/services/auth.storage.ts

import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "ankabaara_access_token";
const USER_KEY = "ankabaara_user";

export async function saveAuth(token: string, user: any) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getUser() {
  const user = await AsyncStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

export async function clearAuth() {
  await AsyncStorage.removeItem(TOKEN_KEY);
  await AsyncStorage.removeItem(USER_KEY);
}

export async function isAuthenticated() {
  const token = await getToken();
  return !!token;
}