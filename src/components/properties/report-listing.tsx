"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";

import { ApiError, api } from "@/lib/api/client";

const REASONS = [
  ["fraud", "It looks like a scam"],
  ["inaccurate", "The details are wrong"],
  ["unavailable", "It is no longer available"],
  ["offensive", "It is offensive"],
  ["other", "Something else"],
];

/** Sends a listing to the admin reports queue. */
export function ReportListing({ idOrSlug }: { idOrSlug: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api(`/listings/${idOrSlug}/reports`, {
        method: "POST",
        body: {
          reason: data.get("reason"),
          details: data.get("details") || undefined,
        },
      });
      setSent(true);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        setSignedOut(true);
      } else {
        setError(
          reason instanceof Error ? reason.message : "Please try again.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="text-sm">
        Thank you. RentUp will review this listing.
      </p>
    );
  }

  return (
    <div className="text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="text-carbon-500 underline"
      >
        Report this listing
      </button>
      {open ? (
        <form onSubmit={submit} className="mt-3 max-w-md space-y-3">
          <label className="block">
            Reason
            <select
              name="reason"
              required
              className="mt-1 block w-full rounded-xl border border-black/15 bg-white p-2"
            >
              {REASONS.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            Details (optional)
            <textarea
              name="details"
              rows={3}
              maxLength={1000}
              className="mt-1 block w-full rounded-xl border border-black/15 p-2"
            />
          </label>
          {signedOut ? (
            <p role="alert">
              <Link
                href={`/login?returnTo=${encodeURIComponent(pathname)}`}
                className="underline"
              >
                Sign in
              </Link>{" "}
              to send a report.
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-black px-4 py-2 font-medium text-white disabled:opacity-40"
          >
            {busy ? "Sending…" : "Send report"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
