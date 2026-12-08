import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  formatScalar,
  humanize,
  labelFor,
  relationLabel,
  relationOption,
  rowSubtitle,
  rowTitle,
  snake,
  statusTone,
  valueAt,
  type DisplayFormat,
} from "@/lib/modules/display";
import type { ResourceConfig, ResourceField } from "@/lib/modules/types";

type Row = Record<string, unknown>;

type Entry = {
  key: string;
  label: string;
  section: string;
  value: unknown;
  format: DisplayFormat;
  relationPath?: string;
  hint?: string;
};

function inferFormat(key: string): DisplayFormat {
  if (/(amount|price|cost|total|subtotal|sales|profit|value|valuation|loss)/i.test(key)) {
    return "currency";
  }
  if (/(confidence|percentage|margin_percent)/i.test(key)) return "percentage";
  if (/(quantity|count|units_sold|stock|point)/i.test(key)) return "quantity";
  if (/(_number|_code|sku|token|reference|entity_id|document_uri)/i.test(key)) return "code";
  if (/(email)/i.test(key)) return "email";
  if (/(phone)/i.test(key)) return "phone";
  if (/(_at)$/i.test(key)) return "datetime";
  if (/(_date|_from|_until|_expires|joined)/i.test(key)) return "date";
  if (/(status|type|role|reason|channel|dimension|verification|priority|method)/i.test(key)) {
    return "badge";
  }
  return "text";
}

function fieldFor(config: ResourceConfig, key: string): ResourceField | undefined {
  return config.fields.find(
    (field) => field.name === key || snake(field.name) === snake(key),
  );
}

function buildEntries(config: ResourceConfig, row: Row): Entry[] {
  const entries: Entry[] = [];
  const seen = new Set<string>();

  function push(key: string, label: string, section: string, format: DisplayFormat, relationPath?: string) {
    const canonical = snake(key);
    if (seen.has(canonical)) return;
    const value = valueAt(row, key);
    if (value === null || value === undefined || value === "") return;
    if (typeof value === "object") return;
    seen.add(canonical);
    const option = relationPath ? relationOption(relationPath, value) : undefined;
    entries.push({
      key: canonical,
      label,
      section,
      value,
      format,
      relationPath,
      hint: option?.hint,
    });
  }

  for (const field of config.fields) {
    if (field.hidden) continue;
    const column = config.columns.find(
      (candidate) => snake(candidate.key) === snake(field.name),
    );
    push(
      field.name,
      field.label,
      field.section ?? "Informasi utama",
      field.format ?? column?.format ?? inferFormat(field.name),
      field.relationPath ?? column?.relationPath,
    );
  }

  for (const column of config.columns) {
    const field = fieldFor(config, column.key);
    push(
      column.key,
      column.label,
      field?.section ?? "Ringkasan data",
      column.format ?? inferFormat(column.key),
      column.relationPath ?? field?.relationPath,
    );
  }

  for (const key of Object.keys(row)) {
    if (key === "id" || key === "password") continue;
    const value = row[key];
    if (value !== null && typeof value === "object") continue;
    push(
      key,
      humanize(key),
      "Informasi tambahan",
      inferFormat(key),
      config.columns.find((column) => snake(column.key) === snake(key))?.relationPath,
    );
  }

  return entries;
}

function DetailValue({ entry }: { entry: Entry }) {
  if (entry.relationPath) {
    const option = relationOption(entry.relationPath, entry.value);
    if (option) {
      return (
        <div>
          <p className="font-medium text-slate-900">{option.label}</p>
          {option.hint ? <p className="text-xs text-slate-500">{option.hint}</p> : null}
          <p className="mt-1 font-mono text-[10px] text-slate-400">{option.value}</p>
        </div>
      );
    }
  }

  if (entry.format === "badge") {
    return <Badge tone={statusTone(entry.value)}>{labelFor(entry.value)}</Badge>;
  }

  if (entry.format === "currency") {
    return (
      <span className="font-semibold tabular-nums text-slate-900">
        {formatScalar(entry.value, "currency")}
      </span>
    );
  }

  if (entry.format === "date" || entry.format === "datetime") {
    return (
      <span className="tabular-nums text-slate-700">
        {formatScalar(entry.value, entry.format)}
      </span>
    );
  }

  if (entry.format === "code" || entry.format === "mono") {
    return (
      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
        {formatScalar(entry.value, entry.format)}
      </span>
    );
  }

  if (entry.format === "percentage") {
    const number = Number(entry.value);
    const percent = number > 0 && number <= 1 ? number * 100 : number;
    return (
      <span className="tabular-nums text-slate-700">
        {formatScalar(entry.value, "percentage")}
        <span className="ml-2 inline-block h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 align-middle">
          <span
            className="block h-full rounded-full bg-brand-500"
            style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
          />
        </span>
      </span>
    );
  }

  return <span className="text-slate-700">{formatScalar(entry.value, entry.format)}</span>;
}

