"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { api } from "@/lib/api/client";
import { PAGE_SIZE, type Paginated } from "@/lib/api/admin";
import { cn } from "@/lib/utils";

export const label = (value: string) => {
  const words = value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const formatDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", { dateStyle: "medium" })
    : "—";

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Please try again.";

/** One page of an admin queue. `reload` refetches it after a decision. */
export function useQueue<T>(
  path: string,
  status?: string,
  extra: Record<string, string | undefined> = {},
) {
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    value?: Paginated<T>;
    error?: string;
  }>({ key: "" });
  const extraKey = JSON.stringify(extra);
  const key = `${path}|${status ?? ""}|${extraKey}|${page}|${version}`;

  useEffect(() => {
    let cancelled = false;
    api<Paginated<T>>(path, {
      query: {
        status,
        page,
        pageSize: PAGE_SIZE,
        ...(JSON.parse(extraKey) as Record<string, string>),
      },
    })
      .then((value) => {
        if (cancelled) return;
        // Deciding the last item on the last page leaves that page empty.
        if (value.data.length === 0 && page > 1) setPage(page - 1);
        else setResult({ key, value });
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, error: errorText(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [key, path, status, extraKey, page]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const current = result.key === key;
  return {
    items: result.value?.data ?? [],
    meta: result.value?.meta,
    error: current ? result.error : undefined,
    loading: !current,
    page,
    setPage,
    reload,
  };
}

export function Queue({
  title,
  queue,
  filter,
  empty,
  children,
}: {
  title: string;
  queue: Omit<ReturnType<typeof useQueue<unknown>>, "items">;
  filter?: ReactNode;
  empty: string;
  children: ReactNode[];
}) {
  const { meta, error, loading, page, setPage, reload } = queue;
  return (
    <section>
      <h1 className="font-bricolage text-carbon-900 text-2xl font-medium">
        {title}
        {meta && !loading ? (
          <span className="text-carbon-400 ml-2 text-lg">{meta.total}</span>
        ) : null}
      </h1>
      {filter}
      <div className="mt-4 space-y-4">
        {error ? (
          <Card>
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
            <button
              type="button"
              onClick={reload}
              className="mt-2 text-sm underline"
            >
              Try again
            </button>
          </Card>
        ) : loading && children.length === 0 ? (
          <p role="status" className="text-carbon-500 text-sm">
            Loading…
          </p>
        ) : children.length === 0 ? (
          <Card>
            <p className="text-carbon-500 text-sm">{empty}</p>
          </Card>
        ) : (
          children
        )}
      </div>
      {meta && meta.totalPages > 1 ? (
        <div className="mt-4 flex items-center gap-4 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="underline disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-carbon-500">
            Page {page} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages}
            onClick={() => setPage(page + 1)}
            className="underline disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function StatusFilter<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label="Status" className="mt-3 flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs",
            option === value
              ? "border-black bg-black text-white"
              : "text-carbon-600 border-black/10 bg-white",
          )}
        >
          {label(option)}
        </button>
      ))}
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <article className="rounded-[1.5rem] border border-black/10 bg-white p-5 shadow-[0_12px_35px_rgba(0,0,0,0.045)]">
      {children}
    </article>
  );
}

export function Fields({ entries }: { entries: [string, ReactNode][] }) {
  return (
    <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {entries.map(([name, value]) => (
        <div key={name}>
          <dt className="text-carbon-400 text-xs">{name}</dt>
          <dd className="text-carbon-900 break-words">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Opens a short-lived signed link to a private file. */
export function DocumentButton({
  name,
  getUrl,
}: {
  name: string;
  getUrl: () => Promise<string>;
}) {
  const [error, setError] = useState("");
  const [blockedUrl, setBlockedUrl] = useState("");

  async function open() {
    setError("");
    setBlockedUrl("");
    // Opened before the await so the browser still counts it as a user click.
    const tab = window.open("", "_blank");
    try {
      const url = await getUrl();
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else setBlockedUrl(url);
    } catch (reason) {
      tab?.close();
      setError(errorText(reason));
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={open} className="text-sm underline">
        {name}
      </button>
      {blockedUrl ? (
        <a
          href={blockedUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium underline"
        >
          Open file
        </a>
      ) : null}
      {error ? (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      ) : null}
    </span>
  );
}

export type Action = {
  name: string;
  /** Actions that turn something down must say why. */
  needsNote?: boolean;
  noteLabel?: string;
  maxLength?: number;
  run: (note: string) => Promise<unknown>;
};

/** Every decision takes a second click, so nothing happens by a stray click. */
export function Decision({
  actions,
  onDone,
}: {
  actions: Action[];
  onDone: () => void;
}) {
  const [chosen, setChosen] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (!chosen) return;
    setBusy(true);
    setError("");
    try {
      await chosen.run(chosen.needsNote ? note.trim() : "");
      setChosen(null);
      setNote("");
      onDone();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-black/10 pt-4">
      {chosen ? (
        <div className="space-y-3">
          {chosen.needsNote ? (
            <label className="block text-sm">
              {chosen.noteLabel ?? "Reason, shown to the user"}
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={chosen.maxLength ?? 1000}
                rows={3}
                autoFocus
                className="mt-1 w-full rounded-xl border border-black/15 p-3 text-sm"
              />
            </label>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirm}
              disabled={busy || (chosen.needsNote && note.trim().length < 3)}
              className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              {busy ? "Saving…" : `Confirm: ${chosen.name}`}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setChosen(null)}
              className="px-3 text-sm underline"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action.name}
              type="button"
              onClick={() => {
                setError("");
                setChosen(action);
              }}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium",
                action.needsNote
                  ? "text-carbon-900 border border-black/15"
                  : "bg-black text-white",
              )}
            >
              {action.name}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
