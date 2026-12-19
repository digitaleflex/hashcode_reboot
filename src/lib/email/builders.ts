// HASHCODE REBOOT — builders d'emails (contenu HTML/texte par cas d'usage).
// Extrait de src/lib/mail.ts (Struct-1). Le transport (sendEmail) vit dans
// src/lib/email/transport.ts ; les templates actifs en base restent dans
// src/lib/email-templates/.

import {
  MAIL_FONT,
  escapeHtml,
  emailShell,
  monoLabel,
} from "@/lib/email-templates/shell";
import { resolveActiveTemplate } from "@/lib/email-templates/active";
import {
  formatClock,
  formatEventMoment,
  localTimeNote,
  safeTimeZone,
} from "@/lib/events-timezone";
import { sendEmail, type SendEmailResult } from "@/lib/email/transport";

export interface WelcomeEmailInput {
  to: string;
  firstName: string;
  archetype: string;
}

/** Mail de bienvenue (profil validé). */
export async function sendWelcomeEmail({
  to,
  firstName,
  archetype,
}: WelcomeEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "bienvenue";
  const safeName = escapeHtml(name);
  const safeArchetype = escapeHtml(archetype.trim() || "Membre HASHCODE");
  const subject = "Bienvenue dans HASHCODE REBOOT";
  const text = [
    `Bonjour ${name},`,
    "",
    "Bienvenue dans HASHCODE REBOOT. Ton profil est validé, tu fais officiellement partie de la communauté.",
    "",
    `Ton profil : ${archetype.trim() || "Membre HASHCODE"}.`,
    "",
    "Ce qui t'attend : des sessions pratiques, des rencontres avec des passionnés de Web Development, Cybersecurity et Applied AI, et une communauté qui avance ensemble.",
    "",
    "Prochaine étape : surveille ta boîte mail. Tu vas recevoir ton invitation personnelle pour rejoindre le groupe WhatsApp officiel.",
    "",
    "À très vite,",
    "L'équipe HASHCODE",
    "",
    "HASHCODE · REBOOT — Une nouvelle génération de la communauté commence.",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("PROFIL VALIDÉ"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Bienvenue dans le Reboot, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Ton profil est validé. Tu fais officiellement partie de la communauté — on est ravis de te compter parmi nous.</p>`,
    // Carte profil / archétype.
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">TON PROFIL</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:16px;font-weight:700;color:#C5F441;margin:0;">${safeArchetype}</div>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.65;color:#94A3B8;">Ce qui t&apos;attend : des sessions pratiques, des rencontres avec des passionnés de Web Development, Cybersecurity et Applied AI, et une communauté qui avance ensemble.</p>`,
    // Encadré prochaine étape.
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Prochaine étape</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Surveille ta boîte mail : tu vas recevoir ton invitation personnelle pour rejoindre le groupe WhatsApp officiel.</div>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L&apos;équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton profil est validé — bienvenue dans HASHCODE REBOOT.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("welcome", { firstName: name, archetype: archetype.trim() || "Membre HASHCODE" });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
  });
}

export interface InvitationEmailInput {
  to: string;
  firstName: string;
  dashboardUrl: string;
  refuseUrl?: string;
}

/** Mail d'invitation : passe toujours par le site (espace membre tracé), jamais de lien WhatsApp direct. */
export async function sendInvitationEmail({
  to,
  firstName,
  dashboardUrl,
  refuseUrl,
}: InvitationEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "bienvenue";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(dashboardUrl);
  const subject = "Ton invitation — rejoins la communauté HASHCODE";
  const text = [
    `Bonjour ${name},`,
    "",
    "Bonne nouvelle : ton invitation est prête. Accède à ton espace membre HASHCODE :",
    dashboardUrl,
    "",
    "Depuis ton espace, tu pourras rejoindre le groupe WhatsApp officiel en 1 clic.",
    "",
    "En arrivant, présente-toi brièvement et partage ton objectif des 3 prochains mois. C'est comme ça que les premiers échanges commencent.",
    "",
    "Si le lien ne s'ouvre pas, copie-le dans ton navigateur.",
    "",
    "À tout de suite dans le groupe,",
    "L'équipe HASHCODE",
    "",
    "HASHCODE · REBOOT — Une nouvelle génération de la communauté commence.",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("INVITATION PRÊTE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Rejoins la communauté officielle, ${safeName}.</h1>`,
    `<p style="margin:0 0 20px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Bonne nouvelle : ton invitation est prête. Accède à ton espace membre, puis rejoins le groupe WhatsApp officiel en 1 clic.</p>`,
    // Bouton lime, centré, bulletproof (table + padding sur td pour Outlook).
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Accéder à mon espace</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Si le bouton ne fonctionne pas, copie ce lien :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
    // Conseil d'arrivée.
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">En arrivant dans le groupe</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Présente-toi brièvement et partage ton objectif des 3 prochains mois. C&apos;est comme ça que les premiers échanges commencent.</div>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À tout de suite dans le groupe,<br /><span style="color:#94A3B8;">L&apos;équipe HASHCODE</span></p>`,
    refuseUrl ? `<p style="margin:16px 0 0 0;font-family:${MAIL_FONT};font-size:11px;line-height:1.5;color:#64748B;text-align:center;">Tu ne souhaites plus être contacté(e) ? <a href="${escapeHtml(refuseUrl)}" style="color:#94A3B8;text-decoration:underline;">Se désinscrire</a></p>` : "",
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton invitation est prête — rejoins le groupe WhatsApp officiel.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("invitation", { firstName: name, dashboardUrl });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
  });
}

/* ── Waitlist Email ─────────────────────────────────────────────────────── */

export interface WaitlistEmailInput {
  to: string;
  firstName: string;
}

