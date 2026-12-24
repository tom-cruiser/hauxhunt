"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { createAdmin, type AdminUser } from "@/lib/api/admin";
import {
  Card,
  errorText,
  label,
  Queue,
  StatusFilter,
  useQueue,
} from "@/components/admin/review-ui";

const ROLES = [
  "all",
  "owner",
  "property_manager",
  "agent",
  "renter",
  "admin",
] as const;
const STATES = ["any_status", "active", "suspended"] as const;
const INPUT = "rounded-xl border border-black/15 bg-white px-3 py-2 text-sm";

function NewAdmin({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      await createAdmin({
        fullName: String(data.get("fullName")),
        email: String(data.get("email")),
        phone: String(data.get("phone")),
      });
      form.reset();
      setMessage(
        "Admin created. They were emailed a link to set their password.",
      );
      onDone();
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="text-sm underline"
      >
        Add an admin
      </button>
      {open ? (
        <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
          <input
            name="fullName"
            required
            minLength={2}
            placeholder="Full name"
            aria-label="Full name"
            className={INPUT}
          />
          <input
            name="email"
            type="email"
            required
            placeholder="Email"
            aria-label="Email"
            className={INPUT}
          />
          <input
            name="phone"
            type="tel"
            required
            placeholder="+250…"
            aria-label="Phone"
            className={INPUT}
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {busy ? "Creating…" : "Create admin"}
          </button>
        </form>
      ) : null}
      {message ? (
        <p role="status" className="mt-2 text-sm">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("all");
  const [state, setState] = useState<(typeof STATES)[number]>("any_status");
  const queue = useQueue<AdminUser>(
    "/admin/users",
    state === "any_status" ? undefined : state,
    { q: q || undefined, role: role === "all" ? undefined : role },
  );

  return (
    <Queue
      title="Users"
      queue={queue}
      empty="No users match."
      filter={
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setQ(search.trim());
              queue.setPage(1);
            }}
            className="mt-3 flex gap-2"
          >
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              maxLength={100}
              placeholder="Name, email or phone"
              aria-label="Search users"
              className={`${INPUT} flex-1`}
            />
            <button
              type="submit"
              className="rounded-full bg-black px-4 py-2 text-sm text-white"
            >
              Search
            </button>
          </form>
          <StatusFilter
            options={ROLES}
            value={role}
            onChange={(value) => {
              setRole(value);
              queue.setPage(1);
            }}
          />
          <StatusFilter
            options={STATES}
            value={state}
            onChange={(value) => {
              setState(value);
              queue.setPage(1);
            }}
          />
          <NewAdmin onDone={queue.reload} />
        </>
      }
    >
      {(queue.loading ? [] : queue.items).map((user) => (
        <Card key={user.id}>
          <Link
            href={`/admin/users/${user.id}`}
            className="text-carbon-900 text-lg font-medium underline"
          >
            {user.fullName}
          </Link>
          <p className="text-carbon-500 text-sm">
            {user.email} · {label(user.role)} · {label(user.plan)} plan
            {user.status === "suspended" ? (
              <span className="text-red-700"> · Suspended</span>
            ) : null}
          </p>
        </Card>
      ))}
    </Queue>
  );
}
