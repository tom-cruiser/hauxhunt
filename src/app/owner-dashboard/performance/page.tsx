"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  FileCheck2,
  Home,
  KeyRound,
  LineChart,
  Users,
} from "lucide-react";

import { OwnerDashboardShell } from "@/components/owner/owner-dashboard-shell";
import { BoostListingButton } from "@/components/tier/boost-listing-button";
import {
  getOwnerApplications,
  getOwnerPayments,
  getOwnerProperties,
  getOwnerRentals,
  subscribeToOwnerApplications,
  subscribeToOwnerPayments,
  subscribeToOwnerProperties,
  subscribeToOwnerRentals,
  type OwnerPayment,
} from "@/lib/owner-data";

// Every figure on this page is counted from the owner's own records in the
// API. There is no listing analytics yet (views and saves) and no history
// over time, so those are stated as "not tracked" instead of being drawn
// as charts from sample numbers.

const APPROVED = new Set(["Approved", "Completed"]);

function currencyOf(payment: OwnerPayment) {
  return payment.amount.match(/^[A-Z]{3}/)?.[0] ?? "RWF";
}

/** Sums per currency, so RWF and USD are never added together. */
function byCurrency(payments: OwnerPayment[]) {
  const totals = new Map<string, number>();
  for (const payment of payments) {
    const currency = currencyOf(payment);
    totals.set(currency, (totals.get(currency) ?? 0) + payment.amountValue);
  }
  return totals;
}

function formatTotals(totals: Map<string, number>) {
  if (totals.size === 0) return "—";
  return [...totals]
    .map(([currency, amount]) => `${currency} ${amount.toLocaleString("en-US")}`)
    .join(" · ");
}

function percent(value: number, total: number) {
  return total ? `${Math.round((value / total) * 1_000) / 10}%` : "—";
}