export async function sendWaitlistEmail({
  to,
  firstName,
}: WaitlistEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "bienvenue";
  const safeName = escapeHtml(name);
  const subject = "Merci pour ton inscription — HASHCODE REBOOT";
  const text = [
    `Bonjour ${name},`,
    "",
    "Merci pour ton inscription à HASHCODE REBOOT. Ton profil est en cours de validation par notre équipe.",
    "",
    "Nous examinons chaque candidature pour garantir la qualité de la communauté. Tu recevras un email dès que ton profil sera validé.",
    "",
    "Ce qui t'attend :",
    "- Une communauté de passionnés Web, Cyber et AI",
    "- Des sessions pratiques et du networking",
    "- Des ressources exclusives",
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("INSCRIPTION REÇUE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Merci ${safeName}, ton inscription est confirmée.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Ton profil est en cours de validation par notre équipe. Nous examinons chaque candidature pour garantir la qualité de la communauté.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Ce qui t'attend</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">• Une communauté de passionnés Web, Cyber et AI<br/>• Des sessions pratiques et du networking<br/>• Des ressources exclusives</div>`,
    `</td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#C5F441;margin:0 0 4px 0;">Prochaine étape</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Tu recevras un email dès que ton profil sera validé. Reste connecté.</div>`,
    `</td></tr></table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton inscription est confirmée — ton profil est en cours de validation.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("waitlist", { firstName: name });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
  });
}

/* ── Engagement Email ───────────────────────────────────────────────────── */

export interface EngagementEmailInput {
  to: string;
  firstName: string;
}

export async function sendEngagementEmail({
  to,
  firstName,
}: EngagementEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const joinUrl = getCommunityJoinUrlForEmail();
  const subject = "On t'attend sur HASHCODE — rejoins le groupe";
  const text = [
    `Bonjour ${name},`,
    "",
    "Il y a quelques jours, tu as reçu ton invitation pour rejoindre le groupe WhatsApp officiel de HASHCODE.",
    "",
    "Tu l'as peut-être manquée ? La communauté est active et on t'attend pour les prochaines sessions.",
    "",
    "Rejoins le groupe ici (via ton espace membre) :",
    joinUrl,
    "",
    "À tout de suite dans le groupe,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("TU N'AS PAS ENCORE REJOINT"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">On t'attend ${safeName}, la communauté est prête.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Il y a quelques jours, tu as reçu ton invitation pour rejoindre le groupe WhatsApp officiel de HASHCODE. Tu l'as peut-être manquée ? La communauté est active et on t'attend pour les prochaines sessions.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${escapeHtml(joinUrl)}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Rejoindre maintenant</a>`,
    `</td></tr></table>`,
    `</td></tr></table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;text-align:center;">La communauté avance sans toi — retrouve les derniers membres et partage ton objectif.</p>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À tout de suite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "On t'attend — rejoins le groupe WhatsApp officiel.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("engagement", { firstName: name, joinUrl });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
  });
}

/* ── Vérification Email (lien magique 1-clic) ────────────────────────────── */

export interface VerificationLinkEmailInput {
  to: string;
  firstName: string;
  url: string;
}

/** Mail avec lien magique de vérification (1 clic, valide 24 h). Remplace l'OTP. */
export async function sendVerificationLinkEmail({
  to,
  firstName,
  url,
}: VerificationLinkEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url.trim());
  const subject = "Vérifie ton email HASHCODE (1 clic)";
  const text = [
    `Bonjour ${name},`,
    "",
    "Bienvenue ! Clique sur ce lien pour vérifier ton adresse email :",
    url.trim(),
    "",
    "Ce lien est valide 24 heures, usage unique.",
    "",
    "Si tu n'as pas demandé ce lien, ignore cet e-mail.",
    "",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("VÉRIFIE TON EMAIL"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Un clic et c'est bon, ${safeName}.</h1>`,
    `<p style="margin:0 0 20px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Clique sur le bouton pour confirmer ton adresse email. Lien valide 24 heures.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Vérifier mon email</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Si le bouton ne fonctionne pas, copie ce lien :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;">Si tu n&apos;as pas demandé ce lien, ignore cet e-mail.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Vérifie ton email HASHCODE — 1 clic, valide 24 h.",
    inner,
  );
  return sendEmail({ to, subject, html, text, category: "code" });
}

/* ── Relance Email (profil abandonné) ────────────────────────────────────── */

export interface RelanceEmailInput {
  to: string;
  firstName: string;
  lastQuestionId?: string;
  forceProvider?: "resend" | "brevo";
}

export async function sendRelanceEmail({
  to,
  firstName,
  lastQuestionId,
  forceProvider,
}: RelanceEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const subject = "Ton profil HASHCODE t'attend encore — finis-le en 1 min";
  const landingUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://reboot.joinhashcode.com";
  const resumeUrl = `${landingUrl}/?resume=1${lastQuestionId ? `&q=${encodeURIComponent(lastQuestionId)}` : ""}`;
  const text = [
    `Bonjour ${name},`,
    "",
    "Il y a quelques jours, tu commençais ton profil HASHCODE mais tu es parti avant de le finir.",
    "",
    "Ton profil est presque prêt. Reprends là où tu t'étais arrêté :",
    resumeUrl,
    "",
    "Ça ne prend même pas une minute.",
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("TON PROFIL T'ATTEND"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Tu es à quelques clics de ton accès ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Il y a quelques jours, tu commençais ton profil HASHCODE mais tu es parti avant de le finir. Tes réponses sont enregistrées — tu reprends exactement où tu t'es arrêté.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${escapeHtml(resumeUrl)}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Finir mon profil</a>`,
    `</td></tr></table>`,
    `</td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#C5F441;margin:0 0 4px 0;">Ce qui t'attend</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">• Un profil qui te positionne dans la communauté<br/>• Une invitation à rejoindre le groupe officiel<br/>• Des sessions pratiques dès ta validation</div>`,
    `</td></tr></table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton profil HASHCODE t'attend encore — finis-le en 1 min.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("relance", { firstName: name, resumeUrl });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
    forceProvider,
  });
}

/* ── Magic Link / Login OTP ────────────────────────────────────────────────── */

export interface MagicLinkEmailInput {
  to: string;
  firstName: string;
  code: string;
  url?: string;
}

export async function sendMagicLinkEmail({
  to,
  firstName,
  code,
  url,
}: MagicLinkEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeCode = escapeHtml(code.trim());
  const safeUrl = url ? escapeHtml(url.trim()) : "";
  const subject = "Ton code de connexion HASHCODE";
  const text = [
    `Bonjour ${name},`,
    "",
    `Voici ton code de connexion : ${code.trim()}`,
    "",
    "Saisis-le sur la page de connexion pour accéder à ton compte. Il expire dans 15 minutes.",
    ...(url ? ["", `Ou connecte-toi en 1 clic : ${url.trim()}`] : []),
    "",
    "Si tu n'as pas demandé ce code, ignore cet e-mail — ton compte reste sécurisé.",
    "",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("CONNEXION SÉCURISÉE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Ton code, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Saisis ce code sur la page de connexion pour accéder à ton compte HASHCODE. Il expire dans 15 minutes.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td align="center" style="padding:20px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:32px;font-weight:800;letter-spacing:8px;color:#C5F441;margin:0;">${safeCode}</div>`,
    `</td></tr></table>`,
    ...(safeUrl
      ? [
          `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
          `<tr><td align="center" style="padding:0;">`,
          `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
          `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
          `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Se connecter en 1 clic</a>`,
          `</td></tr>`,
          `</table>`,
          `</td></tr>`,
          `</table>`,
          `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Le bouton ne marche pas ? Colle ce lien :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
        ]
      : []),
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;">Si tu n&apos;as pas demandé ce code, ignore cet e-mail — ton compte reste sécurisé.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton code de connexion HASHCODE — valide 15 minutes.",
    inner,
  );
  return sendEmail({ to, subject, html, text, category: "code" });
}

/* ── Status change notification (PENDING → APPROVED / WAITLIST / REJECTED) ── */

export type StatusChangeType = "APPROVED" | "WAITLIST" | "REJECTED";

export interface StatusChangeEmailInput {
  to: string;
  firstName: string;
  newStatus: StatusChangeType;
  archetypeLabel?: string | null;
}

const STATUS_LABEL: Record<StatusChangeType, string> = {
  APPROVED: "Validé",
  WAITLIST: "Liste d'attente",
  REJECTED: "Profil non retenu",
};

// Helpers d'URL pour les emails (toujours absolu, jamais localhost)
function getCommunityJoinUrlForEmail(): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
  return `${base}/login?next=${encodeURIComponent("/api/community/join")}`;
}
function getAccountUrlForEmail(): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
  return `${base}/account`;
}
function getLoginUrlForEmail(): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://reboot.joinhashcode.com";
  return `${base}/login`;
}

