"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/lib/api/client";
import type { Paginated } from "@/lib/api/admin";

const QUEUES = [
  {
    href: "/admin/listings",
    name: "Listings awaiting review",
    path: "/admin/listings",
    status: "in_review",
  },
  {
    href: "/admin/revisions",
    name: "Pending listing revisions",
    path: "/admin/revisions",
    status: undefined,
  },
  {
    href: "/admin/verifications",
    name: "Submitted verifications",
    path: "/admin/verifications",
    status: "submitted",
  },
  {
    href: "/admin/authorizations",
    name: "Authorizations under review",
    path: "/admin/authorizations",
    status: "under_review",
  },
];

export default function AdminOverviewPage() {
  const [counts, setCounts] = useState<Record<string, number | null>>({});

  useEffect(() => {
    for (const { href, path, status } of QUEUES) {
      api<Paginated<unknown>>(path, { query: { status, pageSize: 1 } })
        .then(({ meta }) =>
          setCounts((all) => ({ ...all, [href]: meta.total })),
        )
        .catch(() => setCounts((all) => ({ ...all, [href]: null })));
    }
  }, []);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {QUEUES.map(({ href, name }) => (
        <Link
          key={href}
          href={href}
          className="rounded-[1.5rem] border border-black/10 bg-white p-6 shadow-[0_12px_35px_rgba(0,0,0,0.045)]"
        >
          <p className="text-carbon-500 text-sm">{name}</p>
          <p className="font-bricolage text-carbon-900 mt-1 text-3xl font-medium">
            {counts[href] === undefined ? "…" : (counts[href] ?? "Unavailable")}
          </p>
        </Link>
      ))}
    </div>
  );
}