export default function OwnerPerformancePage() {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [propertyId, setPropertyId] = useState("all");

  useEffect(() => {
    const unsubscribe = [
      subscribeToOwnerProperties(refresh),
      subscribeToOwnerApplications(refresh),
      subscribeToOwnerRentals(refresh),
      subscribeToOwnerPayments(refresh),
    ];
    return () => unsubscribe.forEach((stop) => stop());
  }, []);

  const properties = getOwnerProperties();
  const inScope = (id: string) => propertyId === "all" || id === propertyId;
  const scopedProperties = properties.filter((property) => inScope(property.id));
  const applications = getOwnerApplications().filter((item) => inScope(item.propertyId));
  const rentals = getOwnerRentals().filter((item) => inScope(item.propertyId));
  const payments = getOwnerPayments().filter((item) => inScope(item.propertyId));

  const approved = applications.filter((item) => APPROVED.has(item.status)).length;
  const activeRentals = rentals.filter(
    (item) => item.status === "Active" || item.status === "Ending Soon",
  ).length;
  const occupied = scopedProperties.filter((item) => item.occupancy === "Occupied").length;
  const upcoming = scopedProperties.filter((item) => item.occupancy === "Upcoming").length;
  const vacant = scopedProperties.filter((item) => item.occupancy === "Vacant").length;

  const paid = payments.filter((item) => item.status === "Paid");
  const outstanding = payments.filter(
    (item) => item.status === "Due" || item.status === "Pending",
  );
  const overdue = payments.filter((item) => item.status === "Overdue");
  const tracked = paid.length + outstanding.length + overdue.length;

  const incomeRows = scopedProperties
    .map((property) => ({
      id: property.id,
      title: property.title,
      received: byCurrency(paid.filter((item) => item.propertyId === property.id)),
    }))
    .filter((row) => row.received.size > 0);

  return (
    <OwnerDashboardShell>
      <section className="px-5 pt-8 pb-24 sm:px-6 lg:px-10 lg:pt-10 xl:px-12">
        <div className="mx-auto max-w-[1360px]">
          <header className="flex flex-col gap-6 border-b border-black/10 pb-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="dashboard-page-title text-carbon-900">Performance</h1>
              <p className="text-carbon-600 mt-5 max-w-2xl text-base leading-7 sm:text-lg">
                Applications, rentals, occupancy and rent collection across
                your properties.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <label className="relative">
                <span className="sr-only">Filter by property</span>
                <select
                  value={propertyId}
                  onChange={(event) => setPropertyId(event.target.value)}
                  className="h-11 appearance-none rounded-full border-0 bg-white py-0 pr-11 pl-4 text-sm shadow-[0_8px_24px_rgba(0,0,0,0.06)] outline-none"
                >
                  <option value="all">All properties</option>
                  {properties.map((property) => (
                    <option key={property.id} value={property.id}>
                      {property.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="text-carbon-500 pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2" />
              </label>
              {propertyId !== "all" ? (
                // Keyed so switching property resets the boost state.
                <BoostListingButton
                  key={propertyId}
                  feature="owner.propertyBoost"
                  propertyId={propertyId}
                />
              ) : null}
            </div>
          </header>

          <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={FileCheck2}
              label="Applications"
              value={applications.length}
              note={`${approved} approved`}
            />
            <MetricCard
              icon={Users}
              label="Approval rate"
              value={percent(approved, applications.length)}
              note="Of all applications"
            />
            <MetricCard
              icon={KeyRound}
              label="Active rentals"
              value={activeRentals}
              note={`${rentals.length} rentals in total`}
            />
            <MetricCard
              icon={Home}
              label="Occupancy"
              value={percent(occupied, scopedProperties.length)}
              note={`${occupied} of ${scopedProperties.length} ${scopedProperties.length === 1 ? "property" : "properties"}`}
            />
          </div>

          <section className="mt-7 flex items-start gap-4 rounded-[1.75rem] bg-white p-5 shadow-[0_16px_45px_rgba(0,0,0,0.055)] sm:p-6">
            <LineChart aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <div>
              <h2 className="font-bricolage text-xl font-medium">Listing traffic</h2>
              <p className="text-carbon-500 mt-1 max-w-2xl text-sm leading-6">
                Views and saves are not tracked yet. They will appear here,
                with trends over time, once listing analytics launch.
              </p>
            </div>
          </section>

          <section className="mt-7 rounded-[1.75rem] bg-white p-5 shadow-[0_16px_45px_rgba(0,0,0,0.055)] sm:p-6">
            <h2 className="font-bricolage text-xl font-medium">Rent received by property</h2>
            <p className="text-carbon-500 mt-1 text-sm">
              Every payment marked paid, all time.
            </p>
            {incomeRows.length ? (
              <div className="mt-5 divide-y divide-black/8">
                {incomeRows.map((row) => (
                  <div key={row.id} className="flex justify-between gap-4 py-3 text-sm">
                    <span className="text-carbon-600">{row.title}</span>
                    <strong className="text-right tabular-nums">
                      {formatTotals(row.received)}
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-carbon-500 mt-5 rounded-2xl bg-black/[0.04] px-5 py-6 text-sm">
                No rent has been received yet.
              </p>
            )}
          </section>

          <div className="mt-7 grid gap-7 md:grid-cols-2 xl:grid-cols-3">
            <SummaryPanel
              title="Occupancy"
              href="/owner-dashboard/properties"
              rows={[
                ["Occupied", String(occupied)],
                ["Upcoming", String(upcoming)],
                ["Vacant", String(vacant)],
                ["Occupancy rate", percent(occupied, scopedProperties.length)],
              ]}
            />
            <SummaryPanel
              title="Rental outcomes"
              href="/owner-dashboard/rentals"
              rows={[
                ["Active", String(rentals.filter((item) => item.status === "Active").length)],
                ["Upcoming", String(rentals.filter((item) => item.status === "Upcoming").length)],
                ["Ending soon", String(rentals.filter((item) => item.status === "Ending Soon").length)],
                ["Ended", String(rentals.filter((item) => item.status === "Ended").length)],
              ]}
            />
            <SummaryPanel
              title="Rent collection"
              href="/owner-dashboard/payments"
              rows={[
                ["Received", formatTotals(byCurrency(paid))],
                ["Outstanding", formatTotals(byCurrency(outstanding))],
                ["Overdue", formatTotals(byCurrency(overdue))],
                ["Payments paid", `${paid.length} of ${tracked}`],
              ]}
            />
          </div>
        </div>
      </section>
    </OwnerDashboardShell>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof Home;
  label: string;
  value: number | string;
  note: string;
}) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-[0_12px_35px_rgba(0,0,0,0.045)]">
      <div className="flex items-center justify-between">
        <p className="text-carbon-500 text-xs">{label}</p>
        <Icon className="size-4" />
      </div>
      <p className="font-bricolage mt-4 text-3xl font-medium tabular-nums">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      <p className="text-carbon-500 mt-1 text-xs">{note}</p>
    </article>
  );
}

function SummaryPanel({
  title,
  rows,
  href,
}: {
  title: string;
  rows: string[][];
  href: string;
}) {
  return (
    <section className="rounded-[1.75rem] bg-white p-5 shadow-[0_16px_45px_rgba(0,0,0,0.055)]">
      <h2 className="font-bricolage text-lg font-medium">{title}</h2>
      <div className="mt-4 divide-y divide-black/8">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3 text-sm">
            <span className="text-carbon-500">{label}</span>
            <strong className="text-right">{value}</strong>
          </div>
        ))}
      </div>
      <Link
        href={href}
        className="mt-4 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
      >
        View details <ArrowUpRight className="size-3" />
      </Link>
    </section>
  );
}
