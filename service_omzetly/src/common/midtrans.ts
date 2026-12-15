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
  status_code?: string;
  status_message?: string;
  error_messages?: string[];
};

/**
 * Midtrans rejected the request. Keeping the HTTP status lets callers tell a
 * "transaction not found" apart from a real configuration error.
 */
export class MidtransApiError extends BadRequestError {
  constructor(
    message: string,
    public readonly httpStatus: number,
    public readonly midtransStatusCode?: string,
  ) {
    super(message);
    this.name = 'MidtransApiError';
  }
}

export function isMidtransNotFound(error: unknown): boolean {
  return (
    error instanceof MidtransApiError &&
    (error.httpStatus === 404 || error.midtransStatusCode === '404')
  );
}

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
    const errorBody = body as MidtransErrorBody | null;
    throw new MidtransApiError(
      errorMessage(errorBody, fallbackMessage),
      response.status,
      errorBody?.status_code,
    );
  }

  // Midtrans can answer HTTP 200 with a "transaction doesn't exist" body when
  // the order cannot be looked up by order_id (common for BI SNAP/DANA flows).
  const errorBody = body as (MidtransErrorBody & { transaction_status?: string }) | null;
  if (
    errorBody?.status_code === '404' &&
    typeof errorBody.transaction_status !== 'string'
  ) {
    throw new MidtransApiError(
      errorMessage(errorBody, fallbackMessage),
      404,
      errorBody.status_code,
    );
  }

  return body as T;
}

export function isMidtransConfigured(): boolean {
  return Boolean(env.MIDTRANS_SERVER_KEY);
}

export function safeCashierReturnPath(input?: string): string {
  const value = input?.trim() ?? '';
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/home';
  }
  if (value === '/home' || value === '/subscription' || value.startsWith('/subscription/')) {
    return value;
  }
  return '/home';
}

export function midtransFinishUrl(path = '/subscription'): string {
  return `${env.CASHIER_APP_URL.replace(/\/+$/, '')}${path}`;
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

/**
 * Snap exposes its own status endpoint keyed by token. DANA (and other BI SNAP
 * channels) cannot be looked up by order_id through the Core API, so this is
 * the fallback that still reports settlement for those transactions.
 */
export async function getSnapTransactionStatus(
  token: string,
): Promise<MidtransTransactionStatus> {
  return midtransRequest<MidtransTransactionStatus>(
    `${snapBaseUrl()}/snap/v1/transactions/${encodeURIComponent(token)}/status`,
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
