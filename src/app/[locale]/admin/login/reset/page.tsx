import { redirect } from "next/navigation";

/**
 * /admin/login/reset DÉPRÉCIÉ.
 *
 * Le login nominatif email + mot de passe n'ouvre plus l'espace admin :
 * l'authentification est la session membre (OTP email) via /login. On évite
 * de maintenir un second parcours de réinitialisation trompeur.
 */
export default function AdminLoginResetDeprecatedPage() {
  redirect("/login");
}
