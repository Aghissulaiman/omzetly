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
                className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500 dark:border-zinc-700"
              />
              <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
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
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 font-mono text-xs text-zinc-950 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
              />
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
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
                className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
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
                className="mt-2 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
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
                  className="mt-2 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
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
