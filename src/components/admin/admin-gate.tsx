"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { fetchMe, logout, type Me } from "@/lib/api/session";
import { cn } from "@/lib/utils";

const NAV = [
  [
    "Review",
    [
      ["/admin", "Overview"],
      ["/admin/listings", "Listings"],
      ["/admin/revisions", "Revisions"],
      ["/admin/verifications", "Verifications"],
      ["/admin/authorizations", "Authorizations"],
      ["/admin/reports", "Reports"],
    ],
  ],
  [
    "Manage",
    [
      ["/admin/users", "Users"],
      ["/admin/records/payments", "Payments"],
      ["/admin/records/payouts", "Payouts"],
      ["/admin/records/subscriptions", "Subscriptions"],
      ["/admin/records/rentals", "Rentals"],
      ["/admin/records/applications", "Applications"],
      ["/admin/records/maintenance", "Maintenance"],
      ["/admin/records/audit", "Audit log"],
      ["/admin/system", "System health"],
    ],
  ],
] as const;

/**
 * Renders the admin area only for a signed-in admin. `SessionSync` redirects
 * everyone else, and the API refuses them the data either way. Admins have no
 * dashboard stores, so `StoreGate` does not apply here.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((value) => !cancelled && setMe(value))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (me?.role !== "admin") {
    return (
      <div
        role="status"
        className="text-carbon-500 flex min-h-svh items-center justify-center text-sm"
      >
        {failed ? "Could not check your session. Reload the page." : "Loading…"}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bricolage text-carbon-900 text-xl font-medium">
            RentUp Admin
          </p>
          <p className="text-carbon-500 text-sm">{me.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            void logout();
            router.push("/login");
          }}
          className="text-carbon-600 rounded-full border border-black/10 bg-white px-4 py-2 text-sm"
        >
          Sign out
        </button>
      </header>
      <nav aria-label="Admin" className="mt-5 space-y-2">
        {NAV.map(([group, links]) => (
          <div key={group} className="flex flex-wrap items-center gap-2">
            <span className="text-carbon-400 w-16 text-xs">{group}</span>
            {links.map(([href, label]) => {
              const active =
                href === "/admin"
                  ? pathname === href
                  : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm font-medium",
                    active
                      ? "bg-black text-white"
                      : "text-carbon-600 border border-black/10 bg-white",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <main className="mt-6 pb-16">{children}</main>
    </div>
  );
}
