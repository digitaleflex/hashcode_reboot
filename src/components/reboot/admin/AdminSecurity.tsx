import { KeyRound, ShieldOff } from "lucide-react";
import { MonoLabel } from "@/components/reboot/shared";

/**
 * Sécurité du compte admin.
 *
 * L'accès admin actuel = session MEMBRE (OTP email) + `Member.adminRole`.
 * La 2FA TOTP n'est branchée que sur l'ancienne instance nominative
 * (`AdminUser`), qui n'ouvre plus aucune route admin : l'exposer ici donnerait
 * une fausse assurance. Le forçage 2FA des operators est donc affiché comme
 * indisponible tant qu'un plan de migration + récupération n'est pas livré
 * (cf. docs/auth-admin.md §2FA).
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

      <div className="flex items-start gap-3">
        <ShieldOff className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div>
          <p className="text-sm font-medium text-foreground">
            Authentification à deux facteurs (2FA) —{" "}
            <span className="text-muted-foreground">non disponible</span>
          </p>
          <p className="mt-0.5 max-w-prose text-xs text-muted-foreground">
            L&apos;accès admin utilise la session membre (code OTP par email) et le rôle
            {" "}
            <code>Member.adminRole</code>. Le forçage 2FA des operators sera activé après
            un plan de migration et un parcours de récupération sûrs.
          </p>
        </div>
      </div>
    </section>
  );
}
