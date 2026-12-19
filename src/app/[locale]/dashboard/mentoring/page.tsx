"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MonoLabel } from "@/components/reboot/shared";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Loader2,
  UserX,
} from "lucide-react";
import {
  MENTORING_AVAILABILITY_LABELS,
  MENTORING_DOMAIN_LABELS,
  MENTORING_FORMAT_LABELS,
  MENTORING_FREQUENCY_LABELS,
  type MentoringAvailability,
  type MentoringDomain,
  type MentoringFormat,
  type MentoringFrequency,
} from "@/lib/mentoring-options";

interface Session {
  id: string;
  scheduledAt: string;
  completedAt: string | null;
  notes: string | null;
  rating: number | null;
}

interface MentoringData {
  mentorship: {
    id: string;
    status: string;
    frequency: string;
    startedAt: string;
    mentor: {
      id: string;
      firstName: string;
      lastName: string | null;
      primaryDomain: string;
      profileArchetype: string | null;
    };
    sessions: Session[];
  } | null;
  request: {
    id: string;
    status: string;
    domains: MentoringDomain[];
    goals: string | null;
    availability: MentoringAvailability | null;
    frequency: MentoringFrequency | null;
    format: MentoringFormat | null;
    createdAt: string;
  } | null;
  history: {
    id: string;
    frequency: string;
    startedAt: string;
    endedAt: string | null;
    mentor: { firstName: string; lastName: string | null };
  }[];
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function DashboardMentoring() {
  const [data, setData] = useState<MentoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/account/mentoring", { cache: "no-store" });
      if (!res.ok) throw new Error("Chargement impossible.");
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancelRequest() {
    setCancelling(true);
    try {
      await fetch("/api/account/mentoring", { method: "DELETE" });
      await load();
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-8">
        <MonoLabel className="text-lime">Chargement…</MonoLabel>
        <Loader2 className="mt-3 size-6 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background p-8 text-center">
        <MonoLabel className="text-destructive">Erreur</MonoLabel>
        <p className="mt-2 text-sm text-muted-foreground">{error ?? "Données indisponibles."}</p>
      </div>
    );
  }

  const { mentorship, request, history } = data;
  const pending = request?.status === "PENDING";

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-12 sm:px-8">
      <MonoLabel className="mb-2 text-lime">VOTRE MENTORAT</MonoLabel>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Suivi de mentorat
      </h1>

      {/* Mentor actif */}
      <div className="mb-10 mt-8 rounded-lg border border-border/60 bg-card/40 p-6">
        {mentorship ? (
          <>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-6 text-lime" aria-hidden />
              <span className="font-medium text-foreground">
                Mentorat {mentorship.status === "PAUSED" ? "en pause" : "actif"}
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Accompagné·e par{" "}
              <span className="text-foreground">
                {mentorship.mentor.firstName}
                {mentorship.mentor.lastName ? ` ${mentorship.mentor.lastName}` : ""}
              </span>{" "}
              depuis le {fmtDate(mentorship.startedAt)} ·{" "}
              {MENTORING_FREQUENCY_LABELS[
                mentorship.frequency as MentoringFrequency
              ] ?? mentorship.frequency}
            </p>

            <div className="mt-5">
              <p className="text-xs font-mono uppercase tracking-wide text-muted-foreground">
                Séances
              </p>
              {mentorship.sessions.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Aucune séance planifiée pour le moment.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {mentorship.sessions.map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
                        {fmtDate(s.scheduledAt)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {s.completedAt
                          ? `Terminée${s.rating ? ` · ${s.rating}/5` : ""}`
                          : "À venir"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : pending ? (
          <>
            <div className="flex items-center gap-3">
              <Loader2 className="size-6 animate-spin text-lime" aria-hidden />
              <span className="font-medium text-foreground">Recherche de mentor en cours</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Demande envoyée le {fmtDate(request.createdAt)}. L&apos;équipe examine
              ton profil et te proposera un mentor.
            </p>

            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Domaines</dt>
                <dd>{request.domains.map((d) => MENTORING_DOMAIN_LABELS[d]).join(", ") || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Disponibilité</dt>
                <dd>
                  {request.availability
                    ? MENTORING_AVAILABILITY_LABELS[request.availability]
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Fréquence</dt>
                <dd>
                  {request.frequency
                    ? MENTORING_FREQUENCY_LABELS[request.frequency]
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Format</dt>
                <dd>
                  {request.format ? MENTORING_FORMAT_LABELS[request.format] : "—"}
                </dd>
              </div>
            </dl>

            {request.goals && (
              <p className="mt-3 text-sm text-muted-foreground">
                <span className="text-xs uppercase tracking-wide">Objectif : </span>
                {request.goals}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/dashboard/mentoring/setup"
                className="inline-flex min-h-[44px] items-center rounded-md border border-border px-4 text-sm hover:border-lime/60 hover:text-lime"
              >
                Modifier ma demande
              </Link>
              <button
                type="button"
                onClick={() => void cancelRequest()}
                disabled={cancelling}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border px-4 text-sm text-muted-foreground hover:text-destructive disabled:opacity-50"
              >
                {cancelling && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Annuler
              </button>
            </div>
          </>
        ) : request?.status === "MATCHED" ? (
          <>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-6 text-lime" aria-hidden />
              <span className="font-medium text-foreground">Mentor assigné</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Ton mentorat a été mis en place. Recharge la page pour voir le suivi.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <UserX className="size-6 text-destructive" aria-hidden />
              <span className="text-muted-foreground">Aucun mentor attribué pour le moment</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Configure tes préférences pour lancer une recherche.
            </p>
          </>
        )}
      </div>

      {!mentorship && !pending && (
        <Link
          href="/dashboard/mentoring/setup"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-lime px-6 font-medium text-background transition-colors hover:bg-lime/90"
        >
          Trouver un mentor
        </Link>
      )}

      {/* Historique */}
      <details className="group mt-10">
        <summary className="flex cursor-pointer items-center justify-between text-sm text-muted-foreground transition-colors hover:text-foreground">
          Historique
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-3 space-y-2 text-sm text-muted-foreground">
          {history.length === 0 ? (
            <p>Aucun mentorat terminé pour le moment.</p>
          ) : (
            history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/50 px-3 py-2"
              >
                <span>
                  {h.mentor.firstName}
                  {h.mentor.lastName ? ` ${h.mentor.lastName}` : ""}
                </span>
                <span className="text-xs">
                  {fmtDate(h.startedAt)} → {h.endedAt ? fmtDate(h.endedAt) : "—"}
                </span>
              </div>
            ))
          )}
        </div>
      </details>

      {request?.status === "CANCELLED" && !mentorship && (
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
          <AlertCircle className="size-4" aria-hidden />
          Ta dernière demande a été annulée. Tu peux en lancer une nouvelle.
        </p>
      )}
    </main>
  );
}
