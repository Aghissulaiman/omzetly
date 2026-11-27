import { createHash, randomBytes } from 'node:crypto';
import { NotFoundError } from '../../common/errors';
import { requestContext } from '../../database/context';
import { insertRecord, listRecords, requireById, updateRecord } from '../../database/repository';
import type { Pagination } from '../../common/schema';

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export async function issueQrToken(batchId: string) {
  await requireById('product_batches', batchId, ['id']);
  const token = randomBytes(32).toString('base64url');
  const row = await insertRecord('product_qr_tokens', {
    batch_id: batchId,
    token_hash: hashToken(token),
    is_active: true,
  });
  return { id: row.id, batchId, token, createdAt: row.created_at };
}

export async function revokeQrToken(id: string) {
  await requireById('product_qr_tokens', id, ['id']);
  return updateRecord('product_qr_tokens', id, { is_active: false, revoked_at: new Date() });
}

export async function listQrTokens(pagination: Pagination, filters: Record<string, unknown>) {
  return listRecords({
    table: 'product_qr_tokens',
    pagination,
    filters,
    defaultSort: 'created_at',
  });
}

/** Public endpoint: returns only the curated payload exposed by the SECURITY DEFINER function. */
export async function verifyQrToken(token: string) {
  const result = await requestContext
    .db()
    .query<{ public_batch_by_token: Record<string, unknown> | null }>(
      `SELECT app.public_batch_by_token($1) AS public_batch_by_token`,
      [hashToken(token)],
    );
  const payload = result.rows[0]?.public_batch_by_token;
  if (!payload) throw new NotFoundError('Batch or QR token');
  return payload;
}
