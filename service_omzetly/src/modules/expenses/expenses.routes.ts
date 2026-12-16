import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { requestContext } from '../../database/context';
import { decimal, optionalText, timestamp, uuid } from '../../common/schema';

const createSchema = z.object({
  branchId: uuid,
  categoryId: uuid.optional().nullable(),
  expenseNumber: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().min(1).max(300),
  amount: decimal,
  spentAt: timestamp.optional(),
  paymentMethod: z.enum(['cash', 'bank_transfer', 'card', 'e_wallet', 'other']).optional(),
  status: z.enum(['draft', 'posted']).default('posted'),
  vendorName: optionalText,
  notes: optionalText,
});

export const expensesRouter = crudRouter({
  table: 'expenses',
  resource: 'expenses',
  createSchema,
  onBeforeCreate: (data) => {
    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
    const expenseNumber = (typeof data.expenseNumber === 'string' && data.expenseNumber.trim()) ? data.expenseNumber.trim() : `EXP-${ymd}-${rand}`;
    return {
      branch_id: data.branchId,
      category_id: data.categoryId ?? null,
      expense_number: expenseNumber,
      description: data.description,
      amount: data.amount,
      spent_at: data.spentAt ?? now,
      payment_method: data.paymentMethod ?? null,
      status: data.status,
      vendor_name: data.vendorName ?? null,
      notes: data.notes ?? null,
      created_by: requestContext.user()?.id ?? null,
    };
  },
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      branchId: 'branch_id',
      categoryId: 'category_id',
      expenseNumber: 'expense_number',
      description: 'description',
      amount: 'amount',
      spentAt: 'spent_at',
      paymentMethod: 'payment_method',
      status: 'status',
      vendorName: 'vendor_name',
      notes: 'notes',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  filters: {
    branch_id: uuid.optional(),
    category_id: uuid.optional(),
    status: z.enum(['draft', 'posted', 'voided']).optional(),
  },
  searchColumns: ['description', 'expense_number', 'vendor_name'],
  defaultSort: 'spent_at',
  softDelete: { column: 'status', value: 'voided' },
});
