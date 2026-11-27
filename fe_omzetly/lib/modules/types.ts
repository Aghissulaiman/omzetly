export type FieldType = "text" | "textarea" | "number" | "boolean" | "select" | "datetime" | "relation" | "json";

export type ResourceField = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  relationPath?: string;
  jsonType?: "array" | "object";
  example?: unknown;
};

export type ResourceColumn = {
  key: string;
  label: string;
  format: "text" | "currency" | "date" | "badge" | "mono";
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
