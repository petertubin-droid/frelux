import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// Only load Sentry plugin when auth token is available (prevents build issues on Netlify)
const hasSentryToken = !!process.env.SENTRY_AUTH_TOKEN;
const sentryVitePlugin = hasSentryToken
  ? (await import("@sentry/vite-plugin")).sentryVitePlugin
  : null;

const SRC_DIR = fileURLToPath(new URL("./src", import.meta.url));
const STUDIO_SHARED_DIR = fileURLToPath(
  new URL("./supabase/functions/_shared", import.meta.url),
);
const ROUTER_DIST = fileURLToPath(
  new URL("./node_modules/react-router/dist/production", import.meta.url),
);

// https://vite.dev/config/
// Build version — injected as VITE_APP_VERSION for error tracking
const APP_VERSION =
  process.env.COMMIT_REF?.slice(0, 7) ||
  process.env.npm_package_version ||
  `dev-${Date.now()}`;

/**
 * The embeddable calculator under /embed/ may be framed by other sites; the
 * rest of the app may not. Production gets this from netlify.toml, _headers and
 * vercel.json; this gives dev and preview (and so the Playwright suite) the
 * same rule, instead of the DENY set for everything below.
 */
const EMBED_FRAME_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' ws: wss:; frame-ancestors *; object-src 'none'; base-uri 'self'; form-action 'self'";
type Res = { setHeader: (name: string, value: unknown) => unknown };
const embedFrameHeaders = (req: { url?: string }, res: Res, next: () => void) => {
  if (req.url?.startsWith("/embed/")) {
    const setHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) =>
      name.toLowerCase() === "x-frame-options" ? res : setHeader(name, value);
    setHeader("Content-Security-Policy", EMBED_FRAME_CSP);
  }
  next();
};
const embedFramePlugin = {
  name: "frelux-embed-frame-headers",
  configureServer(server: { middlewares: { use: (fn: typeof embedFrameHeaders) => void } }) {
    server.middlewares.use(embedFrameHeaders);
  },
  configurePreviewServer(server: { middlewares: { use: (fn: typeof embedFrameHeaders) => void } }) {
    server.middlewares.use(embedFrameHeaders);
  },
};

export default defineConfig({
  plugins: [
    embedFramePlugin,
    react(),
    ...(sentryVitePlugin
      ? [
          sentryVitePlugin({
            org: process.env.SENTRY_ORG,
            project: process.env.SENTRY_PROJECT,
            authToken: process.env.SENTRY_AUTH_TOKEN,
          }),
        ]
      : []),
  ],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(APP_VERSION),
  },
  resolve: {
    alias: [
      // react-router 7 resolves its `import` condition to dist/development, so
      // the dev build ships to production: 363KB of router against 76KB in
      // dist/production, and the dev file carries no NODE_ENV guard for the
      // bundler to strip. Both builds expose the same API, so resolve to the
      // production one. Absolute paths, because the package's exports map does
      // not expose the subpath.
      {
        find: /^react-router$/,
        replacement: `${ROUTER_DIST}/index.mjs`,
      },
      {
        find: /^react-router\/dom$/,
        replacement: `${ROUTER_DIST}/dom-export.mjs`,
      },
      { find: /^@\/(.*)$/, replacement: `${SRC_DIR}/$1` },
      {
        find: /^@studio-shared\/(.*)$/,
        replacement: `${STUDIO_SHARED_DIR}/$1`,
      },
    ],
  },
  build: {
    target: "es2020",
    cssCodeSplit: true,
    // scripts/generate-sw.mjs reads dist/.vite/manifest.json to list the
    // calculator chunks the app saves for offline use, then deletes it.
    manifest: true,
    chunkSizeWarningLimit: 1000,
    // Only generate hidden sourcemaps when Sentry is configured
    sourcemap: hasSentryToken ? "hidden" : false,
    // Module preload is a BUILD-level Vite option; under
    // rollupOptions.output it was silently ignored, so the intended
    // optimisation never applied.
    modulePreload: {
      polyfill: false,
      // The Supabase client is only reached through a dynamic import, but
      // Vite was still adding it to the entry's preload list, so every
      // visitor downloaded 200 KB of client code before the first screen
      // and most of them never sign in. Let it arrive when it is used.
      //
      // index.html gets no preload list at all. Those ~20 high-priority
      // requests all started before the first paint and competed with the
      // stylesheet for a phone's bandwidth; the entry module asks for its own
      // imports a moment later anyway. On Lighthouse's phone profile the first
      // paint moved from about 3.8 s to 2.0 s. Dynamic imports (the next
      // page's chunk) still preload their dependencies, so opening a page stays
      // one round trip.
      resolveDependencies: (_filename, deps, { hostType }) =>
        hostType === "html"
          ? []
          : deps.filter((dep) => !dep.includes("supabase-vendor")),
    },
    rollupOptions: {
      // The embeddable block calculator is its own small page: publishers frame
      // it, so it must not load the app shell, ads or sign-in.
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        "embed-block-calculator": fileURLToPath(
          new URL("./embed/block-calculator/index.html", import.meta.url),
        ),
      },
      output: {
        // Vendor chunk splitting for better caching
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (
            id.includes("react-router-dom") ||
            id.includes("/react-dom/") ||
            id.includes("/react/")
          ) {
            return "react-vendor";
          }
          if (id.includes("@supabase")) {
            return "supabase-vendor";
          }
          // Icons and UI primitives used to land as one file each: 71
          // modulepreload requests before hydration, and a request is the
          // expensive part on a weak signal, not the bytes. Group the libraries
          // the shell always needs. Tree shaking still runs, and the heavy
          // optional libraries (MapLibre, web-ifc, jsPDF, Recharts) stay in
          // their own lazily imported chunks and are not pulled in here.
          if (id.includes("lucide-react")) {
            return "icons-vendor";
          }
          if (
            id.includes("@radix-ui") ||
            id.includes("@floating-ui") ||
            id.includes("class-variance-authority") ||
            id.includes("tailwind-merge")
          ) {
            return "ui-vendor";
          }
        },
        // Use content-based hashing for long-term caching
        chunkFileNames: "assets/js/[name]-[hash].js",
        entryFileNames: "assets/js/[name]-[hash].js",
        assetFileNames: "assets/[ext]/[name]-[hash].[ext]",
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
    headers: {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  },
  preview: {
    // Port 4173 is the Playwright E2E webServer contract (playwright.config.ts
    // waits on http://localhost:4173). Do not change without updating it.
    host: "0.0.0.0",
    port: 4173,
    headers: {
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  },
});
