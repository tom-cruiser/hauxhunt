"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { userAction, type AdminUserRecord } from "@/lib/api/admin";
import { api } from "@/lib/api/client";
import { fetchMe } from "@/lib/api/session";
import {
  Card,
  Decision,
  errorText,
  Fields,
  formatDate,
  label,
  type Action,
} from "@/components/admin/review-ui";

function Section({ title, items }: { title: string; items: ReactNode[] }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <h2 className="text-carbon-900 text-sm font-medium">{title}</h2>
      <ul className="text-carbon-600 mt-2 space-y-1 text-sm">{items}</ul>
    </Card>
  );
}

export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<AdminUserRecord | null>(null);
  const [myId, setMyId] = useState("");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api<AdminUserRecord>(`/admin/users/${id}`), fetchMe()])
      .then(([record, me]) => {
        if (cancelled) return;
        setUser(record);
        setMyId(me.id);
        setError("");
      })
      .catch((reason: unknown) => !cancelled && setError(errorText(reason)));
    return () => {
      cancelled = true;
    };
  }, [id, version]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-red-700">
        {error}
      </p>
    );
  }
  if (!user) return <p className="text-carbon-500 text-sm">Loading…</p>;

  const actions: Action[] = [
    user.status === "active"
      ? {
          name: "Suspend account",
          needsNote: true,
          run: (reason) => userAction(id, "suspend", { reason }),
        }
      : { name: "Reactivate", run: () => userAction(id, "reactivate") },
    user.plan === "paid"
      ? {
          name: "Remove Paid plan",
          run: () => userAction(id, "plan", { plan: "free" }),
        }
      : {
          name: "Give Paid plan",
          run: () => userAction(id, "plan", { plan: "paid" }),
        },
    ...(user.verificationStatus === "verified"
      ? [
          {
            name: "Withdraw verification",
            needsNote: true,
            run: (reason: string) =>
              userAction(id, "revoke-verification", { reason }),
          },
        ]
      : []),
    {
      name: "Send notice",
      needsNote: true,
      noteLabel: "Message to the user",
      maxLength: 300,
      run: (message) => userAction(id, "notify", { message }),
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <h1 className="font-bricolage text-carbon-900 text-2xl font-medium">
          {user.fullName}
        </h1>
        <Fields
          entries={[
            ["Email", user.email],
            ["Phone", user.phone],
            ["Role", label(user.role)],
            ["Status", label(user.status)],
            ["Plan", label(user.plan)],
            ["Verification", label(user.verificationStatus)],
            ["Country", user.country],
            ["Agency", user.agencyName],
            ["Joined", formatDate(user.createdAt)],
            ["Last login", formatDate(user.lastLoginAt)],
          ]}
        />
        {user.id === myId ? (
          <p className="text-carbon-500 mt-4 text-sm">This is your account.</p>
        ) : (
          <Decision
            key={version}
            actions={actions}
            onDone={() => setVersion((value) => value + 1)}
          />
        )}
      </Card>
      <Section
        title="Listings"
        items={user.listings.map((listing) => (
          <li key={listing.id}>
            {listing.title} · {label(listing.status)}
            {listing.blockedAt ? " · Taken down" : ""}
          </li>
        ))}
      />
      <Section
        title={user.team ? `Team: ${user.team.name}` : "Team"}
        items={(user.team?.memberships ?? []).map((member) => (
          <li key={member.professional.id}>
            {member.professional.fullName} · {label(member.role)} ·{" "}
            {label(member.status)}
          </li>
        ))}
      />
      <Section
        title="Works in teams"
        items={user.memberships.map((member) => (
          <li key={member.team.owner.id}>
            {member.team.name} ({member.team.owner.fullName}) ·{" "}
            {label(member.role)} · {label(member.status)}
          </li>
        ))}
      />
      <Section
        title="Rentals"
        items={user.rentals.map((rental) => (
          <li key={rental.id}>
            {rental.property.title} · {rental.renter.fullName} ·{" "}
            {rental.currency} {rental.monthlyRent.toLocaleString("en-US")} ·{" "}
            {label(rental.status)}
          </li>
        ))}
      />
      <Section
        title="Subscription"
        items={
          user.subscription
            ? [
                <li key="subscription">
                  {label(user.subscription.status)} · until{" "}
                  {formatDate(user.subscription.currentPeriodEnd)}
                </li>,
              ]
            : []
        }
      />
      <Section
        title="Reports on their listings"
        items={user.reports.map((report) => (
          <li key={report.id}>
            {label(report.reason)} · {label(report.status)} ·{" "}
            {formatDate(report.createdAt)}
          </li>
        ))}
      />
      <Section
        title="Admin history"
        items={user.history.map((entry) => (
          <li key={entry.id}>
            {label(entry.action.replace(".", " "))} · {formatDate(entry.at)}
          </li>
        ))}
      />
    </div>
  );
}
