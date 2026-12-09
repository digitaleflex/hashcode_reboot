"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  Calendar,
  Clock,
  MapPin,
  ExternalLink,
  Video,
  Users,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface Event {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  url: string | null;
  type: string;
  domain: string | null;
  level: string | null;
  status: string;
  recurrence: string | null;
  goingCount?: number;
  myRsvp?: string | null;
}

export function AgendaCard() {
  const t = useTranslations("dashboard.home.agendaCard");
  const [events, setEvents] = React.useState<Event[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [rsvpStates, setRsvpStates] = React.useState<Record<string, "going" | "maybe" | null>>({});
  const pathname = usePathname();

  const TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
    session: { label: t("type.session"), icon: <Users className="size-4" />, color: "text-lime" },
    workshop: { label: t("type.workshop"), icon: <Video className="size-6" />, color: "text-blue-400" },
    meetup: { label: t("type.meetup"), icon: <Users className="size-4" />, color: "text-amber-400" },
    webinar: { label: t("type.webinar"), icon: <Video className="size-6" />, color: "text-purple-400" },
    other: { label: t("type.other"), icon: <Calendar className="size-6" />, color: "text-muted-foreground" },
  };

  const DOMAIN_LABELS: Record<string, string> = {
    web: t("domain.web"),
    cybersecurity: t("domain.cybersecurity"),
    ai: t("domain.ai"),
  };

  const LEVEL_LABELS: Record<string, string> = {
    beginner: t("level.beginner"),
    practicing: t("level.practicing"),
    autonomous: t("level.autonomous"),
    advanced: t("level.advanced"),
  };

  const RECURRENCE_LABELS: Record<string, string> = {
    weekly: t("recurrence.weekly"),
    biweekly: t("recurrence.biweekly"),
    monthly: t("recurrence.monthly"),
  };

  function formatEventDate(startsAt: string, endsAt: string | null): string {
    const start = new Date(startsAt);
    const now = new Date();
    const diffMs = start.getTime() - now.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    const dateStr = start.toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    const timeStr = start.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (diffDays === 0) return t("date.today", { timeStr });
    if (diffDays === 1) return t("date.tomorrow", { timeStr });
    if (diffDays < 7) return t("date.thisWeek", { dateStr, timeStr });
    return dateStr;
  }

  function formatEventDuration(startsAt: string, endsAt: string | null): string | null {
    if (!endsAt) return null;
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const diffMin = Math.round((end.getTime() - start.getTime()) / 60000);
    if (diffMin < 60) return `${diffMin}min`;
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    return m > 0 ? `${h}h${m}` : `${h}h`;
  }

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/events?limit=5&memberId=me", { cache: "no-store" });
        if (!res.ok) throw new Error("Erreur chargement");
        const data = await res.json();
        if (!cancelled) {
          setEvents(data.events ?? []);
          // Initialize RSVP states
          const states: Record<string, "going" | "maybe" | null> = {};
          for (const e of data.events ?? []) {
            states[e.id] = e.myRsvp ?? null;
          }
          setRsvpStates(states);
        }
      } catch {
        if (!cancelled) setError(t("error.loading"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleRsvp = async (eventId: string, status: "going" | "maybe") => {
    const current = rsvpStates[eventId];
    // Toggle: if same status, cancel
    const newStatus = current === status ? "cancelled" : status;

    setRsvpStates((prev) => ({ ...prev, [eventId]: newStatus === "cancelled" ? null : status }));

    try {
      if (newStatus === "cancelled") {
        await fetch(`/api/events/${eventId}/rsvp`, { method: "DELETE" });
      } else {
        await fetch(`/api/events/${eventId}/rsvp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
      }
    } catch {
      // Revert on error
      setRsvpStates((prev) => ({ ...prev, [eventId]: current }));
    }
  };

  return (
    <section className="surface p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="ds-overlabel">
          {t("title")}
        </h2>
        <Calendar className="size-6 text-muted-foreground/40" />
      </div>

      {loading && (
        <div className="flex items-center justify-center py-8" aria-live="polite" aria-label={t("loadingAria")}>
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {error && (
        <p className="text-sm text-muted-foreground text-center py-6">{error}</p>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="text-center py-8">
          <Calendar className="size-8 text-muted-foreground/20 mx-auto mb-3" aria-hidden />
          <p className="text-sm text-muted-foreground">
            {t("empty.title")}
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            {t("empty.description")}
          </p>
          <a
            href="/dashboard/agenda"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-md border border-border px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-lime/60 hover:text-lime"
          >
            {t("empty.cta")}
          </a>
        </div>
      )}

      {!loading && !error && events.length > 0 && (
        <div className="space-y-3">
          {events.map((event) => {
            const config = TYPE_CONFIG[event.type] ?? TYPE_CONFIG.other;
            const duration = formatEventDuration(event.startsAt, event.endsAt);
            const goingCount = event.goingCount ?? 0;
            const myRsvp = rsvpStates[event.id] ?? null;

            return (
              <div
                key={event.id}
                className={cn(
                  "rounded-xl border border-[var(--line-soft)] bg-background/50 p-4",
                  "hover:border-lime/30 transition-colors",
                )}
              >
                <div className="flex items-start gap-3">
                  {/* Icône type */}
                  <span className={cn("shrink-0 mt-0.5", config.color)}>
                    {config.icon}
                  </span>

                  <div className="flex-1 min-w-0">
                    {/* Titre + badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-medium truncate">{event.title}</h3>
                      <span className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                        config.color,
                        "border-current/20 bg-current/5",
                      )}>
                        {config.label}
                      </span>
                      {event.domain && (
                        <span className="inline-flex items-center rounded-full border border-border/60 bg-secondary/50 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          {DOMAIN_LABELS[event.domain] ?? event.domain}
                        </span>
                      )}
                      {event.level && (
                        <span className="inline-flex items-center rounded-full border border-border/60 bg-secondary/50 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                          {LEVEL_LABELS[event.level] ?? event.level}
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    {event.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {event.description}
                      </p>
                    )}

                    {/* Métadonnées */}
                    <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatEventDate(event.startsAt, event.endsAt)}
                        {duration && <span className="text-muted-foreground/60">· {duration}</span>}
                      </span>
                      {event.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {event.location}
                        </span>
                      )}
                      {event.recurrence && (
                        <span className="text-muted-foreground/60">
                          {RECURRENCE_LABELS[event.recurrence] ?? event.recurrence}
                        </span>
                      )}
                      {goingCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-lime">
                          <Users className="size-3" />
                          {goingCount}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Lien externe */}
                  {event.url && (
                    <a
                      href={event.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 p-1.5 rounded-md text-muted-foreground hover:text-lime hover:bg-lime/10 transition-colors"
                      title={t("openLinkTitle")}
                      aria-label={t("openLinkTitle")}
                    >
                      <ExternalLink className="size-6" />
                    </a>
                  )}
                </div>

                {/* Badge "live" */}
                {event.status === "live" && (
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-400">
                      <span className="inline-block size-1.5 rounded-full bg-red-400 animate-pulse" />
                      {t("status.live")}
                    </span>
                  </div>
                )}

                {/* Bouton RSVP */}
                {event.status === "scheduled" && (
                  <div className="mt-2">
                    {myRsvp === "going" ? (
                      <button
                        onClick={() => handleRsvp(event.id, "going")}
                        className="inline-flex items-center gap-1.5 rounded-md bg-lime/10 border border-lime/30 px-3 py-1.5 text-xs font-medium text-lime transition-colors hover:bg-lime/20 cursor-pointer"
                      >
                        <CheckCircle2 className="size-3" />
                        {t("rsvp.going.cancel")}
                      </button>
                    ) : myRsvp === "maybe" ? (
                      <button
                        onClick={() => handleRsvp(event.id, "maybe")}
                        className="inline-flex items-center gap-1.5 rounded-md bg-amber/10 border border-amber/30 px-3 py-1.5 text-xs font-medium text-amber transition-colors hover:bg-amber/20 cursor-pointer"
                      >
                        <CheckCircle2 className="size-3" />
                        {t("rsvp.maybe.cancel")}
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleRsvp(event.id, "going")}
                          className="inline-flex items-center gap-1.5 rounded-md bg-lime px-3 py-1.5 text-xs font-medium text-background transition-colors hover:bg-lime/90 cursor-pointer"
                        >
                          <Users className="size-3" />
                          {t("rsvp.going.join")}
                        </button>
                        <button
                          onClick={() => handleRsvp(event.id, "maybe")}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-lime/30 hover:text-lime cursor-pointer"
                        >
                          {t("rsvp.maybe.join")}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
