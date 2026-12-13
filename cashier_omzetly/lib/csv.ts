import type { ResourceConfig, ResourceField } from "./modules/types";

/** First cell of the example row in generated templates. */
export const TEMPLATE_EXAMPLE_MARKER = "#contoh";

function detectDelimiter(text: string): "," | ";" | "\t" {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  let inQuotes = false;

  for (const char of firstLine) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && char === ",") {
      commas++;
    } else if (!inQuotes && char === ";") {
      semicolons++;
    } else if (!inQuotes && char === "\t") {
      tabs++;
    }
  }

  if (tabs > commas && tabs > semicolons) return "\t";
  return semicolons > commas ? ";" : ",";
}

/**
 * Parses CSV/TSV text into a matrix. Supports quoted cells, escaped quotes,
 * and comma, semicolon, or tab delimiters (common with Excel exports and
 * files saved as .tsv/.txt).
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
  return "";
}

function sortedFields(config: ResourceConfig): ResourceField[] {
  return [...config.fields].sort(
    (a, b) => Number(Boolean(b.required)) - Number(Boolean(a.required)),
  );
}

/**
 * Values of the generated example row, keyed by field name. The marker cell is
 * reported as an empty string so it can be compared with marker-stripped input.
 */
export function buildTemplateExampleValues(
  config: ResourceConfig,
): Record<string, string> {
  const fields = sortedFields(config);
  const values: Record<string, string> = {};
  fields.forEach((field, index) => {
    values[field.name] = index === 0 ? "" : exampleValue(field);
  });
  return values;
}

/**
 * Builds the CSV template for a resource. Required columns come first. The
 * second row is an example; its first cell starts with `#` so the importer can
 * recognise an untouched example row and skip it. If the user fills in the
 * example row, the marker cell is treated as empty and the row is imported.
 */
export function buildTemplateMatrix(config: ResourceConfig): string[][] {
  const fields = sortedFields(config);
  const headers = fields.map((field) => field.name);
  const example = fields.map((field) => exampleValue(field));
  if (example.length > 0) example[0] = TEMPLATE_EXAMPLE_MARKER;
  return [headers, example];
}

export function templateFilename(config: ResourceConfig): string {
  return `template-${config.key}.csv`;
}