/**
 * Envoie un email au membre quand son statut change.
 * Catégorise l'email comme "status_change" pour les analytics.
 */
export async function sendStatusChangeEmail({
  to,
  firstName,
  newStatus,
  archetypeLabel,
}: StatusChangeEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const label = STATUS_LABEL[newStatus];

  const subjectByStatus: Record<StatusChangeType, string> = {
    APPROVED: "Tu es validé dans HASHCODE",
    WAITLIST: "Tu es sur la liste d'attente HASHCODE",
    REJECTED: "Ton profil HASHCODE n'a pas été retenu",
  };

  const subject = subjectByStatus[newStatus];
  let text: string;
  let inner: string;

  if (newStatus === "APPROVED") {
    const archLine = archetypeLabel
      ? `Profil confirmé : ${archetypeLabel}.`
      : "Ton profil a été examiné et confirmé.";
    text = [
      `Bonjour ${name},`,
      "",
      `${archLine} Bienvenue dans la communauté.`,
      "",
      "Voici ton lien pour rejoindre le groupe WhatsApp officiel (via ton espace membre, suivi) :",
      getCommunityJoinUrlForEmail(),
      "",
      "Tu y retrouveras :",
      "• Les sessions pratiques de la communauté",
      "• Les annonces et événements",
      "• Les autres membres qui avancent comme toi",
      "",
      "Nouveau : ton espace membre est en ligne. Suis ta progression et retrouve l'agenda ici :",
      getLoginUrlForEmail(),
      "",
      "On a hâte de te compter parmi nous.",
      "",
      "L'équipe HASHCODE",
    ].join("\n");
    inner = approvedHtml(safeName, archetypeLabel);
  } else if (newStatus === "WAITLIST") {
    text = [
      `Bonjour ${name},`,
      "",
      "On a examiné ton profil avec attention. Les places de cette vague sont",
      "limitées, et tu es sur liste d'attente pour la prochaine ouverture.",
      "",
      "Pas besoin de recréer un profil — on te contactera par email dès qu'une",
      "place se libère. D'ici là, tu peux continuer à faire évoluer ton objectif",
      "à 3 mois dans ton espace /account.",
      "",
      "L'équipe HASHCODE",
    ].join("\n");
    inner = waitlistHtml(safeName);
  } else {
    // REJECTED
    text = [
      `Bonjour ${name},`,
      "",
      "Merci pour l'intérêt que tu portes à HASHCODE. Après examen, ton profil",
      "n'a pas été retenu pour cette vague. On relit les dossiers chaque semaine.",
      "",
      "Tu peux mettre à jour tes informations (objectif à 3 mois, WhatsApp, etc.)",
      "dans ton espace /account et repasser la validation à tout moment.",
      "",
      "L'équipe HASHCODE",
    ].join("\n");
    inner = rejectedHtml(safeName);
  }

  return sendEmail({ to, subject, html: emailShell(subject, inner), text, category: "notification" });
}function approvedHtml(safeName: string, archetype: string | null | undefined) {
  const joinUrl = escapeHtml(getCommunityJoinUrlForEmail());
  const archLine = archetype
    ? `Profil confirmé : <strong style="color:#C5F441;">${escapeHtml(archetype)}</strong>.`
    : "Ton profil a été examiné et confirmé.";
  return [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("VALIDÉ"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Bienvenue, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">${archLine} Voici ton lien pour rejoindre le groupe WhatsApp officiel :</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td align="center" style="padding:16px 12px;">`,
    `<a href="${joinUrl}" style="display:inline-block;padding:12px 24px;background-color:#C5F441;color:#0A0A0A;text-decoration:none;font-family:${MAIL_FONT};font-size:14px;font-weight:700;border-radius:6px;">Rejoindre le groupe WhatsApp</a>`,
    `</td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Nouveau : ton espace membre</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0 0 12px 0;">Suis ta progression, retrouve l'agenda des sessions et gère ton profil.</div>`,
    `<a href="${escapeHtml(getLoginUrlForEmail())}" style="display:inline-block;padding:12px 24px;background-color:transparent;border:1px solid #C5F441;color:#C5F441;text-decoration:none;font-family:${MAIL_FONT};font-size:14px;font-weight:700;border-radius:6px;">Voir mon dashboard</a>`,
    `</td></tr></table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;">Tu peux aussi gérer ton profil sur <a href="${escapeHtml(getAccountUrlForEmail())}" style="color:#C5F441;">ton espace HASHCODE</a>.</p>`,
    `</td></tr>`,
  ].join("");
}

function waitlistHtml(safeName: string) {
  return [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("LISTE D'ATTENTE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Tu es sur la liste, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">On a examiné ton profil. Les places de cette vague sont limitées, et tu es sur liste d'attente pour la prochaine ouverture.</p>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Pas besoin de recréer un profil — on te contactera par email dès qu'une place se libère. D'ici là, continue à faire évoluer ton objectif à 3 mois dans <a href="${escapeHtml(getAccountUrlForEmail())}" style="color:#C5F441;">ton espace HASHCODE</a>.</p>`,
    `</td></tr>`,
  ].join("");
}

function rejectedHtml(safeName: string) {
  return [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("NON RETENU"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName}, ton profil n'a pas été retenu.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Merci pour l'intérêt que tu portes à HASHCODE. On relit les dossiers chaque semaine.</p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Tu peux mettre à jour tes informations et repasser la validation à tout moment depuis <a href="${escapeHtml(getAccountUrlForEmail())}" style="color:#C5F441;">ton espace HASHCODE</a>.</p>`,
    `</td></tr>`,
  ].join("");
}

/* ── Annonce Dashboard (nouveauté pour les membres existants) ─────────────── */

export interface DashboardInviteEmailInput {
  to: string;
  firstName: string;
  /** Lien magique 1-clic vers /verify-otp (valide 72 h). */
  url: string;
  forceProvider?: "resend" | "brevo";
}

/**
 * Annonce l'arrivée de l'espace membre aux inscrits existants.
 * Inclut un lien magique 1-clic (valide 72 h) + repli vers /login si expiré.
 */
export async function sendDashboardInviteEmail({
  to,
  firstName,
  url,
  forceProvider,
}: DashboardInviteEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url.trim());
  const loginUrl = escapeHtml(getLoginUrlForEmail());
  const subject = "Nouveau : ton espace membre HASHCODE est en ligne";
  const text = [
    `Bonjour ${name},`,
    "",
    "Bonne nouvelle : ton espace membre HASHCODE est en ligne.",
    "",
    "Tu y retrouveras :",
    "• Ton profil et ton positionnement dans la communauté",
    "• L'agenda des prochaines sessions",
    "• Ton objectif à 3 mois, modifiable à tout moment",
    "",
    "Connecte-toi en 1 clic (lien valide 72 heures) :",
    url.trim(),
    "",
    "Lien expiré ? Demande un nouveau code ici :",
    getLoginUrlForEmail(),
    "",
    "À très vite sur ton dashboard,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("NOUVEAUTÉ"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Ton espace est prêt, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Ton espace membre HASHCODE est en ligne. Suis ta progression, retrouve l'agenda et gère ton profil.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Voir mon dashboard</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;">Lien valide 72 heures. Expiré ? <a href="${loginUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">Demande un nouveau code ici</a>.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Dans ton espace</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">• Ton profil et ton positionnement<br/>• L'agenda des prochaines sessions<br/>• Ton objectif à 3 mois, modifiable</div>`,
    `</td></tr></table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton espace membre HASHCODE est en ligne — connecte-toi en 1 clic.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("dashboard_invite", { firstName: name, url: url.trim(), loginUrl: getLoginUrlForEmail() });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
    forceProvider,
  });
}

/* ── Rejoin Email (anciens membres → magic link 1-clic) ──────────────────── */

export interface RejoinEmailInput {
  to: string;
  firstName: string;
  url: string;
  refuseUrl?: string;
  forceProvider?: "resend" | "brevo";
}

/**
 * Email de re-bienvenue pour les anciens membres invités à rejoindre HASHCODE REBOOT.
 * Inclut un lien magique 1-clic (valide 72 h) pour se connecter directement.
 */
export async function sendRejoinEmail({
  to,
  firstName,
  url,
  refuseUrl,
  forceProvider,
}: RejoinEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(url.trim());
  const loginUrl = escapeHtml(getLoginUrlForEmail());
  const subject = "Rejoins HASHCODE REBOOT — ton compte t'attend";
  const text = [
    `Bonjour ${name},`,
    "",
    "La communauté HASHCODE REBOOT est en ligne et ton compte t'attend.",
    "",
    "Connecte-toi en 1 clic pour retrouver ton profil et rejoindre la communauté :",
    url.trim(),
    "",
    "Lien valide 72 heures. Si tu ne l'utilises pas, tu pourras toujours te connecter via :",
    getLoginUrlForEmail(),
    "",
    "On a hâte de te revoir.",
    "",
    refuseUrl ? `Si tu ne souhaites plus être contacté(e) : ${refuseUrl}` : "",
    "",
    "L'équipe HASHCODE",
    "",
    "HASHCODE · REBOOT — Une nouvelle génération de la communauté commence.",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("BIENVENUE DE RETOUR"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName}, la communauté t'attend.</h1>`,
    `<p style="margin:0 0 20px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">La communauté HASHCODE REBOOT est en ligne. Ton compte t'attend — connecte-toi en 1 clic pour retrouver ton profil et rejoindre les membres.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Rejoindre HASHCODE REBOOT</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Le bouton ne marche pas ? Colle ce lien dans ton navigateur :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Ce qui t'attend</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">• Ton profil et ton positionnement dans la communauté<br/>• Des sessions pratiques et du networking<br/>• Un groupe WhatsApp actif de passionnés</div>`,
    `</td></tr></table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Rejoins HASHCODE REBOOT — ton compte t'attend.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("rejoin", { firstName: name, url: url.trim() });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
    forceProvider,
  });
}

/* ── Invitation avec Accepter/Refuser ──────────────────────────────────── */

export interface InvitationWithActionsInput {
  to: string;
  firstName: string;
  acceptUrl: string;
  refuseUrl: string;
}

/**
 * Email d'invitation avec boutons Accepter / Refuser.
 * Le membre peut accepter (→ profil) ou refuser (→ marqué REFUSED).
 */
export async function sendInvitationWithActions({
  to,
  firstName,
  acceptUrl,
  refuseUrl,
}: InvitationWithActionsInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeAcceptUrl = escapeHtml(acceptUrl);
  const safeRefuseUrl = escapeHtml(refuseUrl);
  const subject = "Tu es invité à rejoindre HASHCODE REBOOT";
  const text = [
    `Bonjour ${name},`,
    "",
    "Tu es invité à rejoindre la communauté HASHCODE REBOOT.",
    "",
    "Clique sur Accepter pour retrouver ton profil et rejoindre les membres :",
    acceptUrl,
    "",
    "Si tu ne souhaites pas rejoindre, clique sur Refuser :",
    refuseUrl,
    "",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("INVITATION"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName}, tu es invité.</h1>`,
    `<p style="margin:0 0 20px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">La communauté HASHCODE REBOOT est active et on t'invite à nous rejoindre. Des sessions pratiques, du networking et une communauté de passionnés t'attendent.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 12px 0;">`,
    `<tr><td align="center">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeAcceptUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Accepter l'invitation</a>`,
    `</td></tr></table></td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" style="border:1px solid #333B1E;border-radius:8px;padding:12px 24px;">`,
    `<a href="${safeRefuseUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:14px;font-weight:600;color:#94A3B8;text-decoration:none;display:inline-block;">Refuser</a>`,
    `</td></tr></table></td></tr></table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">Tu reçois cet email car tu as fait partie de la communauté HASHCODE. Si ce n'est pas toi, ignore cet email.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Tu es invité à rejoindre HASHCODE REBOOT — accepte ou refuse.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("invitation_actions", { firstName: name, acceptUrl, refuseUrl });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    tags: ["invitation"],
    category: "marketing",
  });
}

/* ── Notification admin : membre a accepté ─────────────────────────────── */

export interface InviteAcceptedNotificationInput {
  adminEmail: string;
  memberName: string;
  memberEmail: string;
}

export async function sendAcceptNotificationEmail({
  adminEmail,
  memberName,
  memberEmail,
}: InviteAcceptedNotificationInput): Promise<SendEmailResult> {
  const safeName = escapeHtml(memberName);
  const safeEmail = escapeHtml(memberEmail);
  const subject = `${memberName} a accepté l'invitation HASHCODE`;
  const text = [
    `${memberName} (${memberEmail}) a accepté son invitation.`,
    "Il a été redirigé vers le formulaire de profil.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("INVITATION ACCEPTÉE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:20px;line-height:1.25;font-weight:800;color:#C5F441;">${safeName} a accepté</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;"><strong>${safeName}</strong> (<a href="mailto:${safeEmail}" style="color:#C5F441;">${safeEmail}</a>) a accepté son invitation et a été redirigé vers le formulaire de profil.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Prochaine étape</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Le membre doit remplir son profil (18 questions) pour être validé.</div>`,
    `</td></tr></table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(subject, inner);
  return sendEmail({ to: adminEmail, subject, html, text, category: "notification" });
}

/* ── Notification admin : membre a refuse ──────────────────────────────── */

export interface InviteRefusedNotificationInput {
  adminEmail: string;
  memberName: string;
  memberEmail: string;
  reason?: string | null;
}

export async function sendRefuseNotificationEmail({
  adminEmail,
  memberName,
  memberEmail,
  reason,
}: InviteRefusedNotificationInput): Promise<SendEmailResult> {
  const safeName = escapeHtml(memberName);
  const safeEmail = escapeHtml(memberEmail);
  const safeReason = reason ? escapeHtml(reason) : null;
  const subject = `${memberName} a refusé l'invitation HASHCODE`;
  const text = [
    `${memberName} (${memberEmail}) a refusé son invitation.`,
    "",
    safeReason ? `Raison : ${reason}` : "Aucune raison donnée.",
    "Le membre a été marqué REFUSED et ne recevra plus d'emails.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("INVITATION REFUSÉE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:20px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName} a refusé</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;"><strong>${safeName}</strong> (<a href="mailto:${safeEmail}" style="color:#C5F441;">${safeEmail}</a>) a refusé son invitation.</p>`,
    safeReason
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #262626;border-radius:8px;"><tr><td style="padding:14px 16px;"><div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#F8FAFC;margin:0 0 4px 0;">Raison</div><div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">${safeReason}</div></td></tr></table>`
      : "",
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#94A3B8;margin:0 0 4px 0;">Action</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Le membre a été marqué REFUSED. Il ne recevra plus d'emails d'invitation.</div>`,
    `</td></tr></table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(subject, inner);
  return sendEmail({ to: adminEmail, subject, html, text, category: "notification" });
}

/* ── Relance invitation (J+7) ──────────────────────────────────────────── */

export interface InviteRelanceInput {
  to: string;
  firstName: string;
  acceptUrl: string;
}

export async function sendInviteRelanceEmail({
  to,
  firstName,
  acceptUrl,
}: InviteRelanceInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeAcceptUrl = escapeHtml(acceptUrl);
  const subject = "On t'attend toujours — rejoins HASHCODE REBOOT";
  const text = [
    `Bonjour ${name},`,
    "",
    "Il y a quelques jours, tu as reçu une invitation à rejoindre HASHCODE REBOOT.",
    "Tu ne l'as pas encore acceptée. La communauté est active et on t'attend :",
    acceptUrl,
    "",
    "Si tu ne souhaites pas rejoindre, tu peux ignorer cet email.",
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("ON T'ATTEND"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName}, tu es toujours attendu.</h1>`,
    `<p style="margin:0 0 20px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Il y a quelques jours, tu as reçu une invitation à rejoindre HASHCODE REBOOT. Tu ne l'as pas encore acceptée — la communauté est active et on t'attend.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeAcceptUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Rejoindre maintenant</a>`,
    `</td></tr></table></td></tr></table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">Si tu ne souhaites pas rejoindre, ignore cet email. Tu ne recevras pas de relance supplémentaire.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "On t'attend toujours — rejoins HASHCODE REBOOT.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("invite_relance", { firstName: name, acceptUrl });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    tags: ["invitation", "relance"],
    category: "marketing",
  });
}

/* ── Notification admin : email bounce ──────────────────────────────────── */

export interface InviteBouncedNotificationInput {
  adminEmail: string;
  memberEmail: string;
}

export async function sendBouncedNotificationEmail({
  adminEmail,
  memberEmail,
}: InviteBouncedNotificationInput): Promise<SendEmailResult> {
  const safeEmail = escapeHtml(memberEmail);
  const subject = `Email bounce : ${memberEmail}`;
  const text = [
    `L'email ${memberEmail} a bounce (adresse invalide).`,
    "Le membre a été marqué BOUNCED et ne recevra plus d'emails.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("EMAIL BOUNCE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:20px;line-height:1.25;font-weight:800;color:#F8FAFC;">Email invalide</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;"><a href="mailto:${safeEmail}" style="color:#C5F441;">${safeEmail}</a> a renvoyé un bounce (adresse invalide ou inexistante).</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#94A3B8;margin:0 0 4px 0;">Action</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">Le membre a été marqué BOUNCED. Il ne recevra plus d'emails d'invitation.</div>`,
    `</td></tr></table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(subject, inner);
  return sendEmail({ to: adminEmail, subject, html, text, category: "notification" });
}

/**
 * Envoi d'notification email à tous les membres APPROVED à la création d'un événement.
 * Fire-and-forget : ne bloque pas la réponse API.
 */
export async function sendEventNotificationEmail({
  to,
  firstName,
  event,
  rsvpUrl,
  timeZone,
  forceProvider,
}: {
  to: string;
  firstName: string;
  event: {
    title: string;
    description: string | null;
    startsAt: Date;
    endsAt: Date | null;
    location: string | null;
    type: string;
    domain: string | null;
    level: string | null;
  };
  rsvpUrl: string;
  /**
   * Zone IANA du destinataire (cf. `zoneForCountry`). Absente = fuseau de
   * référence. Indispensable : sans elle, l'heure est rendue dans le fuseau
   * du serveur (UTC sur Vercel), donc fausse pour la quasi-totalité des
   * membres — c'est le bug que ce paramètre corrige.
   */
  timeZone?: string | null;
  /**
   * Forcer un provider (ex. Brevo pour les lots > 20). Transmis à sendEmail.
   */
  forceProvider?: "resend" | "brevo";
}): Promise<SendEmailResult> {
  const name = firstName.trim() || "membre";
  const safeName = escapeHtml(name);
  const safeTitle = escapeHtml(event.title);
  const safeType = escapeHtml(event.type);
  const safeDomain = event.domain ? escapeHtml(event.domain) : "";
  const safeLevel = event.level ? escapeHtml(event.level) : "";

  const zone = safeTimeZone(timeZone);
  const subject = "Nouvel événement HASHCODE REBOOT — " + safeTitle;

  // Rendu dans le fuseau du destinataire, au format exact de l'affichage web
  // (« samedi 19 septembre à 20:00 ») : email et page ne peuvent plus se
  // contredire.
  const startsStr = formatEventMoment(event.startsAt, zone);
  const endsStr =
    event.endsAt && event.endsAt !== event.startsAt
      ? formatClock(event.endsAt, zone)
      : null;
  // Précision ajoutée seulement si le destinataire lit une heure différente.
  const tzNote = localTimeNote(event.startsAt, zone);
  const safeTzNote = tzNote ? escapeHtml(tzNote) : null;

  const text = [
    `Bonjour ${name},`,
    "",
    "Un nouvel événement vient d'être publié sur HASHCODE REBOOT.",
    "",
    `Titre : ${safeTitle}`,
    `Type : ${safeType}`,
    safeDomain && `Domaine : ${safeDomain}`,
    safeLevel && `Niveau : ${safeLevel}`,
    `Date : ${startsStr}`,
    endsStr && `Fin : ${endsStr}`,
    tzNote && tzNote,
    event.location && `Lieu : ${event.location}`,
    event.description && `Description : ${event.description}`,
    "",
    `Vous pouvez vous inscrire (RSVP) ici : ${rsvpUrl}`,
    "",
    "À bientôt sur HASHCODE REBOOT !",
    "",
    "HASHCODE · REBOOT",
  ].join("\n");

  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("NOUVEL ÉVÉNEMENT"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeTitle}</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Un nouvel événement vient d'être publié sur HASHCODE REBOOT.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">TYPE</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:16px;font-weight:700;color:#C5F441;margin:0;">${safeType}</div>`,
    safeDomain && `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:1px;color:#94A3B8;margin:2px 0 0 0;">Domaine : ${safeDomain}</div>`,
    safeLevel && `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:1px;color:#94A3B8;margin:2px 0 0 0;">Niveau : ${safeLevel}</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:4px 0 0 0;">Date : ${startsStr}</div>`,
    endsStr && `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:2px 0 0 0;">Fin : ${endsStr}</div>`,
    safeTzNote && `<div style="font-family:${MAIL_FONT};font-size:11px;line-height:1.5;color:#64748B;margin:6px 0 0 0;">${safeTzNote}</div>`,
    event.location && `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:2px 0 0 0;">Lieu : ${escapeHtml(event.location)}</div>`,
    event.description && `<div style="font-family:${MAIL_FONT};font-size:11px;line-height:1.5;color:#F8FAFC;margin:4px 0 0 0;">${escapeHtml(event.description)}</div>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.65;color:#94A3B8;">Vous pouvez vous inscrire (RSVP) ici : <a href="${escapeHtml(rsvpUrl)}" style="color:#C5F441;">${rsvpUrl}</a></p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;">À bientôt sur HASHCODE REBOOT !</p>`,
    `<p style="margin:8px 0 0 0;font-family:${MAIL_FONT};font-size:11px;line-height:1.6;color:#64748B;">HASHCODE · REBOOT — Une nouvelle génération de la communauté commence.</p>`,
    `</td></tr>`,
  ].join("");

  return sendEmail({ to, subject, html: emailShell(subject, inner), text, category: "notification" });
}

/* ── Relance automatique d'événement (J−3 / J−1 / H−1) ──────────────────── */

const REMINDER_SUBJECTS: Record<string, string> = {
  "J-3": "Dans 3 jours",
  "J-1": "Demain",
  "H-1": "C'est dans 1 heure !",
};

const REMINDER_LABELS: Record<string, string> = {
  "J-3": "RAPPEL",
  "J-1": "DEMAIN",
  "H-1": "DANS 1 HEURE",
};

export interface EventReminderEmailInput {
  to: string;
  firstName: string;
  event: {
    title: string;
    startsAt: Date;
    location: string | null;
    url: string | null;
  };
  rsvpUrl: string;
  offsetLabel: string;
  timeZone?: string | null;
  forceProvider?: "resend" | "brevo";
}

export async function sendEventReminderEmail({
  to,
  firstName,
  event,
  rsvpUrl,
  offsetLabel,
  timeZone,
  forceProvider,
}: EventReminderEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "membre";
  const safeName = escapeHtml(name);
  const safeTitle = escapeHtml(event.title);
  const zone = safeTimeZone(timeZone);
  const startsStr = formatEventMoment(event.startsAt, zone);
  const tzNote = localTimeNote(event.startsAt, zone);
  const safeTzNote = tzNote ? escapeHtml(tzNote) : null;

  const subjectPrefix = REMINDER_SUBJECTS[offsetLabel] ?? "Rappel";
  const subject = `${subjectPrefix} — ${safeTitle}`;
  const label = REMINDER_LABELS[offsetLabel] ?? "RAPPEL";

  const text = [
    `Bonjour ${name},`,
    "",
    `Rappel : ${safeTitle}`,
    "",
    `Date : ${startsStr}`,
    event.location && `Lieu : ${event.location}`,
    tzNote && tzNote,
    "",
    event.url ? `Rejoindre : ${event.url}` : null,
    `Inscription / détails : ${rsvpUrl}`,
    "",
    "À bientôt sur HASHCODE REBOOT !",
    "",
    "HASHCODE · REBOOT",
  ].filter(Boolean).join("\n");

  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel(label),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeTitle}</h1>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">${offsetLabel}</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:16px;font-weight:700;color:#C5F441;margin:0;">${startsStr}</div>`,
    safeTzNote && `<div style="font-family:${MAIL_FONT};font-size:11px;line-height:1.5;color:#64748B;margin:6px 0 0 0;">${safeTzNote}</div>`,
    event.location && `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:1px;color:#94A3B8;margin:4px 0 0 0;">Lieu : ${escapeHtml(event.location)}</div>`,
    `</td></tr>`,
    `</table>`,
    // Pour H-1 : lien Meet en gros bouton. Pour J-3/J-1 : lien RSVP.
    offsetLabel === "H-1" && event.url
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">` +
        `<tr><td align="center">` +
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">` +
        `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">` +
        `<a href="${escapeHtml(event.url)}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Rejoindre maintenant</a>` +
        `</td></tr></table></td></tr></table>`
      : `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.65;color:#94A3B8;">Voir les détails et s'inscrire : <a href="${escapeHtml(rsvpUrl)}" style="color:#C5F441;">${rsvpUrl}</a></p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;">À bientôt sur HASHCODE REBOOT !</p>`,
    `<p style="margin:8px 0 0 0;font-family:${MAIL_FONT};font-size:11px;line-height:1.6;color:#64748B;">HASHCODE · REBOOT — Une nouvelle génération de la communauté commence.</p>`,
    `</td></tr>`,
  ].filter(Boolean).join("");

  return sendEmail({ to, subject, html: emailShell(subject, inner), text, category: "notification", forceProvider });
}

/* ── Relance activation atelier (membre approuvé sans premier challenge) ── */

export interface ActivationRelanceEmailInput {
  to: string;
  firstName: string;
  challengeUrl: string;
  forceProvider?: "resend" | "brevo";
}

/**
 * Relance activation : le membre est approuvé mais n'a jamais soumis
 * de challenge d'atelier. L'invite à passer à l'action (modèle sendRelanceEmail).
 */
export async function sendActivationRelanceEmail({
  to,
  firstName,
  challengeUrl,
  forceProvider,
}: ActivationRelanceEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeChallengeUrl = escapeHtml(challengeUrl.trim());
  const subject = "Ton premier challenge HASHCODE t'attend — lance-toi";
  const text = [
    `Bonjour ${name},`,
    "",
    "Ton profil est validé et les ateliers ont démarré — mais tu n'as pas encore soumis ton premier challenge.",
    "",
    "Le premier pas est le plus simple : choisis un atelier et soumets ton premier livrable :",
    challengeUrl.trim(),
    "",
    "Pas besoin d'être parfait : l'important est de commencer, la communauté est là pour t'aider.",
    "",
    "À très vite dans les ateliers,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("TON PREMIER CHALLENGE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Lance-toi ${safeName}, les ateliers t'attendent.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Ton profil est validé mais tu n'as pas encore soumis ton premier challenge. Le premier pas est le plus simple — choisis un atelier et soumets ton premier livrable.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeChallengeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Voir les ateliers</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Si le bouton ne fonctionne pas, copie ce lien :<br /><a href="${safeChallengeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeChallengeUrl}</a></p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;font-weight:700;color:#C5F441;margin:0 0 4px 0;">Pas besoin d'être parfait</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">L'important est de commencer — la communauté et les mentors sont là pour t'aider à progresser.</div>`,
    `</td></tr></table>`,
    `<p style="margin:20px 0 0 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.6;color:#F8FAFC;">À très vite,<br /><span style="color:#94A3B8;">L'équipe HASHCODE</span></p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton premier challenge HASHCODE t'attend — lance-toi.",
    inner,
  );
  // Template actif en base ? Sinon le HTML du code fait foi (repli sûr).
  const active = await resolveActiveTemplate("activation_relance", { firstName: name, challengeUrl: challengeUrl.trim() });

  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
    forceProvider,
  });
}

/* ── Emails ADMIN : invitation + reset mot de passe + vérification ───────── */

export interface AdminInvitationEmailInput {
  to: string;
  firstName: string;
  setupUrl: string;
  invitedBy: string;
  role: "operator" | "viewer";
}

/**
 * @deprecated Ancien flux admin nominatif (AdminUser + /admin/setup).
 * Aucun appelant : les accès se font via `Member.adminRole`
 * (POST /api/admin/invite). Conservé pour écouler le stock existant,
 * à supprimer avec la migration Prisma (drop `AdminInvitation`).
 *
 * Email d'invitation d'un compte admin (espace /admin).
 * Le lien porte un jeton à usage unique (7 jours) vers /admin/setup.
 */
export async function sendAdminInvitationEmail({
  to,
  firstName,
  setupUrl,
  invitedBy,
  role,
}: AdminInvitationEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "Admin";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(setupUrl.trim());
  const safeInvitedBy = escapeHtml(invitedBy);
  const roleLabel = role === "operator" ? "Opérateur (accès complet)" : "Lecteur (lecture seule)";
  const subject = "🔐 Ton accès administrateur HASHCODE";
  const text = [
    `Bonjour ${name},`,
    "",
    `${invitedBy} t'invite à rejoindre l'espace d'administration HASHCODE.`,
    "",
    `Rôle attribué : ${roleLabel}.`,
    "",
    "Pour activer ton accès :",
    "1. Clique sur le lien ci-dessous (valide 7 jours, usage unique)",
    "2. Choisis un mot de passe fort (12 caractères minimum)",
    "3. Active l'authentification à deux facteurs (2FA/TOTP)",
    "",
    setupUrl.trim(),
    "",
    "Si tu n'attendais pas cette invitation, ignore cet email — aucun accès ne sera créé.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("ACCÈS ADMINISTRATEUR"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">${safeName}, ton accès admin t'attend.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">${safeInvitedBy} t'invite à rejoindre l'espace d'administration HASHCODE REBOOT.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">RÔLE ATTRIBUÉ</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:16px;font-weight:700;color:#C5F441;margin:0;">${roleLabel}</div>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:14px;line-height:1.65;color:#94A3B8;">Pour activer ton accès : choisis un mot de passe fort (12 caractères minimum), puis active l'authentification à deux facteurs (2FA/TOTP) — obligatoire pour les opérateurs.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Activer mon accès</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">Lien valide 7 jours, usage unique. S'il ne fonctionne pas, copie-le :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">Si tu n'attendais pas cette invitation, ignore cet email — aucun accès ne sera créé.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Ton accès administrateur HASHCODE — active-le en 3 étapes.",
    inner,
  );
  return sendEmail({ to, subject, html, text, category: "notification" });
}

export interface AdminPasswordResetEmailInput {
  to: string;
  firstName: string;
  resetUrl: string;
}

/** Email de réinitialisation du mot de passe admin (demandé depuis /admin/login). */
export async function sendAdminPasswordResetEmail({
  to,
  firstName,
  resetUrl,
}: AdminPasswordResetEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "Admin";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl.trim());
  const subject = "🔑 Réinitialisation de ton mot de passe admin";
  const text = [
    `Bonjour ${name},`,
    "",
    "Tu as demandé la réinitialisation de ton mot de passe administrateur.",
    "",
    "Clique sur ce lien pour en choisir un nouveau (valide 1 heure) :",
    resetUrl.trim(),
    "",
    "Si tu n'es pas à l'origine de cette demande, ignore cet email — ton mot de passe actuel reste valide.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("MOT DE PASSE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Réinitialise ton mot de passe, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Tu as demandé la réinitialisation de ton mot de passe administrateur. Le lien expire dans 1 heure.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Choisir un nouveau mot de passe</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#94A3B8;text-align:center;word-break:break-all;">S'il expire, redemande un lien depuis la page de connexion :<br /><a href="${safeUrl}" target="_blank" rel="noopener" style="color:#C5F441;text-decoration:underline;">${safeUrl}</a></p>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">Tu n'es pas à l'origine de cette demande ? Ignore cet email.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Réinitialise ton mot de passe administrateur — lien valide 1 heure.",
    inner,
  );
  return sendEmail({ to, subject, html, text, category: "notification" });
}

