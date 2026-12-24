"use client";

import { useState } from "react";

import { api } from "@/lib/api/client";
import {
  decideVerification,
  verificationDocumentUrl,
  type VerificationDetail,
  type VerificationStatus,
  type VerificationSummary,
} from "@/lib/api/admin";
import {
  Card,
  Decision,
  DocumentButton,
  errorText,
  Fields,
  formatDate,
  label,
  Queue,
  StatusFilter,
  useQueue,
} from "@/components/admin/review-ui";

const STATUSES: readonly VerificationStatus[] = [
  "submitted",
  "needs_more_info",
  "verified",
  "rejected",
  "in_progress",
];

function answer(value: unknown): string {
  if (Array.isArray(value)) return value.map(answer).join("; ");
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${label(key)}: ${answer(item)}`)
      .join(", ");
  }
  return value === undefined || value === null ? "" : String(value);
}

function Detail({ id, onDone }: { id: string; onDone: () => void }) {
  const [detail, setDetail] = useState<VerificationDetail | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Loaded on request: the API records every view of someone's identity details.
  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    if (detail) return;
    setLoading(true);
    setError("");
    try {
      setDetail(await api<VerificationDetail>(`/admin/verifications/${id}`));
    } catch (reason) {
      setError(errorText(reason));
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  const missing = detail?.requiredDocuments.filter(
    (kind) => !detail.documents.some((document) => document.kind === kind),
  );

  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="text-sm underline"
      >
        {open ? "Hide details" : "Review details"}
      </button>
      {loading ? (
        <p role="status" className="text-carbon-500 mt-2 text-sm">
          Loading…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {open && detail ? (
        <>
          <Fields
            entries={[
              ["Email", detail.user.email],
              ["Phone", detail.user.phone],
            ]}
          />
          {(
            [
              ["Personal", detail.personal],
              ["Business", detail.partner],
              ["Contact", detail.contact],
            ] as const
          ).map(([name, section]) =>
            Object.keys(section).length > 0 ? (
              <div key={name} className="mt-4">
                <h3 className="text-carbon-900 text-sm font-medium">{name}</h3>
                <Fields
                  entries={Object.entries(section).map(([key, value]) => [
                    label(key),
                    answer(value),
                  ])}
                />
              </div>
            ) : null,
          )}
          <h3 className="text-carbon-900 mt-4 text-sm font-medium">
            Documents
          </h3>
          <ul className="mt-1 space-y-1">
            {detail.documents.map((document) => (
              <li key={document.id} className="text-sm">
                <span className="text-carbon-500">
                  {label(document.kind)}:{" "}
                </span>
                <DocumentButton
                  name={document.fileName}
                  getUrl={() => verificationDocumentUrl(id, document.id)}
                />
              </li>
            ))}
          </ul>
          {detail.documents.length === 0 ? (
            <p className="text-carbon-500 text-sm">None uploaded.</p>
          ) : null}
          {missing?.length ? (
            <p className="mt-2 text-sm text-red-700">
              Missing: {missing.map(label).join(", ")}
            </p>
          ) : null}
          {detail.reviewNote ? (
            <p className="text-carbon-600 mt-3 text-sm">
              Review note: {detail.reviewNote}
            </p>
          ) : null}
          {detail.status === "submitted" ? (
            <Decision
              onDone={onDone}
              actions={[
                {
                  name: "Verify",
                  run: () => decideVerification(id, "verified", ""),
                },
                {
                  name: "Ask for more information",
                  needsNote: true,
                  run: (note) =>
                    decideVerification(id, "needs_more_info", note),
                },
                {
                  name: "Reject",
                  needsNote: true,
                  run: (note) => decideVerification(id, "rejected", note),
                },
              ]}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default function AdminVerificationsPage() {
  const [status, setStatus] = useState<VerificationStatus>("submitted");
  const queue = useQueue<VerificationSummary>("/admin/verifications", status);

  return (
    <Queue
      title="Verifications"
      queue={queue}
      empty={`No verifications with status “${label(status)}”.`}
      filter={
        <StatusFilter
          options={STATUSES}
          value={status}
          onChange={(value) => {
            setStatus(value);
            queue.setPage(1);
          }}
        />
      }
    >
      {(queue.loading ? [] : queue.items).map((item) => (
        <Card key={item.id}>
          <h2 className="text-carbon-900 text-lg font-medium">
            {item.user.fullName}
          </h2>
          <p className="text-carbon-500 text-sm">
            {label(item.user.role)} · Submitted {formatDate(item.submittedAt)}
          </p>
          <Detail id={item.id} onDone={queue.reload} />
        </Card>
      ))}
    </Queue>
  );
}
