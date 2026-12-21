import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const ADMIN_OTP_CODE_TTL = 10 * 60 * 1000;
export const ADMIN_OTP_CHALLENGE_TTL = 20 * 60 * 1000;
export const ADMIN_OTP_RESEND_DELAY = 30 * 1000;
export const ADMIN_OTP_MAX_RESENDS = 3;
export const ADMIN_OTP_MAX_ATTEMPTS = 5;

const PREFIX = "admin-login-v1:";
const HEX_64 = /^[a-f0-9]{64}$/;

export type AdminOtpState = {
  challengeHash: string;
  codeHash: string;
  challengeExpiresAt: number;
  resendAfter: number;
  resends: number;
  attempts: number;
};

// Le jeton brut n'est jamais enregistré dans la base.
// Il est lié au compte et au hash du mot de passe qui a été vérifié.
export function adminChallengeHash(token: string, accountId: string, passwordHash: string) {
  return createHash("sha256")
    .update(JSON.stringify([token, accountId, passwordHash]))
    .digest("hex");
}

export function adminCodeHash(token: string, otp: string) {
  // Le jeton aléatoire de 256 bits sert de clé; un dump de la DB ne permet
  // pas de tester les six chiffres simplement à partir du hash stocké.
  return createHmac("sha256", token).update(otp).digest("hex");
}

export function sameHash(a: string, b: string) {
  return HEX_64.test(a) && HEX_64.test(b) &&
    timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

export function encodeAdminOtpState(state: AdminOtpState) {
  return PREFIX + JSON.stringify(state);
}

export function readAdminOtpState(value: string | null | undefined): AdminOtpState | null {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) return null;
  try {
    const state = JSON.parse(value.slice(PREFIX.length)) as AdminOtpState;
    if (!state || typeof state !== "object" ||
        typeof state.challengeHash !== "string" || !HEX_64.test(state.challengeHash) ||
        typeof state.codeHash !== "string" || !HEX_64.test(state.codeHash) ||
        !Number.isSafeInteger(state.challengeExpiresAt) ||
        !Number.isSafeInteger(state.resendAfter) ||
        !Number.isSafeInteger(state.resends) || state.resends < 0 || state.resends > ADMIN_OTP_MAX_RESENDS ||
        !Number.isSafeInteger(state.attempts) || state.attempts < 0 || state.attempts > ADMIN_OTP_MAX_ATTEMPTS) return null;
    return state;
  } catch { return null; }
}

export function newAdminChallenge(accountId: string, passwordHash: string, otp: string, now = Date.now()) {
  const token = randomBytes(32).toString("hex");
  const state: AdminOtpState = {
    challengeHash: adminChallengeHash(token, accountId, passwordHash),
    codeHash: adminCodeHash(token, otp),
    challengeExpiresAt: now + ADMIN_OTP_CHALLENGE_TTL,
    resendAfter: now + ADMIN_OTP_RESEND_DELAY,
    resends: 0,
    attempts: 0,
  };
  return { token, state };
}

export function validAdminChallenge(state: AdminOtpState | null, token: string | undefined, accountId: string, passwordHash: string, now = Date.now()) {
  return !!state && typeof token === "string" && HEX_64.test(token) &&
    now < state.challengeExpiresAt && state.attempts < ADMIN_OTP_MAX_ATTEMPTS &&
    sameHash(state.challengeHash, adminChallengeHash(token, accountId, passwordHash));
}

export function newAdminOtpCode(state: AdminOtpState, token: string) {
  let otp: string;
  do { otp = randomInt(100000, 1000000).toString(); }
  while (sameHash(state.codeHash, adminCodeHash(token, otp)));
  return otp;
}

export function adminOtpExpires(state: AdminOtpState, now = Date.now()) {
  return new Date(Math.min(now + ADMIN_OTP_CODE_TTL, state.challengeExpiresAt));
}
