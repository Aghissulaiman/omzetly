export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "select"
  | "date"
  | "datetime"
  | "relation"
  | "json"
  | "image";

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
};

export type ResourceColumn = {
  key: string;
  label: string;
  format: "text" | "currency" | "date" | "badge" | "mono" | "barcode" | "image" | "number";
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
