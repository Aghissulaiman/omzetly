"use client";

import { useCallback, useState } from "react";
import { MapPin, Plus, RefreshCw, Store } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  Label,
  Skeleton,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";
import { errorMessage } from "@/lib/errors";
import { useInitialLoad } from "@/lib/use-initial-load";

type Tenant = {
  id: string;
  name: string;
  legal_name?: string | null;
  business_type?: string | null;
  timezone?: string;
  currency?: string;
};

type Branch = {
  id: string;
  name: string;
  code: string;
  address?: string | null;
  phone?: string | null;
  is_active?: boolean;
};

type SessionResponse = {
  authenticated?: boolean;
  user?: { tenantName?: string; displayName?: string; role?: string };
};

type BranchForm = {
  name: string;
  code: string;
  address: string;
  phone: string;
};

const EMPTY_BRANCH: BranchForm = { name: "", code: "", address: "", phone: "" };

export default function StorePage() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tenantForm, setTenantForm] = useState({
    name: "",
    legalName: "",
    businessType: "",
    timezone: "Asia/Jakarta",
  });
  const [branches, setBranches] = useState<Branch[]>([]);
  const [session, setSession] = useState<SessionResponse["user"] | null>(null);
  const [newBranch, setNewBranch] = useState<BranchForm>(EMPTY_BRANCH);
  const [loading, setLoading] = useState(true);
  const [savingTenant, setSavingTenant] = useState(false);
  const [savingBranchId, setSavingBranchId] = useState<string | null>(null);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [tenantResult, branchResult, sessionResult] = await Promise.allSettled([
      apiGet<Tenant>("/tenants/me"),
      apiGet<Branch[]>("/branches?limit=100&sort=name&order=asc"),
      fetch("/api/auth/session", { cache: "no-store" }).then(
        (response) => response.json() as Promise<SessionResponse>,
      ),
    ]);

    if (tenantResult.status === "fulfilled") {
      const data = tenantResult.value.data;
      setTenant(data);
      setTenantForm({
        name: data.name ?? "",
        legalName: data.legal_name ?? "",
        businessType: data.business_type ?? "",
        timezone: data.timezone ?? "Asia/Jakarta",
      });
    }
    if (branchResult.status === "fulfilled") {
      setBranches(Array.isArray(branchResult.value.data) ? branchResult.value.data : []);
    } else {
      setError(errorMessage(branchResult.reason, "Gagal memuat cabang."));
    }
    if (sessionResult.status === "fulfilled" && sessionResult.value.authenticated) {
      setSession(sessionResult.value.user ?? null);
    }
    setLoading(false);
  }, []);

  useInitialLoad(load);

  async function saveTenant() {
    setSavingTenant(true);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<Tenant>("/tenants/me", "PATCH", tenantForm);
      setTenant(response.data);
      setNotice("Profil toko tersimpan.");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menyimpan profil toko."));
    } finally {
      setSavingTenant(false);
    }
  }

  async function saveBranch(branch: Branch, form: BranchForm) {
    setSavingBranchId(branch.id);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<Branch>(`/branches/${branch.id}`, "PATCH", {
        name: form.name,
        code: form.code,
        address: form.address || null,
        phone: form.phone || null,
      });
      setBranches((current) =>
        current.map((item) => (item.id === branch.id ? response.data : item)),
      );
      setNotice(`Cabang ${form.name} tersimpan.`);
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menyimpan cabang."));
    } finally {
      setSavingBranchId(null);
    }
  }

  async function createBranch() {
    setCreatingBranch(true);
    setError(null);
    setNotice(null);
    try {
      const response = await apiSend<Branch>("/branches", "POST", {
        name: newBranch.name,
        code: newBranch.code,
        address: newBranch.address || null,
        phone: newBranch.phone || null,
      });
      setBranches((current) => [...current, response.data]);
      setNewBranch(EMPTY_BRANCH);
      setNotice("Cabang baru ditambahkan.");
    } catch (cause) {
      setError(errorMessage(cause, "Gagal menambah cabang."));
    } finally {
      setCreatingBranch(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            Pengaturan
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Toko</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Profil usaha dan daftar cabang yang dipakai kasir. Data ini tersimpan
            di tabel tenants dan branches.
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

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Store className="h-5 w-5" />
                  </span>
                  <div>
                    <CardTitle>Profil usaha</CardTitle>
                    <p className="text-xs text-slate-500">
                      {tenant?.name ?? session?.tenantName ?? "Nama usaha"}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="tenant-name">Nama usaha</Label>
                  <Input
                    id="tenant-name"
                    value={tenantForm.name}
                    onChange={(event) => setTenantForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="Contoh: Kopi Senja"
                  />
                </div>
                <div>
                  <Label htmlFor="tenant-legal">Nama legal</Label>
                  <Input
                    id="tenant-legal"
                    value={tenantForm.legalName}
                    onChange={(event) => setTenantForm((current) => ({ ...current, legalName: event.target.value }))}
                    placeholder="PT / CV (opsional)"
                  />
                </div>
                <div>
                  <Label htmlFor="tenant-type">Jenis usaha</Label>
                  <Input
                    id="tenant-type"
                    value={tenantForm.businessType}
                    onChange={(event) => setTenantForm((current) => ({ ...current, businessType: event.target.value }))}
                    placeholder="Kafe, retail, restoran..."
                  />
                </div>
                <div>
                  <Label htmlFor="tenant-timezone">Zona waktu</Label>
                  <Input
                    id="tenant-timezone"
                    value={tenantForm.timezone}
                    onChange={(event) => setTenantForm((current) => ({ ...current, timezone: event.target.value }))}
                    placeholder="Asia/Jakarta"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button onClick={() => void saveTenant()} disabled={savingTenant}>
                    {savingTenant ? "Menyimpan..." : "Simpan profil"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ringkasan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Jumlah cabang</span>
                  <span className="font-semibold text-slate-900">{branches.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Mata uang</span>
                  <span className="font-semibold text-slate-900">{tenant?.currency ?? "IDR"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Peran Anda</span>
                  <Badge tone="info">{session?.role ?? "—"}</Badge>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
                  Hanya owner/admin yang dapat mengubah profil usaha dan cabang.
                  Kasir tetap bisa melihat data yang sama.
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Cabang</CardTitle>
                <Badge tone="neutral">{branches.length} cabang</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {branches.length === 0 ? (
                <ErrorState title="Belum ada cabang" description="Tambahkan cabang pertama untuk mulai berjualan." />
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {branches.map((branch) => (
                    <BranchEditor
                      key={branch.id}
                      branch={branch}
                      saving={savingBranchId === branch.id}
                      onSave={(form) => void saveBranch(branch, form)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tambah cabang</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <Label htmlFor="new-branch-name">Nama cabang</Label>
                <Input
                  id="new-branch-name"
                  value={newBranch.name}
                  onChange={(event) => setNewBranch((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Cabang Baru"
                />
              </div>
              <div>
                <Label htmlFor="new-branch-code">Kode</Label>
                <Input
                  id="new-branch-code"
                  value={newBranch.code}
                  onChange={(event) => setNewBranch((current) => ({ ...current, code: event.target.value }))}
                  placeholder="CBG-02"
                />
              </div>
              <div>
                <Label htmlFor="new-branch-address">Alamat</Label>
                <Input
                  id="new-branch-address"
                  value={newBranch.address}
                  onChange={(event) => setNewBranch((current) => ({ ...current, address: event.target.value }))}
                  placeholder="Alamat cabang"
                />
              </div>
              <div>
                <Label htmlFor="new-branch-phone">Telepon</Label>
                <Input
                  id="new-branch-phone"
                  value={newBranch.phone}
                  onChange={(event) => setNewBranch((current) => ({ ...current, phone: event.target.value }))}
                  placeholder="0812..."
                />
              </div>
              <div className="sm:col-span-2 xl:col-span-4">
                <Button
                  onClick={() => void createBranch()}
                  disabled={creatingBranch || !newBranch.name.trim() || !newBranch.code.trim()}
                >
                  <Plus className="h-4 w-4" />
                  {creatingBranch ? "Menambahkan..." : "Tambah cabang"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function BranchEditor({
  branch,
  saving,
  onSave,
}: {
  branch: Branch;
  saving: boolean;
  onSave: (form: BranchForm) => void;
}) {
  const [form, setForm] = useState<BranchForm>({
    name: branch.name ?? "",
    code: branch.code ?? "",
    address: branch.address ?? "",
    phone: branch.phone ?? "",
  });

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-brand-600" />
          <p className="text-sm font-semibold text-slate-900">{branch.name}</p>
        </div>
        <Badge tone={branch.is_active === false ? "danger" : "success"}>
          {branch.is_active === false ? "Nonaktif" : "Aktif"}
        </Badge>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label htmlFor={`branch-name-${branch.id}`}>Nama</Label>
          <Input
            id={`branch-name-${branch.id}`}
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor={`branch-code-${branch.id}`}>Kode</Label>
          <Input
            id={`branch-code-${branch.id}`}
            value={form.code}
            onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor={`branch-address-${branch.id}`}>Alamat</Label>
          <Input
            id={`branch-address-${branch.id}`}
            value={form.address}
            onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor={`branch-phone-${branch.id}`}>Telepon</Label>
          <Input
            id={`branch-phone-${branch.id}`}
            value={form.phone}
            onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
          />
        </div>
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={() => onSave(form)}
        disabled={saving || !form.name.trim() || !form.code.trim()}
      >
        {saving ? "Menyimpan..." : "Simpan cabang"}
      </Button>
    </div>
  );
}
