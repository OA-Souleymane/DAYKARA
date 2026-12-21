import {
  ADMIN_OTP_CHALLENGE_TTL,
  adminCodeHash,
  adminOtpExpires,
  encodeAdminOtpState,
  newAdminChallenge,
  newAdminOtpCode,
  readAdminOtpState,
  validAdminChallenge,
} from "./admin-login-otp";

describe("Défi OTP administrateur", () => {
  const id = "admin-1";
  const passwordHash = "bcrypt-test-hash";
  const now = 1_000_000;
  const otp = "123456";

  it("ne conserve ni le jeton ni le code brut", () => {
    const { token, state } = newAdminChallenge(id, passwordHash, otp, now);
    const encoded = encodeAdminOtpState(state);
    expect(token).toHaveLength(64);
    expect(encoded).not.toContain(token);
    expect(state.codeHash).not.toBe(otp);
    expect(readAdminOtpState(encoded)).toEqual(state);
    expect(readAdminOtpState(otp)).toBeNull();
  });

  it("lie la vérification à un seul compte, mot de passe et jeton", () => {
    const { token, state } = newAdminChallenge(id, passwordHash, otp, now);
    expect(validAdminChallenge(state, token, id, passwordHash, now)).toBe(true);
    expect(validAdminChallenge(state, undefined, id, passwordHash, now)).toBe(false);
    expect(validAdminChallenge(state, token, "autre", passwordHash, now)).toBe(false);
    expect(validAdminChallenge(state, token, id, "nouveau-hash", now)).toBe(false);
    expect(validAdminChallenge(state, token, id, passwordHash, now + ADMIN_OTP_CHALLENGE_TTL)).toBe(false);
    expect(validAdminChallenge({ ...state, attempts: 5 }, token, id, passwordHash, now)).toBe(false);
  });

  it("génère un code différent au renvoi sans prolonger le défi", () => {
    const { token, state } = newAdminChallenge(id, passwordHash, otp, now);
    const nextOtp = newAdminOtpCode(state, token);
    expect(nextOtp).not.toBe(otp);
    expect(adminCodeHash(token, nextOtp)).not.toBe(state.codeHash);
    expect(adminOtpExpires(state, state.challengeExpiresAt - 1000).getTime()).toBe(state.challengeExpiresAt);
  });
});
