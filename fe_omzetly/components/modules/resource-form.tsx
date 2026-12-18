import { Button, Input, Label } from "@/components/ui";
import { normalizeDecimalString } from "@/lib/format";
import type { ResourceField } from "@/lib/modules/types";

export type FormValues = Record<string, string | boolean>;

type Relations = Record<
  string,
  Array<{
    value: string;
    label: string;
    meta?: { baseUnitId?: string; unitSymbol?: string };
  }>
>;
type ItemRow = Record<string, unknown>;

function itemDefault(field: ResourceField): string | boolean {
  if (field.type === "boolean") {
    return field.defaultValue === undefined ? false : Boolean(field.defaultValue);
  }
  if (field.defaultValue !== undefined) return String(field.defaultValue);
  if (field.type === "select" && field.options?.length && field.required) {
    return field.options[0].value;
  }
  return "";
}

function parseItems(raw: string): ItemRow[] | null {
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

function inputType(field: ResourceField) {
  if (field.type === "date") return "date";
  if (field.type === "datetime") return "datetime-local";
  if (field.type === "number") return "number";
  return "text";
}

function formatNumberInput(raw: string): string {
  if (raw === "" || raw === "-" ) return raw;
  // API returns decimal strings like "200.0000" - hide trailing zeros from users.
  const clean = normalizeDecimalString(raw);
  const neg = clean.startsWith("-") ? "-" : "";
  const s = neg ? clean.slice(1) : clean;
  const trailingDecimal = s.endsWith(".");
  const [intPart, decPart] = s.replace(/\.$/, "").split(".");
  const intFmt = (intPart || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const body = decPart !== undefined ? `${intFmt},${decPart}` : intFmt;
  return `${neg}${body}${trailingDecimal ? "," : ""}`;
}

function parseNumberInput(display: string): string {
  // Internal value uses dot as decimal separator; display uses dot as thousand separator.
  let v = display.trim().replace(/\s/g, "");
  if (v === "") return "";
  const neg = v.startsWith("-") ? "-" : "";
  v = v.replace(/-/g, "");
  if (v.includes(",")) {
    const parts = v.split(",");
    const intPart = parts[0].replace(/[^0-9]/g, "");
    const decPart = parts.slice(1).join("").replace(/[^0-9]/g, "");
    return neg + (intPart || "0") + (decPart.length > 0 ? "." + decPart : (display.endsWith(",") ? "." : ""));
  }
  // comma is the only decimal separator in the visible input; dots are thousands
  v = v.replace(/[^0-9]/g, "");
  return neg + v;
}

function ItemControl({
  field,
  value,
  relations,
  onChange,
}: {
  field: ResourceField;
  value: unknown;
  relations: Relations;
  onChange: (value: string | boolean) => void;
}) {
  if (field.type === "boolean") {
    return (
      <label className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
        />
        Ya
      </label>
    );
  }

  if (field.type === "select") {
    return (
      <select
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
      >
        <option value="">Pilih…</option>
        {field.options?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "relation") {
    const options = field.relationPath ? relations[field.relationPath] ?? [] : [];
    if (options.length > 0) {
      return (
        <select
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
        >
          <option value="">Pilih…</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    return (
      <Input
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`ID ${field.label.toLowerCase()}`}
      />
    );
  }

  if (field.type === "textarea" || field.type === "json") {
    return (
      <textarea
        rows={2}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
      />
    );
  }

  if (field.type === "number") {
    const raw = String(value ?? "");
    return (
      <Input
        type="text"
        inputMode="decimal"
        value={formatNumberInput(raw)}
        onChange={(event) => onChange(parseNumberInput(event.target.value))}
        placeholder="0"
      />
    );
  }

  return (
    <Input
      type={inputType(field)}
      value={String(value ?? "")}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function StructuredItems({
  field,
  value,
  relations,
  onChange,
}: {
  field: ResourceField;
  value: string;
  relations: Relations;
  onChange: (value: string) => void;
}) {
  const itemFields = field.itemFields ?? [];
  const items = parseItems(value);

  function writeItems(next: ItemRow[]) {
    onChange(JSON.stringify(next));
  }

  function addItem() {
    const current = parseItems(value) ?? [];
    const row = Object.fromEntries(itemFields.map((item) => [item.name, itemDefault(item)]));
    writeItems([...current, row]);
  }

  function updateItem(index: number, name: string, nextValue: string | boolean) {
    const current = parseItems(value) ?? [];
    const ingredientField = itemFields.find((item) => item.name === name);
    const selected = ingredientField?.relationPath
      ? relations[ingredientField.relationPath]?.find(
          (option) => option.value === String(nextValue),
        )
      : undefined;
    const baseUnitId = selected?.meta?.baseUnitId;
    const hasUnitField = itemFields.some((item) => item.name === "unitId");

    writeItems(
      current.map((row, rowIndex) => {
        if (rowIndex !== index) return row;
        const nextRow = { ...row, [name]: nextValue };
        if (name === "ingredientId" && hasUnitField && baseUnitId) {
          nextRow.unitId = baseUnitId;
        }
        return nextRow;
      }),
    );
  }

  function removeItem(index: number) {
    const current = parseItems(value) ?? [];
    writeItems(current.filter((_, rowIndex) => rowIndex !== index));
  }

  return (
    <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {field.label}
            {field.required ? <span className="ml-1 text-rose-500">*</span> : null}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {field.minItems && field.minItems > 0
              ? `Minimal ${field.minItems} item. `
              : ""}
            Isi setiap baris, lalu simpan.
          </p>
        </div>
        {items ? (
          <Button type="button" variant="secondary" size="sm" onClick={addItem}>
            Tambah item
          </Button>
        ) : null}
      </div>

      {items === null ? (
        <>
          <textarea
            id={field.name}
            rows={5}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="mt-3 w-full rounded-xl border border-rose-200 bg-white px-4 py-3 font-mono text-xs text-slate-950 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-400/20"
          />
          <p className="mt-1 text-xs text-rose-600">
            Format JSON belum valid. Perbaiki atau hapus isinya.
          </p>
        </>
      ) : items.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
          Belum ada item. Klik “Tambah item” untuk mulai.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item, index) => (
            <div key={index} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Item {index + 1}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => removeItem(index)}
                >
                  Hapus
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {itemFields.map((itemField) => (
                  <div
                    key={itemField.name}
                    className={itemField.type === "textarea" ? "sm:col-span-2" : ""}
                  >
                    <span className="mb-1 block text-xs font-medium text-slate-600">
                      {itemField.label}
                      {itemField.required ? (
                        <span className="ml-1 text-rose-500">*</span>
                      ) : null}
                    </span>
                    <ItemControl
                      field={itemField}
                      value={item[itemField.name]}
                      relations={relations}
                      onChange={(nextValue) => updateItem(index, itemField.name, nextValue)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResourceForm({
  fields,
  values,
  errors = {},
  relations = {},
  onChange,
}: {
  fields: ResourceField[];
  values: FormValues;
  errors?: Record<string, string>;
  relations?: Relations;
  onChange: (name: string, value: string | boolean) => void;
}) {
  const errorEntries = Object.entries(errors);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {errorEntries.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 sm:col-span-2"
        >
          <p className="font-semibold">Periksa kembali isian berikut:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
            {errorEntries.map(([name, message]) => (
              <li key={name}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {fields.map((field) => {
        if (field.hidden) return null;

        const value = values[field.name] ?? "";
        const label = (
          <Label htmlFor={field.name}>
            {field.label}
            {field.required ? <span className="ml-1 text-rose-500">*</span> : null}
          </Label>
        );

        if (field.type === "boolean") {
          return (
            <label key={field.name} className="flex items-center gap-3 sm:col-span-2">
              <input
                id={field.name}
                type="checkbox"
                checked={Boolean(value)}
                onChange={(event) => onChange(field.name, event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-sm font-medium text-slate-800">
                {field.label}
              </span>
            </label>
          );
        }

        if (field.type === "json") {
          if (field.jsonType === "array" && field.itemFields?.length) {
            return (
              <StructuredItems
                key={field.name}
                field={field}
                value={String(value)}
                relations={relations}
                onChange={(nextValue) => onChange(field.name, nextValue)}
              />
            );
          }

          return (
            <div key={field.name} className="sm:col-span-2">
              {label}
              <textarea
                id={field.name}
                rows={5}
                value={String(value)}
                onChange={(event) => onChange(field.name, event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
              <p className="mt-1 text-xs text-slate-500">
                Format JSON {field.jsonType ?? "array"}. Kosongkan untuk tidak mengirim.
              </p>
            </div>
          );
        }

        if (field.type === "textarea") {
          return (
            <div key={field.name} className="sm:col-span-2">
              {label}
              <textarea
                id={field.name}
                rows={3}
                value={String(value)}
                onChange={(event) => onChange(field.name, event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          );
        }

        if (field.type === "select") {
          return (
            <div key={field.name}>
              {label}
              <select
                id={field.name}
                value={String(value)}
                onChange={(event) => onChange(field.name, event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="">Pilih…</option>
                {field.options?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        if (field.type === "relation") {
          const options = field.relationPath ? relations[field.relationPath] ?? [] : [];
          return (
            <div key={field.name}>
              {label}
              {options.length > 0 ? (
                <select
                  id={field.name}
                  value={String(value)}
                  onChange={(event) => onChange(field.name, event.target.value)}
                  className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="">Pilih…</option>
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={field.name}
                  value={String(value)}
                  onChange={(event) => onChange(field.name, event.target.value)}
                  placeholder={`ID ${field.label.toLowerCase()}`}
                  className="mt-2"
                />
              )}
            </div>
          );
        }

        if (field.type === "number") {
          return (
            <div key={field.name}>
              {label}
              <Input
                id={field.name}
                type="text"
                inputMode="decimal"
                value={formatNumberInput(String(value))}
                onChange={(event) => onChange(field.name, parseNumberInput(event.target.value))}
                placeholder="0"
                className="mt-2"
              />
            </div>
          );
        }

        return (
          <div key={field.name}>
            {label}
            <Input
              id={field.name}
              type={inputType(field)}
              value={String(value)}
              onChange={(event) => onChange(field.name, event.target.value)}
              className="mt-2"
            />
          </div>
        );
      })}
    </div>
  );
}
