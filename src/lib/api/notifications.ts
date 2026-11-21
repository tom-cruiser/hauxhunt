"use client";

import { api } from "@/lib/api/client";

/**
 * The signed-in user's notifications from `GET /v1/me/notifications`.
 *
 * One feed serves every role, because the API returns the current user's own
 * notifications. The renter, owner and partner stores map these records into
 * their own shapes and links. Nothing here is invented: no seed history, and
 * a local event is never shown as a notification unless the API recorded it.
 */
export type RemoteNotification = {
  id: string;
  kind: string;
  title: string;
  entity: string | null;
  entityId: string | null;
  read: boolean;
  createdAt: string;
};

type Page = { data: RemoteNotification[] };

const FEED_EVENT = "rentup-notifications-changed";
const HIDDEN_KEY = "rentup-hidden-notification-ids";

let items: RemoteNotification[] = [];
let inflight: Promise<void> | null = null;
let started = false;

function emit() {
  window.dispatchEvent(new Event(FEED_EVENT));
}

function signedIn() {
  try {
    return Boolean(window.sessionStorage.getItem("hauxhunt-authenticated-role"));
  } catch {
    return false;
  }
}

/** Notifications the user cleared on this device. The API has no delete. */
function hiddenIds(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(HIDDEN_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function loadNotifications() {
  if (typeof window === "undefined" || !signedIn()) return Promise.resolve();
  inflight ??= api<Page>("/me/notifications", { query: { pageSize: 100 } })
    .then(({ data }) => {
      const hidden = hiddenIds();
      items = data.filter((item) => !hidden.has(item.id));
      emit();
    })
    .catch(() => undefined)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Stable reference between changes, as `useSyncExternalStore` requires. */
export function remoteNotifications() {
  return items;
}

export function subscribeToRemoteNotifications(callback: () => void) {
  if (!started && typeof window !== "undefined") {
    started = true;
    void loadNotifications();
    window.addEventListener("rentup-session-changed", () => {
      items = [];
      emit();
      void loadNotifications();
    });
    // Catch new notifications when the user comes back to the tab.
    window.addEventListener("focus", () => void loadNotifications());
  }
  window.addEventListener(FEED_EVENT, callback);
  return () => window.removeEventListener(FEED_EVENT, callback);
}

export function markRemoteRead(id: string) {
  if (!items.some((item) => item.id === id && !item.read)) return;
  items = items.map((item) => (item.id === id ? { ...item, read: true } : item));
  emit();
  void api(`/me/notifications/${id}/read`, { method: "POST" }).catch(() =>
    loadNotifications(),
  );
}

export function markAllRemoteRead() {
  if (!items.some((item) => !item.read)) return;
  items = items.map((item) => ({ ...item, read: true }));
  emit();
  void api("/me/notifications/read-all", { method: "POST" }).catch(() =>
    loadNotifications(),
  );
}

export function hideRemote(ids: string[]) {
  const hidden = hiddenIds();
  for (const id of ids) hidden.add(id);
  try {
    window.sessionStorage.setItem(HIDDEN_KEY, JSON.stringify([...hidden]));
  } catch {
    // Storage unavailable: still hidden until the next reload.
  }
  items = items.filter((item) => !hidden.has(item.id));
  emit();
}

/** "application.info_requested" → "Info requested". */
export function statusOf(kind: string) {
  const suffix = kind.split(".").at(-1) ?? "";
  const words = suffix.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "";
}

export function timestampOf(item: RemoteNotification) {
  const time = new Date(item.createdAt).getTime();
  return Number.isNaN(time) ? Date.now() : time;
}

/** A short second line built from the record, never from sample text. */
export function bodyOf(item: RemoteNotification) {
  const status = statusOf(item.kind);
  const generic = /was updated$/i.test(item.title);
  return generic && status ? `New status: ${status}.` : "";
}

export function isUrgent(item: RemoteNotification) {
  return /overdue|failed|info_requested|rejected/.test(item.kind);
}
