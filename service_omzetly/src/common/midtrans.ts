import { createHash } from 'node:crypto';
import { env } from '../config/env';
import { BadRequestError } from './errors';
import { logger } from './logger';

export type MidtransItem = {
  id: string;
  price: number;
  quantity: number;
  name: string;
};

export type MidtransCustomer = {
  first_name: string;
  email: string;
  phone?: string;
};

export type SnapTransactionPayload = {
  transaction_details: {
    order_id: string;
    gross_amount: number;
  };
  item_details: MidtransItem[];
  customer_details: MidtransCustomer;
  callbacks: {
    finish: string;
    unfinish: string;
    error: string;
  };
  expiry: {
    unit: 'hours';
    duration: number;
  };
};

export type SnapTransactionResult = {
  token: string;
  redirect_url: string;
};

export type MidtransTransactionStatus = {
  status_code?: string;
  status_message?: string;
  transaction_id?: string;
  order_id?: string;
  gross_amount?: string;
  payment_type?: string;
  transaction_status?: string;
  fraud_status?: string;
  settlement_time?: string;
  transaction_time?: string;
  expiry_time?: string;
};

type MidtransErrorBody = {
  status_message?: string;
  error_messages?: string[];
};

function serverKey(): string {
  if (!env.MIDTRANS_SERVER_KEY) {
    throw new BadRequestError(
      'Pembayaran belum dikonfigurasi. Hubungi admin Omzetly untuk mengaktifkan pembayaran.',
    );
  }
  return env.MIDTRANS_SERVER_KEY;
}

function authorizationHeader(): string {
  return `Basic ${Buffer.from(`${serverKey()}:`).toString('base64')}`;
}

function snapBaseUrl(): string {
  return env.MIDTRANS_IS_PRODUCTION
    ? 'https://app.midtrans.com'
    : 'https://app.sandbox.midtrans.com';
}

function apiBaseUrl(): string {
  return env.MIDTRANS_IS_PRODUCTION ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
}

function errorMessage(body: MidtransErrorBody | null, fallback: string): string {
  const messages = body?.error_messages?.filter(Boolean) ?? [];
  if (messages.length) return messages.join(', ');
  return body?.status_message?.trim() || fallback;
}

async function midtransRequest<T>(
  url: string,
  init: RequestInit,
  fallbackMessage: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: authorizationHeader(),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    logger.warn({ err: error }, 'Midtrans request failed');
    throw new BadRequestError(
      'Tidak dapat menghubungi layanan pembayaran. Silakan coba lagi.',
    );
  }

  const body = (await response.json().catch(() => null)) as
    | (T & MidtransErrorBody)
    | MidtransErrorBody
    | null;

  if (!response.ok) {
    logger.warn({ status: response.status, body }, 'Midtrans returned an error');
    throw new BadRequestError(errorMessage(body as MidtransErrorBody | null, fallbackMessage));
  }

  return body as T;
}

export function isMidtransConfigured(): boolean {
  return Boolean(env.MIDTRANS_SERVER_KEY);
}

export function midtransFinishUrl(): string {
  return `${env.CASHIER_APP_URL.replace(/\/+$/, '')}/register/subscription/finish`;
}

export async function createSnapTransaction(
  payload: SnapTransactionPayload,
): Promise<SnapTransactionResult> {
  return midtransRequest<SnapTransactionResult>(
    `${snapBaseUrl()}/snap/v1/transactions`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    'Gagal membuat transaksi pembayaran.',
  );
}

export async function getMidtransTransactionStatus(
  orderId: string,
): Promise<MidtransTransactionStatus> {
  return midtransRequest<MidtransTransactionStatus>(
    `${apiBaseUrl()}/v2/${encodeURIComponent(orderId)}/status`,
    { method: 'GET' },
    'Gagal memeriksa status pembayaran.',
  );
}

export async function expireMidtransTransaction(orderId: string): Promise<void> {
  await midtransRequest<Record<string, unknown>>(
    `${apiBaseUrl()}/v2/${encodeURIComponent(orderId)}/expire`,
    { method: 'POST', body: JSON.stringify({}) },
    'Gagal membatalkan transaksi pembayaran.',
  );
}

export function verifyMidtransSignature(input: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const expected = createHash('sha512')
    .update(`${input.orderId}${input.statusCode}${input.grossAmount}${serverKey()}`)
    .digest('hex');
  return expected === input.signatureKey;
}
