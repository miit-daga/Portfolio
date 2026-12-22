// Bundles lib/quick-seed/engine.js for the browser. Run it by hand after a new
// release of @miit-daga/quick-seed, or a change to that file:
//
//   node scripts/build-quick-seed.mjs          the latest release
//   node scripts/build-quick-seed.mjs 2.1.0    a given one
//
// The packages go in a temporary folder, not the site's own dependencies, and
// the result (public/quick-seed) is committed, so the site's build needs none of it.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT = "public/quick-seed";
const dir = mkdtempSync(join(tmpdir(), "quick-seed-"));
try {
    writeFileSync(join(dir, "package.json"), "{}");
    execFileSync("npm", ["install", "--silent", "--no-fund", "--no-audit", "--omit=peer", `@miit-daga/quick-seed@${process.argv[2] ?? "latest"}`, "sql.js@1", "esbuild@0.25"], { cwd: dir, stdio: "inherit" });
    const modules = join(dir, "node_modules");
    const { version } = JSON.parse(readFileSync(join(modules, "@miit-daga/quick-seed/package.json"), "utf8"));
    const { build } = createRequire(join(dir, "package.json"))("esbuild");
    mkdirSync(OUT, { recursive: true });
    await build({
        entryPoints: ["lib/quick-seed/engine.js"],
        outfile: `${OUT}/engine.js`,
        nodePaths: [modules],
        bundle: true,
        minify: true,
        format: "esm",
        platform: "browser",
        target: "es2022",
        legalComments: "none",
        define: { QUICK_SEED_VERSION: JSON.stringify(version) },
        banner: { js: `/* @miit-daga/quick-seed ${version}, Faker and sql.js (all MIT), bundled by scripts/build-quick-seed.mjs */` },
        plugins: [
            {
                name: "browser",
                setup(b) {
                    // English only: the other languages are most of Faker's size
                    b.onResolve({ filter: /^@faker-js\/faker$/ }, (a) => b.resolve("@faker-js/faker/locale/en", { resolveDir: a.resolveDir, kind: a.kind }));
                    // The package's own database adapters, and their drivers, never run here
                    b.onResolve({ filter: /^\.\/adapters$/ }, () => ({ path: "adapters", namespace: "empty" }));
                    b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "module.exports = {}" }));
                },
            },
        ],
    });
    copyFileSync(join(modules, "sql.js/dist/sql-wasm-browser.wasm"), `${OUT}/sqlite.wasm`);
    console.log(`quick-seed ${version}:`, ["engine.js", "sqlite.wasm"].map((f) => `${f} ${Math.round(statSync(`${OUT}/${f}`).size / 1024)} KB`).join(", "));
} finally {
    rmSync(dir, { recursive: true, force: true });
}
