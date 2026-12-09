"use client";

import { MonoLabel } from "@/components/reboot/shared";
import { useTranslations } from "next-intl";
import type { Tier2Draft } from "./LiveOrientationPreview";

const inputCls =
  "w-full rounded-md border border-border bg-card px-3 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:border-lime transition-colors disabled:opacity-50";

function Field({
  label,
  children,
  hint,
  id,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  id: string;
}) {
  return (
    <div>
      <MonoLabel className="text-muted-foreground mb-1.5 block" htmlFor={id}>
        {label}
      </MonoLabel>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AdvancedProfileForm({
  draft,
  onChange,
  disabled,
}: {
  draft: Tier2Draft;
  onChange: (patch: Partial<Tier2Draft>) => void;
  disabled: boolean;
}) {
  const t = useTranslations("dashboard.profile");

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field id="f-domain" label={t("advanced.fieldDomain", { defaultValue: "Domaine" })}>
        <select
          id="f-domain"
          className={inputCls}
          value={draft.primaryDomain}
          disabled={disabled}
          onChange={(e) => onChange({ primaryDomain: e.target.value })}
        >
          <option value="">—</option>
          <option value="web">Web Development</option>
          <option value="cybersecurity">Cybersecurity</option>
          <option value="ai">Applied AI</option>
        </select>
      </Field>

      <Field id="f-level" label={t("advanced.fieldLevel", { defaultValue: "Niveau" })}>
        <select
          id="f-level"
          className={inputCls}
          value={draft.level}
          disabled={disabled}
          onChange={(e) => onChange({ level: e.target.value })}
        >
          <option value="">—</option>
          <option value="beginner">Je débute</option>
          <option value="practicing">Je pratique déjà</option>
          <option value="autonomous">Je suis autonome</option>
          <option value="advanced">Je suis avancé</option>
        </select>
      </Field>

      <Field id="f-goal" label={t("advanced.fieldGoal", { defaultValue: "Objectif" })}>
        <select
          id="f-goal"
          className={inputCls}
          value={draft.goal}
          disabled={disabled}
          onChange={(e) => onChange({ goal: e.target.value })}
        >
          <option value="">—</option>
          <option value="project">Construire un projet</option>
          <option value="employment">Trouver un emploi</option>
          <option value="freelance">Devenir freelance</option>
          <option value="upskill">Monter en compétences</option>
          <option value="business">Développer une activité</option>
          <option value="career">Préparer une carrière</option>
          <option value="other">Autre</option>
        </select>
      </Field>

      <Field id="f-avail" label={t("advanced.fieldAvailability", { defaultValue: "Disponibilité / sem." })}>
        <select
          id="f-avail"
          className={inputCls}
          value={draft.availability}
          disabled={disabled}
          onChange={(e) => onChange({ availability: e.target.value })}
        >
          <option value="">—</option>
          <option value="<2h">Moins de 2 h</option>
          <option value="2-5h">2 – 5 h</option>
          <option value="5-10h">5 – 10 h</option>
          <option value="10-15h">10 – 15 h</option>
          <option value="15h+">15 h et plus</option>
        </select>
      </Field>

      {(draft.goal === "employment" || draft.goal === "career") && (
        <Field id="f-goalSit" label="Situation emploi">
          <select
            id="f-goalSit"
            className={inputCls}
            value={draft.goalSituation}
            disabled={disabled}
            onChange={(e) => onChange({ goalSituation: e.target.value })}
          >
            <option value="">—</option>
            <option value="student">Étudiant·e</option>
            <option value="searching">En recherche active</option>
            <option value="employed">En poste, je veux pivoter</option>
            <option value="between">Entre deux choses</option>
          </select>
        </Field>
      )}

      {(draft.goal === "project" || draft.goal === "business") && (
        <Field id="f-goalStage" label="Avancement projet">
          <select
            id="f-goalStage"
            className={inputCls}
            value={draft.goalProjectStage}
            disabled={disabled}
            onChange={(e) => onChange({ goalProjectStage: e.target.value })}
          >
            <option value="">—</option>
            <option value="idea">Juste une idée</option>
            <option value="planning">En réflexion</option>
            <option value="building">En construction</option>
            <option value="launched">Déjà lancé</option>
          </select>
        </Field>
      )}

      <Field id="f-style" label={t("advanced.fieldLearning", { defaultValue: "Façon d'apprendre" })}>
        <select
          id="f-style"
          className={inputCls}
          value={draft.learningStyle}
          disabled={disabled}
          onChange={(e) => onChange({ learningStyle: e.target.value })}
        >
          <option value="">—</option>
          <option value="practice">En pratiquant</option>
          <option value="path">Avec un parcours</option>
          <option value="group">Avec un groupe</option>
          <option value="mentor">Avec un mentor</option>
          <option value="project">En construisant un projet</option>
        </select>
      </Field>

      <Field id="f-mentor" label={t("advanced.fieldMentoring", { defaultValue: "Mentorat" })}>
        <select
          id="f-mentor"
          className={inputCls}
          value={draft.mentoringInterest}
          disabled={disabled}
          onChange={(e) => onChange({ mentoringInterest: e.target.value })}
        >
          <option value="">—</option>
          <option value="no">Non</option>
          <option value="maybe">Peut-être</option>
          <option value="yes">Oui</option>
        </select>
      </Field>

      {(draft.mentoringInterest === "yes" || draft.mentoringInterest === "maybe") && (
        <Field id="f-budget" label="Budget mensuel">
          <select
            id="f-budget"
            className={inputCls}
            value={draft.budgetRange}
            disabled={disabled}
            onChange={(e) => onChange({ budgetRange: e.target.value })}
          >
            <option value="">—</option>
            <option value="<2500">Moins de 2 500 FCFA</option>
            <option value="2500-5000">2 500 – 5 000 FCFA</option>
            <option value="5000-10000">5 000 – 10 000 FCFA</option>
            <option value="10000-20000">10 000 – 20 000 FCFA</option>
            <option value="20000-30000">20 000 – 30 000 FCFA</option>
            <option value=">30000">Plus de 30 000 FCFA</option>
            <option value="unknown">Je ne sais pas</option>
            <option value="not_now">Pas pour le moment</option>
          </select>
        </Field>
      )}

      {draft.mentoringInterest === "yes" && (
        <Field id="f-freq" label="Fréquence mentorat">
          <select
            id="f-freq"
            className={inputCls}
            value={draft.mentoringFrequency}
            disabled={disabled}
            onChange={(e) => onChange({ mentoringFrequency: e.target.value })}
          >
            <option value="">—</option>
            <option value="weekly">Hebdomadaire</option>
            <option value="biweekly">Toutes les 2 semaines</option>
            <option value="monthly">Mensuel</option>
            <option value="on_demand">À la demande</option>
          </select>
        </Field>
      )}

      <div className="sm:col-span-2">
        <Field id="f-goal3" label={t("advanced.fieldThreeMonthGoal", { defaultValue: "Objectif à 3 mois" })}>
          <textarea
            id="f-goal3"
            className={`${inputCls} resize-y`}
            rows={3}
            maxLength={280}
            value={draft.threeMonthGoal}
            disabled={disabled}
            placeholder="Ex. Décrocher mon premier stage."
            onChange={(e) => onChange({ threeMonthGoal: e.target.value })}
          />
        </Field>
      </div>
    </div>
  );
}
