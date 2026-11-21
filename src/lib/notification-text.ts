"use client";

import { useMemo } from "react";
import { useTranslation } from "@/components/language/use-translation";
import type { Notification } from "@/lib/notifications";

// The API stores notification text in English. The renter screens are
// translated, so the title, status line and action are rebuilt here from the
// notification's `kind`, falling back to the API's own text when a kind has
// no translation yet.

const TITLE_KEYS: Record<string, string> = {
  "rental_setup.sent": "rentalSetupSent",
  "payment.collection": "paymentCollection",
  "payment.due": "paymentDue",
  "payment.failed": "paymentFailed",
  "payment.overdue": "paymentOverdue",
  "plan.upgraded": "planUpgraded",
  "plan.ended": "planEnded",
  "maintenance.updated": "maintenanceUpdated",
};

/** "under_review" → "underReview", to match the application status keys. */
function camel(value: string) {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

export function useTranslatedNotifications(notifications: Notification[]) {
  const { t } = useTranslation();

  return useMemo(() => {
    // `t` returns the key itself when no language has it; use the fallback then.
    const translate = (key: string, fallback: string, vars?: Record<string, string>) => {
      const value = t(key, vars);
      return value === key ? fallback : value;
    };

    return notifications.map((n) => {
      const kind = n.kind ?? "";
      const [group, status = ""] = kind.split(".");
      let titleKey = TITLE_KEYS[kind];
      let statusLabel: string | undefined;
      if (group === "application" && status) {
        titleKey = "applicationUpdated";
        statusLabel = translate(
          `renterDashboard.applicationsList.statusLabels.${camel(status)}`,
          "",
        );
      } else if (group === "viewing" && status && status !== "requested") {
        titleKey = "viewingUpdated";
        statusLabel = translate(
          `renterDashboard.overview.activity.visitStatus.${status}`,
          "",
        );
      }
      return {
        ...n,
        title: titleKey ? translate(`notifications.titles.${titleKey}`, n.title) : n.title,
        body:
          statusLabel && n.body
            ? translate("notifications.newStatus", n.body, { status: statusLabel })
            : n.body,
        actionLabel: n.actionKey
          ? translate(`notifications.actions.${n.actionKey}`, n.actionLabel ?? "")
          : n.actionLabel,
        urgentLabel: n.urgentLabel
          ? translate("notifications.actionRequired", n.urgentLabel)
          : undefined,
      };
    });
  }, [notifications, t]);
}
