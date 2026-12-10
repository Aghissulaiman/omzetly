import { randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { BadRequestError } from './errors';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

function requireStorageConfig(): { url: string; key: string; bucket: string } {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new BadRequestError(
      'Upload gambar belum dikonfigurasi. Set SUPABASE_URL dan SUPABASE_SECRET_KEY di service.',
    );
  }
  return {
    url: env.SUPABASE_URL.replace(/\/+$/, ''),
    key: env.SUPABASE_SECRET_KEY,
    bucket: env.SUPABASE_STORAGE_BUCKET,
  };
}

async function ensureBucket(config: { url: string; key: string; bucket: string }): Promise<void> {
  // Idempotent: create bucket if it doesn't exist; ignore "already exists".
  const res = await fetch(`${config.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: config.bucket,
      name: config.bucket,
      public: true,
      file_size_limit: MAX_IMAGE_BYTES,
      allowed_mime_types: [...ALLOWED_TYPES.keys()],
    }),
  });

  if (res.ok) return;
  const body = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
  const message = `${body?.message ?? ''} ${body?.error ?? ''}`.toLowerCase();
  if (res.status === 409 || message.includes('already exists') || message.includes('duplicate')) {
    return;
  }
  // Bucket may already exist but endpoint returned another code; don't block upload on this.
}

export type UploadedImage = {
  path: string;
  publicUrl: string;
};

export async function uploadProductImage(input: {
  buffer: Buffer;
  mimeType: string;
  originalName?: string;
}): Promise<UploadedImage> {
  const config = requireStorageConfig();
  const ext = ALLOWED_TYPES.get(input.mimeType);
  if (!ext) {
    throw new BadRequestError('Format gambar tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.');
  }
  if (input.buffer.length === 0) {
    throw new BadRequestError('File gambar kosong.');
  }
  if (input.buffer.length > MAX_IMAGE_BYTES) {
    throw new BadRequestError('Ukuran gambar maksimal 5MB.');
  }

  await ensureBucket(config);

  const objectPath = `products/${randomUUID()}.${ext}`;
  const uploadRes = await fetch(
    `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.key}`,
        'Content-Type': input.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(input.buffer),
    },
  );

  if (!uploadRes.ok) {
    const body = (await uploadRes.json().catch(() => null)) as { message?: string; error?: string } | null;
    const msg = body?.message || body?.error || 'Gagal mengunggah gambar.';
    throw new BadRequestError(msg);
  }

  const publicUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${objectPath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;

  return { path: objectPath, publicUrl };
}
