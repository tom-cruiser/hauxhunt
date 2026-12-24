"use client";

import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api/client";
import { Card, errorText } from "@/components/admin/review-ui";
import { cn } from "@/lib/utils";

type Status = "ok" | "warning" | "down" | "not_live";

type Report = {
  status: Status;
  checkedAt: string;
  checks: { group: string; name: string; status: Status; detail: string }[];
};

const REFRESH_MS = 30_000;

const BADGES: Record<Status, [string, string]> = {
  ok: ["OK", "bg-green-100 text-green-800"],
  warning: ["Warning", "bg-amber-100 text-amber-800"],
  down: ["Down", "bg-red-100 text-red-800"],
  not_live: ["Not live", "bg-black/5 text-carbon-600"],
};

const SUMMARY: Record<Status, string> = {
  ok: "All checks passing",
  warning: "Something needs attention",
  down: "Something is down",
  not_live: "",
};

function Badge({ status }: { status: Status }) {
  const [text, style] = BADGES[status];
  return (
    <span className={cn("rounded-full px-3 py-1 text-xs font-medium", style)}>
      {text}
    </span>
  );
}

export default function SystemHealthPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<Report>("/admin/health")
      .then((value) => {
        setReport(value);
        setError("");
      })
      // The last report stays on screen, clearly marked as old.
      .catch((reason: unknown) => setError(errorText(reason)));
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const groups = [...new Set(report?.checks.map((check) => check.group))];

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-bricolage text-carbon-900 text-2xl font-medium">
          System health
        </h1>
        <button type="button" onClick={load} className="text-sm underline">
          Check now
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-700">
          Could not reach the API: {error}.
          {report ? " The results below are out of date." : ""}
        </p>
      ) : null}
      {!report ? (
        error ? null : (
          <p role="status" className="text-carbon-500 mt-4 text-sm">
            Checking…
          </p>
        )
      ) : (
        <div className="mt-4 space-y-4">
          <p role="status" className="flex items-center gap-3 text-sm">
            <Badge status={report.status} />
            {SUMMARY[report.status]}
            <span className="text-carbon-400">
              Checked {new Date(report.checkedAt).toLocaleTimeString("en-GB")},
              refreshes every 30 seconds
            </span>
          </p>
          {groups.map((group) => (
            <Card key={group}>
              <h2 className="text-carbon-900 text-sm font-medium">{group}</h2>
              <ul className="mt-2 divide-y divide-black/5">
                {report.checks
                  .filter((check) => check.group === group)
                  .map((check) => (
                    <li
                      key={check.name}
                      className="flex items-center justify-between gap-4 py-2"
                    >
                      <div>
                        <p className="text-carbon-900 text-sm">{check.name}</p>
                        <p className="text-carbon-500 text-xs">
                          {check.detail}
                        </p>
                      </div>
                      <Badge status={check.status} />
                    </li>
                  ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
