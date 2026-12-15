"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, Star } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
} from "@/components/ui";
import { apiGet, apiSend } from "@/lib/api/browser";

type Testimonial = {
  id: string;
  rating: number;
  comment: string | null;
  is_published?: boolean;
  created_at: string;
} | null;

function formatDate(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", { dateStyle: "medium" });
}

function StarRating({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Pilih rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          disabled={disabled}
          onClick={() => onChange(star)}
          aria-label={`Rating ${star} dari 5`}
          aria-pressed={star === value}
          className={`rounded-lg p-1 transition ${
            disabled
              ? "cursor-default"
              : "hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
          }`}
        >
          <Star
            size={22}
            className={star <= value ? "fill-amber-400 text-amber-400" : "text-slate-300"}
          />
        </button>
      ))}
      <span className="ml-2 text-xs text-slate-500">
        {value > 0 ? `${value}/5` : "Pilih rating"}
      </span>
    </div>
  );
}

export function ReviewCard() {
  const [loading, setLoading] = useState(true);
  const [review, setReview] = useState<Testimonial>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadReview() {
      try {
        const res = await apiGet<Testimonial>("/testimonials/me");
        if (!active) return;

        const data = res.data ?? null;
        setReview(data);
        if (data) {
          setRating(data.rating);
          setComment(data.comment ?? "");
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat ulasan Anda.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadReview();
    return () => {
      active = false;
    };
  }, []);

  async function submitReview() {
    if (review) return;
    if (rating < 1 || rating > 5) {
      setError("Pilih rating 1 sampai 5 bintang.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const res = await apiSend<Testimonial>("/testimonials", "POST", {
        rating,
        comment: comment.trim() || null,
      });
      setReview(
        res.data ?? {
          id: "local",
          rating,
          comment: comment.trim() || null,
          is_published: true,
          created_at: new Date().toISOString(),
        },
      );
      setNotice("Terima kasih! Ulasan Anda berhasil dikirim.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulasan.");
    } finally {
      setSaving(false);
    }
  }

  const isLocked = Boolean(review) || saving;

  return (
    <Card>
      <CardHeader className="border-b border-slate-100 bg-slate-50/70">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Ulasan Omzetly
            </CardTitle>
            <CardDescription>
              {review
                ? "Ulasan Anda sudah tersimpan. Satu akun hanya bisa memberi ulasan satu kali."
                : "Bagikan pengalaman Anda menggunakan Omzetly. Ulasan Anda membantu kami berkembang."}
            </CardDescription>
          </div>
          {review ? (
            <Badge tone={review.is_published === false ? "warning" : "success"}>
              {review.is_published === false ? "Menunggu publikasi" : "Ditampilkan"}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="flex gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700"
          >
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <p>{notice}</p>
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <LoaderCircle size={16} className="animate-spin" />
            Memuat ulasan...
          </div>
        ) : (
          <>
            <div>
              <Label>Rating</Label>
              <div className="mt-2">
                <StarRating value={rating} onChange={setRating} disabled={isLocked} />
              </div>
            </div>

            <div>
              <Label htmlFor="profile-review-comment">Komentar (opsional)</Label>
              <textarea
                id="profile-review-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                disabled={isLocked}
                maxLength={1000}
                rows={4}
                placeholder="Ceritakan pengalaman Anda menggunakan Omzetly..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <p className="mt-1 text-right text-[11px] text-slate-400">
                {comment.length}/1000
              </p>
            </div>

            {review ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <p className="text-xs text-slate-500">
                  Dikirim pada {formatDate(review.created_at)}.
                </p>
                {review.comment ? (
                  <p className="max-w-full truncate text-sm text-slate-700">
                    “{review.comment}”
                  </p>
                ) : null}
              </div>
            ) : (
              <Button
                type="button"
                onClick={() => void submitReview()}
                disabled={saving || rating < 1}
              >
                {saving ? (
                  <>
                    <LoaderCircle size={15} className="animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  "Kirim ulasan"
                )}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
