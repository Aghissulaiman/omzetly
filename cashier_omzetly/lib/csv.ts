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

function toColLetter(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export async function downloadTemplateXlsx(
  config: ResourceConfig,
  relations?: TemplateRelations,
): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const fields = sortedFields(config);
  const headers = fields.map((f) => f.name);
  const example = fields.map((f) => exampleValue(f, relations));
  if (example.length > 0) {
    const first = example[0]?.trim();
    example[0] = first ? `${TEMPLATE_EXAMPLE_MARKER} ${first}` : TEMPLATE_EXAMPLE_MARKER;
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "Omzetly";
  const ws = wb.addWorksheet("Data", { views: [{ state: "frozen", ySplit: 1 }] });

  // Header row
  ws.addRow(headers);
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 20;

  // Example row
  ws.addRow(example);

  // Column widths + number formats
  fields.forEach((field, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.max(18, field.label.length + 4, field.name.length + 4);
    if (field.type === "number") col.numFmt = "#,##0";
    if (field.type === "datetime") col.numFmt = "yyyy-mm-dd hh:mm";
    if (field.type === "date") col.numFmt = "yyyy-mm-dd";
  });

  // Options sheet for dropdowns (so Excel data validation can reference ranges)
  const optionFields = fields
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => {
      if (field.type === "select" && (field.options?.length ?? 0) > 0) return true;
      if (field.type === "relation") {
        const opts = field.relationPath ? (relations?.[field.relationPath] ?? []) : [];
        return opts.length > 0;
      }
      return false;
    });

  if (optionFields.length > 0) {
    const optWs = wb.addWorksheet("Pilihan", { state: "veryHidden" });
    optionFields.forEach(({ field }, colIdx) => {
      const options =
        field.type === "select"
          ? (field.options ?? []).map((o) => o.label || o.value)
          : (field.relationPath ? (relations?.[field.relationPath] ?? []) : []).map((o) => o.label || o.value);
      const colNumber = colIdx + 1;
      const colLetter = toColLetter(colIdx);
      optWs.getCell(1, colNumber).value = field.name;
      options.forEach((opt, rowIdx) => {
        optWs.getCell(rowIdx + 2, colNumber).value = opt;
      });
      // Named-ish range via direct formula reference
      const lastRow = options.length + 1;
      const range = `'Pilihan'!$${colLetter}$2:$${colLetter}$${lastRow}`;

      // Apply data validation to data column in main sheet (rows 2..500)
      const targetColLetter = toColLetter(fields.findIndex((f) => f.name === field.name));
      for (let r = 2; r <= 500; r++) {
        const cell = ws.getCell(`${targetColLetter}${r}`);
        cell.dataValidation = {
          type: "list",
          allowBlank: !field.required,
          formulae: [range],
          showErrorMessage: true,
          errorStyle: "warning",
          errorTitle: `${field.label} tidak valid`,
          error: `Pilih ${field.label.toLowerCase()} dari daftar dropdown.`,
          showInputMessage: true,
          promptTitle: field.label,
          prompt: `Pilih salah satu ${field.label.toLowerCase()} yang tersedia.`,
        };
      }
    });
  }

  // Style example row hint
  const exampleRow = ws.getRow(2);
  exampleRow.font = { italic: true, color: { argb: "FF64748B" } };

  // Add a note/instruction sheet
  const note = wb.addWorksheet("Petunjuk");
  note.getColumn(1).width = 100;
  const lines = [
    `Template import: ${config.label}`,
    "1. Isi data mulai baris ke-2 di sheet 'Data'. Baris contoh (#contoh) bisa ditimpa.",
    "2. Kolom dengan dropdown (Cabang/Kategori/Status/Metode bayar) HARUS dipilih dari daftar dropdown.",
    "3. Jangan ubah nama header di baris 1.",
    "4. Simpan file lalu import kembali (format .xlsx).",
  ];
  lines.forEach((line, i) => {
    const cell = note.getCell(i + 1, 1);
    cell.value = line;
    if (i === 0) cell.font = { bold: true, size: 12 };
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `template-${config.key}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

export type RelationLookup = Map<string, Map<string, string>>;

export function normalizeLookupKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildRelationLookup(
  relations: Record<string, Array<{ value: string; label: string }>>,
): RelationLookup {
  const lookup: RelationLookup = new Map();
  for (const [path, options] of Object.entries(relations)) {
    const map = new Map<string, string>();
    for (const option of options) {
      map.set(normalizeLookupKey(option.label), option.value);
      map.set(normalizeLookupKey(option.value), option.value);
    }
    lookup.set(path, map);
  }
  return lookup;
}

function firstRelationLabel(
  field: ResourceField,
  relations?: Record<string, Array<{ value: string; label: string }>>,
): string {
  if (!field.relationPath || !relations) return "";
  const options = relations[field.relationPath] ?? [];
  return options[0]?.label ?? "";
}

function exampleValue(
  field: ResourceField,
  relations?: Record<string, Array<{ value: string; label: string }>>,
): string {
  if (field.type === "json") {
    if (field.example !== undefined) return JSON.stringify(field.example);
    return field.jsonType === "object" ? "{}" : "[]";
  }
  if (field.type === "relation") {
    return firstRelationLabel(field, relations);
  }
  if (field.defaultValue !== undefined && field.defaultValue !== null) {
    return String(field.defaultValue);
  }
  if (field.type === "boolean") return "true";
  if (field.type === "number") return "10000";
  if (field.type === "select") {
    const opt = field.options?.[0];
    return opt?.label ?? opt?.value ?? "";
  }
  if (field.type === "datetime") {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  if (field.type === "date") return new Date().toISOString().slice(0, 10);
  if (field.name === "description") return "Contoh deskripsi";
  if (field.name === "vendorName") return "Contoh Vendor";
  return "contoh";
}

function sortedFields(config: ResourceConfig): ResourceField[] {
  return [...config.fields].sort(
    (a, b) => Number(Boolean(b.required)) - Number(Boolean(a.required)),
  );
}

export type TemplateRelations = Record<string, Array<{ value: string; label: string }>>;

/**
 * Values of the generated example row, keyed by field name.
 * The first cell may include "#contoh" marker prefix in the CSV; for comparison
 * we store the plain example value (without marker).
 */
export function buildTemplateExampleValues(
  config: ResourceConfig,
  relations?: TemplateRelations,
): Record<string, string> {
  const fields = sortedFields(config);
  const values: Record<string, string> = {};
  fields.forEach((field) => {
    values[field.name] = exampleValue(field, relations);
  });
  return values;
}

/**
 * Builds the CSV template for a resource. Required columns come first. The
 * second row is an example. The first cell is prefixed with "#contoh " so the
 * importer can recognise an untouched example row and skip it, while still
 * showing a real default value (important for selection fields like branch).
 */
export function buildTemplateMatrix(
  config: ResourceConfig,
  relations?: TemplateRelations,
): string[][] {
  const fields = sortedFields(config);
  const headers = fields.map((field) => field.name);
  const example = fields.map((field) => exampleValue(field, relations));
  if (example.length > 0) {
    const first = example[0]?.trim();
    example[0] = first ? `${TEMPLATE_EXAMPLE_MARKER} ${first}` : TEMPLATE_EXAMPLE_MARKER;
  }
  return [headers, example];
}

export function templateFilename(config: ResourceConfig): string {
  return `template-${config.key}.csv`;
}
