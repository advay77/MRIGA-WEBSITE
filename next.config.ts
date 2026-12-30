import type { NextConfig } from "next";

const production = process.env.NODE_ENV === "production";

// Supabase Storage holds uploaded photos: /media/<slot> redirects there (img-src) and the
// admin desk uploads straight to it (connect-src).
const storage = (() => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
})();
const withStorage = (sources: string) => (storage ? `${sources} ${storage}` : sources);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ...(production ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      production ? "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      withStorage("img-src 'self' data: blob:"),
      "media-src 'self'",
      "font-src 'self'",
      withStorage("connect-src 'self' https://challenges.cloudflare.com"),
      // Google Maps on Contact; Cloudflare Turnstile on logins and forms.
      "frame-src https://www.google.com https://maps.google.com https://challenges.cloudflare.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      ...(production ? ["upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  compiler: {
    // Production bundles drop console.log / debug / warn. console.error stays for real failures.
    removeConsole: production ? { exclude: ["error"] } : false,
  },
  experimental: {
    serverActions: {
      // Uploads are capped at 4MB (lib/uploads.ts); the extra room is for the other form fields.
      // Vercel itself rejects request bodies over 4.5MB.
      bodySizeLimit: "4.5mb",
    },
    // The database URL allows one connection per server instance (Supabase pooler). Building many
    // pages at once timed reads out and baked default content into them, so build two at a time.
    staticGenerationMaxConcurrency: 2,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
