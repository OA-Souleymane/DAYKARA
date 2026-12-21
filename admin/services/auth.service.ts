import { API_URL } from "./api.config";

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "ADMIN";
  isEmailVerified: boolean;
};

type AuthResponse = {
  message?: string;
  accessToken: string;
  refreshToken?: string;
  user: AdminUser;
};

type AdminLoginResponse = {
  message?: string;
  requiresOtp: boolean;
  email: string;
  challengeToken?: string;
};

// Uniquement en mémoire dans l'onglet: aucun mot de passe, aucun jeton OTP
// dans localStorage ou dans l'URL. Après rechargement, se reconnecter.
let pendingAdminLogin: { email: string; token: string } | null = null;
let loginGeneration = 0;

function requirePendingAdminLogin(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!pendingAdminLogin || pendingAdminLogin.email !== normalized) {
    throw new Error("Recommencez la connexion avec votre mot de passe.");
  }
  return pendingAdminLogin;
}

type ApiErrorBody = {
  message?: string | string[];
};

async function readResponse<T>(response: Response): Promise<T> {
  const body = (await response
    .json()
    .catch(() => ({}))) as ApiErrorBody & T;

  if (!response.ok) {
    const message = Array.isArray(body.message)
      ? body.message.join(" ")
      : body.message;

    throw new Error(
      message || "Une erreur est survenue.",
    );
  }

  return body;
}

async function post<T>(
  path: string,
  data: unknown,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return readResponse<T>(response);
}

function saveAdminSession(response: AuthResponse) {
  if (response.user.role !== "ADMIN") {
    throw new Error(
      "Ce compte ne possède pas les droits administrateur.",
    );
  }

  localStorage.setItem(
    "access_token",
    response.accessToken,
  );

  if (response.refreshToken) {
    localStorage.setItem(
      "refresh_token",
      response.refreshToken,
    );
  } else {
    localStorage.removeItem("refresh_token");
  }

  localStorage.setItem(
    "user",
    JSON.stringify(response.user),
  );
}

function decodeJwtPayload(token: string) {
  try {
    const payload = token.split(".")[1];

    if (!payload) {
      return null;
    }

    const normalized = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(payload.length / 4) * 4, "=");

    return JSON.parse(atob(normalized)) as {
      exp?: number;
      role?: string;
    };
  } catch {
    return null;
  }
}

export async function getAdminSetupStatus() {
  const response = await fetch(
    `${API_URL}/auth/admin/setup-status`,
    {
      method: "GET",
      cache: "no-store",
    },
  );

  return readResponse<{ setupRequired: boolean }>(
    response,
  );
}

export async function createFirstAdmin(data: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}) {
  const response = await post<AuthResponse>(
    "/auth/admin/setup",
    data,
  );

  saveAdminSession(response);
  return response;
}

export async function loginAdmin(data: {
  email: string;
  password: string;
}) {
  const generation = ++loginGeneration;
  pendingAdminLogin = null;

  const result = await post<AdminLoginResponse>("/auth/login", {
    email: data.email.trim().toLowerCase(),
    password: data.password,
  });

  if (generation !== loginGeneration) {
    throw new Error("Une autre connexion a été démarrée.");
  }

  if (!result.requiresOtp || typeof result.email !== "string" ||
      typeof result.challengeToken !== "string" ||
      !/^[a-f0-9]{64}$/.test(result.challengeToken)) {
    throw new Error("Connexion administrateur impossible. Vérifiez votre compte et la mise à jour du backend.");
  }

  pendingAdminLogin = {
    email: result.email.trim().toLowerCase(),
    token: result.challengeToken,
  };

  // L'interface existante conserve les mêmes propriétés.
  return {
    message: result.message,
    requiresOtp: result.requiresOtp,
    email: result.email,
  };
}

export async function verifyAdminLoginOtp(data: {
  email: string;
  otp: string;
}) {
  const challenge = requirePendingAdminLogin(data.email);
  const response = await post<AuthResponse>(
    "/auth/verify-login-otp",
    {
      email: challenge.email,
      otp: data.otp.trim(),
      challengeToken: challenge.token,
    },
  );

  if (pendingAdminLogin !== challenge) {
    throw new Error("Une autre connexion a été démarrée.");
  }

  pendingAdminLogin = null;
  saveAdminSession(response);
  return response;
}

export async function resendAdminLoginOtp(email: string) {
  const challenge = requirePendingAdminLogin(email);

  return post<{ message?: string }>(
    "/auth/resend-login-otp",
    {
      email: challenge.email,
      challengeToken: challenge.token,
    },
  );
}

export function hasValidAdminSession() {
  if (typeof window === "undefined") {
    return false;
  }

  const token = localStorage.getItem("access_token");
  const storedUser = localStorage.getItem("user");

  if (!token || !storedUser) {
    return false;
  }

  try {
    const user = JSON.parse(storedUser) as AdminUser;
    const payload = decodeJwtPayload(token);

    if (!payload || user.role !== "ADMIN") {
      return false;
    }

    if (
      payload.exp &&
      payload.exp * 1000 <= Date.now()
    ) {
      clearAdminSession();
      return false;
    }

    return payload.role === "ADMIN";
  } catch {
    clearAdminSession();
    return false;
  }
}

export function getStoredAdminUser(): AdminUser | null {
  if (typeof window === "undefined") {
    return null;
  }

  const storedUser = localStorage.getItem("user");

  if (!storedUser) {
    return null;
  }

  try {
    const user = JSON.parse(storedUser) as AdminUser;

    if (
      !user.id ||
      !user.fullName ||
      !user.email ||
      user.role !== "ADMIN"
    ) {
      clearAdminSession();
      return null;
    }

    return user;
  } catch {
    clearAdminSession();
    return null;
  }
}

export function clearAdminSession() {
  ++loginGeneration;
  pendingAdminLogin = null;
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user");
}
