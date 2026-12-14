import type { NextConfig } from "next";

// Headers every response gets, pages, assets and the /api proxy alike. The Content Security Policy
// varies per request, so src/proxy.ts sets it.
export const SECURITY_HEADERS = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // frame-ancestors in the CSP does the same for current browsers.
    { key: "X-Frame-Options", value: "DENY" },
    // Same-origin (FE-116, 13 Dec 2026; was no-referrer since release B, #396): other sites get no Referer, and this site's own requests
    // carry the page's path. Under no-referrer Chromium sends `Origin: null` with a form post, and Next.js refuses a Server Function
    // (the energy certificate lookup) as cross-site. Outbound links keep rel="noreferrer". No page puts private data in a path or query.
    { key: "Referrer-Policy", value: "same-origin" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    },
    // HTTPS only, for a year, once a browser has seen the site over HTTPS (ignored over plain HTTP).
    // Production builds only, so local HTTP on another port is never pinned.
    ...(process.env.NODE_ENV === "production"
        ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
        : []),
];

const nextConfig: NextConfig = {
    // The container ships the minimal standalone server (`node server.js`).
    output: "standalone",
    // No image optimiser: it needs sharp (libvips, LGPL) at run time, and the app never loads it (register line BE-47).
    // Web-sized photos are made by hand with sharp as a dev tool (`make resize-images`, register line BE-48).
    images: { unoptimized: true },
    // sharp is a dev tool only (BE-48), but Next.js's server code requires it when it can be resolved, so the standalone trace
    // would copy it and its LGPL libvips into the container. Keep both out of the shipped output.
    outputFileTracingExcludes: {
        "*": [
            "**/node_modules/sharp",
            "**/node_modules/sharp/**",
            "**/node_modules/@img/**",
            "**/node_modules/.pnpm/sharp@*/**",
            "**/node_modules/.pnpm/@img+*/**",
        ],
    },
    // No X-Powered-By: it tells a scanner which framework to try.
    poweredByHeader: false,
    // Next.js 16's caching model: pages are static unless they read request data or opt out.
    cacheComponents: true,
    partialPrefetching: true,
    // agentRules (on by default) makes `next dev` write a block into frontend/AGENTS.md. The
    // repository's root AGENTS.md is the one rulebook, so both are off. Agent feedback, which has
    // agents draft issue reports for Next.js, is also off: create-next-app turns it on.
    agentRules: false,
    experimental: { agentFeedback: false },
    async headers() {
        return [
            { source: "/:path*", headers: SECURITY_HEADERS },
            // The release check reads the commit here: no cache (Cloudflare or Caddy) may keep an old answer.
            { source: "/health/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
        ];
    },
    // Tailwind v4 through Turbopack's loader, as create-next-app 16.4 sets it up.
    turbopack: {
        rules: {
            "*.css": {
                loaders: ["@tailwindcss/turbopack"],
                as: "*.css",
            },
        },
    },
};

export default nextConfig;
