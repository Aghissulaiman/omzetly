import { z } from 'zod';
import { crudRouter } from '../../common/crud';
import { booleanQuery, optionalText } from '../../common/schema';

const createSchema = z.object({
  name: z.string().trim().min(1).max(160),
  contactName: optionalText,
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email().optional(),
  address: optionalText,
  notes: optionalText,
  isActive: z.boolean().default(true),
});

export const suppliersRouter = crudRouter({
  table: 'suppliers',
  resource: 'suppliers',
  createSchema,
  onBeforeCreate: (data) => ({
    name: data.name,
    contact_name: data.contactName ?? null,
    phone: data.phone ?? null,
    email: data.email ?? null,
    address: data.address ?? null,
    notes: data.notes ?? null,
    is_active: data.isActive,
  }),
  onBeforeUpdate: (data) => {
    const mapping: Record<string, string> = {
      name: 'name',
      contactName: 'contact_name',
      phone: 'phone',
      email: 'email',
      address: 'address',
      notes: 'notes',
      isActive: 'is_active',
    };
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key, value]) => mapping[key] && value !== undefined)
        .map(([key, value]) => [mapping[key]!, value]),
    );
  },
  filters: { is_active: booleanQuery.optional() },
  searchColumns: ['name', 'contact_name', 'email'],
  defaultSort: 'name',
  softDelete: { column: 'is_active', value: false },
});
