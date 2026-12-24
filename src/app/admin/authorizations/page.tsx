"use client";

import { useState } from "react";

import {
  authorizationProofUrl,
  decideAuthorization,
  type AdminAuthorization,
  type AuthorizationStatus,
} from "@/lib/api/admin";
import {
  Card,
  Decision,
  DocumentButton,
  Fields,
  formatDate,
  label,
  Queue,
  StatusFilter,
  useQueue,
} from "@/components/admin/review-ui";

const STATUSES: readonly AuthorizationStatus[] = [
  "under_review",
  "needs_attention",
  "verified",
  "rejected",
];

export default function AdminAuthorizationsPage() {
  const [status, setStatus] = useState<AuthorizationStatus>("under_review");
  const queue = useQueue<AdminAuthorization>("/admin/authorizations", status);

  return (
    <Queue
      title="Property authorizations"
      queue={queue}
      empty={`No authorizations with status “${label(status)}”.`}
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
            {item.ownerName}
          </h2>
          <p className="text-carbon-500 text-sm">
            Owner named by the {label(item.professionalRole).toLowerCase()} ·
            Submitted {formatDate(item.submittedAt)}
          </p>
          <Fields
            entries={[
              ["Owner phone", item.ownerPhone],
              ["Owner email", item.ownerEmail],
              ["Property", `${item.propertyTitle}, ${item.propertyCity}`],
              ["Submitted by", item.professionalName],
              [
                "Proof of authority",
                <DocumentButton
                  key="proof"
                  name={item.proofFileName}
                  getUrl={() => authorizationProofUrl(item.id)}
                />,
              ],
              ["Review note", item.reviewNote],
            ]}
          />
          {item.status === "under_review" ||
          item.status === "needs_attention" ? (
            <Decision
              onDone={queue.reload}
              actions={[
                {
                  name: "Verify",
                  run: () => decideAuthorization(item.id, "verified", ""),
                },
                {
                  name: "Needs attention",
                  needsNote: true,
                  run: (note) =>
                    decideAuthorization(item.id, "needs_attention", note),
                },
                {
                  name: "Reject",
                  needsNote: true,
                  run: (note) => decideAuthorization(item.id, "rejected", note),
                },
              ]}
            />
          ) : null}
        </Card>
      ))}
    </Queue>
  );
}
