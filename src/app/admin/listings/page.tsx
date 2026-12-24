"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  listingDocuments,
  listingDocumentUrl,
  restoreListing,
  takeDownListing,
  decideListing,
  type AdminListing,
  type ListingStatus,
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

const STATUSES: readonly ListingStatus[] = [
  "in_review",
  "live",
  "paused",
  "draft",
  "archived",
];

const FILTERS = [...STATUSES, "taken_down"] as const;

/** The proof the lister submitted. Approving without reading it is blind. */
function AuthorityDocuments({ id }: { id: string }) {
  const [documents, setDocuments] = useState<Awaited<
    ReturnType<typeof listingDocuments>
  > | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listingDocuments(id)
      .then(setDocuments)
      .catch((reason: unknown) => setError(errorText(reason)));
  }, [id]);

  return (
    <div className="mt-4">
      <h3 className="text-carbon-900 text-sm font-medium">
        Proof of authority
      </h3>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : !documents ? (
        <p className="text-carbon-500 text-sm">Loading…</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-red-700">No document attached.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {documents.map((document) => (
            <li key={document.id} className="text-sm">
              <span className="text-carbon-500">{label(document.kind)}: </span>
              <DocumentButton
                name={document.fileName}
                getUrl={() => listingDocumentUrl(id, document.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminListingsPage() {
  const [status, setStatus] = useState<(typeof FILTERS)[number]>("in_review");
  const takenDown = status === "taken_down";
  const queue = useQueue<AdminListing>(
    "/admin/listings",
    takenDown ? undefined : (status as ListingStatus),
    { blocked: takenDown ? "true" : undefined },
  );

  return (
    <Queue
      title="Listings"
      queue={queue}
      empty={`No listings with status “${label(status)}”.`}
      filter={
        <StatusFilter
          options={FILTERS}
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
          <p className="text-sm">
            <Link
              href={`/admin/users/${(listing.owner ?? listing.createdBy).id}`}
              className="underline"
            >
              {(listing.owner ?? listing.createdBy).fullName}
            </Link>
            <span className="text-carbon-500">
              {" "}
              · {listing.owner ? "Owner" : "Listed for an owner"} ·
              Verification:{" "}
              {label((listing.owner ?? listing.createdBy).verificationStatus)}
              {listing.streetAddress ? ` · ${listing.streetAddress}` : ""}
            </span>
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
          <AuthorityDocuments id={listing.id} />
          {listing.blockedAt ? (
            <p className="mt-3 text-sm text-red-700">
              Taken down {formatDate(listing.blockedAt)}: {listing.blockReason}
            </p>
          ) : null}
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
          ) : listing.status !== "draft" ? (
            <Decision
              onDone={queue.reload}
              actions={[
                listing.blockedAt
                  ? {
                      name: "Restore",
                      run: () => restoreListing(listing.id),
                    }
                  : {
                      name: "Take down",
                      needsNote: true,
                      run: (note) => takeDownListing(listing.id, note),
                    },
              ]}
            />
          ) : null}
        </Card>
      ))}
    </Queue>
  );
}
