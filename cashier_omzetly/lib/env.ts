const rawBackendUrl = process.env.BACKEND_API_URL ?? "http://localhost:3000/api/v1";

export const BACKEND_API_URL = rawBackendUrl.replace(/\/+$/, "");

export const APP_NAME = "Omzetly Kasir";
