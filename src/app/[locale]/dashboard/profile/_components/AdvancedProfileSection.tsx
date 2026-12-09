"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, RotateCcw } from "lucide-react";
import { RebootButton } from "@/components/reboot/shared";
import { useTranslations } from "next-intl";
import { AdvancedProfileForm } from "./AdvancedProfileForm";
import { LiveOrientationPreview, type Tier2Draft } from "./LiveOrientationPreview";
import { QuotaBanner } from "./QuotaBanner";
import { PROFILE_EDIT_LIMIT } from "@/lib/account-profile-edit";

function normalize(d: Tier2Draft): string {
  return JSON.stringify([
    d.primaryDomain,
    d.level,
    d.goal,
    d.goalSituation,
    d.goalProjectStage,
    d.availability,
    d.learningStyle,
    d.mentoringInterest,
    d.budgetRange,
    d.mentoringFrequency,
    d.threeMonthGoal.trim(),
  ]);
}

export function AdvancedProfileSection({
  initial,
  firstName,
  country,
  quota,
}: {
  initial: Tier2Draft;
  firstName: string;
  country: string;
  quota: { used: number; limit: number; nextAllowedAt: string | null };
}) {
  const t = useTranslations("dashboard.profile");
  const router = useRouter();
  const [draft, setDraft] = React.useState<Tier2Draft>(initial);
  const deferred = React.useDeferredValue(draft);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [quotaState, setQuotaState] = React.useState(quota);

  const dirty = normalize(draft) !== normalize(initial);
  const blocked = quotaState.used >= (quotaState.limit || PROFILE_EDIT_LIMIT);

  function patch(p: Partial<Tier2Draft>) {
    setDraft((d) => ({ ...d, ...p }));
    setSuccess(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!dirty || saving || blocked) return;
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      // N'envoie que les champs modifiés (Tier2 partiel).
      const body: Record<string, unknown> = {};
      (Object.keys(draft) as (keyof Tier2Draft)[]).forEach((k) => {
        const cur = draft[k];
        const init = initial[k];
        const curNorm = typeof cur === "string" ? cur.trim() : cur;
        const initNorm = typeof init === "string" ? init.trim() : init;
        if (JSON.stringify(curNorm) !== JSON.stringify(initNorm)) {
          body[k] =
            curNorm === "" ? null : curNorm;
          // mentoringTypes: envoie [] plutôt que null si vidé.
          if (k === "mentoringTypes" && curNorm === null) body[k] = [];
        }
      });
      // threeMonthGoal: null non accepté côté API si vidé → ne pas envoyer si vide.
      if (body["threeMonthGoal"] === null) delete body["threeMonthGoal"];
      if (Object.keys(body).length === 0) {
        setSaving(false);
        return;
      }
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        const details = data.details ?? {};
        setQuotaState({
          used: details.used ?? quotaState.limit,
          limit: quotaState.limit,
          nextAllowedAt: details.nextAllowedAt ?? null,
        });
        setError(
          data.error ??
            t("advanced.quotaExhausted", { defaultValue: "Quota atteint." }),
        );
        return;
      }
      if (!res.ok) {
        setError(
          data.error ?? t("advanced.genericError", { defaultValue: "Erreur lors de la mise à jour." }),
        );
        return;
      }
      if (data.quota) {
        setQuotaState({
          used: (quotaState.limit ?? 3) - (data.quota.remaining ?? 0),
          limit: data.quota.limit ?? quotaState.limit,
          nextAllowedAt: data.quota.nextAllowedAt ?? null,
        });
      }
      setSuccess(true);
      router.refresh();
    } catch {
      setError(t("advanced.networkError", { defaultValue: "Erreur réseau. Vérifie ta connexion." }));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
      <h2 className="font-display font-bold text-base tracking-tight text-foreground mb-1">
        {t("advanced.title", { defaultValue: "Profil avancé" })}
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        {t("advanced.description", {
          defaultValue: "Domaine, niveau, objectif… prévisualise avant d'enregistrer.",
        })}
      </p>

      <div className="mb-4">
        <QuotaBanner
          used={quotaState.used}
          limit={quotaState.limit}
          nextAllowedAt={quotaState.nextAllowedAt}
        />
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <AdvancedProfileForm draft={draft} onChange={patch} disabled={saving || blocked} />
          {error && (
            <div role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
          {success && !error && (
            <div role="status" className="mt-4 rounded-md border border-lime/40 bg-lime/5 p-3 text-sm">
              {t("advanced.success", { defaultValue: "Profil mis à jour." })}
            </div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <RebootButton
              type="button"
              size="md"
              variant="secondary"
              disabled={saving || !dirty}
              onClick={() => {
                setDraft(initial);
                setSuccess(false);
                setError(null);
              }}
            >
              <RotateCcw className="size-4" />
              {t("advanced.reset", { defaultValue: "Réinitialiser" })}
            </RebootButton>
            <RebootButton type="submit" size="md" disabled={saving || !dirty || blocked}>
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {t("advanced.saving", { defaultValue: "Enregistrement…" })}
                </>
              ) : (
                <>
                  <Save className="size-6" />
                  {t("advanced.save", { defaultValue: "Enregistrer" })}
                </>
              )}
            </RebootButton>
          </div>
          {dirty && !blocked && (
            <p className="mt-2 text-right text-xs text-muted-foreground">
              {t("advanced.dirtyNote", { defaultValue: "Modifications non enregistrées." })}
            </p>
          )}
        </div>
        <aside className="lg:col-span-2">
          <div className="rounded-lg border border-border/60 bg-secondary/30 p-4 lg:sticky lg:top-6">
            <p className="mono-label text-xs text-muted-foreground uppercase mb-3">
              {t("advanced.previewTitle", { defaultValue: "Aperçu en direct" })}
            </p>
            <LiveOrientationPreview
              draft={deferred}
              firstName={firstName}
              country={country}
              dirty={dirty}
            />
          </div>
        </aside>
      </form>
    </section>
  );
}
