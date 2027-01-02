import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// ---- What a browser may do with the site's pages ------------------------------
// Scripts, styles and fonts come from the site itself; nothing may frame it but
// itself (the terminal's desk, the arcade's previews), no plugins, and no <base>
// or form that sends people elsewhere. Pictures and data come from many places
// (NASA, NOAA, GitHub...), so any https.
const DEV = process.env.NODE_ENV !== "production";
const policy = (scripts) =>
  [
    "default-src 'self'",
    `script-src 'self' ${scripts}${DEV ? " 'unsafe-inline' 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' https: data: blob:",
    "media-src 'self' https: data: blob:",
    `connect-src 'self' https: data: blob:${DEV ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "frame-src 'self' https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");

// The terminal prints what people type, and what a link's ?cmd= says, so there
// only its own scripts run, each known by its fingerprint: anything slipped into
// the page is refused. (Worked out from the file, so editing it needs nothing more.)
const terminal = readFileSync(new URL("./public/terminal.html", import.meta.url), "utf8");
const terminalScripts = [...terminal.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`)
  .join(" ");

const SAFETY = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // (the camera is for the terminal's selfie and the contact card's scanner)
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), hid=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  experimental: {
    // The CSS goes in the page itself, so the first paint waits on no stylesheet request
    inlineCss: true,
  },
  // The files in public/ would otherwise be asked about again on every visit: a
  // day in the browser, then checked again (their names don't change when they
  // do, so not for good). Quick Seed's two carry their version in the address,
  // so a year. terminal.html and the share pictures stay as they were
  async headers() {
    const day = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }];
    return [
      { source: "/:path*", headers: SAFETY },
      // (Next's pages carry small inline scripts of their own, made afresh by each build)
      { source: "/:path((?!terminal\\.html$).*)", headers: [{ key: "Content-Security-Policy", value: policy("'unsafe-inline' 'wasm-unsafe-eval'") }] },
      { source: "/terminal.html", headers: [{ key: "Content-Security-Policy", value: policy(DEV ? "" : terminalScripts) }] },
      { source: "/:dir(arcade|backdrops|bugs|data|dig|dot|drawing|eclipse|fonts|future|globe|hero|lightspeed|lost|moon|pages|password|patches|sky|time-machine|up)/:file((?!opengraph-image|twitter-image).*\\.(?:jpg|png|webp|svg|mp3|bin|json|woff2|txt))", headers: day },
      { source: "/:file(favicon\\.ico|apple-touch-icon\\.png|hero-portrait\\.png|hero-portrait-dmap\\.webp|crew-portrait\\.png|contact-photo\\.jpg|profile\\.png|craft-cursor(?:-go|-grab|-grabbing)?\\.svg|meow\\.mp3)", headers: day },
      { source: "/quick-seed/:file(engine\\.js|sqlite\\.wasm)", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000" }] },
    ];
  },
  // A challenge link to the arcade is made at each visit, for its own title and
  // picture (app/arcade/linked); /arcade itself is made once, with the site
  async rewrites() {
    return { beforeFiles: [{ source: "/arcade", has: [{ type: "query", key: "c" }], destination: "/arcade/linked" }] };
  },
  // Pages that gave way to others
  async redirects() {
    return [
      { source: "/sky", destination: "/eclipse", permanent: true },
      { source: "/gravity", destination: "/dot", permanent: true },
    ];
  },
  typescript: {
    // The type check runs before every push instead (.githooks/pre-push, `pnpm
    // typecheck`, ~4 s here); on Vercel's 2-core build machine it took ~40 s
    // of each build
    ignoreBuildErrors: true,
  },
  webpack: (config, { isServer, webpack }) => {
    // satellite.js (the orbit maths behind the ISS card and the ISRO globe)
    // re-exports an optional WebAssembly build that imports node:module, which
    // a browser bundle can't include; nothing here uses it, so in the browser
    // it's swapped for an empty module (lib/empty-module.js)
    if (!isServer) {
      const empty = fileURLToPath(new URL("./lib/empty-module.js", import.meta.url));
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^\.\/wasm\/index\.js$/, (resource) => {
          if (/satellite\.js/.test(resource.context)) resource.request = empty;
        }),
      );
    }
    return config;
  },
};

export default nextConfig;
