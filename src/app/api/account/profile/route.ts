import { NextRequest, NextResponse } from "next/server";
import { rateLimit, rateKey } from "@/lib/rate-limit";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { blockIfTesting } from "@/lib/test-guard";
import { bodyLimit } from "@/lib/body-limit";
import {
  AppError,
  AuthError,
  RateLimitError,
  ValidationError,
  errorToResponse,
  parseJsonBody,
} from "@/lib/errors";
import {
  TIER1_KEYS,
  TIER2_KEYS,
  accountProfileUpdateSchema,
  normalizeTier2,
  toPrismaTier2,
  getQuotaStatus,
  PROFILE_EDIT_WINDOW_MS,
  PROFILE_EDIT_LIMIT,
  type Tier2Key,
} from "@/lib/account-profile-edit";
import { memberToAnswers } from "@/lib/profiling/validate";
import { generateProfile } from "@/lib/profiling/engine";
import { orientationEngine } from "@/lib/orientation/engine";
import { toQualificationData } from "@/lib/qualification";
import { audit } from "@/lib/admin-audit";

export const runtime = "nodejs";

/**
 * PATCH /api/account/profile
 *
 * Tier1 (libre) : lastName, phone, city, gender, threeMonthGoal.
 * Tier2 (quoté 3x/30j glissants) : primaryDomain, level, goal,
 *   goalSituation, goalProjectStage, availability, availabilityTimes,
 *   learningStyle, mentoringInterest, mentoringMaybeReason, mentoringTypes,
 *   mentoringFrequency, mentoringDomain, budgetRange.
 * Recalcule profileArchetype/tags + Qualification append-only si Tier2.
 *
 * Email/firstName/country volontairement NON modifiables (.strict() → 422).
 * Anti-abus : 10 PATCH / IP / 10 min (inchangé) + quota métier Tier2.
 */
