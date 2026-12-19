"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, CheckCircle2, Copy, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { RebootButton, MonoLabel } from "@/components/reboot/shared";

/**
 * Enrôlement 2FA TOTP sur la session MEMBRE (source unique de l'accès admin).
 *
 * - génère le secret + les codes de secours via Better Auth ;
 * - le QR est rendu localement (aucun service tiers) ;
 * - valide un premier code avant activation ;
 * - permet aussi la désactivation.
 *
 * Le forçage des operators est contrôlé par ADMIN_REQUIRE_2FA dans le layout.
 */
export default function AdminSetup2faPage() {
  const router = useRouter();
  const [checking, setChecking] = React.useState(true);
  const [enabled, setEnabled] = React.useState(false);
  const [totpURI, setTotpURI] = React.useState<string | null>(null);
  const [backupCodes, setBackupCodes] = React.useState<string[]>([]);
  const [savedCodes, setSavedCodes] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await authClient.getSession();
        if (cancelled) return;
        if (!data?.user) {
          router.replace("/login?next=%2Fadmin%2Fsetup-2fa");
          return;
        }
        setEnabled(Boolean((data.user as { twoFactorEnabled?: boolean }).twoFactorEnabled));
      } catch {
        if (!cancelled) setError("Impossible de vérifier ta session.");
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = await authClient.twoFactor.enable({ method: "totp" });
      if (err || !data) {
        setError(err?.message ?? "Génération impossible.");
        return;
      }
      if (data.method !== "totp") {
        setError("Méthode 2FA inattendue.");
        return;
      }
      setTotpURI(data.totpURI);
      setBackupCodes(data.backupCodes ?? []);
    } catch {
      setError("Génération impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function validate(e: React.FormEvent) {
    e.preventDefault();
    if (code.replace(/\D/g, "").length !== 6) {
      setError("Saisis le code à 6 chiffres de ton application.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await authClient.twoFactor.verifyTotp({
        code: code.replace(/\D/g, ""),
      });
      if (err) {
        setError(err.message ?? "Code invalide.");
        return;
      }
      setEnabled(true);
      setDone(true);
      setTotpURI(null);
      setBackupCodes([]);
    } catch {
      setError("Vérification impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await authClient.twoFactor.disable({});
      if (err) {
        setError(err.message ?? "Désactivation impossible.");
        return;
      }
      setEnabled(false);
      setDone(false);
    } catch {
      setError("Désactivation impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard indisponible */
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Authentification à deux facteurs
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ajoute un code TOTP à ta connexion membre. Recommandé pour tous les
          admins, obligatoire pour les operators si{" "}
          <code className="font-mono text-xs">ADMIN_REQUIRE_2FA=1</code>.
        </p>
      </header>

      {checking ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Vérification de ta session…
        </p>
      ) : (
        <section className="rounded-md border border-border/60 bg-card/40 p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="size-4 text-lime" aria-hidden />
            <MonoLabel className="text-muted-foreground">Statut</MonoLabel>
          </div>

          <p className="mt-3 flex items-center gap-2 text-sm">
            {enabled ? (
              <>
                <ShieldCheck className="size-5 text-lime" aria-hidden />
                <span className="text-lime">2FA activée</span>
              </>
            ) : (
              <>
                <AlertCircle className="size-5 text-amber-400" aria-hidden />
                <span className="text-muted-foreground">2FA désactivée</span>
              </>
            )}
          </p>

          {error && (
            <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          {done && (
            <p className="mt-3 flex items-center gap-2 text-sm text-lime">
              <CheckCircle2 className="size-4" aria-hidden />
              2FA activée. Conserve tes codes de secours en lieu sûr.
            </p>
          )}

          {/* Activation */}
          {!enabled && !totpURI && (
            <RebootButton onClick={() => void generate()} disabled={busy} className="mt-4 gap-2">
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Générer le QR code
            </RebootButton>
          )}

          {!enabled && totpURI && (
            <div className="mt-5 space-y-5">
              <div>
                <p className="text-sm font-medium">1. Scanne ce QR code</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Avec Google Authenticator, 1Password, Authy ou équivalent.
                </p>
                <div className="mt-3 inline-block rounded-md bg-white p-3">
                  <QRCodeSVG value={totpURI} size={168} />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">2. Sauvegarde tes codes de secours</p>
                  <button
                    type="button"
                    onClick={() => void copyCodes()}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-lime"
                  >
                    <Copy className="size-3.5" aria-hidden />
                    {copied ? "Copié" : "Copier"}
                  </button>
                </div>
                <ul className="mt-2 grid grid-cols-2 gap-1 rounded-md border border-border/60 bg-background/60 p-3 font-mono text-xs">
                  {backupCodes.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <label className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={savedCodes}
                    onChange={(e) => setSavedCodes(e.target.checked)}
                    className="mt-0.5"
                  />
                  J&apos;ai sauvegardé mes codes de secours en lieu sûr.
                </label>
              </div>

              <form onSubmit={validate} className="space-y-3">
                <div>
                  <label htmlFor="totp-code" className="text-sm font-medium">
                    3. Valide un premier code
                  </label>
                  <input
                    id="totp-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                    disabled={!savedCodes || busy}
                    placeholder="123456"
                    className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-lg tracking-[0.4em] focus:border-lime focus:outline-none focus:ring-1 focus:ring-lime disabled:opacity-50"
                  />
                </div>
                <RebootButton
                  type="submit"
                  disabled={!savedCodes || busy || code.length !== 6}
                  className="gap-2"
                >
                  {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                  Activer la 2FA
                </RebootButton>
              </form>
            </div>
          )}

          {/* Désactivation */}
          {enabled && (
            <RebootButton
              variant="outline"
              onClick={() => void disable()}
              disabled={busy}
              className="mt-4 gap-2"
            >
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Désactiver la 2FA
            </RebootButton>
          )}
        </section>
      )}

      <Link
        href="/admin"
        className="inline-flex min-h-[44px] items-center text-sm text-muted-foreground hover:text-foreground"
      >
        Retour à l&apos;espace admin
      </Link>
    </div>
  );
}
