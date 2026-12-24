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
  {
    href: "/admin/reports",
    name: "Open reports",
    path: "/admin/reports",
    status: "open",
  },
];

type Stats = {
  users: Record<string, number>;
  listings: Record<string, number>;
  activeRentals: number;
  failedPayments: number;
  failedPayouts: number;
  urgentMaintenance: number;
  collected: { currency: string; amount: number }[];
};

export default function AdminOverviewPage() {
  const [counts, setCounts] = useState<Record<string, number | null>>({});

  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api<Stats>("/admin/stats")
      .then(setStats)
      .catch(() => {});
  }, []);

  useEffect(() => {
    for (const { href, path, status } of QUEUES) {
      api<Paginated<unknown>>(path, { query: { status, pageSize: 1 } })
        .then(({ meta }) =>
          setCounts((all) => ({ ...all, [href]: meta.total })),
        )
        .catch(() => setCounts((all) => ({ ...all, [href]: null })));
    }
  }, []);

  const sum = (counts: Record<string, number>) =>
    Object.values(counts).reduce((total, count) => total + count, 0);
  const totals: [string, string | number][] = stats
    ? [
        ["Users", sum(stats.users)],
        ["Live listings", stats.listings.live ?? 0],
        ["Active rentals", stats.activeRentals],
        ["Failed or overdue payments", stats.failedPayments],
        ["Failed payouts", stats.failedPayouts],
        ["Urgent open repairs", stats.urgentMaintenance],
        ...stats.collected.map(({ currency, amount }): [string, string] => [
          `Rent collected (${currency})`,
          amount.toLocaleString("en-US"),
        ]),
      ]
    : [];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {QUEUES.map(({ href, name }) => (
          <Link
            key={href}
            href={href}
            className="rounded-[1.5rem] border border-black/10 bg-white p-6 shadow-[0_12px_35px_rgba(0,0,0,0.045)]"
          >
            <p className="text-carbon-500 text-sm">{name}</p>
            <p className="font-bricolage text-carbon-900 mt-1 text-3xl font-medium">
              {counts[href] === undefined
                ? "…"
                : (counts[href] ?? "Unavailable")}
            </p>
          </Link>
        ))}
      </div>
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        {totals.map(([name, value]) => (
          <div
            key={name}
            className="rounded-2xl border border-black/10 bg-white p-4"
          >
            <dt className="text-carbon-500 text-xs">{name}</dt>
            <dd className="text-carbon-900 mt-1 text-xl font-medium">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
