export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type TicketMessage = {
  from: "user" | "admin";
  author: string;
  text: string;
  at: string;
};

export type Ticket = {
  id: string;
  tenant: string;
  requester: string;
  email: string;
  category: string;
  subject: string;
  status: TicketStatus;
  priority: "low" | "medium" | "high";
  createdAt: string;
  updatedAt: string;
  attachment?: string;
  messages: TicketMessage[];
};

export const ticketsSeed: Ticket[] = [
  {
    id: "TCK-1042",
    tenant: "Kopi Senja",
    requester: "Rani Putri",
    email: "rani@kopisenja.id",
    category: "Pembayaran",
    subject: "Invoice bulan Mei belum muncul",
    status: "open",
    priority: "high",
    createdAt: "2026-05-18T09:20:00+07:00",
    updatedAt: "2026-05-18T09:20:00+07:00",
    attachment: "invoice-missing.png",
    messages: [
      {
        from: "user",
        author: "Rani Putri",
        text: "Invoice Mei belum muncul di halaman billing, padahal pembayaran sudah berhasil.",
        at: "2026-05-18T09:20:00+07:00",
      },
    ],
  },
  {
    id: "TCK-1041",
    tenant: "Laundry Cepat",
    requester: "Dimas Arya",
    email: "dimas@laundrycepat.id",
    category: "Akun",
    subject: "Tidak bisa invite kasir baru",
    status: "in_progress",
    priority: "medium",
    createdAt: "2026-05-18T08:05:00+07:00",
    updatedAt: "2026-05-18T08:40:00+07:00",
    messages: [
      {
        from: "user",
        author: "Dimas Arya",
        text: "Tombol undang user tidak merespon saat diklik.",
        at: "2026-05-18T08:05:00+07:00",
      },
      {
        from: "admin",
        author: "Admin Support",
        text: "Kami sedang cek kendala di modul undangan. Mohon tunggu update berikutnya.",
        at: "2026-05-18T08:40:00+07:00",
      },
    ],
  },
  {
    id: "TCK-1039",
    tenant: "Toko Berkah",
    requester: "Ahmad Fauzi",
    email: "ahmad@tokoberkah.id",
    category: "Bug",
    subject: "Stok minus setelah transaksi",
    status: "open",
    priority: "high",
    createdAt: "2026-05-17T14:12:00+07:00",
    updatedAt: "2026-05-17T14:12:00+07:00",
    attachment: "stok-minus.jpg",
    messages: [
      {
        from: "user",
        author: "Ahmad Fauzi",
        text: "Setelah checkout, stok produk jadi minus. Mohon dibantu cek.",
        at: "2026-05-17T14:12:00+07:00",
      },
    ],
  },
  {
    id: "TCK-1035",
    tenant: "Snack Corner",
    requester: "Nadia Lestari",
    email: "nadia@snackcorner.id",
    category: "Pertanyaan",
    subject: "Cara upgrade ke paket Pro",
    status: "resolved",
    priority: "low",
    createdAt: "2026-05-16T10:00:00+07:00",
    updatedAt: "2026-05-16T10:15:00+07:00",
    messages: [
      {
        from: "user",
        author: "Nadia Lestari",
        text: "Bagaimana cara upgrade paket ke Pro?",
        at: "2026-05-16T10:00:00+07:00",
      },
      {
        from: "admin",
        author: "Admin Support",
        text: "Bisa dari menu Langganan & Keuangan, lalu pilih paket Pro dan lanjutkan pembayaran.",
        at: "2026-05-16T10:15:00+07:00",
      },
    ],
  },
  {
    id: "TCK-1032",
    tenant: "Barber Bros",
    requester: "Fikri Ramadhan",
    email: "fikri@barberbros.id",
    category: "Akses",
    subject: "Owner tidak bisa login",
    status: "closed",
    priority: "medium",
    createdAt: "2026-05-15T11:30:00+07:00",
    updatedAt: "2026-05-15T13:00:00+07:00",
    messages: [
      { from: "user", author: "Fikri Ramadhan", text: "Saya tidak bisa login sejak pagi.", at: "2026-05-15T11:30:00+07:00" },
      { from: "admin", author: "Admin Utama", text: "Sudah kami reset akses. Silakan coba login kembali.", at: "2026-05-15T12:45:00+07:00" },
      { from: "user", author: "Fikri Ramadhan", text: "Sudah bisa, terima kasih.", at: "2026-05-15T13:00:00+07:00" },
    ],
  },
];

export const ticketStatusLabel: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "Diproses",
  resolved: "Selesai",
  closed: "Ditutup",
};

export const ticketStatusTone: Record<TicketStatus, "warning" | "info" | "success" | "neutral"> = {
  open: "warning",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
};

export const ticketPriorityLabel: Record<Ticket["priority"], string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
};

export const ticketPriorityTone: Record<Ticket["priority"], "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

export function getTicketById(id: string) {
  return ticketsSeed.find((ticket) => ticket.id === id) ?? null;
}
