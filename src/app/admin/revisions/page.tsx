"use client";

import { useEffect, useState } from "react";

import {
  decideRevision,
  findListings,
  type AdminListing,
  type AdminRevision,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import {
  Card,
  Decision,
  errorText,
  formatDate,
  label,
  Queue,
  useQueue,
} from "@/components/admin/review-ui";

const FIELD_NAMES: Record<string, string> = {
  priceUsd: "Price (USD)",
  viewingFeeRwf: "Viewing fee (RWF)",
  areaM2: "Area (m²)",
};

function show(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value))
    return value.map((item) => label(String(item))).join(", ") || "None";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export default function AdminRevisionsPage() {
  const queue = useQueue<AdminRevision>("/admin/revisions");
  const [listings, setListings] = useState<Record<string, AdminListing>>({});
  const [listingError, setListingError] = useState("");
  const reloadIfReplaced = (error: unknown) => {
    if (error instanceof ApiError && error.status === 404) queue.reload();
    throw error;
  };
  const ids = queue.items.map((item) => item.listingId).join(",");

  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    findListings(ids.split(","))
      .then((found) => {
        if (cancelled) return;
        setListings(found);
        setListingError("");
      })
      .catch(
        (error: unknown) => !cancelled && setListingError(errorText(error)),
      );
    return () => {
      cancelled = true;
    };
  }, [ids]);

  return (
    <Queue
      title="Listing revisions"
      queue={queue}
      empty="No edits are waiting for review."
    >
      {(queue.loading ? [] : queue.items).map((revision) => {
        const listing = listings[revision.listingId];
        return (
          <Card key={revision.id}>
            <h2 className="text-carbon-900 text-lg font-medium">
              {listing?.title ?? "Listing"}
            </h2>
            <p className="text-carbon-500 text-sm">
              {listing ? `${listing.location} · ` : ""}Requested{" "}
              {formatDate(revision.createdAt)}
            </p>
            {listingError ? (
              <p role="alert" className="mt-2 text-sm text-red-700">
                Current values could not be loaded: {listingError}
              </p>
            ) : null}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-carbon-400 text-xs">
                  <tr>
                    <th className="py-1 pr-4 font-normal">Field</th>
                    <th className="py-1 pr-4 font-normal">Current</th>
                    <th className="py-1 font-normal">Proposed</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(revision.changes).map(([field, proposed]) => (
                    <tr
                      key={field}
                      className="border-t border-black/5 align-top"
                    >
                      <th
                        scope="row"
                        className="text-carbon-500 py-2 pr-4 font-normal"
                      >
                        {FIELD_NAMES[field] ?? label(field)}
                      </th>
                      <td className="text-carbon-500 py-2 pr-4 whitespace-pre-line">
                        {listing
                          ? show(listing[field as keyof AdminListing])
                          : "…"}
                      </td>
                      <td className="text-carbon-900 py-2 font-medium whitespace-pre-line">
                        {show(proposed)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* A newer edit replaces this one and gets a new id, so reload. */}
            <Decision
              onDone={queue.reload}
              actions={[
                {
                  name: "Approve",
                  run: () =>
                    decideRevision(revision.id, true, "").catch(
                      reloadIfReplaced,
                    ),
                },
                {
                  name: "Reject",
                  needsNote: true,
                  run: (note) =>
                    decideRevision(revision.id, false, note).catch(
                      reloadIfReplaced,
                    ),
                },
              ]}
            />
          </Card>
        );
      })}
    </Queue>
  );
}