export interface AdminVerificationEmailInput {
  to: string;
  firstName: string;
  verifyUrl: string;
}

/** Email de vérification d'adresse admin (changement d'email). */
export async function sendAdminVerificationEmail({
  to,
  firstName,
  verifyUrl,
}: AdminVerificationEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "Admin";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verifyUrl.trim());
  const subject = "✉️ Vérifie ton adresse admin HASHCODE";
  const text = [
    `Bonjour ${name},`,
    "",
    "Confirme ta nouvelle adresse email administrateur :",
    verifyUrl.trim(),
    "",
    "Ce lien expire dans 1 heure.",
    "",
    "— HASHCODE REBOOT",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("VÉRIFICATION EMAIL"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">Confirme ton adresse, ${safeName}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Clique sur le bouton pour vérifier ta nouvelle adresse email administrateur.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Vérifier mon adresse</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:12px;line-height:1.6;color:#64748B;text-align:center;">Lien valide 1 heure.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Vérifie ton adresse email administrateur — lien valide 1 heure.",
    inner,
  );
  return sendEmail({ to, subject, html, text, category: "notification" });
}

/* ── Parrainage : points gagnés ─────────────────────────────────────────── */

export interface ReferralRewardEmailInput {
  to: string;
  firstName: string;
  points: number;
  balance: number;
  rewardsUrl: string;
}

