"use client";

import { useTranslations } from "next-intl";

export function QuotaBanner({
  used,
  limit,
  nextAllowedAt,
}: {
  used: number;
  limit: number;
  nextAllowedAt: string | null;
}) {
  const t = useTranslations("dashboard.profile");
  const remaining = Math.max(0, limit - used);
  const exhausted = remaining <= 0;

  return (
    <div
      role="status"
      className={
        exhausted
          ? "rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
          : "rounded-md border border-lime/40 bg-lime/5 p-3 text-sm"
      }
    >
      <p className="font-medium">
        {t("advanced.quotaTitle", {
          defaultValue: "Modifications avancées : {used}/{limit} sur 30 j",
          used,
          limit,
        })}
      </p>
      {exhausted && nextAllowedAt ? (
        <p className="mt-1 text-muted-foreground">
          {t("advanced.quotaExhausted", {
            defaultValue: "Quota atteint. Prochaine modification possible le {date}.",
            date: new Date(nextAllowedAt).toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "long",
            }),
          })}
        </p>
      ) : (
        <p className="mt-1 text-muted-foreground">
          {t("advanced.quotaRemaining", {
            defaultValue: "{count} modification(s) restante(s).",
            count: remaining,
          })}
        </p>
      )}
    </div>
  );
}
