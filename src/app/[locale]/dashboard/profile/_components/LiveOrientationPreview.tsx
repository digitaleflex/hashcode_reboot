"use client";

import * as React from "react";
import { generateProfile } from "@/lib/profiling/engine";
import { orientationEngine } from "@/lib/orientation/engine";
import type { ProfileAnswers } from "@/lib/profiling/types";
import { useTranslations } from "next-intl";
import { publicTagLabels } from "@/lib/profiling/public-tags";

/** Draft éditable (strings, mentoringTypes en array). */
export type Tier2Draft = {
  primaryDomain: string;
  level: string;
  goal: string;
  goalSituation: string;
  goalProjectStage: string;
  availability: string;
  availabilityTimes: string;
  learningStyle: string;
  mentoringInterest: string;
  mentoringMaybeReason: string;
  mentoringTypes: string[];
  mentoringFrequency: string;
  mentoringDomain: string;
  budgetRange: string;
  threeMonthGoal: string;
};

export function LiveOrientationPreview({
  draft,
  firstName,
  country,
  dirty,
}: {
  draft: Tier2Draft;
  firstName: string;
  country: string;
  dirty: boolean;
}) {
  const t = useTranslations("dashboard.profile");

  const answers = React.useMemo<ProfileAnswers>(
    () => ({
      firstName,
      country,
      lastName: "",
      email: "preview@local",
      phone: "",
      city: "",
      primaryDomain: (draft.primaryDomain || undefined) as ProfileAnswers["primaryDomain"],
      level: (draft.level || undefined) as ProfileAnswers["level"],
      goal: (draft.goal || undefined) as ProfileAnswers["goal"],
      goalSituation: draft.goalSituation || undefined,
      goalProjectStage: draft.goalProjectStage || undefined,
      availability: (draft.availability || undefined) as ProfileAnswers["availability"],
      availabilityTimes: draft.availabilityTimes || undefined,
      learningStyle: (draft.learningStyle || undefined) as ProfileAnswers["learningStyle"],
      mentoringInterest: (draft.mentoringInterest || undefined) as ProfileAnswers["mentoringInterest"],
      mentoringMaybeReason: draft.mentoringMaybeReason || undefined,
      mentoringTypes: draft.mentoringTypes,
      mentoringFrequency: draft.mentoringFrequency || undefined,
      mentoringDomain: draft.mentoringDomain || undefined,
      budgetRange: (draft.budgetRange || undefined) as ProfileAnswers["budgetRange"],
      threeMonthGoal: draft.threeMonthGoal || undefined,
    }),
    [draft, firstName, country],
  );

  const profile = React.useMemo(() => {
    try {
      return generateProfile(answers);
    } catch {
      return null;
    }
  }, [answers]);

  const orientation = React.useMemo(() => {
    try {
      return orientationEngine.evaluate(answers);
    } catch {
      return null;
    }
  }, [answers]);

  if (!profile) return null;

  return (
    <div aria-live="polite" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">
          {profile.archetypeEmoji} {profile.archetype}
        </p>
        {dirty && (
          <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-600">
            {t("advanced.previewUnconfirmed", { defaultValue: "Aperçu — non enregistré" })}
          </span>
        )}
      </div>
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground text-xs">Domaine</dt>
          <dd className="font-medium text-xs">{profile.domainLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground text-xs">Niveau</dt>
          <dd className="font-medium text-xs">{profile.levelLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground text-xs">Objectif</dt>
          <dd className="font-medium text-xs">{profile.goalLabel}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground text-xs">Dispo</dt>
          <dd className="font-medium text-xs">{profile.availabilityLabel}</dd>
        </div>
      </dl>
      {publicTagLabels(profile.tags).slice(0, 4).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {publicTagLabels(profile.tags)
            .slice(0, 4)
            .map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full border border-border/60 bg-secondary/50 px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {tag}
              </span>
            ))}
        </div>
      )}
      <div className="border-t border-border/60 pt-3">
        {orientation?.status === "OK" && orientation.nextBestAction ? (
          <>
            <p className="text-xs text-muted-foreground">
              {t("advanced.orientationTitle", { defaultValue: "Prochaine étape" })}
              {" · "}
              {Math.round(orientation.confidence * 100)}%
            </p>
            <p className="mt-1 text-sm font-medium">{orientation.nextBestAction.reason}</p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("advanced.orientationEmpty", {
              defaultValue: "Complète domaine + niveau + objectif pour débloquer l'orientation.",
            })}
          </p>
        )}
      </div>
    </div>
  );
}
