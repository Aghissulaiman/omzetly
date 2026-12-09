import type { ResourceConfig, ResourceField } from "./modules/types";

/** First cell of the example row in generated templates. */
export const TEMPLATE_EXAMPLE_MARKER = "#contoh";

function detectDelimiter(text: string): "," | ";" {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;

  for (const char of firstLine) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && char === ",") {
      commas++;
    } else if (!inQuotes && char === ";") {
      semicolons++;
    }
  }

  return semicolons > commas ? ";" : ",";
}

/**
 * Parses CSV text into a matrix. Supports quoted cells, escaped quotes, and
 * both comma and semicolon delimiters (common with Excel in some locales).
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const delimiter = detectDelimiter(source);

  for (let index = 0; index < source.length; index++) {
    const char = source[index];

    if (inQuotes) {
      if (char === '"' && source[index + 1] === '"') {
        current += '"';
        index++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(current.trim());
      current = "";
    } else if (char === "\n") {
      row.push(current.trim());
      rows.push(row);
      row = [];
      current = "";
    } else {
      current += char;
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell !== ""));
}

export function normalizeHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function escapeCell(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/** Serializes a matrix into CSV text with a UTF-8 BOM for Excel compatibility. */
export function serializeCsv(matrix: string[][]): string {
  return `\uFEFF${matrix.map((row) => row.map(escapeCell).join(",")).join("\r\n")}\r\n`;
}

export function downloadCsv(filename: string, matrix: string[][]): void {
  const blob = new Blob([serializeCsv(matrix)], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function exampleValue(field: ResourceField): string {
  if (field.type === "json") {
    if (field.example !== undefined) return JSON.stringify(field.example);
    return field.jsonType === "object" ? "{}" : "[]";
  }
  if (field.defaultValue !== undefined && field.defaultValue !== null) {
    return String(field.defaultValue);
  }
  if (field.type === "boolean") return "true";
  if (field.type === "number") return "0";
  if (field.type === "select") return field.options?.[0]?.value ?? "";
  if (field.type === "date") return new Date().toISOString().slice(0, 10);
  if (field.type === "datetime") return new Date().toISOString();
  return "";
}

/**
 * Builds the CSV template for a resource. Required columns come first. The
 * second row is an example; its first cell starts with `#` so the importer
 * skips it automatically when users fill in data below it.
 */
export function buildTemplateMatrix(config: ResourceConfig): string[][] {
  const fields = [...config.fields].sort(
    (a, b) => Number(Boolean(b.required)) - Number(Boolean(a.required)),
  );
  const headers = fields.map((field) => field.name);
  const example = fields.map((field) => exampleValue(field));
  if (example.length > 0) example[0] = TEMPLATE_EXAMPLE_MARKER;
  return [headers, example];
}

export function templateFilename(config: ResourceConfig): string {
  return `template-${config.key}.csv`;
}
