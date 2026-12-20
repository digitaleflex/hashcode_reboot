"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import {
  MENTORING_AVAILABILITIES,
  MENTORING_AVAILABILITY_LABELS,
  MENTORING_DOMAIN_LABELS,
  MENTORING_DOMAINS,
  MENTORING_FORMATS,
  MENTORING_FORMAT_LABELS,
  MENTORING_FREQUENCIES,
  MENTORING_FREQUENCY_LABELS,
  type MentoringAvailability,
  type MentoringDomain,
  type MentoringFormat,
  type MentoringFrequency,
} from "@/lib/mentoring-options";

interface SetupState {
  domains: MentoringDomain[];
  goals: string;
  availability: MentoringAvailability;
  frequency: MentoringFrequency;
  format: MentoringFormat;
}

const INITIAL: SetupState = {
  domains: [],
  goals: "",
  availability: "2-5h",
  frequency: "biweekly",
  format: "visio",
};

export default function MentoringSetupPage() {
  const router = useRouter();
  const [form, setForm] = React.useState<SetupState>(INITIAL);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [hasMentor, setHasMentor] = React.useState(false);

  // Pré-remplit avec la dernière demande et bloque si un mentor est actif.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/account/mentoring", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (data.mentorship) setHasMentor(true);
        const r = data.request;
        if (r) {
          setForm({
            domains: Array.isArray(r.domains) ? r.domains : [],
            goals: r.goals ?? "",
            availability: r.availability ?? "2-5h",
            frequency: r.frequency ?? "biweekly",
            format: r.format ?? "visio",
          });
        }
      } catch {
        /* le formulaire reste utilisable avec les valeurs par défaut */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleDomain(domain: MentoringDomain) {
    setForm((f) => ({
      ...f,
      domains: f.domains.includes(domain)
        ? f.domains.filter((d) => d !== domain)
        : [...f.domains, domain],
    }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.domains.length === 0) {
      setError("Choisis au moins un domaine d'intérêt.");
      return;
    }
    if (form.goals.trim().length < 10) {
      setError("Décris ton objectif en quelques mots (10 caractères minimum).");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/account/mentoring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Enregistrement impossible.");
        return;
      }
      setSaved(true);
      setTimeout(() => router.push("/dashboard/mentoring"), 900);
    } catch {
      setError("Enregistrement impossible. Réessaie.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-6 py-12 text-foreground">
      <div className="mx-auto max-w-xl">
        <Link
          href="/dashboard/mentoring"
          className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Retour au mentorat
        </Link>

        <h1 className="font-display text-2xl font-semibold">Trouver un mentor</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Configure tes préférences : elles servent à proposer le mentor le plus
          adapté à ton profil et à ton rythme.
        </p>

        {loading ? (
          <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Chargement de tes préférences…
          </p>
        ) : hasMentor ? (
          <div className="mt-8 rounded-xl border border-lime/40 bg-lime/5 p-5 text-sm">
            <p className="flex items-center gap-2 font-medium text-lime">
              <CheckCircle2 className="size-5" aria-hidden />
              Tu as déjà un mentorat en cours
            </p>
            <p className="mt-2 text-muted-foreground">
              Une affectation est peut-être encore en attente de confirmation du
              mentor. Retrouve le suivi depuis ton espace.
            </p>
            <Link
              href="/dashboard/mentoring"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-lime px-4 font-medium text-background hover:bg-lime/90"
            >
              Voir mon mentorat
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 space-y-8" noValidate>
            {/* Domaines */}
            <fieldset>
              <legend className="font-display text-sm font-semibold">
                Domaines d&apos;intérêt
              </legend>
              <p className="mt-1 text-xs text-muted-foreground">
                Choisis un à trois domaines.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {MENTORING_DOMAINS.map((domain) => {
                  const checked = form.domains.includes(domain);
                  return (
                    <label
                      key={domain}
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
                        checked
                          ? "border-lime/60 bg-lime/10 text-lime"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggleDomain(domain)}
                      />
                      {MENTORING_DOMAIN_LABELS[domain]}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Objectifs */}
            <div>
              <label htmlFor="mentoring-goals" className="font-display text-sm font-semibold">
                Objectifs de progression
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                Qu&apos;aimerais-tu débloquer ou approfondir&nbsp;?
              </p>
              <textarea
                id="mentoring-goals"
                value={form.goals}
                onChange={(e) => setForm((f) => ({ ...f, goals: e.target.value }))}
                rows={4}
                maxLength={500}
                placeholder="Ex. Structurer un projet web de bout en bout et progresser sur l'architecture."
                className="mt-3 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-lime focus:outline-none focus:ring-1 focus:ring-lime"
              />
              <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">
                {form.goals.length}/500
              </p>
            </div>

            {/* Disponibilité + fréquence */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="mentoring-availability" className="font-display text-sm font-semibold">
                  Disponibilité hebdomadaire
                </label>
                <select
                  id="mentoring-availability"
                  value={form.availability}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      availability: e.target.value as MentoringAvailability,
                    }))
                  }
                  className="mt-2 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm focus:border-lime focus:outline-none focus:ring-1 focus:ring-lime"
                >
                  {MENTORING_AVAILABILITIES.map((value) => (
                    <option key={value} value={value}>
                      {MENTORING_AVAILABILITY_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mentoring-frequency" className="font-display text-sm font-semibold">
                  Fréquence des séances
                </label>
                <select
                  id="mentoring-frequency"
                  value={form.frequency}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      frequency: e.target.value as MentoringFrequency,
                    }))
                  }
                  className="mt-2 min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm focus:border-lime focus:outline-none focus:ring-1 focus:ring-lime"
                >
                  {MENTORING_FREQUENCIES.map((value) => (
                    <option key={value} value={value}>
                      {MENTORING_FREQUENCY_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Format */}
            <fieldset>
              <legend className="font-display text-sm font-semibold">Format préféré</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {MENTORING_FORMATS.map((value) => (
                  <label
                    key={value}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm transition-colors ${
                      form.format === value
                        ? "border-lime/60 bg-lime/10 text-lime"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="mentoring-format"
                      className="sr-only"
                      checked={form.format === value}
                      onChange={() => setForm((f) => ({ ...f, format: value }))}
                    />
                    {MENTORING_FORMAT_LABELS[value]}
                  </label>
                ))}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {error}
              </p>
            )}

            {saved && (
              <p className="flex items-center gap-2 text-sm text-lime">
                <CheckCircle2 className="size-4" aria-hidden />
                Demande envoyée. Redirection…
              </p>
            )}

            <button
              type="submit"
              disabled={saving || saved}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-lime px-6 font-medium text-background transition-colors hover:bg-lime/90 disabled:opacity-50"
            >
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Lancer la recherche
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
