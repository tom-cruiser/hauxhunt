"use client";

import { notFound, useParams } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  Card,
  Fields,
  formatDate,
  label,
  Queue,
  StatusFilter,
  useQueue,
} from "@/components/admin/review-ui";

type Named = { fullName: string } | null;
/** The API picks the fields per record type, so each row is read by its view. */
type Row = {
  id: string;
  status: string;
  [field: string]: unknown;
};

const money = (row: Row, field = "amount") =>
  `${String(row.currency)} ${Number(row[field]).toLocaleString("en-US")}`;
const name = (value: unknown) => (value as Named)?.fullName ?? "";
const property = (row: Row) => (row.property as { title: string }).title;
const date = (value: unknown) => formatDate(value as string | null);

const VIEWS: Record<
  string,
  {
    title: string;
    statuses: string[];
    heading: (row: Row) => string;
    fields: (row: Row) => [string, ReactNode][];
  }
> = {
  payments: {
    title: "Payments",
    statuses: ["due", "pending", "paid", "failed", "overdue", "cancelled"],
    heading: (row) => `${money(row)} · ${property(row)}`,
    fields: (row) => [
      ["From", name(row.renter)],
      ["To", name(row.payee)],
      ["For", `${label(String(row.kind))} ${String(row.periodMonth)}`],
      ["Due", date(row.dueDate)],
      ["Paid", date(row.paidAt)],
      ["Reference", String(row.reference)],
      ["Failure", row.failureReason as string],
    ],
  },
  payouts: {
    title: "Payouts",
    statuses: ["requested", "processing", "successful", "failed"],
    heading: (row) => `${money(row)} · ${name(row.user)}`,
    fields: (row) => [
      ["Fee", money(row, "fee")],
      ["Net", money(row, "net")],
      ["Destination", (row.destination as { label: string }).label],
      ["Requested", date(row.requestedAt)],
      ["Failure", row.failureReason as string],
    ],
  },
  subscriptions: {
    title: "Subscriptions",
    statuses: ["pending", "active", "cancelled"],
    heading: (row) => name(row.user),
    fields: (row) => [
      ["Period ends", date(row.currentPeriodEnd)],
      ["Cancels at period end", row.cancelAtPeriodEnd ? "Yes" : "No"],
    ],
  },
  rentals: {
    title: "Rentals",
    statuses: ["upcoming", "active", "ending_soon", "ended"],
    heading: property,
    fields: (row) => [
      ["Renter", name(row.renter)],
      ["Owner", name((row.property as { owner: Named }).owner)],
      ["Monthly rent", money(row, "monthlyRent")],
      ["Starts", date(row.startDate)],
      ["Ends", date(row.endDate)],
    ],
  },
  applications: {
    title: "Applications",
    statuses: [
      "submitted",
      "under_review",
      "action_required",
      "decision_pending",
      "approved",
      "not_selected",
      "completed",
      "withdrawn",
    ],
    heading: property,
    fields: (row) => [
      ["Applicant", name(row.applicant)],
      ["Handled by", name(row.handledBy)],
      ["Submitted", date(row.submittedAt)],
    ],
  },
  maintenance: {
    title: "Maintenance",
    statuses: [
      "submitted",
      "under_review",
      "scheduled",
      "in_progress",
      "waiting_for_renter",
      "resolved",
      "cancelled",
    ],
    heading: (row) => String(row.title),
    fields: (row) => [
      ["Property", property(row)],
      ["Urgency", label(String(row.urgency))],
      ["Managed by", name(row.managedBy)],
      ["Reported", date(row.createdAt)],
    ],
  },
  audit: {
    title: "Audit log",
    statuses: [],
    heading: (row) => label(String(row.action).replace(".", " ")),
    fields: (row) => [
      ["By", name(row.actor)],
      ["When", new Date(String(row.at)).toLocaleString("en-GB")],
      ["On", `${String(row.entity)} ${String(row.entityId)}`],
      [
        "Details",
        row.metadata
          ? Object.values(row.metadata as Record<string, unknown>)
              .filter(Boolean)
              .join(" · ")
          : "",
      ],
    ],
  },
};

function Records({ kind }: { kind: string }) {
  const view = VIEWS[kind];
  const [status, setStatus] = useState("all");
  const queue = useQueue<Row>(
    `/admin/${kind}`,
    status === "all" ? undefined : status,
  );

  return (
    <Queue
      title={view.title}
      queue={queue}
      empty="Nothing here yet."
      filter={
        view.statuses.length > 0 ? (
          <StatusFilter
            options={["all", ...view.statuses]}
            value={status}
            onChange={(value) => {
              setStatus(value);
              queue.setPage(1);
            }}
          />
        ) : null
      }
    >
      {(queue.loading ? [] : queue.items).map((row) => (
        <Card key={row.id}>
          <h2 className="text-carbon-900 font-medium">{view.heading(row)}</h2>
          {row.status ? (
            <p className="text-carbon-500 text-sm">{label(row.status)}</p>
          ) : null}
          <Fields entries={view.fields(row)} />
        </Card>
      ))}
    </Queue>
  );
}

export default function AdminRecordsPage() {
  const { kind } = useParams<{ kind: string }>();
  if (!(kind in VIEWS)) notFound();
  // Keyed so filters and pages reset when switching record type.
  return <Records key={kind} kind={kind} />;
}
