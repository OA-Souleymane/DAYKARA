import { API_URL } from "./api.config";

export type ManagedUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "CLIENT" | "ADMIN";
  isEmailVerified: boolean;
  createdAt: string;
};

export type ClientPublication = {
  id: string;
  title: string;
  category: string;
  city: string;
  district: string | null;
  description: string;
  budget: number | null;
  status: "DRAFT" | "PUBLISHED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  createdAt: string;
  updatedAt: string;
};

export type ClientDetails = ManagedUser & {
  missions: ClientPublication[];
};

export type CreateAdministratorInput = {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
};

type ApiErrorBody = { message?: string | string[] };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem("access_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const body = (await response.json().catch(() => ({}))) as T & ApiErrorBody;

  if (!response.ok) {
    const message = body.message;
    throw new Error(
      (Array.isArray(message) ? message.join(" ") : message) ||
        "Une erreur est survenue.",
    );
  }

  return body;
}

export const getClients = () => request<ManagedUser[]>("/admin/clients");
export const getClient = (id: string) =>
  request<ClientDetails>(`/admin/clients/${encodeURIComponent(id)}`);
export const getAdministrators = () =>
  request<ManagedUser[]>("/admin/administrators");
export const createAdministrator = (data: CreateAdministratorInput) =>
  request<ManagedUser>("/admin/administrators", {
    method: "POST",
    body: JSON.stringify(data),
  });
