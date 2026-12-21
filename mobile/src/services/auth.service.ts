// mobile/src/services/auth.service.ts

import { getToken } from "./auth.storage";
import { API_URL } from "../config/api.config";

export type UserRole =
  | "CLIENT"
  | "PROVIDER";

export type RegisterPayload = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  documentIds: string[];
};

export type LegalStatus = { ready: boolean; required: boolean };

export type AuthUser = {
  legalStatus?: LegalStatus;
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;

  role:
    | "CLIENT"
    | "PROVIDER"
    | "ADMIN";

  isEmailVerified: boolean;
};

export type AuthSuccessResponse = {
  message: string;
  accessToken: string;
  legalStatus?: LegalStatus;
  user: AuthUser;
};

type ApiErrorPayload = {
  message?:
    | string
    | string[];

  error?: string;
};

async function parseResponse<T>(
  response: Response,
): Promise<T> {
  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    const payload =
      data as ApiErrorPayload | null;

    const message =
      Array.isArray(
        payload?.message,
      )
        ? payload?.message.join(
            "\n",
          )
        : payload?.message;

    throw new Error(
      message ||
        payload?.error ||
        `Erreur serveur : ${response.status}`,
    );
  }

  return data as T;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  try {
    const response =
      await fetch(
        `${API_URL}${endpoint}`,
        {
          ...options,

          headers: {
            Accept:
              "application/json",

            "Content-Type":
              "application/json",

            ...(options.headers ||
              {}),
          },
        },
      );

    return parseResponse<T>(
      response,
    );
  } catch (error) {
    if (
      error instanceof TypeError
    ) {
      throw new Error(
        "Impossible de joindre le serveur. Vérifiez que le backend est lancé et que l’adresse IP est correcte.",
      );
    }

    throw error;
  }
}

/*
 * ============================================================
 * INSCRIPTION
 * ============================================================
 *
 * Etape 1 :
 * Création du compte + génération OTP.
 *
 * PAS encore de JWT ici.
 */

export async function register(
  payload: RegisterPayload,
) {
  return request<{
    message: string;

    user: AuthUser;
  }>(
    "/auth/register",
    {
      method: "POST",

      body: JSON.stringify({
        fullName:
          payload.fullName.trim(),

        email:
          payload.email
            .trim()
            .toLowerCase(),

        phone:
          payload.phone.trim(),

        password:
          payload.password,

        role:
          payload.role,
        documentIds: payload.documentIds,
      }),
    },
  );
}

/*
 * ============================================================
 * VERIFICATION OTP INSCRIPTION
 * ============================================================
 *
 * Etape 2 :
 * Vérifie email + OTP.
 *
 * Le backend renvoie maintenant :
 * accessToken + user
 *
 * => connexion automatique.
 */

export async function verifyOtp(
  email: string,
  otp: string,
): Promise<AuthSuccessResponse> {
  return request<AuthSuccessResponse>(
    "/auth/verify-email-otp",
    {
      method: "POST",

      body: JSON.stringify({
        email:
          email
            .trim()
            .toLowerCase(),

        otp:
          otp.trim(),
      }),
    },
  );
}

/*
 * ============================================================
 * RENVOYER OTP INSCRIPTION
 * ============================================================
 */

export async function resendOtp(
  email: string,
) {
  return request<{
    message: string;
  }>(
    "/auth/resend-email-otp",
    {
      method: "POST",

      body: JSON.stringify({
        email:
          email
            .trim()
            .toLowerCase(),
      }),
    },
  );
}

/*
 * ============================================================
 * LOGIN
 * ============================================================
 *
 * Etape 1 :
 * email + mot de passe
 *
 * Si correct :
 * génération OTP.
 *
 * Aucun JWT avant validation OTP.
 */

export async function login(
  email: string,
  password: string,
) {
  return request<{
    message: string;

    email: string;

    requiresOtp: boolean;
  }>(
    "/auth/login",
    {
      method: "POST",

      body: JSON.stringify({
        email:
          email
            .trim()
            .toLowerCase(),

        password,
      }),
    },
  );
}

/*
 * ============================================================
 * VERIFICATION OTP LOGIN
 * ============================================================
 *
 * Etape 2 :
 * OTP correct
 *
 * => JWT + utilisateur.
 */

export async function verifyLoginOtp(
  email: string,
  otp: string,
): Promise<AuthSuccessResponse> {
  return request<AuthSuccessResponse>(
    "/auth/verify-login-otp",
    {
      method: "POST",

      body: JSON.stringify({
        email:
          email
            .trim()
            .toLowerCase(),

        otp:
          otp.trim(),
      }),
    },
  );
}

/*
 * ============================================================
 * RENVOYER OTP LOGIN
 * ============================================================
 */

export async function resendLoginOtp(
  email: string,
) {
  return request<{
    message: string;
  }>(
    "/auth/resend-login-otp",
    {
      method: "POST",

      body: JSON.stringify({
        email:
          email
            .trim()
            .toLowerCase(),
      }),
    },
  );
}

/*
 * ============================================================
 * UTILISATEUR CONNECTE
 * ============================================================
 */

export async function me(): Promise<AuthUser> {
  const token =
    await getToken();

  if (!token) {
    throw new Error(
      "Vous n’êtes pas connecté.",
    );
  }

  return request<AuthUser>(
    "/auth/me",
    {
      method: "GET",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    },
  );
}