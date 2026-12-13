"use client";

import { useCallback, useMemo, useState } from "react";
import { CalendarClock, Plus, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useInitialLoad } from "@/lib/use-initial-load";

type ReservationStatus =
  | "pending"
  | "confirmed"
  | "seated"
  | "completed"
  | "cancelled"
  | "no_show";

type Reservation = {
  id: string;
  branch_id: string;
  customer_name: string;
  customer_phone?: string | null;
  party_size: number;
  reserved_at: string;
  duration_minutes: number;
  table_label?: string | null;
  status: ReservationStatus;
  notes?: string | null;
  created_at: string;
};

type Branch = { id: string; name: string };

const statusMeta: Record<
  ReservationStatus,
  { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }
> = {
  pending: { label: "Menunggu", tone: "warning" },
  confirmed: { label: "Dikonfirmasi", tone: "info" },
  seated: { label: "Ditempatkan", tone: "success" },
  completed: { label: "Selesai", tone: "neutral" },
  cancelled: { label: "Dibatalkan", tone: "danger" },
  no_show: { label: "Tidak hadir", tone: "danger" },
};

function defaultDateTime() {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export default function ReservationsPage() {
  const [items, setItems] = useState<Reservation[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | ReservationStatus>("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null);
  const [form, setForm] = useState({
    branchId: "",
    customerName: "",
    customerPhone: "",
    partySize: "2",
    reservedAt: defaultDateTime(),
    durationMinutes: "120",
    tableLabel: "",
    notes: "",
  });

  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch.name])),
    [branches],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [reservationResult, branchResult] = await Promise.allSettled([
      apiGet<Reservation[]>("/reservations?limit=100&sort=reserved_at&order=asc"),
      apiGet<Branch[]>("/branches?limit=100&sort=name&order=asc"),
    ]);
    if (reservationResult.status === "fulfilled") {
      setItems(Array.isArray(reservationResult.value.data) ? reservationResult.value.data : []);
    } else {
      setError(errorMessage(reservationResult.reason, "Gagal memuat reservasi."));
    }
    if (branchResult.status === "fulfilled") {
      const list = Array.isArray(branchResult.value.data) ? branchResult.value.data : [];
      setBranches(list);
      setForm((current) => ({ ...current, branchId: current.branchId || list[0]?.id || "" }));
    }
    setLoading(false);
  }, []);

  useInitialLoad(load);

  const filtered = useMemo(
    () =>
      statusFilter === "all"
        ? items
        : items.filter((item) => item.status === statusFilter),
    [items, statusFilter],
  );

  async function createReservation() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<Reservation>("/reservations", "POST", {
        branchId: form.branchId,
        customerName: form.customerName,
        customerPhone: form.customerPhone || null,
        partySize: Number(form.partySize),
        reservedAt: new Date(form.reservedAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
        tableLabel: form.tableLabel || null,
        status: "pending",
        notes: form.notes || null,
      });
      setItems((current) => [...current, response.data]);
      setForm((current) => ({
        ...current,
        customerName: "",
        customerPhone: "",
        partySize: "2",
        tableLabel: "",
        notes: "",
        reservedAt: defaultDateTime(),
      }));
      setNotice("Reservasi ditambahkan.");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menambah reservasi."));
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(reservation: Reservation, status: ReservationStatus) {
    setBusyId(reservation.id);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<Reservation>(
        `/reservations/${reservation.id}`,
        "PATCH",
        { status },
      );
      setItems((current) =>
        current.map((item) => (item.id === reservation.id ? response.data : item)),
      );
    } catch (cause) {
      setError(errorMessage(cause, "Gagal mengubah status reservasi."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Jadwal
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Reservasi</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Catat reservasi pelanggan, atur meja, dan ubah status kunjungan.
            Semua data tersimpan di tabel reservations.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="h-4 w-4" /> Muat ulang
        </Button>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="h-fit">
          <CardHeader><CardTitle>Reservasi baru</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <div>
              <Label htmlFor="res-name">Nama pelanggan</Label>
              <Input
                id="res-name"
                value={form.customerName}
                onChange={(event) => setForm((current) => ({ ...current, customerName: event.target.value }))}
                placeholder="Nama pelanggan"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="res-phone">Telepon</Label>
                <Input
                  id="res-phone"
                  value={form.customerPhone}
                  onChange={(event) => setForm((current) => ({ ...current, customerPhone: event.target.value }))}
                  placeholder="0812..."
                />
              </div>
              <div>
                <Label htmlFor="res-party">Jumlah orang</Label>
                <Input
                  id="res-party"
                  type="number"
                  min="1"
                  value={form.partySize}
                  onChange={(event) => setForm((current) => ({ ...current, partySize: event.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="res-branch">Cabang</Label>
              <Select
                id="res-branch"
                value={form.branchId}
                onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value }))}
              >
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="res-time">Waktu</Label>
              <Input
                id="res-time"
                type="datetime-local"
                value={form.reservedAt}
                onChange={(event) => setForm((current) => ({ ...current, reservedAt: event.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="res-duration">Durasi (menit)</Label>
                <Input
                  id="res-duration"
                  type="number"
                  min="15"
                  step="15"
                  value={form.durationMinutes}
                  onChange={(event) => setForm((current) => ({ ...current, durationMinutes: event.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="res-table">Meja</Label>
                <Input
                  id="res-table"
                  value={form.tableLabel}
                  onChange={(event) => setForm((current) => ({ ...current, tableLabel: event.target.value }))}
                  placeholder="Meja 4"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="res-notes">Catatan</Label>
              <Input
                id="res-notes"
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="Permintaan khusus (opsional)"
              />
            </div>
            <Button
              onClick={() => void createReservation()}
              disabled={saving || !form.customerName.trim() || !form.branchId || !form.reservedAt}
            >
              <Plus className="h-4 w-4" />
              {saving ? "Menyimpan..." : "Tambah reservasi"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Daftar reservasi</CardTitle>
              <Select
                className="h-9 w-auto"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as "all" | ReservationStatus)}
              >
                <option value="all">Semua status</option>
                {Object.entries(statusMeta).map(([value, meta]) => (
                  <option key={value} value={value}>{meta.label}</option>
                ))}
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((key) => <Skeleton key={key} className="h-24 w-full" />)}
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="h-6 w-6" />}
                title="Belum ada reservasi"
                description="Reservasi yang dibuat akan tampil di sini lengkap dengan waktu dan status."
              />
            ) : (
              <div className="space-y-3">
                {filtered.map((reservation) => {
                  const meta = statusMeta[reservation.status];
                  const busy = busyId === reservation.id;
                  return (
                    <div key={reservation.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">{reservation.customer_name}</p>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatDateTime(reservation.reserved_at)} · {formatNumber(reservation.party_size)} orang
                            {reservation.table_label ? ` · ${reservation.table_label}` : ""}
                          </p>
                          <p className="text-xs text-slate-500">
                            {branchMap.get(reservation.branch_id) ?? "Cabang"}
                            {reservation.customer_phone ? ` · ${reservation.customer_phone}` : ""}
                          </p>
                          {reservation.notes ? (
                            <p className="mt-1 text-xs text-slate-600">{reservation.notes}</p>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {reservation.status === "pending" ? (
                          <Button size="sm" onClick={() => void updateStatus(reservation, "confirmed")} disabled={busy}>
                            Konfirmasi
                          </Button>
                        ) : null}
                        {reservation.status === "confirmed" ? (
                          <Button size="sm" onClick={() => void updateStatus(reservation, "seated")} disabled={busy}>
                            Tempatkan
                          </Button>
                        ) : null}
                        {reservation.status === "seated" ? (
                          <Button size="sm" onClick={() => void updateStatus(reservation, "completed")} disabled={busy}>
                            Selesai
                          </Button>
                        ) : null}
                        {reservation.status !== "cancelled" && reservation.status !== "completed" ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setCancelTarget(reservation)}
                            disabled={busy}
                          >
                            Batalkan
                          </Button>
                        ) : null}
                        {reservation.status === "cancelled" ? (
                          <span className="text-xs text-slate-500">Reservasi dibatalkan.</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan reservasi?"
        description={
          cancelTarget
            ? `Reservasi untuk "${cancelTarget.customer_name}" akan ditandai dibatalkan dan tidak bisa dikembalikan.`
            : ""
        }
        confirmLabel="Ya, batalkan"
        loading={Boolean(cancelTarget && busyId === cancelTarget.id)}
        onConfirm={() => {
          if (!cancelTarget) return;
          const target = cancelTarget;
          void updateStatus(target, "cancelled").finally(() =>
            setCancelTarget(null),
          );
        }}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
