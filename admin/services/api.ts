import { API_URL } from "./api.config";

const TOKEN_KEY = "access_token";
const USER_KEY = "user";

type ApiErrorResponse = {
  message?: string | string[];
  error?: string;
  statusCode?: number;
};

export type ApiRequestOptions =
  RequestInit & {
    authenticated?: boolean;
  };

function getStoredToken() {
  if (typeof window === "undefined") {
    return null;
  }

  return localStorage.getItem(TOKEN_KEY);
}

async function readResponseBody<T>(
  response: Response,
): Promise<T> {
  const contentType =
    response.headers.get("content-type");

  if (
    response.status === 204 ||
    !contentType?.includes("application/json")
  ) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function getApiErrorMessage(
  errorData: ApiErrorResponse,
) {
  if (Array.isArray(errorData.message)) {
    return errorData.message.join(" ");
  }

  if (errorData.message) {
    return errorData.message;
  }

  if (errorData.error) {
    return errorData.error;
  }

  return "Une erreur est survenue. Veuillez réessayer.";
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    authenticated = false,
    headers,
    ...requestOptions
  } = options;

  const token = authenticated
    ? getStoredToken()
    : null;

  if (authenticated && !token) {
    throw new Error(
      "Votre session a expiré. Veuillez vous reconnecter.",
    );
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...requestOptions,
      headers: {
        "Content-Type": "application/json",
        ...(token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : {}),
        ...headers,
      },
    },
  );

  if (!response.ok) {
    let errorMessage =
      "Une erreur est survenue. Veuillez réessayer.";

    try {
      const errorData =
        await readResponseBody<ApiErrorResponse>(
          response,
        );

      errorMessage =
        getApiErrorMessage(errorData);
    } catch {
      // La réponse du serveur n’est pas du JSON.
    }

    if (
      authenticated &&
      response.status === 401
    ) {
      if (typeof window !== "undefined") {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }

      errorMessage =
        response.status === 401
          ? "Votre session a expiré. Veuillez vous reconnecter."
          : "Vous n’êtes pas autorisé à effectuer cette action.";
    }

    throw new Error(errorMessage);
  }

  return readResponseBody<T>(response);
}