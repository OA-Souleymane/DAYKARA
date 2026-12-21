import { apiRequest } from "./api";

import type {
  DashboardStatistics,
  ProviderActionResponse,
  ProviderProfile,
  ProvidersApiResponse,
  ProviderVerificationStatus,
  RejectProviderPayload,
} from "../types/admin";

function normalizeProvidersResponse(
  response: ProvidersApiResponse,
): ProviderProfile[] {
  if (Array.isArray(response)) {
    return response;
  }

  if (Array.isArray(response.providers)) {
    return response.providers;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  return [];
}

export async function getDashboardStatistics():
  Promise<DashboardStatistics> {
  return apiRequest<DashboardStatistics>(
    "/admin/dashboard",
    {
      method: "GET",
      authenticated: true,
      cache: "no-store",
    },
  );
}

export async function getProviders(
  status?: ProviderVerificationStatus,
) {
  const query = status
    ? `?status=${encodeURIComponent(status)}`
    : "";

  const response =
    await apiRequest<ProvidersApiResponse>(
      `/admin/providers${query}`,
      {
        method: "GET",
        authenticated: true,
        cache: "no-store",
      },
    );

  return normalizeProvidersResponse(response);
}

export async function getPendingProviders() {
  const response =
    await apiRequest<ProvidersApiResponse>(
      "/admin/providers/pending",
      {
        method: "GET",
        authenticated: true,
        cache: "no-store",
      },
    );

  return normalizeProvidersResponse(response);
}

export async function getProviderById(
  providerId: string,
) {
  return apiRequest<ProviderProfile>(
    `/admin/providers/${encodeURIComponent(
      providerId,
    )}`,
    {
      method: "GET",
      authenticated: true,
      cache: "no-store",
    },
  );
}

export async function approveProvider(
  providerId: string,
) {
  return apiRequest<ProviderActionResponse>(
    `/admin/providers/${encodeURIComponent(
      providerId,
    )}/approve`,
    {
      method: "PATCH",
      authenticated: true,
      body: JSON.stringify({}),
    },
  );
}

export async function rejectProvider(
  providerId: string,
  payload: RejectProviderPayload,
) {
  const reason = payload.reason.trim();

  if (!reason) {
    throw new Error(
      "Veuillez indiquer le motif du refus.",
    );
  }

  return apiRequest<ProviderActionResponse>(
    `/admin/providers/${encodeURIComponent(
      providerId,
    )}/reject`,
    {
      method: "PATCH",
      authenticated: true,
      body: JSON.stringify({
        reason,
      }),
    },
  );
}
