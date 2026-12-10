import { resources as generatedResources } from "./generated";

/**
 * Standalone module pages that have been folded into the dashboard.
 * Their resources stay in the generated catalogue but are no longer
 * exposed as pages. Keep this in sync with the redirects in next.config.ts.
 */
export const DASHBOARD_MODULE_KEYS = new Set([
  "sales",
  "reports-daily",
  "reports-top-products",
]);

export const resources = generatedResources.filter(
  (resource) => !DASHBOARD_MODULE_KEYS.has(resource.key),
);

export const resourceByKey = new Map(
  resources.map((resource) => [resource.key, resource]),
);
