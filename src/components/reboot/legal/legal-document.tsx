import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export type LegalDocument = "terms" | "privacy" | "mentions" | "cookies";

const NAV: Record<LegalDocument, LegalDocument[]> = {
  terms: ["mentions", "privacy", "cookies"],
  privacy: ["mentions", "terms", "cookies"],
  mentions: ["privacy", "terms", "cookies"],
  cookies: ["mentions", "privacy", "terms"],
};

const SLUG: Record<LegalDocument, string> = {
  terms: "/cgu",
  privacy: "/confidentialite",
  mentions: "/mentions-legales",
  cookies: "/cookies",
};

// Identité fournie par l'exploitant (décembre 2026).
export const CONTACT_EMAIL = "contact@eflex.app";
export const EDITOR_NAME = "EFLEX";
export const EDITOR_FORM = "Entreprise individuelle (commerçant personne physique)";
export const OPERATOR_NAME = "Eurin d'ALMEIDA";
export const EDITOR_ADDRESS = "Abomey-Calavi, Bénin";
export const EDITOR_RCCM = "RB/ABC/24 A 100826 du 17/01/2024";
export const EDITOR_IFU = "0202374050989";
export const EDITOR_CNSS = "02023740509891";
export const PROJECT_NAME = "HASHCODE REBOOT";
export const LAST_UPDATE = "9 décembre 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

function Ul({ items }: { items: string[] }) {
  return (
    <ul className="ml-5 list-disc space-y-1">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function Mail() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-lime underline underline-offset-4">
      {CONTACT_EMAIL}
    </a>
  );
}