export async function sendReferralRewardEmail({
  to,
  firstName,
  points,
  balance,
  rewardsUrl,
}: ReferralRewardEmailInput): Promise<SendEmailResult> {
  const name = firstName.trim() || "toi";
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(rewardsUrl.trim());
  const subject = `+${points} points de parrainage — merci ${name} !`;
  const text = [
    `Bonjour ${name},`,
    "",
    `Bonne nouvelle : un filleul que tu as parrainé vient d'être validé.`,
    `Tu gagnes ${points} points ! Ton solde total est de ${balance} points.`,
    "",
    "Échange-les contre des ressources, formations ou séances de mentorat :",
    rewardsUrl,
    "",
    "Continue à partager ton lien de parrainage pour gagner plus de points.",
    "",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("PARRAINAGE VALIDÉ"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:24px;line-height:1.25;font-weight:800;color:#F8FAFC;">+${points} points, ${safeName} !</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Un filleul que tu as parrainé vient d'être validé. Ton solde total est de <strong style="color:#C5F441;">${balance} points</strong>.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Voir les récompenses</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `<p style="margin:0;font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;text-align:center;">Continue à partager ton lien de parrainage pour gagner plus de points.</p>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(
    "Tu as gagné des points de parrainage.",
    inner,
  );
  const active = await resolveActiveTemplate("referral_reward", {
    firstName: name,
    points: String(points),
    balance: String(balance),
    rewardsUrl: rewardsUrl.trim(),
  });
  return sendEmail({
    to,
    subject: active?.subject ?? subject,
    html: active?.html ?? html,
    text: active?.text ?? text,
    category: "marketing",
  });
}

/* ── Mentorat (#287) ───────────────────────────────────────────────────── */

export interface MentoringRequestReceivedInput {
  to: string;
  firstName: string;
  /** Domaines déjà formatés (ex. « Web, IA »). */
  domains: string;
  goals?: string | null;
  dashboardUrl: string;
}

/** Confirmation au membre que sa demande de mentorat est enregistrée. */
export async function sendMentoringRequestReceivedEmail({
  to,
  firstName,
  domains,
  goals,
  dashboardUrl,
}: MentoringRequestReceivedInput): Promise<SendEmailResult> {
  const name = escapeHtml(firstName.trim() || "toi");
  const safeDomains = escapeHtml(domains.trim() || "—");
  const safeGoals = goals ? escapeHtml(goals.trim()) : null;
  const safeUrl = escapeHtml(dashboardUrl.trim());
  const subject = "Ta demande de mentorat est enregistrée";
  const text = [
    `Bonjour ${firstName.trim() || "toi"},`,
    "",
    "Ta demande de mentorat a bien été enregistrée. L'équipe examine ton profil et te proposera un mentor adapté.",
    "",
    `Domaines : ${domains}`,
    goals ? `Objectif : ${goals}` : "",
    "",
    `Suivre ma demande : ${dashboardUrl}`,
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ]
    .filter(Boolean)
    .join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("MENTORAT"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;font-weight:800;color:#F8FAFC;">Demande reçue, ${name}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">Ta demande de mentorat est enregistrée. L&apos;équipe examine ton profil et te proposera un mentor adapté à tes objectifs.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">TES PRÉFÉRENCES</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:14px;font-weight:700;color:#C5F441;margin:0 0 4px 0;">${safeDomains}</div>`,
    safeGoals
      ? `<div style="font-family:${MAIL_FONT};font-size:13px;line-height:1.6;color:#94A3B8;margin:0;">${safeGoals}</div>`
      : "",
    `</td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Suivre ma demande</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell("Ta demande de mentorat est enregistrée.", inner);
  return sendEmail({ to, subject, html, text, category: "transactional" });
}

export interface MentoringAssignedInput {
  to: string;
  firstName: string;
  counterpartName: string;
  role: "mentor" | "mentee";
  mentoringUrl: string;
}

/** Prévenir le mentor et le mentoré qu'un suivi vient d'être créé. */
export async function sendMentoringAssignedEmail({
  to,
  firstName,
  counterpartName,
  role,
  mentoringUrl,
}: MentoringAssignedInput): Promise<SendEmailResult> {
  const name = escapeHtml(firstName.trim() || "toi");
  const counterpart = escapeHtml(counterpartName.trim() || "un membre");
  const safeUrl = escapeHtml(mentoringUrl.trim());
  const subject =
    role === "mentor"
      ? `Nouveau mentoré : ${counterpartName}`
      : `Ton mentor est ${counterpartName}`;
  const text = [
    `Bonjour ${firstName.trim() || "toi"},`,
    "",
    role === "mentor"
      ? `Tu es désormais mentor de ${counterpartName}.`
      : `${counterpartName} est désormais ton mentor.`,
    "",
    `Retrouve le suivi et les séances : ${mentoringUrl}`,
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("MENTORAT"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;font-weight:800;color:#F8FAFC;">${
      role === "mentor" ? `Bienvenue, mentor de ${counterpart}.` : `Ton mentor : ${counterpart}.`
    }</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;">${
      role === "mentor"
        ? `Un nouveau suivi vient d&apos;être créé : tu accompagnes <strong>${counterpart}</strong>.`
        : `Un mentor vient de t&apos;être assigné : <strong>${counterpart}</strong>.`
    }</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Ouvrir mon mentorat</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(subject, inner);
  return sendEmail({ to, subject, html, text, category: "transactional" });
}

export interface MentoringSessionScheduledInput {
  to: string;
  firstName: string;
  mentorName: string;
  scheduledAtLabel: string;
  mentoringUrl: string;
}

/** Prévenir le mentoré qu'une séance a été planifiée. */
export async function sendMentoringSessionScheduledEmail({
  to,
  firstName,
  mentorName,
  scheduledAtLabel,
  mentoringUrl,
}: MentoringSessionScheduledInput): Promise<SendEmailResult> {
  const name = escapeHtml(firstName.trim() || "toi");
  const mentor = escapeHtml(mentorName.trim() || "ton mentor");
  const when = escapeHtml(scheduledAtLabel);
  const safeUrl = escapeHtml(mentoringUrl.trim());
  const subject = `Séance de mentorat planifiée : ${scheduledAtLabel}`;
  const text = [
    `Bonjour ${firstName.trim() || "toi"},`,
    "",
    `${mentorName} a planifié une séance de mentorat le ${scheduledAtLabel}.`,
    "",
    `Détails et suivi : ${mentoringUrl}`,
    "",
    "À très vite,",
    "L'équipe HASHCODE",
  ].join("\n");
  const inner = [
    `<tr><td style="padding:24px 32px 28px 32px;background-color:#141414;">`,
    monoLabel("SÉANCE PLANIFIÉE"),
    `<h1 style="margin:0 0 12px 0;font-family:${MAIL_FONT};font-size:22px;line-height:1.25;font-weight:800;color:#F8FAFC;">Une séance t&apos;attend, ${name}.</h1>`,
    `<p style="margin:0 0 16px 0;font-family:${MAIL_FONT};font-size:15px;line-height:1.65;color:#F8FAFC;"><strong>${mentor}</strong> a planifié une séance de mentorat.</p>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px 0;background-color:#0A0A0A;border:1px solid #333B1E;border-radius:8px;">`,
    `<tr><td style="padding:14px 16px;">`,
    `<div style="font-family:${MAIL_FONT};font-size:11px;font-weight:700;letter-spacing:2px;color:#94A3B8;margin:0 0 4px 0;">QUAND</div>`,
    `<div style="font-family:${MAIL_FONT};font-size:14px;font-weight:700;color:#C5F441;margin:0;">${when}</div>`,
    `</td></tr></table>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0;">`,
    `<tr><td align="center" style="padding:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">`,
    `<tr><td align="center" bgcolor="#C5F441" style="background-color:#C5F441;border-radius:8px;padding:14px 32px;">`,
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="font-family:${MAIL_FONT};font-size:16px;font-weight:800;color:#0A0A0A;text-decoration:none;display:inline-block;">Voir la séance</a>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
    `</table>`,
    `</td></tr>`,
  ].join("");
  const html = emailShell(subject, inner);
  return sendEmail({ to, subject, html, text, category: "transactional" });
}
