import { randomInt, randomUUID } from "node:crypto";

const OTP_TTL_MS = 10 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type OtpRecord = {
  code: string;
  expiresAt: number;
  attempts: number;
  resetToken?: string;
  resetTokenExpiresAt?: number;
};

type OtpGlobal = typeof globalThis & {
  __omzetlyOtpStore?: Map<string, OtpRecord>;
};

const otpGlobal = globalThis as OtpGlobal;
const store = (otpGlobal.__omzetlyOtpStore ??= new Map<string, OtpRecord>());

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function removeExpired(now: number): void {
  for (const [email, record] of store) {
    const expired =
      record.expiresAt <= now &&
      (!record.resetTokenExpiresAt || record.resetTokenExpiresAt <= now);
    if (expired) store.delete(email);
  }
}

/**
 * Membuat OTP 6 digit untuk email tertentu.
 *
 * Ini adalah implementasi mock untuk pengembangan lokal: kode hanya
 * di-log ke console server, tidak dikirim lewat email.
 */
export function issueOtp(email: string): string {
  const now = Date.now();
  removeExpired(now);

  const key = normalizeEmail(email);
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");

  store.set(key, {
    code,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
  });

  console.info(`[forgot-password] OTP untuk ${key}: ${code}`);

  return code;
}

export type VerifyOtpResult =
  | { ok: true; resetToken: string }
  | { ok: false; message: string };

export function verifyOtp(email: string, code: string): VerifyOtpResult {
  const now = Date.now();
  removeExpired(now);

  const key = normalizeEmail(email);
  const record = store.get(key);

  if (!record) {
    return {
      ok: false,
      message: "Kode OTP tidak ditemukan atau sudah kedaluwarsa.",
    };
  }

  if (record.expiresAt <= now) {
    store.delete(key);
    return {
      ok: false,
      message: "Kode OTP sudah kedaluwarsa. Silakan minta kode baru.",
    };
  }

  if (record.code !== code) {
    record.attempts += 1;

    if (record.attempts >= MAX_ATTEMPTS) {
      store.delete(key);
      return {
        ok: false,
        message: "Terlalu banyak percobaan. Silakan minta kode OTP baru.",
      };
    }

    return {
      ok: false,
      message: `Kode OTP salah. Sisa percobaan: ${MAX_ATTEMPTS - record.attempts}.`,
    };
  }

  const resetToken = randomUUID();
  store.set(key, {
    ...record,
    attempts: 0,
    resetToken,
    resetTokenExpiresAt: now + RESET_TOKEN_TTL_MS,
  });

  return { ok: true, resetToken };
}

export function consumeResetToken(email: string, resetToken: string): boolean {
  const now = Date.now();
  removeExpired(now);

  const key = normalizeEmail(email);
  const record = store.get(key);

  if (
    !record?.resetToken ||
    record.resetToken !== resetToken ||
    !record.resetTokenExpiresAt ||
    record.resetTokenExpiresAt <= now
  ) {
    return false;
  }

  store.delete(key);
  return true;
}
