import { Input, Label } from "@/components/ui";
import type { ResourceField } from "@/lib/modules/types";

export type FormValues = Record<string, string | boolean>;

export function ResourceForm({
  fields,
  values,
  relations,
  onChange,
}: {
  fields: ResourceField[];
  values: FormValues;
  relations: Record<string, Array<{ value: string; label: string }>>;
  onChange: (name: string, value: string | boolean) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => {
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

        return (
          <div key={field.name}>
            {label}
            <Input
              id={field.name}
              type={field.type === "datetime" ? "datetime-local" : field.type === "number" ? "number" : "text"}
              step={field.type === "number" ? "any" : undefined}
              value={String(value)}
              onChange={(event) => onChange(field.name, event.target.value)}
              placeholder={field.type === "number" ? "0" : undefined}
              className="mt-2"
            />
          </div>
        );
      })}
    </div>
  );
}
