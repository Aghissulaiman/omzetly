export type UserStatus = "active" | "suspended";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  business: string;
  role: string;
  status: UserStatus;
  lastLogin: string;
  joinedAt: string;
  phone: string;
  plan: "Free" | "Basic" | "Pro";
};

export const usersSeed: AdminUser[] = [
  { id: "u1", name: "Rani Putri", email: "rani@kopisenja.id", business: "Kopi Senja", role: "owner", status: "active", lastLogin: "2026-05-18", joinedAt: "2025-11-02", phone: "0812-3456-7001", plan: "Pro" },
  { id: "u2", name: "Dimas Arya", email: "dimas@laundrycepat.id", business: "Laundry Cepat", role: "owner", status: "active", lastLogin: "2026-05-18", joinedAt: "2026-05-10", phone: "0812-3456-7002", plan: "Pro" },
  { id: "u3", name: "Sari Dewi", email: "sari@warungbusari.id", business: "Warung Bu Sari", role: "owner", status: "suspended", lastLogin: "2026-05-10", joinedAt: "2025-12-15", phone: "0812-3456-7003", plan: "Basic" },
  { id: "u4", name: "Ahmad Fauzi", email: "ahmad@tokoberkah.id", business: "Toko Berkah", role: "owner", status: "active", lastLogin: "2026-05-17", joinedAt: "2026-01-08", phone: "0812-3456-7004", plan: "Basic" },
  { id: "u5", name: "Nadia Lestari", email: "nadia@snackcorner.id", business: "Snack Corner", role: "owner", status: "active", lastLogin: "2026-05-14", joinedAt: "2026-03-21", phone: "0812-3456-7005", plan: "Free" },
  { id: "u6", name: "Bima Saputra", email: "bima@kopisenja.id", business: "Kopi Senja", role: "cashier", status: "active", lastLogin: "2026-05-18", joinedAt: "2026-02-01", phone: "0812-3456-7006", plan: "Pro" },
];

export function getUserById(id: string) {
  return usersSeed.find((user) => user.id === id) ?? null;
}
