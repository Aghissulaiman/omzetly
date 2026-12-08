export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "select"
  | "date"
  | "datetime"
  | "relation"
  | "json";

/** Formats understood by the shared display helpers. */
export type ColumnFormat =
  | "text"
  | "currency"
  | "date"
  | "datetime"
  | "badge"
  | "mono"
  | "code"
  | "number"
  | "quantity"
  | "percentage"
  | "decimal"
  | "email"
  | "phone";

export type FieldFormat = ColumnFormat;

export type ResourceField = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  relationPath?: string;
  jsonType?: "array" | "object";
  example?: unknown;
  minItems?: number;
  itemFields?: ResourceField[];
  defaultValue?: unknown;
  sendEmpty?: boolean;
  /* Presentation / form metadata used by the dummy module UI. */
  section?: string;
  help?: string;
  placeholder?: string;
  format?: FieldFormat;
  prefix?: string;
  suffix?: string;
  rows?: number;
  min?: number;
  max?: number;
  step?: string | number;
  hidden?: boolean;
  readOnly?: boolean;
  fullWidth?: boolean;
};

export type ResourceColumn = {
  key: string;
  label: string;
  format: ColumnFormat;
  relationPath?: string;
};

export type ResourceConfig = {
  key: string;
  label: string;
  description: string;
  path: string;
  kind: "crud" | "view";
  columns: ResourceColumn[];
  fields: ResourceField[];
  supports: {
    create: boolean;
    edit: boolean;
    remove: boolean;
    detail: boolean;
  };
};
