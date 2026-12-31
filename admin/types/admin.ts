export type ProviderVerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export type ProviderUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "PROVIDER";
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProviderVerifier = {
  id: string;
  fullName: string;
  email: string;
} | null;

export type ProviderProfile = {
  id: string;
  userId: string;

  jobTitle: string;
  category: string;
  city: string;
  district: string | null;
  experience: number | null;
  priceFrom: number | null;
  description: string | null;

  isVerified: boolean;
  verificationStatus: ProviderVerificationStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  verifiedById: string | null;

  missionsDone: number;
  rating: number;

  user: ProviderUser;
  verifiedBy: ProviderVerifier;

  createdAt: string;
  updatedAt: string;
};

export type DailyActivity = {
  day: string;
  clients: number;
  providers: number;
  total: number;
};

export type DashboardStatistics = {
  // Optional for compatibility with the previous backend during deployment.
  activity?: { today: string; timezone: string; days: DailyActivity[] };
  accounts?: {
    activeClients: number;
    activeProviders: number;
    verifiedProviderAccounts: number;
    visibleProviders: number;
    registrations: DailyActivity[];
  };
  clients: number;
  providers: number;
  providerProfiles: {
    pending: number;
    approved: number;
    rejected: number;
  };
  missions: number;
};

export type RejectProviderPayload = {
  reason: string;
};

export type ProviderActionResponse = {
  message?: string;
  provider?: ProviderProfile;
};

export type ProvidersApiResponse =
  | ProviderProfile[]
  | {
      data: ProviderProfile[];
      providers?: ProviderProfile[];
      total?: number;
    };