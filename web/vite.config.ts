import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { buildCsp } from "./src/csp";

const NOT_PRECACHED = /^(sw\.js|setup\.js|sitemap\.xml|404\.html)$|^img\//;

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

/** Writes the list of built files and a build id into sw.js, so the service worker keeps exactly this build. */
function serviceWorkerManifest(): Plugin {
  let outDir = "dist";
  return {
    name: "lott-sw-manifest",
    apply: "build",
    configResolved: (c) => void (outDir = c.build.outDir),
    closeBundle() {
      const all = files(outDir).map((f) => relative(outDir, f).split("\\").join("/"));
      const list = all.filter((f) => !NOT_PRECACHED.test(f));
      const hash = createHash("sha256");
      for (const f of list.sort()) hash.update(f).update(readFileSync(join(outDir, f)));
      const swPath = join(outDir, "sw.js");
      const sw = readFileSync(swPath, "utf8")
        .replace('"__BUILD__"', JSON.stringify(hash.digest("hex").slice(0, 12)))
        .replace("/*__PRECACHE__*/ []", JSON.stringify(["./", ...list]));
      writeFileSync(swPath, sw);
    },
  };
}

/** Opens the connection to the database while the scripts still load. */
function preconnectSupabase(url: string | undefined): Plugin {
  return {
    name: "lott-preconnect",
    transformIndexHtml: () => (url ? [{ tag: "link", attrs: { rel: "preconnect", href: new URL(url).origin, crossorigin: "" }, injectTo: "head" as const }] : []),
  };
}

/** Injects a strict Content-Security-Policy <meta> into production builds (GitHub Pages cannot set HTTP CSP headers). */
function contentSecurityPolicy(url: string | undefined): Plugin {
  return {
    name: "lott-csp",
    apply: "build",
    transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: buildCsp(url) }, injectTo: "head-prepend" as const }],
  };
}

export default defineConfig(({ mode }) => {
  const sbUrl = loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_URL;
  return {
    base: "/lord-of-the-tokens/",
    plugins: [react(), preconnectSupabase(sbUrl), contentSecurityPolicy(sbUrl), serviceWorkerManifest()],
  build: {
    rollupOptions: {
      output: {
        // Libraries change rarely: separate files stay cached across deploys and download in parallel.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
  };
});
