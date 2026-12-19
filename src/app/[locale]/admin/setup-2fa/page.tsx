import { redirect } from "next/navigation";

/**
 * /admin/setup-2fa DÉPRÉCIÉ.
 *
 * La 2FA TOTP n'était branchée que sur l'ancienne instance nominative
 * (`AdminUser`/`hashcode-admin`), qui n'ouvre plus aucune route admin. Laisser
 * ce parcours actif donnerait une fausse assurance : on renvoie vers les
 * réglages, où l'état réel est affiché.
 */
export default function AdminSetup2faDeprecatedPage() {
  redirect("/admin/settings");
}
