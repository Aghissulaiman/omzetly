import type { ResourceField } from "./types";
import { snake } from "./display";

export type FormValues = Record<string, string | boolean>;
export type FormErrors = Record<string, string>;

export type ItemRow = Record<string, unknown>;

export function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateInput(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const text = String(value);
  const match = /^\d{4}-\d{2}-\d{2}/.exec(text);
  if (match) return match[0];
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toDateTimeInput(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const text = String(value);
  const match = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.exec(text);
  if (match) return match[0];
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getValue(row: Record<string, unknown>, key: string): unknown {
  const camel = key.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
  return row[key] ?? row[camel] ?? row[snake(key)];
}

export function defaultFieldValue(field: ResourceField, row?: Record<string, unknown>): string | boolean {
  if (field.type === "boolean") {
    if (row) return Boolean(getValue(row, field.name));
    return field.defaultValue === undefined ? false : Boolean(field.defaultValue);
  }

  if (row) {
    const value = getValue(row, field.name);
    if (value === undefined || value === null) return "";
    if (field.type === "date") return toDateInput(value);
    if (field.type === "datetime") return toDateTimeInput(value);
    if (field.type === "json") return JSON.stringify(value, null, 2);
    return String(value);
  }

  if (field.type === "json") {
    if (field.example) return JSON.stringify(field.example, null, 2);
    return field.jsonType === "object" ? "{}" : "[]";
  }
  if (field.defaultValue !== undefined) return String(field.defaultValue);
  if (field.type === "select" && field.options?.length && field.required) {
    return field.options[0].value;
  }
  return "";
}

export function defaultValues(fields: ResourceField[], row?: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const field of fields) {
    values[field.name] = defaultFieldValue(field, row);
  }
  return values;
}

export function parseItems(raw: string): ItemRow[] | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    if (!parsed.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))) {
      return null;
    }
    return parsed as ItemRow[];
  } catch {
    return null;
  }
}

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

export function validateFields(
  fields: ResourceField[],
  values: FormValues,
): FormErrors {
  const errors: FormErrors = {};

  for (const field of fields) {
    if (field.hidden) continue;
    const raw = values[field.name];
    const isBlank = field.type === "boolean" ? false : isEmpty(raw);

    if (field.required && isBlank) {
      errors[field.name] = `${field.label} wajib diisi.`;
      continue;
    }
    if (isBlank) continue;

    if (field.type === "number") {
      const number = Number(raw);
      if (!Number.isFinite(number)) {
        errors[field.name] = `${field.label} harus berupa angka.`;
      } else if (field.min !== undefined && number < field.min) {
        errors[field.name] = `${field.label} minimal ${field.min}.`;
      }
    }

    if (field.type === "json") {
      const items = parseItems(String(raw));
      if (!items) {
        errors[field.name] = `Format ${field.label} belum valid.`;
        continue;
      }
      if (field.minItems && items.length < field.minItems) {
        errors[field.name] = `${field.label} minimal ${field.minItems} item.`;
        continue;
      }
      for (const [index, item] of items.entries()) {
        for (const itemField of field.itemFields ?? []) {
          const itemValue = item[itemField.name];
          if (itemField.required && isEmpty(itemValue)) {
            errors[field.name] =
              `${field.label} item ${index + 1}: ${itemField.label} wajib diisi.`;
            break;
          }
        }
        if (errors[field.name]) break;
      }
    }
  }

  return errors;
}

export function applyValuesToRow(
  fields: ResourceField[],
  values: FormValues,
  base: Record<string, unknown> = {},
): Record<string, unknown> {
  const row: Record<string, unknown> = { ...base };

  for (const field of fields) {
    const raw = values[field.name];
    let next: unknown;

    if (field.type === "boolean") {
      next = Boolean(raw);
    } else if (field.type === "json") {
      const items = parseItems(String(raw ?? ""));
      next = items ?? [];
    } else if (field.type === "number") {
      if (isEmpty(raw)) {
        next = null;
      } else {
        const number = Number(raw);
        next = Number.isFinite(number) ? number : raw;
      }
    } else {
      next = raw === "" ? null : raw;
    }

    row[field.name] = next;
    row[snake(field.name)] = next;
  }

  return row;
}

/**
 * Membentuk body request yang aman untuk backend.
 *
 * Berbeda dengan `applyValuesToRow` yang menyimpan dua bentuk key
 * (camelCase + snake_case) untuk kebutuhan tampilan, payload API hanya memakai
 * `field.name` (camelCase, sesuai schema request OpenAPI) dan melewati field
 * `hidden`/`readOnly`. Field opsional yang kosong tidak dikirim agar PATCH
 * tidak menimpa data lama dengan `null`.
 */
export function buildPayload(
  fields: ResourceField[],
  values: FormValues,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};

  for (const field of fields) {
    if (field.hidden || field.readOnly) continue;

    const raw = values[field.name];

    if (field.type === "boolean") {
      payload[field.name] = Boolean(raw);
      continue;
    }

    if (field.type === "json") {
      const text = String(raw ?? "").trim();
      if (!text) continue;
      const items = parseItems(text);
      payload[field.name] = items ?? text;
      continue;
    }

    if (isEmpty(raw)) continue;

    if (field.type === "number") {
      const number = Number(raw);
      payload[field.name] = Number.isFinite(number) ? number : raw;
      continue;
    }

    payload[field.name] = raw;
  }

  return payload;
}
