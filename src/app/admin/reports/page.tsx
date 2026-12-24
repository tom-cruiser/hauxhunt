"use client";

import Link from "next/link";
import { useState } from "react";

import {
  resolveReport,
  takeDownListing,
  userAction,
  type AdminReportCase,
  type AdminReportSummary,
  type ReportStatus,
} from "@/lib/api/admin";
import { api } from "@/lib/api/client";
import {
  Card,
  Decision,
  errorText,
  Fields,
  formatDate,
  label,
  Queue,
  StatusFilter,
  useQueue,
  type Action,
} from "@/components/admin/review-ui";

const STATUSES: readonly ReportStatus[] = ["open", "resolved", "dismissed"];

function Case({
  report,
  onDone,
}: {
  report: AdminReportSummary;
  onDone: () => void;
}) {
  const [detail, setDetail] = useState<AdminReportCase | null>(null);
  const [error, setError] = useState("");

  function load() {
    api<AdminReportCase>(`/admin/reports/${report.id}`)
      .then(setDetail)
      .catch((reason: unknown) => setError(errorText(reason)));
  }

  if (!detail) {
    return (
      <div className="mt-3">
        <button type="button" onClick={load} className="text-sm underline">
          Open case
        </button>
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const { listing, account } = detail;
  const enforcement: Action[] = [
    ...(!listing.blockedAt && !["draft", "in_review"].includes(listing.status)
      ? [
          {
            name: "Take down listing",
            needsNote: true,
            run: (reason: string) => takeDownListing(listing.id, reason),
          },
        ]
      : []),
    ...(account.status === "active"
      ? [
          {
            name: "Suspend account",
            needsNote: true,
            run: (reason: string) =>
              userAction(account.id, "suspend", { reason }),
          },
        ]
      : []),
  ];

  return (
    <>
      <Fields
        entries={[
          ["Reported by", detail.reportedBy],
          ["What they said", detail.details],
          [
            "Listing status",
            listing.blockedAt ? "Taken down" : label(listing.status),
          ],
          ["Price", `USD ${listing.priceUsd.toLocaleString("en-US")}`],
          ["Location", listing.location],
          [
            "Listed by",
            <Link
              key="account"
              href={`/admin/users/${account.id}`}
              className="underline"
            >
              {account.fullName} ({label(account.role)}, {label(account.status)}
              )
            </Link>,
          ],
          ["Other reports on this listing", String(detail.otherReports)],
          ["Description", listing.description],
        ]}
      />
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {listing.photos.map((photo, index) => (
          <a
            key={photo.id}
            href={photo.url}
            target="_blank"
            rel="noreferrer"
            className="shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={`Photo ${index + 1}`}
              className="h-24 w-32 rounded-xl object-cover"
            />
          </a>
        ))}
      </div>
      {enforcement.length > 0 ? (
        <Decision actions={enforcement} onDone={load} />
      ) : null}
      {report.status === "open" ? (
        <Decision
          onDone={onDone}
          actions={[
            {
              name: "Mark resolved",
              needsNote: true,
              noteLabel: "What was done",
              run: (note) => resolveReport(report.id, "resolved", note),
            },
            {
              name: "Dismiss",
              needsNote: true,
              noteLabel: "Why it is dismissed",
              run: (note) => resolveReport(report.id, "dismissed", note),
            },
          ]}
        />
      ) : null}
    </>
  );
}

export default function AdminReportsPage() {
  const [status, setStatus] = useState<ReportStatus>("open");
  const queue = useQueue<AdminReportSummary>("/admin/reports", status);

  return (
    <Queue
      title="Reports"
      queue={queue}
      empty={`No ${status} reports.`}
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
      {(queue.loading ? [] : queue.items).map((report) => (
        <Card key={report.id}>
          <h2 className="text-carbon-900 text-lg font-medium">
            {report.listing.title}
          </h2>
          <p className="text-carbon-500 text-sm">
            {label(report.reason)} · {formatDate(report.createdAt)}
          </p>
          {report.resolution ? (
            <p className="text-carbon-600 mt-2 text-sm">{report.resolution}</p>
          ) : null}
          <Case report={report} onDone={queue.reload} />
        </Card>
      ))}
    </Queue>
  );
}
