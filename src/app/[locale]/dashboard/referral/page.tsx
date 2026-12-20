"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, Gift, Share2, Trophy, Lock, CheckCircle2, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface ReferralBadge {
  key: string;
  label: string;
  threshold: number;
  unlocked: boolean;
}

interface ReferralData {
  ok: boolean;
  code: string;
  url: string;
  balance: number;
  totalReferrals: number;
  validatedReferrals: number;
  badges: ReferralBadge[];
  nextBadge: { key: string; label: string; threshold: number } | null;
  referrals: { name: string; status: string; createdAt: string }[];
  ledger: { delta: number; reason: string; createdAt: string }[];
}

interface LeaderboardData {
  ok: boolean;
  leaderboard: { rank: number; firstName: string; validatedCount: number; points: number }[];
  me: { rank: number | null; validatedCount: number; points: number };
}

const REASON_LABEL: Record<string, string> = {
  referral_validated: "Parrainage validé",
  reward_exchange: "Échange de récompense",
  admin_adjustment: "Ajustement admin",
};

export default function ReferralPage() {
  const { toast } = useToast();
  const [data, setData] = React.useState<ReferralData | null>(null);
  const [board, setBoard] = React.useState<LeaderboardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    try {
      const [d, b] = await Promise.all([
        fetch("/api/referral/balance", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/referral/leaderboard", { cache: "no-store" }).then((r) => r.json()),
      ]);
      setData(d);
      setBoard(b);
    } catch {
      /* garde les dernières données connues */
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
    // Rafraîchit quand le parrainage est validé ailleurs (autre onglet/admin).
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 30_000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const copy = async () => {
    if (!data?.url) return;
    try {
      await navigator.clipboard.writeText(data.url);
      toast({ title: "Lien copié !", description: "Partage-le avec tes amis." });
    } catch {
      toast({ title: "Erreur", description: "Copie manuelle nécessaire.", variant: "destructive" });
    }
  };

  const shareWhatsApp = () => {
    if (!data?.url) return;
    const text = encodeURIComponent(`Rejoins HASHCODE REBOOT, la communauté tech ! ${data.url}`);
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  if (loading) {
    return <div className="p-6 text-muted-foreground">Chargement…</div>;
  }
  if (!data?.ok) {
    return <div className="p-6 text-muted-foreground">Impossible de charger les données de parrainage.</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">Parrainage</h1>
      <p className="text-muted-foreground">
        Invite tes amis à rejoindre HASHCODE REBOOT et gagne des points échangeables contre des
        ressources, formations et séances de mentorat.
      </p>

      <div className="rounded-md border border-border/60 bg-card p-4 space-y-3">
        <div className="mono-label text-xs text-muted-foreground">TON LIEN DE PARRAINAGE</div>
        <div className="flex items-center gap-2">
          <input
            readOnly
            value={data.url}
            className="flex-1 h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          />
          <button
            onClick={copy}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-md border border-border bg-card text-foreground hover:border-lime/60 transition-colors"
          >
            <Copy className="size-4" /> Copier
          </button>
        </div>
        <button
          onClick={shareWhatsApp}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-md bg-lime text-black hover:bg-lime/90 transition-colors"
        >
          <Share2 className="size-4" /> Partager sur WhatsApp
        </button>

        <details className="pt-1">
          <summary className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <QrCode className="size-4" aria-hidden />
            Afficher le QR code
          </summary>
          <div className="mt-3 flex justify-center rounded-md bg-white p-3">
            <QRCodeSVG value={data.url} size={160} aria-label="QR code du lien de parrainage" />
          </div>
        </details>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border/60 bg-card p-3 text-center">
          <div className="text-2xl font-bold text-foreground">{data.totalReferrals}</div>
          <div className="mono-label text-xs text-muted-foreground">Invités</div>
        </div>
        <div className="rounded-md border border-border/60 bg-card p-3 text-center">
          <div className="text-2xl font-bold text-lime">{data.validatedReferrals}</div>
          <div className="mono-label text-xs text-muted-foreground">Validés</div>
        </div>
        <div className="rounded-md border border-border/60 bg-card p-3 text-center">
          <div className="text-2xl font-bold text-foreground">{data.balance}</div>
          <div className="mono-label text-xs text-muted-foreground">Points</div>
        </div>
      </div>

      <Link
        href="/dashboard/rewards"
        className="flex items-center justify-between rounded-md border border-lime/40 bg-lime/5 p-4 text-sm text-foreground hover:bg-lime/10 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Gift className="size-4 text-lime" aria-hidden />
          Échanger mes points contre des récompenses
        </span>
        <span className="text-lime">→</span>
      </Link>

      {/* Badges */}
      <div className="rounded-md border border-border/60 bg-card p-4">
        <div className="mono-label text-xs text-muted-foreground mb-3">BADGES</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {data.badges.map((b) => (
            <div
              key={b.key}
              className={cn(
                "flex flex-col items-center gap-1 rounded-md border p-3 text-center",
                b.unlocked
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-border/60 bg-card/40 text-muted-foreground",
              )}
              title={b.unlocked ? "Débloqué" : `${b.threshold} parrainage(s) validé(s) requis`}
            >
              {b.unlocked ? (
                <CheckCircle2 className="size-5" aria-hidden />
              ) : (
                <Lock className="size-5" aria-hidden />
              )}
              <span className="text-xs font-medium leading-tight">{b.label}</span>
              <span className="text-[10px] opacity-70">{b.threshold} validé(s)</span>
            </div>
          ))}
        </div>
        {data.nextBadge && (
          <p className="mt-3 text-xs text-muted-foreground">
            Prochain badge : <strong className="text-foreground">{data.nextBadge.label}</strong> à{" "}
            {data.nextBadge.threshold} parrainage(s) validé(s).
          </p>
        )}
      </div>

      {/* Leaderboard */}
      {board?.ok && (
        <div className="rounded-md border border-border/60 bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="mono-label text-xs text-muted-foreground">CLASSEMENT</div>
            {board.me.rank && (
              <span className="text-xs text-muted-foreground">
                Ton rang : <strong className="text-foreground">#{board.me.rank}</strong>
              </span>
            )}
          </div>
          {board.leaderboard.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun parrainage validé pour le moment. Sois le premier !
            </p>
          ) : (
            <ol className="space-y-2">
              {board.leaderboard.map((row) => (
                <li key={row.rank} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-foreground">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                        row.rank <= 3 ? "bg-lime/15 text-lime" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {row.rank <= 3 ? <Trophy className="size-3.5" aria-hidden /> : row.rank}
                    </span>
                    {row.firstName}
                  </span>
                  <span className="text-muted-foreground">
                    {row.validatedCount} validé(s) · <span className="text-foreground">{row.points} pts</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      {data.referrals.length > 0 && (
        <div className="rounded-md border border-border/60 bg-card p-4">
          <div className="mono-label text-xs text-muted-foreground mb-3">TES PARRAINAGES</div>
          <ul className="space-y-2">
            {data.referrals.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-foreground">{r.name}</span>
                <span className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString("fr-FR")}
                  </span>
                  <span className={r.status === "validated" ? "text-lime" : "text-muted-foreground"}>
                    {r.status === "validated" ? "Validé ✓" : "En attente"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.ledger.length > 0 && (
        <div className="rounded-md border border-border/60 bg-card p-4">
          <div className="mono-label text-xs text-muted-foreground mb-3">HISTORIQUE DES POINTS</div>
          <ul className="space-y-2">
            {data.ledger.map((l, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{REASON_LABEL[l.reason] ?? l.reason}</span>
                <span className={l.delta > 0 ? "text-lime font-semibold" : "text-destructive font-semibold"}>
                  {l.delta > 0 ? "+" : ""}
                  {l.delta}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
