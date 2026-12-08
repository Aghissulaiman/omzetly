import { env } from '../config/env';
import { AppError } from './errors';
import { logger } from './logger';

/**
 * Sends the email verification code through Resend when configured.
 * Without a provider key the code is only logged (and exposed to the UI in
 * non-production) so local development keeps working.
 */
export async function sendVerificationCode(email: string, code: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === 'production') {
      throw new AppError(500, 'INTERNAL_ERROR', 'Layanan email verifikasi belum dikonfigurasi.');
    }
    logger.info({ email, code }, 'Email provider not configured; verification code was generated');
    return;
  }

  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject: 'Kode verifikasi Omzetly',
        html: `
          <div style="font-family:Arial,sans-serif;line-height:1.6;color:#0f172a">
            <h2 style="margin:0 0 12px">Verifikasi email Anda</h2>
            <p>Gunakan kode berikut untuk menyelesaikan pendaftaran Omzetly:</p>
            <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:20px 0">${code}</p>
            <p style="color:#64748b">Kode berlaku selama 10 menit. Jika Anda tidak mendaftar, abaikan email ini.</p>
          </div>
        `,
      }),
    });
  } catch (error) {
    logger.error({ err: error, email }, 'Failed to reach the email provider');
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mengirim email verifikasi.');
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    logger.error({ email, status: response.status, detail }, 'Email provider rejected the message');
    throw new AppError(500, 'INTERNAL_ERROR', 'Gagal mengirim email verifikasi.');
  }
}
