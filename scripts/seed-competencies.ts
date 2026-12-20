/**
 * Seed du référentiel de compétences (#289).
 *
 * Idempotent : upsert des compétences socles puis mapping des ateliers et
 * missions existants sur la compétence « fondamentaux » de leur domaine.
 *
 *   npx tsx scripts/seed-competencies.ts
 */

import { db } from "@/lib/db";

const CATALOG = [
  {
    key: "web.fundamentals",
    domain: "web",
    skill: "fondamentaux",
    label: "Fondamentaux du développement web",
    description: "Structurer, implémenter et livrer une application web.",
    level: "foundation",
    evidenceCriteria:
      "Livrable d'atelier approuvé, quiz réussi ou mission validée dans le domaine web.",
  },
  {
    key: "web.frontend",
    domain: "web",
    skill: "frontend",
    label: "Frontend",
    description: "Interfaces accessibles, composants et intégration.",
    level: "intermediate",
    evidenceCriteria: "Projet frontend livré et évalué.",
  },
  {
    key: "web.backend",
    domain: "web",
    skill: "backend",
    label: "Backend & données",
    description: "API, modélisation et sécurité des données.",
    level: "intermediate",
    evidenceCriteria: "API ou modèle de données livré et évalué.",
  },
  {
    key: "cyber.fundamentals",
    domain: "cybersecurity",
    skill: "fondamentaux",
    label: "Fondamentaux cybersécurité",
    description: "Comprendre les risques, l'hygiène et les défenses de base.",
    level: "foundation",
    evidenceCriteria:
      "Livrable d'atelier approuvé, quiz réussi ou mission validée en cybersécurité.",
  },
  {
    key: "cyber.soc",
    domain: "cybersecurity",
    skill: "soc",
    label: "SOC / Blue Team",
    description: "Détection, analyse et réponse aux incidents.",
    level: "intermediate",
    evidenceCriteria: "Rapport d'analyse ou mission SOC validé.",
  },
  {
    key: "cyber.pentest",
    domain: "cybersecurity",
    skill: "pentest",
    label: "Pentest / Red Team",
    description: "Reconnaissance, exploitation contrôlée et restitution.",
    level: "intermediate",
    evidenceCriteria: "Rapport de pentest ou mission validée.",
  },
  {
    key: "ai.fundamentals",
    domain: "ai",
    skill: "fondamentaux",
    label: "Fondamentaux IA",
    description: "Comprendre les modèles, usages et limites.",
    level: "foundation",
    evidenceCriteria:
      "Livrable d'atelier approuvé, quiz réussi ou mission validée en IA.",
  },
  {
    key: "ai.llm",
    domain: "ai",
    skill: "llm",
    label: "LLM & prompts",
    description: "Concevoir, évaluer et intégrer des LLM.",
    level: "intermediate",
    evidenceCriteria: "Projet LLM livré et évalué.",
  },
  {
    key: "ai.agents",
    domain: "ai",
    skill: "agents",
    label: "Agents & automatisation",
    description: "Orchestrer des agents et des automatisations fiables.",
    level: "advanced",
    evidenceCriteria: "Agent ou automatisation livré et évalué.",
  },
] as const;

async function main() {
  const byDomain = new Map<string, string>();

  for (const c of CATALOG) {
    const row = await db.competency.upsert({
      where: { key: c.key },
      update: { ...c, status: "ACTIVE" },
      create: { ...c, status: "ACTIVE" },
    });
    if (c.key.endsWith(".fundamentals")) byDomain.set(c.domain, row.id);
  }

  const [missions, workshops] = await Promise.all([
    db.mission.findMany({ select: { id: true, domain: true } }),
    db.workshop.findMany({ select: { id: true, domain: true } }),
  ]);

  let mappings = 0;
  for (const m of missions) {
    const competencyId = byDomain.get(m.domain);
    if (!competencyId) continue;
    await db.competencyActivity.upsert({
      where: {
        competencyId_activityType_activityId: {
          competencyId,
          activityType: "MISSION",
          activityId: m.id,
        },
      },
      update: {},
      create: { competencyId, activityType: "MISSION", activityId: m.id, weight: 2 },
    });
    mappings += 1;
  }

  for (const w of workshops) {
    if (!w.domain) continue;
    const competencyId = byDomain.get(w.domain);
    if (!competencyId) continue;
    await db.competencyActivity.upsert({
      where: {
        competencyId_activityType_activityId: {
          competencyId,
          activityType: "WORKSHOP",
          activityId: w.id,
        },
      },
      update: {},
      create: { competencyId, activityType: "WORKSHOP", activityId: w.id, weight: 1 },
    });
    mappings += 1;
  }

  console.log(
    `[competencies] ${CATALOG.length} compétences, ${mappings} mappings (missions + ateliers).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
