export type UserRole =
  | "ADMIN"
  | "CLIENT"
  | "PROVIDER";

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isEmailVerified?: boolean;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type VerifyLoginOtpPayload = {
  email: string;
  otp: string;
};

export type AuthResponse = {
  accessToken?: string;
  access_token?: string;
  token?: string;
  user: AdminUser;
};

export type ApiMessageResponse = {
  message: string;
};