/**
 * HASHCODE REBOOT — politique de rétention (#153).
 *
 * Principe : aucune donnée d'acquisition ne s'accumule sans borne.
 * Les durées ci-dessous sont la SOURCE DE VÉRITÉ versionnée (cf.
 * docs/data-inventory-2026-10-15.md) — les modifier, c'est modifier la
 * politique : mettre à jour l'inventaire en même temps.
 *
 * Périmètre purgeable (données techniques/transitoires) :
 *   - brouillons complétés (donnée reprise dans Member) → 30 j ;
 *   - brouillons abandonnés relancés (relance faite, sans conversion) → 90 j ;
 *   - événements analytics bruts → 13 mois (standard CNIL mesures d'audience) ;
 *   - logs d'emails unitaires → 13 mois ;
 *   - métriques fournisseur brutes → 13 mois (les agrégats dashboard restent).
 *
 * Rétention des Member (#291) : 3 ans d'inactivité (`lastActivityAt`, sinon
 * `updatedAt` pour les comptes jamais reconnectés) → éligibles à un
 * soft-delete (deletedAt) + révocation sessions/2FA. Par défaut le cron ne
 * fait que COMPTER les éligibles (dry-run) ; la purge réelle n'est activée que
 * par MEMBER_RETENTION_PURGE=1 et reste auditée. Aucune suppression physique.
 *
 * JAMAIS purgé par ce mécanisme (traçabilité / droits) :
 *   - AuditLog (preuve légale), Consent/Qualification (preuves + historique).
 *
 * Fonctions pures (testées sans DB dans tests/retention.test.ts) +
 * `purgeExpired` injectable (faux `db` structurel en test).
 */

export const RETENTION = {
  /** Brouillon converti en Member : redondant passé ce délai. */
  draftCompletedDays: 30,
  /** Brouillon abandonné dont la relance est partie : sans conversion. */
  draftAbandonedRelancedDays: 90,
  /** Mesures brutes : 13 mois. */
  analyticsDays: 395,
  emailLogDays: 395,
  providerMetricDays: 395,
  /** Member sans activité (updatedAt) depuis 3 ans → éligible au soft-delete. */
  memberInactiveDays: 1095,
} as const;

export interface PurgeCutoffs {
  /** Brouillons complétés créés avant → supprimables. */
  draftsCompletedBefore: Date;
  /** Brouillons abandonnés+relancés créés avant → supprimables. */
  draftsAbandonedBefore: Date;
  /** Événements/logs/métriques créés avant → supprimables. */
  eventsBefore: Date;
  /** Members actifs dont la dernière activité est antérieure → éligibles. */
  membersInactiveBefore: Date;
}

/** Bornes calculées depuis `now` (injecté pour les tests). */
export function purgeCutoffs(now: Date = new Date()): PurgeCutoffs {
  const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  return {
    draftsCompletedBefore: daysAgo(RETENTION.draftCompletedDays),
    draftsAbandonedBefore: daysAgo(RETENTION.draftAbandonedRelancedDays),
    eventsBefore: daysAgo(RETENTION.analyticsDays),
    membersInactiveBefore: daysAgo(RETENTION.memberInactiveDays),
  };
}

/** Sous-ensemble Prisma utilisé (faux injectable en test). */
export interface PurgeDb {
  profilingDraft: { deleteMany(a: unknown): Promise<{ count: number }> };
  analyticsEvent: { deleteMany(a: unknown): Promise<{ count: number }> };
  memberEmailLog: { deleteMany(a: unknown): Promise<{ count: number }> };
  emailProviderMetric: { deleteMany(a: unknown): Promise<{ count: number }> };
  /**
   * Member : optionnel pour rester compatible avec les faux `db` existants.
   * `count` = éligibles, `findMany`/`updateMany` = purge réelle (soft-delete).
   */
  member?: {
    count(a: unknown): Promise<number>;
    findMany(a: unknown): Promise<Array<{ id: string; email: string }>>;
    updateMany(a: unknown): Promise<{ count: number }>;
  };
  /** Auth liée au Member par email (révocation lors d'une purge réelle). */
  session?: { deleteMany(a: unknown): Promise<{ count: number }> };
  user?: {
    findMany(a: unknown): Promise<Array<{ id: string }>>;
    updateMany(a: unknown): Promise<{ count: number }>;
  };
  twoFactor?: { deleteMany(a: unknown): Promise<{ count: number }> };
  /** Transaction interactive Prisma (absente des faux `db` simples). */
  $transaction?<T>(fn: (tx: PurgeDb) => Promise<T>): Promise<T>;
}

