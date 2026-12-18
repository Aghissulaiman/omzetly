import { useState, type ChangeEvent } from "react";
import { ImagePlus, LoaderCircle, Trash2, Wand2 } from "lucide-react";
import { Button, Input, Label } from "@/components/ui";
import { BarcodeSvg, barcodeSafeValue } from "@/components/ui/barcode";
import { hasFeatureAccess, hasFeatureCatalog } from "@/components/layout/nav-config";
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
  if (raw === "" || raw === "-") return raw;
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
  // IMPORTANT: nilai internal selalu format "3000.50" (titik = desimal).
  // Tampilan pakai titik ribuan, jadi parse harus membedakan titik ribuan vs desimal.
  let v = display.trim().replace(/\s/g, "");
  if (v === "") return "";
  const neg = v.startsWith("-") ? "-" : "";
  v = v.replace(/-/g, "");

  // Koma selalu dipakai sebagai desimal di tampilan (mis. 3.000,50)
  if (v.includes(",")) {
    const parts = v.split(",");
    const intPart = parts[0].replace(/[^0-9]/g, "");
    const decPart = parts.slice(1).join("").replace(/[^0-9]/g, "");
    return neg + (intPart || "0") + (decPart.length > 0 ? "." + decPart : (display.endsWith(",") ? "." : ""));
  }

  // Tanpa koma: hapus semua titik (diasumsikan ribuan); desimal hanya lewat koma.
  v = v.replace(/[^0-9]/g, "");
  return neg + v;
}

/** Generate a scannable Code39-friendly barcode from the SKU. */
function generateBarcode(sku: string): string {
  const prefix =
    sku
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8) || "PRD";
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}${random}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

function ImageUploadField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const response = await fetch("/api/backend/products/upload-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ fileName: file.name, dataUrl }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { success?: boolean; data?: { publicUrl?: string }; error?: { message?: string } }
        | null;
      if (!response.ok || !payload?.success || !payload.data?.publicUrl) {
        throw new Error(payload?.error?.message ?? "Gagal mengunggah gambar.");
      }
      onChange(payload.data.publicUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Preview produk" className="h-40 w-full object-contain bg-white" />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-xs font-medium text-rose-600 shadow-sm ring-1 ring-rose-200 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus
          </button>
        </div>
      ) : (
        <label className="flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700">
          {uploading ? (
            <LoaderCircle className="h-6 w-6 animate-spin" />
          ) : (
            <ImagePlus className="h-6 w-6" />
          )}
          <span className="text-xs font-medium">
            {uploading ? "Mengunggah..." : "Klik untuk upload gambar"}
          </span>
          <span className="text-[11px] text-slate-400">JPG, PNG, WEBP, GIF · maks 5MB</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleFile}
            disabled={uploading}
          />
        </label>
      )}
      {!value && !uploading ? null : null}
      {error ? <p className="text-xs text-rose-600">{error}</p> : null}
      {value ? (
        <p className="truncate text-[11px] text-slate-400" title={value}>
          {value}
        </p>
      ) : null}
    </div>
  );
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
    return (
      <select
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
      >
        <option value="">{options.length > 0 ? "Pilih…" : "Memuat pilihan..."}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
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

  if (field.name === "sku") {
    const makeSku = () => {
      const stamp = Date.now().toString(36).toUpperCase().slice(-6);
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      return `SKU-${stamp}${rand}`;
    };
    return (
      <div className="space-y-1.5">
        <div className="flex gap-2">
          <Input
            type="text"
            value={String(value ?? "")}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Otomatis jika dikosongkan"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => onChange(makeSku())}
            className="shrink-0"
            title="Buat SKU otomatis"
          >
            <Wand2 className="h-4 w-4" />
            Auto
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">SKU bisa dibuat otomatis. Kamu juga bisa isi manual.</p>
      </div>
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
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
  relations,
  onChange,
  features = [],
}: {
  fields: ResourceField[];
  values: FormValues;
  relations: Relations;
  onChange: (name: string, value: string | boolean) => void;
  features?: string[];
}) {
  const canUseIngredients =
    !hasFeatureCatalog(features) ||
    hasFeatureAccess(features, "Bahan") ||
    hasFeatureAccess(features, "Resep") ||
    hasFeatureAccess(features, "Ingredient") ||
    hasFeatureAccess(features, "Resep & produksi");
  const visibleFields = fields.filter((f) => {
    if (f.name === "ingredients") return canUseIngredients;
    return true;
  });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {visibleFields.map((field) => {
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
          const placeholder = field.name === "categoryId" ? "Pilih kategori..." : "Pilih...";
          return (
            <div key={field.name}>
              {label}
              <select
                id={field.name}
                value={String(value)}
                onChange={(event) => onChange(field.name, event.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="">{options.length > 0 ? placeholder : "Memuat pilihan..."}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {options.length === 0 ? (
                <p className="mt-1 text-[11px] text-slate-400">Pilihan dimuat dari data {field.label.toLowerCase()}.</p>
              ) : null}
            </div>
          );
        }

        if (field.type === "image") {
          return (
            <div key={field.name} className="sm:col-span-2">
              {label}
              <div className="mt-2">
                <ImageUploadField
                  value={String(value)}
                  onChange={(nextValue) => onChange(field.name, nextValue)}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Upload gambar produk. File disimpan ke storage (bukan link manual).
              </p>
            </div>
          );
        }

        if (field.name === "stockQuantity") {
          return (
            <div key={field.name}>
              {label}
              <Input
                id={field.name}
                type="number"
                min={0}
                step="any"
                value={String(value)}
                onChange={(event) => {
                  const next = event.target.value;
                  if (next === "" || Number(next) >= 0) {
                    onChange(field.name, next);
                  }
                }}
                placeholder="0"
                className="mt-2"
              />
              <p className="mt-1 text-xs text-slate-500">
                Stok saat ini untuk produk tanpa resep. Produk beresep dihitung
                otomatis dari stok bahan.
              </p>
            </div>
          );
        }

        if (field.name === "barcode") {
          return (
            <div key={field.name}>
              {label}
              <div className="mt-2 flex gap-2">
                <Input
                  id={field.name}
                  value={String(value)}
                  onChange={(event) => onChange(field.name, event.target.value)}
                  placeholder="Scan atau ketik barcode"
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={() =>
                    onChange(field.name, generateBarcode(String(values.sku ?? "")))
                  }
                >
                  <Wand2 className="h-4 w-4" />
                  Buat otomatis
                </Button>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Barcode unik untuk scan di kasir. Kosongkan untuk memakai SKU
                sebagai barcode.
              </p>
              {String(values.barcode ?? "").trim() ? (
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                  {barcodeSafeValue(String(values.barcode ?? "")) ? (
                    <BarcodeSvg
                      value={String(values.barcode ?? "")}
                      height={44}
                    />
                  ) : (
                    <p className="text-xs text-amber-600">
                      Barcode mengandung karakter yang tidak didukung tampilan
                      Code39. Gunakan huruf, angka, atau tanda - . $ / + %.
                    </p>
                  )}
                  <p className="mt-2 text-center font-mono text-xs text-slate-500">
                    {String(values.barcode ?? "")}
                  </p>
                </div>
              ) : null}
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
