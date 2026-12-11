"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MonoLabel, RebootButton } from "@/components/reboot/shared";
import { fetchJson } from "@/components/reboot/admin/lib/fetchJson";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Loader2, Gift } from "lucide-react";

interface Reward {
  id: string;
  key: string;
  name: string;
  description: string;
  costPoints: number;
  stock: number;
  isActive: boolean;
}

interface Exchange {
  id: string;
  createdAt: string;
  delta: number;
  memberName: string;
  memberEmail: string;
  rewardKey: string | null;
  rewardName: string | null;
}

const emptyForm = { key: "", name: "", description: "", costPoints: 100, stock: -1, isActive: true };

export default function AdminRewardsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [rewards, setRewards] = React.useState<Reward[]>([]);
  const [exchanges, setExchanges] = React.useState<Exchange[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [form, setForm] = React.useState(emptyForm);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const handleSessionExpired = React.useCallback(() => {
    router.push("/admin/login");
  }, [router]);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const { res, data, code } = await fetchJson("/api/admin/rewards", { cache: "no-store" });
      if (res.status === 401 || code === "UNAUTHORIZED") {
        handleSessionExpired();
        return;
      }
      if (res.ok && data?.ok) {
        setRewards(data.rewards ?? []);
        setExchanges(data.exchanges ?? []);
      }
    } catch {
      /* silencieux */
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const startEdit = (r: Reward) => {
    setEditingId(r.id);
    setForm({
      key: r.key,
      name: r.name,
      description: r.description,
      costPoints: r.costPoints,
      stock: r.stock,
      isActive: r.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const save = async () => {
    if (saving) return;
    if (!form.key.trim() || !form.name.trim() || form.costPoints < 1) {
      toast({ title: "Erreur", description: "Clé, nom et coût (> 0) requis.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/rewards/${editingId}` : "/api/admin/rewards";
      const { res, data, error } = await fetchJson(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId
            ? {
                name: form.name.trim(),
                description: form.description.trim(),
                costPoints: Number(form.costPoints),
                stock: Number(form.stock),
                isActive: form.isActive,
              }
            : {
                key: form.key.trim().toLowerCase(),
                name: form.name.trim(),
                description: form.description.trim(),
                costPoints: Number(form.costPoints),
                stock: Number(form.stock),
                isActive: form.isActive,
              },
        ),
      });
      if (!res.ok) {
        toast({ title: "Erreur", description: error ?? "Enregistrement impossible.", variant: "destructive" });
        return;
      }
      toast({ title: editingId ? "Récompense mise à jour" : "Récompense créée", description: (data?.reward?.name as string) ?? "" });
      cancelEdit();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Supprimer « ${name} » ? L'historique des échanges est conservé.`)) return;
    const { res, error } = await fetchJson(`/api/admin/rewards/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Erreur", description: error ?? "Suppression impossible.", variant: "destructive" });
      return;
    }
    toast({ title: "Récompense supprimée" });
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Récompenses</h1>
        <p className="text-sm text-muted-foreground">
          Catalogue échangeable contre les points de parrainage. Stock -1 = illimité.
        </p>
      </div>

      {/* Formulaire */}
      <div className="rounded-md border border-border/60 bg-card/40 p-4 sm:p-5">
        <MonoLabel className="text-muted-foreground">
          {editingId ? "Modifier la récompense" : "Nouvelle récompense"}
        </MonoLabel>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Clé (unique, minuscules)</span>
            <input
              value={form.key}
              onChange={(e) => setForm({ ...form, key: e.target.value })}
              disabled={editingId !== null}
              placeholder="formation-premium"
              className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground disabled:opacity-50"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Nom</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Formation premium"
              className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="text-muted-foreground">Description</span>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Accès à la formation…"
              className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Coût (points)</span>
            <input
              type="number"
              min={1}
              value={form.costPoints}
              onChange={(e) => setForm({ ...form, costPoints: Number(e.target.value) })}
              className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Stock (-1 = illimité)</span>
            <input
              type="number"
              min={-1}
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
              className="h-9 rounded-md border border-border bg-card px-3 text-sm text-foreground"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="size-4"
            />
            Active (visible du catalogue membre)
          </label>
        </div>
        <div className="mt-4 flex gap-2">
          <RebootButton size="sm" onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : editingId ? <Pencil className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
            <span>{editingId ? "Enregistrer" : "Créer"}</span>
          </RebootButton>
          {editingId && (
            <RebootButton size="sm" variant="outline" onClick={cancelEdit}>
              <span>Annuler</span>
            </RebootButton>
          )}
        </div>
      </div>

      {/* Liste */}
      <div className="rounded-md border border-border/60 bg-card/40 p-4 sm:p-5">
        <MonoLabel className="text-muted-foreground">Catalogue ({rewards.length})</MonoLabel>
        {loading ? (
          <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
        ) : rewards.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aucune récompense. Créez-en une ci-dessus.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {rewards.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-card p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Gift className="size-4 text-lime shrink-0" aria-hidden />
                    <span className="font-medium text-foreground">{r.name}</span>
                    {!r.isActive && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">inactive</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <span className="font-mono">{r.key}</span> · {r.costPoints} pts ·{" "}
                    {r.stock < 0 ? "stock illimité" : `${r.stock} en stock`}
                    {r.description ? ` · ${r.description}` : ""}
                  </div>
                </div>
                <div className="flex gap-2">
                  <RebootButton size="sm" variant="outline" onClick={() => startEdit(r)}>
                    <Pencil className="size-4" aria-hidden />
                    <span>Modifier</span>
                  </RebootButton>
                  <RebootButton size="sm" variant="ghost" onClick={() => void remove(r.id, r.name)}>
                    <Trash2 className="size-4" aria-hidden />
                    <span>Supprimer</span>
                  </RebootButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Historique échanges */}
      <div className="rounded-md border border-border/60 bg-card/40 p-4 sm:p-5">
        <MonoLabel className="text-muted-foreground">Derniers échanges ({exchanges.length})</MonoLabel>
        {exchanges.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aucun échange pour le moment.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {exchanges.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm border-b border-border/40 pb-2 last:border-0">
                <span className="text-foreground">
                  {e.memberName} <span className="text-muted-foreground">({e.memberEmail})</span>
                </span>
                <span className="text-muted-foreground">
                  {e.rewardName ?? "récompense supprimée"} ·{" "}
                  <span className="font-semibold text-foreground">{e.delta} pts</span> ·{" "}
                  {new Date(e.createdAt).toLocaleDateString("fr-FR")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