export interface PurgeCounts {
  drafts: number;
  analytics: number;
  emailLogs: number;
  providerMetrics: number;
  /** Members inactifs éligibles (> 3 ans, non déjà soft-deleted). */
  membersEligible: number;
  /** Members effectivement soft-deleted (0 en dry-run). */
  membersPurged: number;
}

export interface PurgeOptions {
  /**
   * Active la purge RÉELLE des members inactifs. Défaut false : dry-run,
   * aucun member n'est modifié.
   */
  purgeMembers?: boolean;
}

/**
 * Soft-delete des members inactifs + révocation sessions/2FA, en une
 * transaction si `db.$transaction` est disponible. Aucune suppression
 * physique : on renseigne `deletedAt`.
 */
async function purgeInactiveMembers(
  db: PurgeDb,
  now: Date,
  where: Record<string, unknown>,
): Promise<number> {
  const run = async (tx: PurgeDb): Promise<number> => {
    if (!tx.member) return 0;
    const members = await tx.member.findMany({
      where,
      select: { id: true, email: true },
    });
    if (members.length === 0) return 0;

    const ids = members.map((m) => m.id);
    const emails = members.map((m) => m.email);
    const userIds = tx.user
      ? (
          await tx.user.findMany({
            where: { email: { in: emails } },
            select: { id: true },
          })
        ).map((u) => u.id)
      : [];

    // deletedAt: null dans le where → idempotent si deux crons se croisent.
    const updated = await tx.member.updateMany({
      where: { id: { in: ids }, deletedAt: null },
      data: { deletedAt: now },
    });

    if (tx.session) {
      await tx.session.deleteMany({ where: { user: { email: { in: emails } } } });
    }
    if (tx.twoFactor && userIds.length > 0) {
      await tx.twoFactor.deleteMany({ where: { userId: { in: userIds } } });
    }
    if (tx.user && userIds.length > 0) {
      await tx.user.updateMany({
        where: { id: { in: userIds } },
        data: { twoFactorEnabled: false },
      });
    }
    return updated.count;
  };

  return db.$transaction ? db.$transaction(run) : run(db);
}

/**
 * Exécute la purge. Ne touche jamais : AuditLog, Consent, Qualification,
 * RateLimit (compteurs vivants).
 *
 * Members : par défaut DRY-RUN (comptage des éligibles seulement). La purge
 * réelle (soft-delete + révocation) exige `opts.purgeMembers === true`.
 */
export async function purgeExpired(
  db: PurgeDb,
  now: Date = new Date(),
  opts: PurgeOptions = {},
): Promise<PurgeCounts> {
  const cut = purgeCutoffs(now);
  const [draftsCompleted, draftsAbandoned, analytics, emailLogs, providerMetrics] =
    await Promise.all([
      // Convertis : la donnée vit dans Member.
      db.profilingDraft.deleteMany({
        where: { completedAt: { not: null, lt: cut.draftsCompletedBefore } },
      }),
      // Abandonnés relancés : la relance est partie depuis longtemps.
      // Jamais les éligibles relance (completedAt NULL + relanceSentAt NULL).
      db.profilingDraft.deleteMany({
        where: {
          completedAt: null,
          relanceSentAt: { not: null, lt: cut.draftsAbandonedBefore },
        },
      }),
      db.analyticsEvent.deleteMany({
        where: { createdAt: { lt: cut.eventsBefore } },
      }),
      db.memberEmailLog.deleteMany({
        where: { createdAt: { lt: cut.eventsBefore } },
      }),
      db.emailProviderMetric.deleteMany({
        // `date` (jour métrique), pas `createdAt` : un backfill a un
        // createdAt récent pour un jour ancien.
        where: { date: { lt: cut.eventsBefore } },
      }),
    ]);

  // Activité réelle d'abord ; `updatedAt` seulement en repli pour les comptes
  // qui n'ont jamais eu de session depuis l'ajout de `lastActivityAt`.
  const memberWhere = {
    deletedAt: null as null,
    OR: [
      { lastActivityAt: { lt: cut.membersInactiveBefore } },
      { lastActivityAt: null, updatedAt: { lt: cut.membersInactiveBefore } },
    ],
  };
  const membersEligible = db.member
    ? await db.member.count({ where: memberWhere })
    : 0;
  const membersPurged =
    opts.purgeMembers === true && membersEligible > 0
      ? await purgeInactiveMembers(db, now, memberWhere)
      : 0;

  return {
    drafts: draftsCompleted.count + draftsAbandoned.count,
    analytics: analytics.count,
    emailLogs: emailLogs.count,
    providerMetrics: providerMetrics.count,
    membersEligible,
    membersPurged,
  };
}
