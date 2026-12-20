import { redirect } from "next/navigation";
import { getSession } from "@/lib/account-auth";
import { db } from "@/lib/db";
import { buildAccountData } from "@/lib/account-data";
import { getTranslations } from "next-intl/server";
import { AccountHeader } from "@/app/[locale]/account/_components/AccountHeader";
import { ProfileSummary } from "../_components/ProfileSummary";
import { StatusCard } from "../_components/StatusCard";
import { GoalEditor } from "./_components/GoalEditor";
import { ShareProfile } from "./_components/ShareProfile";
import { AdvancedProfileSection } from "./_components/AdvancedProfileSection";
import {
  PROFILE_EDIT_LIMIT,
  PROFILE_EDIT_WINDOW_MS,
} from "@/lib/account-profile-edit";
import {
  computeReferralBadges,
  nextReferralBadge,
} from "@/lib/referral-badges";

export const dynamic = "force-dynamic";

/**
 * /dashboard/profile — vitrine membre + objectif éditable + profil avancé + partage public.
 */
export default async function DashboardProfilePage() {
  const t = await getTranslations("dashboard.profile");
  const session = await getSession();
  if (!session) redirect("/login?next=/dashboard/profile");

  const member = await db.member.findUnique({
    where: { id: session.member.id },
  });
  if (!member || member.deletedAt) redirect("/login?next=/dashboard/profile");

  const data = buildAccountData(member);

  const parseArr = (s: string | null): string[] => {
    try {
      const v = JSON.parse(s ?? "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  };

  const validatedReferrals = await db.referral.count({
    where: { referrerId: member.id, status: "validated" },
  });
  const badges = computeReferralBadges(validatedReferrals);
  const nextBadge = nextReferralBadge(validatedReferrals);

  // Quota Tier2 : 3x / 30j glissants.
  let used = 0;
  let nextAllowedAt: string | null = null;
  try {
    const since = new Date(Date.now() - PROFILE_EDIT_WINDOW_MS);
    const recent = await (db as unknown as {
      profileEditLog: {
        findMany: (a: unknown) => Promise<{ createdAt: Date }[]>;
      };
    }).profileEditLog.findMany({
      where: { memberId: member.id, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    used = recent.length;
    if (used >= PROFILE_EDIT_LIMIT && recent.length > 0) {
      nextAllowedAt = new Date(
        recent[0].createdAt.getTime() + PROFILE_EDIT_WINDOW_MS,
      ).toISOString();
    }
  } catch {
    used = 0;
  }

  return (
    <div className="mx-auto max-w-7xl w-full px-5 sm:px-8 lg:px-12 py-8 lg:py-10">
      <header>
        <h1 className="font-display font-bold text-2xl tracking-tight">
          {t("pageTitle")}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t("pageDescription")}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        <div className="lg:col-span-8 space-y-6">
          <AccountHeader
            member={data.member}
            profile={data.profile}
            status={data.status}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ProfileSummary profile={data.profile} member={data.member} />
            <StatusCard status={data.status} />
          </div>
          <section className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
            <h2 className="font-display font-bold text-base tracking-tight text-foreground mb-4">
              {t("goalSectionTitle")}
            </h2>
            <GoalEditor initialGoal={data.member.threeMonthGoal} />
          </section>
          <AdvancedProfileSection
            firstName={member.firstName}
            country={member.country}
            initial={{
              primaryDomain: member.primaryDomain ?? "",
              level: member.level ?? "",
              goal: member.goal ?? "",
              goalSituation: member.goalSituation ?? "",
              goalProjectStage: member.goalProjectStage ?? "",
              availability: member.availability ?? "",
              availabilityTimes: member.availabilityTimes ?? "",
              learningStyle: member.learningStyle ?? "",
              mentoringInterest: member.mentoringInterest ?? "",
              mentoringMaybeReason: member.mentoringMaybeReason ?? "",
              mentoringTypes: parseArr(member.mentoringTypes),
              mentoringFrequency: member.mentoringFrequency ?? "",
              mentoringDomain: member.mentoringDomain ?? "",
              budgetRange: member.budgetRange ?? "",
              threeMonthGoal: member.threeMonthGoal ?? "",
            }}
            quota={{ used, limit: PROFILE_EDIT_LIMIT, nextAllowedAt }}
          />
        </div>
        <aside className="lg:col-span-4 space-y-6">
          <section className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
            <h2 className="font-display font-bold text-base tracking-tight text-foreground mb-1">
              Badges de parrainage
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {validatedReferrals} parrainage{validatedReferrals > 1 ? "s" : ""} validé
              {validatedReferrals > 1 ? "s" : ""}
              {nextBadge ? ` · prochain : ${nextBadge.label} (${nextBadge.threshold})` : " · tous débloqués"}
            </p>
            <ul className="grid grid-cols-2 gap-2">
              {badges.map((b) => (
                <li
                  key={b.key}
                  className={`rounded-md border p-3 text-center text-xs ${
                    b.unlocked
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-border/60 text-muted-foreground"
                  }`}
                >
                  <div className="font-medium">{b.label}</div>
                  <div className="mt-0.5 opacity-70">{b.threshold} validé(s)</div>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-border/60 bg-card p-5 sm:p-6">
            <h2 className="font-display font-bold text-base tracking-tight text-foreground mb-4">
              {t("publicProfileSectionTitle")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("publicProfileDescription")}
            </p>
            <ShareProfile memberId={data.member.id} />
          </section>
        </aside>
      </div>
    </div>
  );
}
