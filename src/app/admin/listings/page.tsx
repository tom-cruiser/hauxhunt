"use client";

import { useState } from "react";

import {
  decideListing,
  type AdminListing,
  type ListingStatus,
} from "@/lib/api/admin";
import {
  Card,
  Decision,
  Fields,
  formatDate,
  label,
  Queue,
  StatusFilter,
  useQueue,
} from "@/components/admin/review-ui";

const STATUSES: readonly ListingStatus[] = [
  "in_review",
  "live",
  "paused",
  "draft",
  "archived",
];

export default function AdminListingsPage() {
  const [status, setStatus] = useState<ListingStatus>("in_review");
  const queue = useQueue<AdminListing>("/admin/listings", status);

  return (
    <Queue
      title="Listings"
      queue={queue}
      empty={`No listings with status “${label(status)}”.`}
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
      {(queue.loading ? [] : queue.items).map((listing) => (
        <Card key={listing.id}>
          <h2 className="text-carbon-900 text-lg font-medium">
            {listing.title}
          </h2>
          <p className="text-carbon-500 text-sm">
            {listing.location} · {listing.country}
          </p>
          {listing.photos.length > 0 ? (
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
                    src={photo.thumbnailUrl ?? photo.url}
                    alt={`Photo ${index + 1} of ${listing.title}`}
                    className="h-24 w-32 rounded-xl object-cover"
                  />
                </a>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-red-700">No photos.</p>
          )}
          <p className="text-carbon-600 mt-3 text-sm whitespace-pre-line">
            {listing.description || "No description."}
          </p>
          <Fields
            entries={[
              [
                "Price",
                `USD ${listing.priceUsd.toLocaleString("en-US")} · ${label(listing.paymentPeriod)}`,
              ],
              [
                "Viewing fee",
                `RWF ${listing.viewingFeeRwf.toLocaleString("en-US")}`,
              ],
              ["Type", label(listing.type)],
              [
                "Bedrooms / bathrooms",
                `${listing.bedrooms} / ${listing.bathrooms}`,
              ],
              ["Area", listing.areaM2 ? `${listing.areaM2} m²` : null],
              ["Furnished", listing.furnished ? "Yes" : "No"],
              ["Available from", formatDate(listing.availableFrom)],
              [
                "Minimum stay",
                listing.minimumStayMonths
                  ? `${listing.minimumStayMonths} months`
                  : null,
              ],
              ["Amenities", listing.amenities.map(label).join(", ")],
            ]}
          />
          {listing.status === "in_review" ? (
            <Decision
              onDone={queue.reload}
              actions={[
                {
                  name: "Approve",
                  run: () => decideListing(listing.id, true, ""),
                },
                {
                  name: "Reject",
                  needsNote: true,
                  run: (note) => decideListing(listing.id, false, note),
                },
              ]}
            />
          ) : null}
        </Card>
      ))}
    </Queue>
  );
}