function ArraySection({
  name,
  items,
  field,
}: {
  name: string;
  items: Row[];
  field?: ResourceField;
}) {
  const itemFields = field?.itemFields ?? [];
  const keys = itemFields.length
    ? itemFields.map((item) => item.name)
    : Array.from(new Set(items.flatMap((item) => Object.keys(item)))).slice(0, 8);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
          {field?.label ?? humanize(name)}
        </h3>
        <span className="text-xs text-slate-400">{items.length} item</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              {keys.map((key) => {
                const itemField = itemFields.find((item) => item.name === key);
                return (
                  <th key={key} className="whitespace-nowrap px-3 py-2 font-semibold">
                    {itemField?.label ?? humanize(key)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {items.map((item, index) => (
              <tr key={index}>
                {keys.map((key) => {
                  const itemField = itemFields.find((candidate) => candidate.name === key);
                  const value = valueAt(item, key);
                  const relationValue = itemField?.relationPath
                    ? relationLabel(itemField.relationPath, value)
                    : undefined;
                  return (
                    <td key={key} className="px-3 py-2 text-slate-700">
                      {relationValue ??
                        formatScalar(
                          value,
                          itemField?.format ??
                            (/(amount|price|cost|total)/i.test(key)
                              ? "currency"
                              : /(quantity)/i.test(key)
                                ? "quantity"
                                : inferFormat(key)),
                        )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ResourceDetail({
  config,
  row,
}: {
  config: ResourceConfig;
  row: Row;
}) {
  const entries = buildEntries(config, row);
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const list = groups.get(entry.section) ?? [];
    list.push(entry);
    groups.set(entry.section, list);
  }

  const nested = Object.entries(row).filter(
    (entry): entry is [string, Row[]] =>
      Array.isArray(entry[1]) &&
      entry[1].every((item) => item !== null && typeof item === "object" && !Array.isArray(item)),
  );

  const statusEntry =
    entries.find((entry) => entry.key === "status") ??
    entries.find((entry) => entry.format === "badge");
  const subtitle = rowSubtitle(row);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-brand-50 via-white to-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-950">
              {rowTitle(row)}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500">{subtitle}</p>
            ) : null}
          </div>
          {statusEntry ? (
            <Badge tone={statusTone(statusEntry.value)}>
              {labelFor(statusEntry.value)}
            </Badge>
          ) : null}
        </div>

        {config.key === "recommendations" ? (
          <div className="mt-4 space-y-3 rounded-xl border border-brand-100 bg-white/80 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="info">{labelFor(row.recommendation_type)}</Badge>
              {row.priority ? (
                <Badge tone={statusTone(row.priority)}>{labelFor(row.priority)}</Badge>
              ) : null}
              {row.ingredient_id ? (
                <span className="text-xs text-slate-500">
                  Objek:{" "}
                  <span className="font-medium text-slate-700">
                    {relationLabel("/ingredients", row.ingredient_id)}
                  </span>
                </span>
              ) : null}
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{String(row.explanation ?? "")}</p>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                <span>Tingkat kepercayaan</span>
                <span className="font-semibold text-slate-700">
                  {formatScalar(row.confidence, "percentage")}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, Number(row.confidence ?? 0) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>
            {row.feedback ? (
              <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Feedback: </span>
                {String(row.feedback)}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {[...groups.entries()].map(([section, items]) => (
        <section key={section} className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            {section}
          </h3>
          <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-slate-100 bg-white p-4 sm:grid-cols-2">
            {items.map((entry) => (
              <div key={entry.key} className={cn(entry.hint && "sm:col-span-2")}>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  {entry.label}
                </dt>
                <dd className="mt-0.5 text-sm">
                  <DetailValue entry={entry} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {nested.map(([name, items]) => (
        <ArraySection
          key={name}
          name={name}
          items={items}
          field={config.fields.find((field) => field.name === name)}
        />
      ))}

      <p className="rounded-xl border border-dashed border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
        Detail ini berasal dari data dummy. Perubahan belum dikirim ke backend.
      </p>
    </div>
  );
}
