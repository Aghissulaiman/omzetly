import { resources as generatedResources } from "./generated";
import { applyResourceOverrides, extraResources } from "./overrides";
import type { ResourceConfig } from "./types";

/**
 * Registry modul untuk UI console.
 *
 * `generated.ts` tetap menjadi sumber metadata dari OpenAPI. Semua perbaikan
 * tampilan/field dilakukan lewat `overrides.ts`, lalu resource tambahan
 * (mis. inventory-adjustments yang hanya punya endpoint POST) digabungkan di sini.
 */
export const resources: ResourceConfig[] = applyResourceOverrides([
  ...generatedResources,
  ...extraResources,
]);

export const resourceByKey = new Map(
  resources.map((resource) => [resource.key, resource]),
);