export async function PATCH(req: NextRequest) {
  try {
    const blocked = blockIfTesting();
    if (blocked) return blocked;
    const tooLarge = bodyLimit(req);
    if (tooLarge) return tooLarge;
    const rl = await rateLimit(`account-update:${rateKey(req)}`, {
      capacity: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!rl.ok) {
      throw new RateLimitError(
        "Trop de modifications. Réessaie dans quelques minutes.",
        rl.retryAfterMs,
      );
    }

    const session = await getSession(req);
    if (!session) {
      throw new AuthError("Non authentifié.", "UNAUTHENTICATED");
    }

    const body = await parseJsonBody(req);

    const parsed = accountProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      throw new ValidationError(
        (firstIssue?.message as string) ?? "Données invalides.",
        parsed.error.flatten(),
      );
    }

    const data = parsed.data as Record<string, unknown>;
    const tier1Data: Record<string, unknown> = {};
    for (const k of TIER1_KEYS) {
      if (data[k] !== undefined) tier1Data[k] = data[k];
    }
    const tier2Raw: Partial<Record<Tier2Key, unknown>> = {};
    const tier2Keys: Tier2Key[] = [];
    for (const k of TIER2_KEYS) {
      if (data[k] !== undefined) {
        (tier2Raw as Record<string, unknown>)[k] = data[k];
        tier2Keys.push(k);
      }
    }

    if (tier2Keys.length === 0 && Object.keys(tier1Data).length === 0) {
      return NextResponse.json({ ok: true, message: "Aucune modification." });
    }

    // Quota métier AVANT écriture, seulement si Tier2 présent.
    let quota: { used: number; remaining: number; nextAllowedAt: string | null } | null = null;
    if (tier2Keys.length > 0) {
      const since = new Date(Date.now() - PROFILE_EDIT_WINDOW_MS);
      // Prisma client régénéré via `npx prisma generate` après migration.
      const recent = await (db as unknown as {
        profileEditLog: {
          findMany: (a: unknown) => Promise<{ createdAt: Date }[]>;
        };
      }).profileEditLog.findMany({
        where: { memberId: session.member.id, createdAt: { gte: since } },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      });
      const status = getQuotaStatus(
        recent.map((r) => r.createdAt),
        new Date(),
      );
      if (status.used >= PROFILE_EDIT_LIMIT) {
        const retryMs = Math.max(
          0,
          new Date(status.nextAllowedAt as string).getTime() - Date.now(),
        );
        return NextResponse.json(
          {
            error: "Quota d'édition avancée atteint (3 modifications / 30 jours).",
            code: "RATE_LIMITED",
            details: {
              used: status.used,
              remaining: 0,
              nextAllowedAt: status.nextAllowedAt,
            },
          },
          {
            status: 429,
            headers: { "Retry-After": String(Math.ceil(retryMs / 1000)) },
          },
        );
      }
      quota = {
        used: status.used,
        remaining: status.remaining - 1,
        nextAllowedAt: null,
      };
    }

    const tier2Data = normalizeTier2(tier2Raw);
    const prismaTier2 = toPrismaTier2(tier2Data);

    try {
      // Lecture complète pour régénération (merge answers).
      const member = await db.member.findUniqueOrThrow({
        where: { id: session.member.id },
      });
      const merged = {
        ...memberToAnswers(member),
        ...tier1Data,
        ...tier2Data,
      };
      const generated = generateProfile(merged as Parameters<typeof generateProfile>[0]);
      let orientation: ReturnType<typeof orientationEngine.evaluate> | null = null;
      try {
        orientation = orientationEngine.evaluate(
          merged as Parameters<typeof orientationEngine.evaluate>[0],
        );
      } catch {
        orientation = null;
      }

      const txResult = await db.$transaction(async (tx) => {
        const updated = await tx.member.update({
          where: { id: session.member.id },
          data: {
            ...tier1Data,
            ...prismaTier2,
            ...(tier2Keys.length > 0
              ? {
                  profileArchetype: generated.archetype,
                  tags: JSON.stringify(generated.tags),
                }
              : {}),
          },
          select: {
            lastName: true,
            phone: true,
            city: true,
            gender: true,
            threeMonthGoal: true,
            primaryDomain: true,
            level: true,
            goal: true,
            availability: true,
            learningStyle: true,
            mentoringInterest: true,
            profileArchetype: true,
            tags: true,
            updatedAt: true,
          },
        });
        if (tier2Keys.length > 0) {
          await (tx as unknown as {
            profileEditLog: {
              create: (a: unknown) => Promise<unknown>;
            };
          }).profileEditLog.create({
            data: { memberId: session.member.id, fields: tier2Keys },
          });
        }
        return updated;
      });

      if (tier2Keys.length > 0 && orientation) {
        try {
          await db.qualification.create({
            data: toQualificationData(session.member.id, orientation),
          });
        } catch {
          /* best-effort */
        }
      }
      void audit("member.profile-edit", "member", session.member.id, {
        tier1: Object.keys(tier1Data),
        tier2: tier2Keys,
      });

      return NextResponse.json({
        ok: true,
        message: "Modifications enregistrées.",
        updated: {
          lastName: txResult.lastName,
          phone: txResult.phone,
          city: txResult.city,
          gender: txResult.gender,
          threeMonthGoal: txResult.threeMonthGoal,
          ...(tier2Keys.length > 0
            ? {
                primaryDomain: txResult.primaryDomain,
                level: txResult.level,
                goal: txResult.goal,
                availability: txResult.availability,
                learningStyle: txResult.learningStyle,
                mentoringInterest: txResult.mentoringInterest,
                archetype: txResult.profileArchetype,
                tags: txResult.tags,
              }
            : {}),
        },
        ...(quota ? { quota: { ...quota, limit: PROFILE_EDIT_LIMIT } } : {}),
      });
    } catch (err) {
      console.error("[api/account/profile] update failed:", err);
      throw new AppError("Erreur lors de la mise à jour. Réessaie.", {
        status: 500,
        code: "UPDATE_FAILED",
      });
    }
  } catch (err) {
    return errorToResponse(err);
  }
}
