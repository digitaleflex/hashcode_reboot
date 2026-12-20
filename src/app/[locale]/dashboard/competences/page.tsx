"use client";

import { useEffect, useState } from "react";
import { MonoLabel } from "@/components/reboot/shared";
import { COMPETENCY_LEVEL_LABELS, type CompetencyLevel } from "@/lib/competencies";
import { AlertCircle, Award, CheckCircle2, Loader2, XCircle } from "lucide-react";

interface Evidence {
  id: string;
  sourceType: string;
  sourceId: string;
  status: string;
  weight: number;
  feedback: string | null;
  criterionVersion: string;
  evaluatedAt: string | null;
  createdAt: string;
}

interface Competency {
  key: string;
  label: string;
  domain: string;
  skill: string;
  level: string;
  evidenceCriteria: string | null;
  mastery: {
    level: CompetencyLevel;
    score: number;
    validatedCount: number;
    rejectedOnlyCount: number;
    reasons: string[];
  };
  evidences: Evidence[];
}

const LEVEL_STYLE: Record<CompetencyLevel, string> = {
  none: "border-border text-muted-foreground",
  discovered: "border-sky-400/50 text-sky-300",
  practiced: "border-amber-400/50 text-amber-300",
  validated: "border-lime/60 text-lime",
  mastered: "border-lime bg-lime/10 text-lime",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function sourceLabel(sourceType: string): string {
  if (sourceType === "WORKSHOP_SUBMISSION") return "Livrable d'atelier";
  if (sourceType === "QUIZ_ATTEMPT") return "Quiz d'atelier";
  if (sourceType === "MISSION_SUBMISSION") return "Mission";
  return sourceType;
}

export default function CompetenciesPage() {
  const [competencies, setCompetencies] = useState<Competency[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/account/competencies", { cache: "no-store" });
        if (!res.ok) throw new Error("Chargement impossible.");
        const data = await res.json();
        setCompetencies(data.competencies ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Chargement impossible.");
      }
    })();
  }, []);

  if (error) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-12 sm:px-8">
        <MonoLabel className="text-destructive">Erreur</MonoLabel>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </main>
    );
  }

  if (competencies === null) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-12 sm:px-8">
        <MonoLabel className="text-lime">Chargement…</MonoLabel>
        <Loader2 className="mt-3 size-6 animate-spin" aria-hidden />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-12 sm:px-8">
      <MonoLabel className="mb-2 text-lime">ACQUIS</MonoLabel>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Mes compétences
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Uniquement des preuves vérifiées (livrable approuvé, quiz réussi, mission
        validée). La participation seule n&apos;ajoute aucune compétence.
      </p>

      {competencies.length === 0 ? (
        <div className="mt-8 rounded-lg border border-border/60 bg-card/40 p-6 text-sm text-muted-foreground">
          Aucune compétence prouvée pour le moment. Termine un atelier, un quiz ou
          une mission pour commencer.
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {competencies.map((c) => (
            <article key={c.key} className="rounded-lg border border-border/60 bg-card/40 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-display font-semibold">
                    <Award className="size-4 text-lime" aria-hidden />
                    {c.label}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {c.domain} · {c.skill} · référentiel {c.level}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${LEVEL_STYLE[c.mastery.level]}`}
                >
                  {COMPETENCY_LEVEL_LABELS[c.mastery.level]} · {c.mastery.score} pts
                </span>
              </div>

              {c.evidenceCriteria && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Critère : {c.evidenceCriteria}
                </p>
              )}

              <ul className="mt-4 space-y-2">
                {c.evidences.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-md border border-border/50 px-3 py-2 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        {e.status === "VALIDATED" ? (
                          <CheckCircle2 className="size-4 text-lime" aria-hidden />
                        ) : (
                          <XCircle className="size-4 text-destructive" aria-hidden />
                        )}
                        {sourceLabel(e.sourceType)}
                        <span className="text-xs text-muted-foreground">
                          · critère {e.criterionVersion}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {fmtDate(e.evaluatedAt ?? e.createdAt)}
                      </span>
                    </div>
                    {e.feedback && (
                      <p className="mt-1 text-xs text-muted-foreground">{e.feedback}</p>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      <p className="mt-8 flex items-start gap-2 text-xs text-muted-foreground">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Ces acquis sont privés : ils ne sont pas exposés sur ton profil public.
      </p>
    </main>
  );
}
