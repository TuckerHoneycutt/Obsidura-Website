import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Next.js emits inline bootstrap scripts and motion sets inline style
// attributes, so both need 'unsafe-inline'. Dev additionally needs
// 'unsafe-eval' for React Refresh; production does not get it.
//
// No upgrade-insecure-requests: every asset is same-origin and HSTS already
// pins the live site to HTTPS, so it bought nothing there - while Safari,
// unlike Chrome and Firefox, applies it to http://localhost too, rewriting
// every script and stylesheet to an https URL that fails and leaving the
// page unstyled and inert during local development.
const contentSecurityPolicy = [
  "default-src 'self'",
  // challenges.cloudflare.com: the Turnstile widget on the contact form - its
  // script, and the iframe it renders into.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  // Stripe: Checkout and the billing portal are reached by redirect after a form post.
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  experimental: {
    viewTransition: true,
  },
  async headers() {
    return [
      {
        // Everything but uploaded archive files, which get a stricter policy of their own below.
        source: "/((?!api/archive/files/).*)",
        headers: securityHeaders,
      },
      {
        // Archive uploads: whatever was uploaded can't run as a page here (sandboxed, nothing allowed).
        source: "/api/archive/files/:path*",
        headers: securityHeaders.map((h) =>
          h.key === "Content-Security-Policy" ? { key: h.key, value: "default-src 'none'; sandbox" } : h
        ),
      },
    ];
  },
  // Old paths keep resolving so anything already linked or indexed lands on
  // the page that replaced it.
  async redirects() {
    // The marketing site's own old paths only: these run before the proxy, so without the host condition
    // archive.obsidura.com/about would be sent to /contact like the site's old about page.
    const notArchive = [{ type: "host" as const, value: "archive\\..*" }];
    return [
      // /platform was split into the chapter pages; workflows is the part
      // that carried most of it.
      {
        source: "/platform",
        destination: "/workflows",
        permanent: true,
      },
      // The reports chapter was rebroadened into the works chapter: reports
      // are one of the jobs Pantheon runs, not the product.
      {
        source: "/reports",
        destination: "/automations",
        permanent: true,
      },
      // The worked-example pages were removed; anything still pointing at
      // them - including the older per-vertical aliases - lands on the
      // chapter that carries the examples now.
      {
        source: "/solutions/:path*",
        destination: "/automations",
        permanent: false,
      },
      // The homepage sketches were shared for review; sketch C became the
      // homepage and the others were retired. Temporary, since sketches of
      // later ideas may come back under the same path.
      {
        source: "/sketches/:path*",
        destination: "/",
        permanent: false,
      },
      // The about page folded into contact. Temporary rather than permanent:
      // a standalone about page may yet come back, and a 308 would be cached
      // past its welcome.
      {
        source: "/about",
        destination: "/contact",
        permanent: false,
      },
    ].map((rule) => ({ ...rule, missing: notArchive }));
  },
};

export default nextConfig;
