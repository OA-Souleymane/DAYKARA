// mobile/src/services/users.service.ts

import { getToken } from "./auth.storage";

import { API_URL } from "../config/api.config";

export type UpdateMyAccountPayload = {
  fullName?: string;
  phone?: string;
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
};

async function authRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getToken();

  if (!token) {
    throw new Error(
      "Vous devez être connecté.",
    );
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    },
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(
      data?.message,
    )
      ? data.message.join("\n")
      : data?.message;

    throw new Error(
      message ||
        "Une erreur est survenue.",
    );
  }

  return data as T;
}

export async function updateMyAccount(
  payload: UpdateMyAccountPayload,
) {
  return authRequest(
    "/users/me",
    {
      method: "PATCH",
      body: JSON.stringify(
        payload,
      ),
    },
  );
}

export async function changeMyPassword(
  payload: ChangePasswordPayload,
): Promise<{
  message: string;
}> {
  return authRequest<{
    message: string;
  }>(
    "/users/me/password",
    {
      method: "PATCH",
      body: JSON.stringify({
        currentPassword:
          payload.currentPassword,
        newPassword:
          payload.newPassword,
      }),
    },
  );
}