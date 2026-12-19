"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Link, useRouter } from "@/i18n/routing";
import { sanitizeNext } from "@/lib/auth-ui";
import { authClient } from "@/lib/auth/client";
import { Loader2 } from "lucide-react";

export const dynamic = "force-dynamic";

/**
 * Second facteur après un login OTP réussi, quand `twoFactorRedirect` est
 * renvoyé par Better Auth. Accepte un code TOTP ou un code de secours.
 */
function Verify2faBody() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = sanitizeNext(searchParams.get("next"));

  const [code, setCode] = React.useState("");
  const [useBackup, setUseBackup] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: err } = useBackup
        ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
        : await authClient.twoFactor.verifyTotp({ code: code.replace(/\D/g, "") });

      if (err) {
        setError(err.message ?? "Code invalide.");
        return;
      }
      router.push(next);
      router.refresh();
    } catch {
      setError("Vérification impossible. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      step={2}
      title="Vérification en deux étapes"
      subtitle="Saisis le code de ton application d'authentification pour finaliser la connexion."
      backHref={`/login?next=${encodeURIComponent(next)}`}
      backLabel="Retour à la connexion"
    >
      <form onSubmit={submit} className="w-full space-y-4">
        <div>
          <label
            htmlFor="twofa-code"
            className="mono-label mb-1 block text-xs text-muted-foreground"
          >
            {useBackup ? "Code de secours" : "Code à 6 chiffres"}
          </label>
          <input
            id="twofa-code"
            autoFocus
            inputMode={useBackup ? "text" : "numeric"}
            autoComplete="one-time-code"
            maxLength={useBackup ? 24 : 6}
            value={code}
            onChange={(e) =>
              setCode(useBackup ? e.target.value : e.target.value.replace(/\D/g, ""))
            }
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-lg tracking-[0.3em] focus:border-lime focus:outline-none focus:ring-1 focus:ring-lime"
            placeholder={useBackup ? "xxxx-xxxx" : "123456"}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-lime font-medium text-background transition-colors hover:bg-lime/90 disabled:opacity-50"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Vérifier
        </button>

        <button
          type="button"
          onClick={() => {
            setUseBackup((v) => !v);
            setCode("");
            setError(null);
          }}
          className="w-full text-center text-xs text-muted-foreground underline decoration-lime/60 underline-offset-4 hover:text-foreground"
        >
          {useBackup
            ? "Utiliser l'application d'authentification"
            : "Utiliser un code de secours"}
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Pas d&apos;accès à ton second facteur ?{" "}
          <Link href="/login" className="underline decoration-lime/60 underline-offset-4">
            Reconnecte-toi
          </Link>{" "}
          ou contacte un operator pour une réinitialisation.
        </p>
      </form>
    </AuthLayout>
  );
}

function Verify2faFallback() {
  return (
    <AuthLayout step={2} title="Vérification en deux étapes" backHref="/login">
      <p className="text-center text-sm text-muted-foreground">Chargement…</p>
    </AuthLayout>
  );
}

export default function Verify2faPage() {
  return (
    <React.Suspense fallback={<Verify2faFallback />}>
      <Verify2faBody />
    </React.Suspense>
  );
}
