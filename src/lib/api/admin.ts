"use client";

import { api } from "@/lib/api/client";

export type Paginated<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

export type ListingStatus =
  "draft" | "in_review" | "live" | "paused" | "archived";

export type AdminListing = {
  id: string;
  slug: string;
  ownerId: string | null;
  status: ListingStatus;
  title: string;
  description: string;
  location: string;
  country: string;
  type: string;
  priceUsd: number;
  viewingFeeRwf: number;
  paymentPeriod: string;
  bedrooms: number;
  bathrooms: number;
  areaM2: number | null;
  furnished: boolean;
  amenities: string[];
  availableFrom: string | null;
  minimumStayMonths: number | null;
  photos: { id: string; url: string; thumbnailUrl: string | null }[];
};

export type AdminRevision = {
  id: string;
  listingId: string;
  changes: Record<string, unknown>;
  createdAt: string;
};

export type VerificationStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "needs_more_info"
  | "verified"
  | "rejected";

export type VerificationSummary = {
  id: string;
  status: VerificationStatus;
  submittedAt: string | null;
  user: { id: string; fullName: string; role: string };
};

export type VerificationDetail = {
  id: string;
  status: VerificationStatus;
  personal: Record<string, unknown>;
  partner: Record<string, unknown>;
  contact: Record<string, unknown>;
  documents: { id: string; kind: string; fileName: string }[];
  requiredDocuments: string[];
  reviewNote: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  user: { fullName: string; email: string; phone: string; role: string };
};

export type AuthorizationStatus =
  "under_review" | "verified" | "needs_attention" | "rejected";

export type AdminAuthorization = {
  id: string;
  propertyId: string;
  professionalId: string;
  professionalRole: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string | null;
  proofFileName: string;
  status: AuthorizationStatus;
  reviewNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
};

export const PAGE_SIZE = 20;

const post = (path: string, body?: unknown) =>
  api(path, { method: "POST", body });

export const decideListing = (id: string, approve: boolean, reason: string) =>
  approve
    ? post(`/admin/listings/${id}/approve`)
    : post(`/admin/listings/${id}/reject`, { reason });

export const decideRevision = (id: string, approve: boolean, reason: string) =>
  approve
    ? post(`/admin/revisions/${id}/approve`)
    : post(`/admin/revisions/${id}/reject`, { reason });

export const decideVerification = (
  id: string,
  status: "verified" | "rejected" | "needs_more_info",
  note: string,
) =>
  post(`/admin/verifications/${id}/decision`, {
    status,
    note: note || undefined,
  });

export const decideAuthorization = (
  id: string,
  status: "verified" | "rejected" | "needs_attention",
  note: string,
) =>
  post(`/admin/authorizations/${id}/decision`, {
    status,
    note: note || undefined,
  });

export const verificationDocumentUrl = (id: string, documentId: string) =>
  api<{ url: string }>(
    `/admin/verifications/${id}/documents/${documentId}/url`,
  ).then(({ url }) => url);

export const authorizationProofUrl = (id: string) =>
  api<{ url: string }>(`/admin/authorizations/${id}/proof/url`).then(
    ({ url }) => url,
  );

/**
 * A revision only names its listing, and there is no admin endpoint for one
 * listing, so walk the list until every wanted id has been found.
 */
export async function findListings(ids: string[]) {
  const wanted = new Set(ids);
  const found: Record<string, AdminListing> = {};
  for (let page = 1; wanted.size > 0; page += 1) {
    const { data, meta } = await api<Paginated<AdminListing>>(
      "/admin/listings",
      { query: { page, pageSize: 100 } },
    );
    for (const listing of data) {
      if (wanted.delete(listing.id)) found[listing.id] = listing;
    }
    if (page >= meta.totalPages) break;
  }
  return found;
}
