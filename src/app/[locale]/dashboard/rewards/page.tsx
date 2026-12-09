"use client";

import * as React from "react";
import { Gift, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface RewardItem {
  id: string;
  key: string;
  name: string;
  description: string;
  costPoints: number;
  stock: number;
}

export default function RewardsPage() {
  const { toast } = useToast();
  const [rewards, setRewards] = React.useState<RewardItem[]>([]);
  const [balance, setBalance] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [exchanging, setExchanging] = React.useState<string | null>(null);
  const [confirmId, setConfirmId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rewards", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setRewards(data.rewards ?? []);
        setBalance(data.balance ?? 0);
      }
    } catch {
      /* silencieux */
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const exchange = async (id: string) => {
    setExchanging(id);
    try {
      const res = await fetch("/api/rewards/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId: id }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        toast({
          title: "Échange impossible",
          description: data?.error ?? "Réessaie plus tard.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Échange confirmé !",
        description: `« ${data.reward?.name} » — nouveau solde : ${data.newBalance} pts. L'équipe te contactera.`,
      });
      setConfirmId(null);
      await load();
    } finally {
      setExchanging(null);
    }
  };

  if (loading) {
    return <div className="p-6 text-muted-foreground">Chargement…</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">Récompenses</h1>
      <p className="text-muted-foreground">
        Échange tes points de parrainage contre des ressources, formations et séances de mentorat.
      </p>

      <div className="rounded-md border border-border/60 bg-card p-4 text-center">
        <div className="mono-label text-xs text-muted-foreground">TON SOLDE</div>
        <div className="text-3xl font-bold text-foreground">{balance ?? 0}</div>
        <div className="mono-label text-xs text-muted-foreground">points</div>
      </div>

      {rewards.length === 0 ? (
        <p className="text-muted-foreground">Aucune récompense disponible pour le moment.</p>
      ) : (
        <ul className="space-y-3">
          {rewards.map((r) => {
            const affordable = (balance ?? 0) >= r.costPoints;
            const confirming = confirmId === r.id;
            return (
              <li key={r.id} className="rounded-md border border-border/60 bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Gift className="size-4 text-lime shrink-0" aria-hidden />
                      <span className="font-medium text-foreground">{r.name}</span>
                    </div>
                    {r.description && (
                      <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {r.costPoints} pts{r.stock >= 0 ? ` · ${r.stock} restant(s)` : ""}
                    </p>
                  </div>
                </div>
                {!confirming ? (
                  <button
                    onClick={() => setConfirmId(r.id)}
                    disabled={!affordable}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 h-9 rounded-md bg-lime text-black hover:bg-lime/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
                  >
                    {affordable ? "Échanger" : `Il te manque ${r.costPoints - (balance ?? 0)} pts`}
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-foreground">
                      Confirmer l'échange de « {r.name} » pour {r.costPoints} pts ?
                    </span>
                    <button
                      onClick={() => void exchange(r.id)}
                      disabled={exchanging === r.id}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-md bg-lime text-black hover:bg-lime/90 transition-colors disabled:opacity-50 text-sm font-medium"
                    >
                      {exchanging === r.id && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      Confirmer
                    </button>
                    <button
                      onClick={() => setConfirmId(null)}
                      className="inline-flex items-center px-3 h-9 rounded-md border border-border text-sm text-muted-foreground hover:text-foreground"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
