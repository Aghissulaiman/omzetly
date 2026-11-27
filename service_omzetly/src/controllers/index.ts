export * as auditController from './audit.controller';
export * as authController from './auth.controller';
export * as forecastsController from './forecasts.controller';
export * as inventoryController from './inventory.controller';
export * as purchasesController from './purchases.controller';
export * as recommendationsController from './recommendations.controller';
export * as reportsController from './reports.controller';
export * as salesController from './sales.controller';
export * as tenantsController from './tenants.controller';
export * as traceabilityController from './traceability.controller';
export * as wasteController from './waste.controller';

export {
  createCrudController,
  idParamSchema,
  type CrudController,
  type CrudOptions,
} from './crud.controller';
