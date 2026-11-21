// Owner notifications, read from the API (`/v1/me/notifications`).
// Same contract as lib/notifications.ts; see lib/api/notifications.ts.

import {
  bodyOf,
  isUrgent,
  loadNotifications,
  markAllRemoteRead,
  markRemoteRead,
  remoteNotifications,
  subscribeToRemoteNotifications,
  timestampOf,
  type RemoteNotification,
} from "@/lib/api/notifications";

export type OwnerNotificationCategory =
  | "application"
  | "rental-setup"
  | "rental"
  | "payment"
  | "maintenance"
  | "management"
  | "listing";

export type OwnerNotification = {
  id: string;
  category: OwnerNotificationCategory;
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  actionLabel?: string;
  actionHref?: string;
  urgentLabel?: string;
};

function toOwnerNotification(item: RemoteNotification): OwnerNotification {
  const link = (() => {
    switch (item.entity) {
      case "Application":
        return { category: "application" as const, actionLabel: "View Applications", actionHref: "/owner-dashboard/applications" };
      case "RentalSetup":
        return { category: "rental-setup" as const, actionLabel: "View Applications", actionHref: "/owner-dashboard/applications" };
      case "Payment":
      case "PayoutRequest":
        return { category: "payment" as const, actionLabel: "View Payments", actionHref: "/owner-dashboard/payments" };
      case "MaintenanceRequest":
        return { category: "maintenance" as const, actionLabel: "View Maintenance", actionHref: "/owner-dashboard/maintenance" };
      case "Viewing":
      case "Enquiry":
        return { category: "listing" as const, actionLabel: "View Listings", actionHref: "/owner-dashboard/listings" };
      case "Subscription":
      case "Verification":
        return { category: "management" as const, actionLabel: "View Account", actionHref: "/owner-dashboard/account" };
      default:
        return { category: "management" as const };
    }
  })();
  return {
    id: item.id,
    title: item.title,
    body: bodyOf(item),
    timestamp: timestampOf(item),
    read: item.read,
    urgentLabel: isUrgent(item) ? "Action required" : undefined,
    ...link,
  };
}

let source: RemoteNotification[] | null = null;
let cachedNotifications: OwnerNotification[] = [];
let cachedUnreadCount = 0;

export function getOwnerNotifications(): OwnerNotification[] {
  const items = remoteNotifications();
  if (items !== source) {
    source = items;
    cachedNotifications = items.map(toOwnerNotification);
    cachedUnreadCount = cachedNotifications.filter((n) => !n.read).length;
  }
  return cachedNotifications;
}

export function getOwnerUnreadNotificationCount(): number {
  getOwnerNotifications();
  return cachedUnreadCount;
}

export function isOwnerNotificationRead(id: string): boolean {
  return getOwnerNotifications().some((n) => n.id === id && n.read);
}

export function markOwnerNotificationRead(id: string) {
  markRemoteRead(id);
}

export function markAllOwnerNotificationsRead() {
  markAllRemoteRead();
}

/**
 * The API records these events as notifications itself, so a local copy
 * would duplicate them. Callers keep calling this; it now just refetches.
 */
export function pushOwnerNotification(
  _notification: Omit<OwnerNotification, "id" | "timestamp" | "read"> & { id?: string },
) {
  void _notification;
  void loadNotifications();
}

export function subscribeToOwnerNotifications(callback: () => void) {
  return subscribeToRemoteNotifications(callback);
}
