"use client";

import { api } from "@/lib/api/client";

export type Paginated<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

export type ListingStatus =
  "draft" | "in_review" | "live" | "paused" | "archived";

export type AdminPerson = {
  id: string;
  fullName: string;
  verificationStatus: string;
};

export type AdminListing = {
  id: string;
  slug: string;
  ownerId: string | null;
  owner: AdminPerson | null;
  createdBy: AdminPerson;
  streetAddress: string | null;
  blockedAt: string | null;
  blockReason: string | null;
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
  propertyTitle: string;
  propertyCity: string;
  professionalName: string;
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

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  role: string;
  status: "active" | "suspended";
  plan: "free" | "paid";
  agencyName: string | null;
  verificationStatus: string;
  lastLoginAt: string | null;
  createdAt: string;
};

type Named = { id: string; fullName: string };

export type AdminUserRecord = AdminUser & {
  listings: {
    id: string;
    title: string;
    status: ListingStatus;
    blockedAt: string | null;
  }[];
  team: {
    name: string;
    memberships: { role: string; status: string; professional: Named }[];
  } | null;
  memberships: {
    role: string;
    status: string;
    team: { name: string; owner: Named };
  }[];
  rentals: {
    id: string;
    status: string;
    monthlyRent: number;
    currency: string;
    property: { title: string };
    renter: Named;
  }[];
  subscription: { status: string; currentPeriodEnd: string | null } | null;
  reports: { id: string; reason: string; status: string; createdAt: string }[];
  history: { id: string; action: string; at: string }[];
};

export type ReportStatus = "open" | "resolved" | "dismissed";

export type AdminReportSummary = {
  id: string;
  reason: string;
  status: ReportStatus;
  resolution: string | null;
  createdAt: string;
  listing: { id: string; title: string };
};

export type AdminReportCase = {
  details: string;
  reportedBy: string;
  otherReports: number;
  listing: {
    id: string;
    title: string;
    description: string;
    status: ListingStatus;
    blockedAt: string | null;
    priceUsd: number;
    location: string;
    photos: { id: string; url: string }[];
  };
  account: AdminPerson & { role: string; status: string };
};

export const takeDownListing = (id: string, reason: string) =>
  post(`/admin/listings/${id}/takedown`, { reason });

export const restoreListing = (id: string) =>
  post(`/admin/listings/${id}/restore`);

export const userAction = (id: string, action: string, body?: unknown) =>
  post(`/admin/users/${id}/${action}`, body);

export const createAdmin = (body: {
  fullName: string;
  email: string;
  phone: string;
}) => post("/admin/admins", body);

export const resolveReport = (
  id: string,
  outcome: "resolved" | "dismissed",
  note: string,
) => post(`/admin/reports/${id}/resolve`, { outcome, note });

export const listingDocuments = (id: string) =>
  api<{ data: { id: string; kind: string; fileName: string }[] }>(
    `/admin/listings/${id}/authority-documents`,
  ).then(({ data }) => data);

export const listingDocumentUrl = (id: string, documentId: string) =>
  api<{ url: string }>(
    `/admin/listings/${id}/authority-documents/${documentId}/url`,
  ).then(({ url }) => url);
