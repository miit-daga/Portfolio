import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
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
      { source: "/:dir(arcade|moon|patches|time-machine|data|fonts)/:file((?!opengraph-image|twitter-image).*\\.(?:jpg|png|webp|svg|mp3|bin|json|woff2))", headers: day },
      { source: "/:file(favicon\\.ico|apple-touch-icon\\.png|hero-portrait\\.png|hero-portrait-dmap\\.png|crew-portrait\\.png|contact-photo\\.jpg|profile\\.png|alien-front\\.svg|alien-profile\\.svg|astronaut\\.svg|craft-cursor\\.svg|craft-cursor-go\\.svg|meow\\.mp3)", headers: day },
      { source: "/quick-seed/:file(engine\\.js|sqlite\\.wasm)", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: "public, max-age=31536000" }] },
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
