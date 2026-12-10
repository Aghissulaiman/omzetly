"use client";

import { useCallback, useState } from "react";
import { Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { apiGet } from "@/lib/api/browser";
import { errorMessage } from "@/lib/errors";
import { roleLabel } from "@/lib/format";
import { normalizeRows } from "@/lib/modules/normalize";
import { useInitialLoad } from "@/lib/use-initial-load";

type MemberRow = {
  display_name?: string | null;
  displayName?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
};

function memberName(member: MemberRow) {
  return member.display_name || member.displayName || "Tanpa nama";
}

function statusTone(status?: string | null) {
  const normalized = (status ?? "").toLowerCase();
  if (["active", "aktif"].includes(normalized)) return "success" as const;
  if (["invited", "pending"].includes(normalized)) return "warning" as const;
  if (["inactive", "suspended"].includes(normalized)) return "danger" as const;
  return "neutral" as const;
}

export function MembersSection() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const envelope = await apiGet<MemberRow[]>("/tenants/members");
      setMembers(normalizeRows<MemberRow>(envelope.data));
    } catch (cause) {
      setError(errorMessage(cause, "Gagal memuat anggota tenant."));
    } finally {
      setLoading(false);
    }
  }, []);

  useInitialLoad(load);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
              Anggota tenant
            </CardTitle>
            <CardDescription>
              Anggota tim yang memiliki akses ke usaha ini beserta perannya.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "Memuat..." : "Segarkan"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        ) : loading && members.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Belum ada anggota"
            description="Anggota yang diundang ke tenant ini akan muncul di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Nama anggota</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Peran</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member, index) => (
                  <tr key={`${member.email ?? "member"}-${index}`}>
                    <td className="py-3 pr-3 font-medium text-slate-900">
                      {memberName(member)}
                    </td>
                    <td className="py-3 pr-3 text-slate-600">
                      {member.email || "—"}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge tone="info">
                        {member.role ? roleLabel(member.role) : "—"}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <Badge tone={statusTone(member.status)}>
                        {member.status || "—"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-500">
              Menampilkan {members.length} anggota. Perubahan keanggotaan
              mengikuti peran yang diberikan oleh pemilik usaha.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
