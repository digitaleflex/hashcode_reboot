import { redirect } from "next/navigation";

/**
 * /admin/setup DÉPRÉCIÉ — ancien flux d'invitation nominative (AdminUser).
 *
 * Source de vérité actuelle : `Member.adminRole` (accordé depuis
 * POST /api/admin/invite sur un membre existant). L'ancien flux
 * (jeton → /admin/setup → AdminUser) ne donnait aucun droit réel sur
 * l'espace admin et n'est plus alimenté (aucun email d'invitation envoyé).
 * On redirige vers la gestion des accès réelle au lieu d'afficher un
 * formulaire qui crée un compte sans droit.
 */
export default function AdminSetupDeprecatedPage() {
  redirect("/admin/members");
}
