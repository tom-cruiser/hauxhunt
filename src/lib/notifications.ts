// Renter notifications, read from the API (`/v1/me/notifications`).
// See lib/api/notifications.ts for the shared feed.

import {
  bodyOf,
  hideRemote,
  isUrgent,
  loadNotifications,
  markAllRemoteRead,
  markRemoteRead,
  remoteNotifications,
  subscribeToRemoteNotifications,
  timestampOf,
  type RemoteNotification,
} from "@/lib/api/notifications";

export type NotificationCategory =
  | "search"
  | "viewing"
  | "application"
  | "rental-setup"
  | "rental"
  | "payment"
  | "maintenance"
  | "flatmate"
  | "message"
  | "security";

export type Notification = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  timestamp: number; // ms since epoch
  read: boolean;
  actionLabel?: string;
  actionHref?: string;
  /** Shown as a small badge above the title -- e.g. "Action required" */
  urgentLabel?: string;
  /** API kind, e.g. "application.approved"; drives translation. */
  kind?: string;
  /** Key under `notifications.actions` for the action label. */
  actionKey?: string;
};

function toNotification(item: RemoteNotification): Notification {
  const id = item.entityId ?? "";
  const link = (() => {
    switch (item.entity) {
      case "Application":
        return { category: "application" as const, actionKey: "viewApplication", actionLabel: "View Application", actionHref: `/renter-dashboard/applications/${id}` };
      case "RentalSetup":
        return { category: "rental-setup" as const, actionKey: "viewApplications", actionLabel: "View Applications", actionHref: "/renter-dashboard/applications" };
      case "Viewing":
        return { category: "viewing" as const, actionKey: "viewViewings", actionLabel: "View Viewings", actionHref: "/renter-dashboard/visits" };
      case "Payment":
        return { category: "payment" as const, actionKey: "viewPayments", actionLabel: "View Payments", actionHref: "/renter-dashboard/payments" };
      case "MaintenanceRequest":
        return { category: "maintenance" as const, actionKey: "viewRequest", actionLabel: "View Request", actionHref: `/renter-dashboard/maintenance/${id}` };
      case "Subscription":
        return { category: "payment" as const, actionKey: "viewPlan", actionLabel: "View Plan", actionHref: "/renter-dashboard/account?section=plan" };
      default:
        return { category: "message" as const };
    }
  })();
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    body: bodyOf(item),
    timestamp: timestampOf(item),
    read: item.read,
    urgentLabel: isUrgent(item) ? "Action required" : undefined,
    ...link,
  };
}

let source: RemoteNotification[] | null = null;
let cachedNotifications: Notification[] = [];
let cachedUnreadCount = 0;

export const EMPTY_NOTIFICATIONS: Notification[] = [];
export const EMPTY_UNREAD_COUNT = 0;

/** Stable reference until the feed changes, as `useSyncExternalStore` needs. */
export function getNotifications(): Notification[] {
  const items = remoteNotifications();
  if (items !== source) {
    source = items;
    cachedNotifications = items.map(toNotification);
    cachedUnreadCount = cachedNotifications.filter((n) => !n.read).length;
  }
  return cachedNotifications;
}

export function getUnreadNotificationCount(): number {
  getNotifications();
  return cachedUnreadCount;
}

export function isNotificationRead(id: string): boolean {
  return getNotifications().some((n) => n.id === id && n.read);
}

export function markNotificationRead(id: string) {
  markRemoteRead(id);
}

export function markAllNotificationsRead() {
  markAllRemoteRead();
}

export function clearNotification(id: string) {
  hideRemote([id]);
}

export function clearAllNotifications() {
  hideRemote(getNotifications().map((n) => n.id));
}

/**
 * The API records notifications for these events itself, so a local copy
 * would be a duplicate. Callers keep calling this; it now just refetches.
 */
export function pushNotification(
  _notification: Omit<Notification, "id" | "timestamp" | "read">,
) {
  void _notification;
  void loadNotifications();
}

export function subscribeToNotifications(callback: () => void) {
  return subscribeToRemoteNotifications(callback);
}
