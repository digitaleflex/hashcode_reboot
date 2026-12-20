import Link from "next/link";
import { KeyRound, ShieldCheck } from "lucide-react";
import { MonoLabel } from "@/components/reboot/shared";

/**
 * Sécurité du compte admin.
 *
 * L'accès admin = session MEMBRE (OTP email) + `Member.adminRole`. La 2FA
 * TOTP est portée par cette même session membre : lien vers l'enrôlement.
 * Les operators peuvent y être forcés via `ADMIN_REQUIRE_2FA=1`.
 */
export function AdminSecurity() {
  return (
    <section
      aria-label="Sécurité du compte"
      className="rounded-md border border-border/60 bg-card/40 p-4 sm:p-5"
    >
      <div className="mb-4 flex items-center gap-2">
        <KeyRound className="size-4 text-lime" aria-hidden />
        <MonoLabel className="text-muted-foreground">Sécurité du compte</MonoLabel>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-lime" aria-hidden />
          <div>
            <p className="text-sm font-medium text-foreground">
              Authentification à deux facteurs (TOTP)
            </p>
            <p className="mt-0.5 max-w-prose text-xs text-muted-foreground">
              Ajoute un code d&apos;application d&apos;authentification à ta
              connexion membre. Recommandé pour tous les admins, requis pour les
              operators si <code>ADMIN_REQUIRE_2FA=1</code>.
            </p>
          </div>
        </div>

        <Link
          href="/admin/setup-2fa"
          className="inline-flex min-h-[44px] items-center rounded-md bg-lime px-4 text-sm font-medium text-background hover:bg-lime/90"
        >
          Configurer la 2FA
        </Link>
      </div>
    </section>
  );
}
