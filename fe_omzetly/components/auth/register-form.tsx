"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Input, Label } from "@/components/ui";

type RegisterValues = {
  tenantName: string;
  displayName: string;
  email: string;
  password: string;
  businessType: string;
  legalName: string;
};

const empty: RegisterValues = {
  tenantName: "",
  displayName: "",
  email: "",
  password: "",
  businessType: "",
  legalName: "",
};

export function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState<RegisterValues>(empty);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update(name: keyof RegisterValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = (await response.json()) as { error?: { message?: string } };

      if (!response.ok) throw new Error(payload.error?.message ?? "Registrasi gagal.");

      router.push("/home");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Registrasi gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="tenantName">Nama usaha *</Label>
        <Input
          id="tenantName"
          value={values.tenantName}
          onChange={(event) => update("tenantName", event.target.value)}
          placeholder="Kopi Senja"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="displayName">Nama Anda *</Label>
        <Input
          id="displayName"
          value={values.displayName}
          onChange={(event) => update("displayName", event.target.value)}
          placeholder="Nama pemilik"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email *</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={(event) => update("email", event.target.value)}
          placeholder="nama@usaha.com"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password *</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={(event) => update("password", event.target.value)}
          placeholder="Minimal 8 karakter"
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="businessType">Jenis usaha</Label>
          <Input
            id="businessType"
            value={values.businessType}
            onChange={(event) => update("businessType", event.target.value)}
            placeholder="Kafe & restoran"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="legalName">Nama legal</Label>
          <Input
            id="legalName"
            value={values.legalName}
            onChange={(event) => update("legalName", event.target.value)}
            placeholder="PT Senjakopi"
          />
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Membuat akun…" : "Buat akun & masuk"}
      </Button>
    </form>
  );
}
