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
  priority: "low" | "medium" | "high" | "urgent";
  createdAt: string;
  updatedAt: string;
  attachment?: string;
  messages: TicketMessage[];
};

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
  urgent: "Mendesak",
};

export const ticketPriorityTone: Record<Ticket["priority"], "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
  urgent: "danger",
};
