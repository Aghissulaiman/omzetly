const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'guerrillamail.net',
  '10minutemail.com',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'trashmail.com',
  'fakeinbox.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'sharklasers.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'email.com',
  'localhost',
]);

const BLOCKED_EMAILS = new Set([
  'test@test.com',
  'a@a.com',
  'admin@admin.com',
  'user@example.com',
  'email@email.com',
]);

export function assertRealEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const basic = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalized || !basic.test(normalized)) {
    throw new Error('Format email tidak valid. Masukkan alamat email yang benar.');
  }
  if (BLOCKED_EMAILS.has(normalized)) {
    throw new Error('Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const [local, domain] = normalized.split('@');
  if (!local || !domain) {
    throw new Error('Format email tidak valid. Masukkan alamat email yang benar.');
  }
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    throw new Error('Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  const domainParts = domain.split('.');
  const tld = domainParts[domainParts.length - 1] ?? '';
  const sld = domainParts[domainParts.length - 2] ?? '';
  if (tld.length < 2 || sld.length < 2 || local.length < 2) {
    throw new Error('Masukkan alamat email asli yang aktif agar dapat menerima kode OTP.');
  }
  return normalized;
}
