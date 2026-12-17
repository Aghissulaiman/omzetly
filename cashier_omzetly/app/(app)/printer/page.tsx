"use client";

import { useCallback, useState } from "react";
import { Printer, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { errorMessage } from "@/lib/errors";
import { useInitialLoad } from "@/lib/use-initial-load";

type PrinterRow = {
  id: string;
  branch_id?: string | null;
  name: string;
  connection_type: "network" | "usb" | "bluetooth" | "browser";
  address?: string | null;
  paper_width: number;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
};

type Branch = { id: string; name: string };

const EMPTY_FORM = {
  name: "",
  connectionType: "network",
  address: "",
  branchId: "",
  paperWidth: "80",
  isDefault: false,
};

const connectionLabels: Record<string, string> = {
  network: "Jaringan / LAN",
  usb: "USB",
  bluetooth: "Bluetooth",
  browser: "Browser / PDF",
};

export default function PrinterPage() {
  const [printers, setPrinters] = useState<PrinterRow[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PrinterRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [printerResult, branchResult] = await Promise.allSettled([
      apiGet<PrinterRow[]>("/printers?limit=100&sort=created_at&order=desc&is_active=true"),
      apiGet<Branch[]>("/branches?limit=100&sort=name&order=asc"),
    ]);
    if (printerResult.status === "fulfilled") {
      setPrinters(Array.isArray(printerResult.value.data) ? printerResult.value.data : []);
    } else {
      setError(errorMessage(printerResult.reason, "Gagal memuat printer."));
    }
    if (branchResult.status === "fulfilled") {
      setBranches(Array.isArray(branchResult.value.data) ? branchResult.value.data : []);
    }
    setLoading(false);
  }, []);

  useInitialLoad(load);

  async function createPrinter() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<PrinterRow>("/printers", "POST", {
        name: form.name,
        connectionType: form.connectionType,
        address: form.address || null,
        branchId: form.branchId || null,
        paperWidth: Number(form.paperWidth),
        isDefault: form.isDefault,
      });
      setPrinters((current) => [response.data, ...current]);
      setForm(EMPTY_FORM);
      setNotice("Printer ditambahkan.");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menambah printer."));
    } finally {
      setSaving(false);
    }
  }

  async function makeDefault(printer: PrinterRow) {
    setBusyId(printer.id);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<PrinterRow>(`/printers/${printer.id}`, "PATCH", {
        isDefault: true,
      });
      setPrinters((current) =>
        current.map((item) =>
          item.id === printer.id
            ? response.data
            : { ...item, is_default: false },
        ),
      );
      setNotice(`${printer.name} dijadikan printer default.`);
    } catch (cause) {
      setError(errorMessage(cause, "Gagal mengubah printer default."));
    } finally {
      setBusyId(null);
    }
  }

  function requestDeactivate(printer: PrinterRow) {
    setError(null);
    setNotice(null);
    setDeleteTarget(printer);
  }

  async function confirmDeactivate() {
    if (!deleteTarget) return;
    const printer = deleteTarget;
    setBusyId(printer.id);
    setError(null);
    setNotice(null);
    try {
      await apiSend(`/printers/${printer.id}`, "DELETE");
      setPrinters((current) => current.filter((item) => item.id !== printer.id));
      setNotice(`${printer.name} dinonaktifkan.`);
      setDeleteTarget(null);
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menonaktifkan printer."));
    } finally {
      setBusyId(null);
    }
  }

  function testPrint(printer: PrinterRow) {
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) {
      setError("Popup diblokir browser. Izinkan popup untuk mencetak struk tes.");
      return;
    }
    win.document.write(`<!doctype html><html><head><title>Tes ${printer.name}</title>
      <style>
        body{font-family:ui-monospace,monospace;padding:16px;color:#0f172a}
        h1{font-size:16px;margin:0 0 4px}
        p{margin:2px 0;font-size:12px}
        hr{border:0;border-top:1px dashed #94a3b8;margin:12px 0}
        .row{display:flex;justify-content:space-between;gap:12px}
      </style></head><body>
      <h1>OMZETLY KASIR</h1>
      <p>Struk tes printer</p>
      <p>${printer.name}</p>
      <hr/>
      <div class="row"><span>Kopi Susu</span><span>2 x 18.000</span></div>
      <div class="row"><span>Roti Bakar</span><span>1 x 15.000</span></div>
      <hr/>
      <div class="row"><strong>Total</strong><strong>Rp51.000</strong></div>
      <p style="margin-top:12px">Koneksi: ${connectionLabels[printer.connection_type] ?? printer.connection_type}</p>
      <p>Alamat: ${printer.address ?? "-"}</p>
      <p>Lebar kertas: ${printer.paper_width}mm</p>
      <hr/>
      <p style="text-align:center">Terima kasih</p>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  const branchMap = new Map(branches.map((branch) => [branch.id, branch.name]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Perangkat
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Printer</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Atur printer struk yang dipakai kasir. Pengaturan disimpan di tabel
            printers dengan cabang dan koneksi masing-masing.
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

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="h-fit">
          <CardHeader><CardTitle>Tambah printer</CardTitle></CardHeader>
          <CardContent className="grid gap-3">
            <div>
              <Label htmlFor="printer-name">Nama printer</Label>
              <Input
                id="printer-name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Printer Kasir 1"
              />
            </div>
            <div>
              <Label htmlFor="printer-connection">Koneksi</Label>
              <Select
                id="printer-connection"
                value={form.connectionType}
                onChange={(event) => setForm((current) => ({ ...current, connectionType: event.target.value }))}
              >
                {Object.entries(connectionLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="printer-address">Alamat / port</Label>
              <Input
                id="printer-address"
                value={form.address}
                onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                placeholder="192.168.1.20 atau COM3"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="printer-branch">Cabang</Label>
                <Select
                  id="printer-branch"
                  value={form.branchId}
                  onChange={(event) => setForm((current) => ({ ...current, branchId: event.target.value }))}
                >
                  <option value="">Semua cabang</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="printer-width">Lebar (mm)</Label>
                <Select
                  id="printer-width"
                  value={form.paperWidth}
                  onChange={(event) => setForm((current) => ({ ...current, paperWidth: event.target.value }))}
                >
                  <option value="80">80 mm</option>
                  <option value="58">58 mm</option>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) => setForm((current) => ({ ...current, isDefault: event.target.checked }))}
              />
              Jadikan printer default
            </label>
            <Button
              onClick={() => void createPrinter()}
              disabled={saving || !form.name.trim()}
            >
              <Plus className="h-4 w-4" />
              {saving ? "Menyimpan..." : "Tambah printer"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Daftar printer</CardTitle>
              <Badge tone="neutral">{printers.length} perangkat</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((key) => <Skeleton key={key} className="h-16 w-full" />)}
              </div>
            ) : printers.length === 0 ? (
              <EmptyState
                icon={<Printer className="h-6 w-6" />}
                title="Belum ada printer"
                description="Tambahkan printer di form sebelah kiri untuk mulai mencetak struk."
              />
            ) : (
              <div className="space-y-3">
                {printers.map((printer) => (
                  <div key={printer.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{printer.name}</p>
                          {printer.is_default ? <Badge tone="success">Default</Badge> : null}
                          {!printer.is_active ? <Badge tone="danger">Nonaktif</Badge> : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {connectionLabels[printer.connection_type] ?? printer.connection_type}
                          {printer.address ? ` · ${printer.address}` : ""} · {printer.paper_width}mm
                        </p>
                        <p className="text-xs text-slate-500">
                          {printer.branch_id ? branchMap.get(printer.branch_id) ?? "Cabang" : "Semua cabang"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" onClick={() => testPrint(printer)}>
                        Cetak tes
                      </Button>
                      {!printer.is_default && printer.is_active ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void makeDefault(printer)}
                          disabled={busyId === printer.id}
                        >
                          Jadikan default
                        </Button>
                      ) : null}
                      {printer.is_active ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => requestDeactivate(printer)}
                          disabled={busyId === printer.id}
                        >
                          <Trash2 className="h-4 w-4" /> Nonaktifkan
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Nonaktifkan printer?"
        description={
          deleteTarget
            ? `Printer "${deleteTarget.name}" akan dinonaktifkan dari daftar. Anda bisa menambahkannya lagi nanti.`
            : ""
        }
        confirmLabel="Ya, nonaktifkan"
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={() => void confirmDeactivate()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