export async function LegalDocument({ doc }: { doc: LegalDocument }) {
  const t = await getTranslations("legalPending");

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="mb-8 inline-flex min-h-[44px] items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("backHome")}
        </Link>

        <header className="mb-10">
          <span className="mono-label inline-flex items-center gap-2 rounded-sm border border-lime/40 bg-lime/5 px-2 py-0.5 text-lime">
            <span className="size-1 rounded-full bg-lime" aria-hidden />
            {t("badge")}
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t(`docs.${doc}.title`)}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Dernière mise à jour : {LAST_UPDATE}
          </p>
        </header>

        <article className="prose-legal">
          {doc === "mentions" && <Mentions />}
          {doc === "terms" && <Terms />}
          {doc === "privacy" && <Privacy />}
          {doc === "cookies" && <Cookies />}
        </article>

        <nav
          aria-label={t("navAria")}
          className="mt-12 border-t border-border pt-8"
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {NAV[doc].map((target) => (
              <li key={target}>
                <Link
                  href={SLUG[target] as never}
                  className="inline-flex min-h-[44px] items-center text-muted-foreground transition-colors hover:text-lime"
                >
                  {t(`nav.${target}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </main>
  );
}

function Mentions() {
  return (
    <>
      <Section title="Éditeur du site">
        <P>
          Le site {PROJECT_NAME} est édité par <strong>{EDITOR_NAME}</strong>,{" "}
          {EDITOR_FORM}, exploitée par <strong>{OPERATOR_NAME}</strong>,
          domiciliée à {EDITOR_ADDRESS}.
        </P>
        <Ul
          items={[
            `Registre du commerce (RCCM) : ${EDITOR_RCCM}`,
            `Identifiant fiscal unique (IFU) : ${EDITOR_IFU}`,
            `CNSS employeur : ${EDITOR_CNSS}`,
          ]}
        />
        <P>
          Email de contact : <Mail />
        </P>
        <P>
          « {PROJECT_NAME} » est le nom d&apos;usage du projet communautaire
          (orientation dev, cyber & IA) exploité par {EDITOR_NAME}.
        </P>
      </Section>
      <Section title="Directeur de la publication">
        <P>
          {OPERATOR_NAME}, exploitant de {EDITOR_NAME}.
        </P>
      </Section>
      <Section title="Hébergement">
        <P>
          Le site est hébergé sur un serveur privé administré par
          l&apos;éditeur. Les sauvegardes chiffrées sont conservées hors site.
        </P>
      </Section>
      <Section title="Propriété intellectuelle">
        <P>
          L&apos;ensemble des contenus (textes, graphismes, logos, code source)
          est la propriété de l&apos;éditeur, sauf mention contraire. Toute
          reproduction, représentation ou diffusion, totale ou partielle, sans
          autorisation écrite préalable est interdite.
        </P>
      </Section>
      <Section title="Responsabilité">
        <P>
          L&apos;éditeur s&apos;efforce de fournir des informations exactes mais
          ne peut garantir l&apos;absence d&apos;erreurs ni une disponibilité
          ininterrompue. Les liens vers des services tiers (dont les groupes
          WhatsApp communautaires) relèvent de la responsabilité de leurs
          éditeurs respectifs.
        </P>
      </Section>
      <Section title="Droit applicable et juridictions">
        <P>
          Les présentes mentions sont soumises au droit béninois. Tout litige
          relève des juridictions compétentes du Bénin (domicile de
          l&apos;éditeur : Abomey-Calavi).
        </P>
      </Section>
    </>
  );
}

function Terms() {
  return (
    <>
      <Section title="Objet">
        <P>
          Les présentes conditions générales d&apos;utilisation (CGU) régissent
          l&apos;accès et l&apos;utilisation de la plateforme {PROJECT_NAME},
          service gratuit d&apos;orientation, de profilage et de mise en
          relation communautaire autour du développement web, de la
          cybersécurité et de l&apos;intelligence artificielle, exploité par{" "}
          {EDITOR_NAME} ({EDITOR_FORM}, RCCM {EDITOR_RCCM}).
        </P>
      </Section>
      <Section title="Accès au service et gratuité">
        <P>
          L&apos;accès à la plateforme est gratuit et sans engagement. Certaines
          fonctionnalités (profilage, tableau de bord, ateliers, événements)
          nécessitent la création d&apos;un compte via une adresse email valide
          (code de connexion à usage unique, sans mot de passe).
        </P>
        <P>
          Chaque personne ne peut détenir qu&apos;un seul compte et
          s&apos;engage à fournir des informations exactes.
        </P>
      </Section>
      <Section title="Utilisation acceptable">
        <P>Il est notamment interdit de :</P>
        <Ul
          items={[
            "usurper l'identité d'autrui ou créer de faux profils",
            "envoyer du spam, prospecter ou harceler les membres",
            "extraire massivement les données (scraping) ou contourner les protections anti-abus",
            "publier des contenus illicites, haineux ou portant atteinte aux droits d'autrui",
            "perturber le fonctionnement du service",
          ]}
        />
        <P>
          Tout manquement peut entraîner la suspension ou la suppression du
          compte, après information de l&apos;utilisateur.
        </P>
      </Section>
      <Section title="Ateliers, événements et mentorat">
        <P>
          L&apos;inscription aux ateliers, événements et sessions de mentorat
          se fait via le tableau de bord (réservation, participation). Les
          places peuvent être limitées ; l&apos;éditeur peut annuler ou
          reporter une session et en informe les inscrits.
        </P>
      </Section>
      <Section title="Compte, suspension et suppression">
        <P>
          L&apos;utilisateur peut supprimer son compte et ses données à tout
          moment depuis son espace (paramètres) ou par email à <Mail />. La
          suppression entraîne l&apos;effacement des données personnelles
          conformément à la politique de confidentialité (hors données que la
          loi impose de conserver).
        </P>
      </Section>
      <Section title="Données personnelles">
        <P>
          Le traitement des données personnelles est décrit dans la{" "}
          <a href="/confidentialite" className="text-lime underline underline-offset-4">
            politique de confidentialité
          </a>
          . L&apos;utilisateur dispose d&apos;un droit d&apos;accès, de
          rectification, d&apos;effacement et d&apos;opposition, ainsi que du
          droit de déposer une réclamation auprès de l&apos;APDP (Bénin).
        </P>
      </Section>
      <Section title="Responsabilité">
        <P>
          Le service est fourni en obligation de moyens. L&apos;éditeur ne
          garantit ni l&apos;adéquation des recommandations à chaque situation
          individuelle, ni une disponibilité ininterrompue, ni l&apos;absence
          d&apos;erreurs. L&apos;utilisation du service se fait aux risques de
          l&apos;utilisateur, dans les limites du droit béninois applicable aux
          consommateurs.
        </P>
      </Section>
      <Section title="Modification des CGU">
        <P>
          L&apos;éditeur peut modifier les présentes CGU. Les utilisateurs sont
          informés des modifications substantielles avant leur entrée en
          vigueur ; la poursuite de l&apos;utilisation vaut acceptation.
        </P>
      </Section>
      <Section title="Droit applicable et litiges">
        <P>
          Les présentes CGU sont soumises au droit béninois (dont la loi
          n°2017-20 du 20 avril 2018 portant Code du numérique). En cas de
          litige, une résolution amiable sera recherchée prioritairement via{" "}
          <Mail /> ; à défaut, les tribunaux compétents du Bénin seront saisis.
        </P>
      </Section>
    </>
  );
}

function Privacy() {
  return (
    <>
      <Section title="Responsable du traitement">
        <P>
          Le responsable du traitement des données personnelles est{" "}
          <strong>
            {EDITOR_NAME} ({OPERATOR_NAME})
          </strong>
          , domiciliée à {EDITOR_ADDRESS}, contactable à <Mail />.
        </P>
        <P>
          Le traitement est mis en œuvre conformément à la loi n°2017-20 du 20
          avril 2018 portant Code du numérique en République du Bénin (livre V
          : protection des données à caractère personnel).
        </P>
      </Section>
      <Section title="Données collectées">
        <P>Nous collectons les données suivantes :</P>
        <Ul
          items={[
            "Identité et profil : prénom, email, pays, ville, domaine, niveau, objectif, rythme, style d'apprentissage, intérêt pour le mentorat, budget indicatif",
            "Numéro WhatsApp (optionnel, pour rejoindre la communauté)",
            "Données techniques : adresse IP, agent utilisateur, sessions de connexion (cookies)",
            "Données d'usage : progression (ateliers, quiz, missions), participations aux événements, consentements tracés",
          ]}
        />
      </Section>
      <Section title="Finalités et bases légales">
        <Ul
          items={[
            "Création et gestion du compte (envoi du code d'accès) — exécution du service",
            "Orientation et recommandations (atelier, mentorat) — exécution du service et consentement",
            "Communications liées au service (invitations, relances) — consentement",
            "Sécurité et lutte anti-abus (rate-limit, détection de fraude) — intérêt légitime",
            "Obligations légales (réponse aux autorités) — obligation légale",
          ]}
        />
      </Section>
      <Section title="Conservation">
        <Ul
          items={[
            "Compte actif : données conservées tant que le compte existe",
            "Brouillons de profil : 30 jours après conversion, 90 jours après abandon relancé",
            "Mesures d'audience et logs techniques : 13 mois maximum",
            "Preuves de consentement et journaux d'audit : conservés pour la traçabilité légale",
          ]}
        />
        <P>
          À la suppression du compte, les données personnelles sont effacées
          (hors obligations légales de conservation).
        </P>
      </Section>
      <Section title="Vos droits">
        <P>
          Vous disposez d&apos;un droit d&apos;accès, de rectification,
          d&apos;effacement, d&apos;opposition et de portabilité (export complet
          disponible depuis le tableau de bord, fonction « Exporter mes
          données »). Exercez-les à <Mail /> — réponse sous un mois.
        </P>
        <P>
          En cas de désaccord, vous pouvez déposer une réclamation auprès de
          l&apos;Autorité de Protection des Données à caractère Personnel
          (APDP) du Bénin — Cotonou, www.apdp.bj.
        </P>
      </Section>
      <Section title="Destinataires et sous-traitants">
        <P>
          Les données ne sont jamais vendues ni louées. Elles sont transmises
          uniquement aux prestataires strictement nécessaires :
        </P>
        <Ul
          items={[
            "Hébergement : serveur privé administré par l'éditeur",
            "Emails transactionnels : Resend / Brevo (envoi des codes et notifications)",
            "Sauvegardes chiffrées hors site : Backblaze B2",
            "Mesure d'audience anonymisée : Cloudflare Web Analytics (soumise à votre choix cookies)",
            "Communauté : WhatsApp / Meta — uniquement si vous rejoignez le groupe (soumis à leurs propres règles)",
          ]}
        />
      </Section>
      <Section title="Transferts hors du Bénin">
        <P>
          Certains prestataires (emails, sauvegardes, mesure d&apos;audience)
          peuvent traiter des données hors du Bénin. Ces transferts sont
          encadrés par des engagements contractuels de protection et limités au
          strict nécessaire.
        </P>
      </Section>
      <Section title="Sécurité">
        <P>
          Chiffrement des échanges (HTTPS), mots de passe et secrets jamais en
          clair, accès internes limités au besoin d&apos;en connaître,
          limitation des requêtes contre les abus, journalisation des accès
          administrateurs.
        </P>
      </Section>
      <Section title="Mineurs">
        <P>
          Le service s&apos;adresse aux personnes de 15 ans et plus. En deçà,
          l&apos;accord d&apos;un parent ou représentant légal est requis avant
          toute inscription.
        </P>
      </Section>
      <Section title="Contact et modifications">
        <P>
          Questions sur vos données : <Mail />. En cas de modification
          substantielle de cette politique, les utilisateurs sont informés
          avant son entrée en vigueur.
        </P>
      </Section>
    </>
  );
}

function Cookies() {
  return (
    <>
      <Section title="Qu'est-ce qu'un cookie ?">
        <P>
          Un cookie est un petit fichier déposé sur votre appareil ; le
          stockage local du navigateur (localStorage) joue un rôle équivalent
          pour vos préférences. Ils permettent de vous maintenir connecté et de
          mémoriser vos choix.
        </P>
      </Section>
      <Section title="Cookies et stockages utilisés">
        <Ul
          items={[
            "Session (better-auth.session_token, HttpOnly, 30 jours) — essentiel : vous garde connecté",
            "Consentement cookies (hashcode:reboot:consent, localStorage) — mémorise votre choix Accepter / Refuser, tracé côté serveur (cookies-v1)",
            "Préférences et brouillon local (thème, réponses en cours, chiffré) — fonctionnel, sur votre appareil uniquement",
            "Mesure d'audience anonymisée (Cloudflare Web Analytics) — UNIQUEMENT si vous acceptez",
          ]}
        />
      </Section>
      <Section title="Votre consentement">
        <P>
          À votre arrivée, un bandeau vous propose d&apos;Accepter ou de
          Refuser. La mesure d&apos;audience ne démarre qu&apos;en cas
          d&apos;acceptation ; le refus (ou la fermeture du bandeau) vaut refus
          et n&apos;empêche pas l&apos;utilisation du service.
        </P>
        <P>
          Vous pouvez changer d&apos;avis à tout moment en effaçant le stockage
          local du site dans votre navigateur : le bandeau réapparaîtra au
          prochain passage.
        </P>
      </Section>
      <Section title="Gérer les cookies dans le navigateur">
        <P>
          Vous pouvez aussi refuser ou supprimer les cookies via les paramètres
          de votre navigateur. Le refus du cookie de session empêche la
          connexion (choix technique indispensable).
        </P>
      </Section>
      <Section title="Contact">
        <P>
          Pour toute question : <Mail />.
        </P>
      </Section>
    </>
  );
}
