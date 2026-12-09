import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

// T08 — next-intl : charge les messages via src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Security headers applied to all responses.
 * Protects against XSS, clickjacking, MIME sniffing, and information leakage.
 */
const isDev = process.env.NODE_ENV !== "production";
const SCRIPT_SRC = [
  "script-src 'self' 'unsafe-inline' https://vercel.live https://static.cloudflareinsights.com",
  // React DEV a besoin d'eval() (reconstruction des callstacks) : la CSP de
  // prod le bloquerait et Next affiche un overlay d'erreur qui casse le dev
  // local. Restreint au dev — jamais en production.
  ...(isDev ? ["'unsafe-eval'"] : []),
].join(" ");
const SECURITY_HEADERS = [
  // Content Security Policy: restrictive baseline, allow common sources.
  // 'unsafe-inline' is required by Next.js Turbopack for inline scripts/styles.
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // static.cloudflareinsights.com : beacon RUM injecté par Cloudflare (proxy).
      SCRIPT_SRC,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https: wss:",
      // Autorise les Web Workers créés depuis des blobs (dépendances clientes).
      // Sans ça, worker-src retombe sur script-src et les workers blob: sont bloqués.
      "worker-src 'self' blob:",
      "frame-src 'self' https://vercel.live",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
  // Clickjacking protection: deny all framing.
  { key: "X-Frame-Options", value: "DENY" },
  // Prevent MIME-type sniffing.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Control referrer information leakage.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Restrict powerful APIs.
  {
    key: "Permissions-Policy",
    // interest-cohort (FLoC) retiré : fonctionnalité dépréciée, Chrome loggue
    // "Unrecognized feature" dans la console.
    value: "camera=(), microphone=(), geolocation=()",
  },
  // HSTS (only meaningful over HTTPS; safe to set always).
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Standalone is only needed for Docker/self-hosted builds.
  output: process.env.VERCEL ? undefined : "standalone",
  experimental: { cpus: 1 },
  productionBrowserSourceMaps: false,
  typescript: {
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,

  // React Compiler (React 19) — auto-memoization, skips stale closures.
  reactCompiler: true,

  // Body size limit: 1 MB for API routes (prevents DoS via large payloads).
  serverExternalPackages: [],

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
      // Cache headers for public read-only API routes.
      {
        source: "/api/health",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
      {
        source: "/api/community/count",
        headers: [{ key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=600" }],
      },
      {
        source: "/api/stats",
        headers: [{ key: "Cache-Control", value: "private, max-age=60, stale-while-revalidate=120" }],
      },
    ];
  },
};

// Wrap with Sentry config for source map upload and tunnel route
// (next-intl en premier : il fournit les messages à tous les layouts/pages).
export default withSentryConfig(withNextIntl(nextConfig), {
  // Org and project slugs (from Sentry URL: https://sentry.io/organizations/<org>/projects/<project>/)
  org: "o4512056004968448",
  project: "4512056014274640",

  // Source map upload auth token (set in CI env or .env.sentry-build-plugin)
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Upload wider set of client source files for better stack trace resolution
  widenClientFileUpload: true,

  // Create a proxy API route to bypass ad-blockers
  tunnelRoute: "/monitoring",

  // Suppress non-CI output
  silent: !process.env.CI,

  // Tree-shaking options (webpack only, not Turbopack)
  // Disable if using Turbopack
  // webpack: {
  //   treeshake: {
  //     enabled: true,
  //     exclude: ["@sentry/nextjs"],
  //   },
  // },
});