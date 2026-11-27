import { Router } from 'express';
import { z } from 'zod';
import { traceabilityController } from '../../controllers';
import { crudRouter } from '../../common/crud';
import { paginationQuery, uuid } from '../../common/schema';
import { requestContext } from '../../database/context';
import { requirePermission } from '../../middleware/authorize';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';

const certificationsRouter = crudRouter({
  table: 'supplier_certifications',
  resource: 'traceability',
  createSchema: z.object({
    supplierId: uuid,
    certificationName: z.string().trim().min(1).max(160),
    certificateNumber: z.string().trim().max(80).optional(),
    issuer: z.string().trim().max(160).optional(),
    issuedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    expiresAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    documentUri: z.string().trim().max(500).optional(),
    verificationStatus: z
      .enum(['unverified', 'pending', 'verified', 'rejected', 'expired'])
      .default('unverified'),
    verificationNotes: z.string().trim().max(1000).optional(),
  }),
  onBeforeCreate: (data) => ({
    supplier_id: data.supplierId,
    certification_name: data.certificationName,
    certificate_number: data.certificateNumber ?? null,
    issuer: data.issuer ?? null,
    issued_at: data.issuedAt ?? null,
    expires_at: data.expiresAt ?? null,
    document_uri: data.documentUri ?? null,
    verification_status: data.verificationStatus,
    verification_notes: data.verificationNotes ?? null,
    verified_at: data.verificationStatus === 'verified' ? new Date() : null,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      supplierId: 'supplier_id',
      certificationName: 'certification_name',
      certificateNumber: 'certificate_number',
      issuer: 'issuer',
      issuedAt: 'issued_at',
      expiresAt: 'expires_at',
      documentUri: 'document_uri',
      verificationStatus: 'verification_status',
      verificationNotes: 'verification_notes',
    };
    const result = Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
    if (data.verificationStatus === 'verified') result.verified_at = new Date();
    return result;
  },
  filters: {
    supplier_id: uuid.optional(),
    verification_status: z
      .enum(['unverified', 'pending', 'verified', 'rejected', 'expired'])
      .optional(),
  },
  searchColumns: ['certification_name', 'issuer'],
  defaultSort: 'created_at',
});

const batchesRouter = crudRouter({
  table: 'product_batches',
  resource: 'traceability',
  createSchema: z.object({
    branchId: uuid,
    productId: uuid,
    batchCode: z.string().trim().min(1).max(80),
    producedAt: z.coerce.date(),
    expiresAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    quantity: z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .refine((value) => Number(value) > 0),
    status: z.enum(['draft', 'released', 'recalled', 'expired']).default('draft'),
  }),
  onBeforeCreate: (data) => ({
    branch_id: data.branchId,
    product_id: data.productId,
    batch_code: data.batchCode,
    produced_at: data.producedAt,
    expires_at: data.expiresAt ?? null,
    quantity: data.quantity,
    status: data.status,
    created_by: requestContext.user()?.id ?? null,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      batchCode: 'batch_code',
      producedAt: 'produced_at',
      expiresAt: 'expires_at',
      quantity: 'quantity',
      status: 'status',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  filters: {
    branch_id: uuid.optional(),
    product_id: uuid.optional(),
    status: z.enum(['draft', 'released', 'recalled', 'expired']).optional(),
  },
  searchColumns: ['batch_code'],
  defaultSort: 'produced_at',
});

const batchIngredientsRouter = crudRouter({
  table: 'batch_ingredients',
  resource: 'traceability',
  createSchema: z.object({
    batchId: uuid,
    ingredientId: uuid,
    ingredientLotId: uuid.optional().nullable(),
    quantityUsed: z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .refine((value) => Number(value) > 0),
  }),
  onBeforeCreate: (data) => ({
    batch_id: data.batchId,
    ingredient_id: data.ingredientId,
    ingredient_lot_id: data.ingredientLotId ?? null,
    quantity_used: data.quantityUsed,
  }),
  onBeforeUpdate: () => ({}),
  filters: { batch_id: uuid.optional(), ingredient_id: uuid.optional() },
  defaultSort: 'created_at',
});

export const traceabilityRouter = Router();
export const publicQrRouter = Router();

traceabilityRouter.use(authenticate);

traceabilityRouter.use(
  '/certifications',
  requirePermission('traceability', 'read'),
  certificationsRouter,
);
traceabilityRouter.use('/batches', requirePermission('traceability', 'read'), batchesRouter);
traceabilityRouter.use(
  '/batch-ingredients',
  requirePermission('traceability', 'read'),
  batchIngredientsRouter,
);

traceabilityRouter.get(
  '/qr-tokens',
  requirePermission('traceability', 'read'),
  validate(paginationQuery.extend({ batch_id: uuid.optional() }), 'query'),
  traceabilityController.listQrTokens,
);
traceabilityRouter.post(
  '/qr-tokens',
  requirePermission('traceability', 'write'),
  validate(z.object({ batchId: uuid })),
  traceabilityController.issueQrToken,
);
traceabilityRouter.post(
  '/qr-tokens/:id/revoke',
  requirePermission('traceability', 'write'),
  validate(z.object({ id: uuid }), 'params'),
  traceabilityController.revokeQrToken,
);

publicQrRouter.get(
  '/verify/:token',
  validate(z.object({ token: z.string().min(10).max(200) }), 'params'),
  traceabilityController.verifyQrToken,
);
