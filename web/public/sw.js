/*
 * Service worker of Lord of the Tokens.
 *
 * What it does: keeps the app shell (HTML, scripts, styles, fonts, icons) so the app opens at once and offline.
 * What it never does: touch anything from another origin. The database, the login and the GitHub lookups
 * (all cross-origin) go straight to the network, so no usage numbers or profile data are ever stored here.
 *
 * vite.config.ts replaces the two placeholders below after the build.
 */
const VERSION = "__BUILD__";
const PRECACHE = /*__PRECACHE__*/ [];

const STATIC = `lott-static-${VERSION}`;
const RUNTIME = "lott-runtime";
const RUNTIME_MAX = 40;
const scope = self.registration.scope;
const shell = new URL("index.html", scope).href;
// Always fresh: the installer script and crawler files.
const NEVER_CACHE = /\/(setup\.js|sitemap\.xml|robots\.txt|sw\.js)$/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC).then((cache) =>
      // One missing file must not break the install, the app still works from the network.
      Promise.all(PRECACHE.map((p) => cache.add(new URL(p, scope).href).catch(() => undefined))),
    ),
  );
});

// The page asks for the switch once the person clicked "Reload", so an update never changes the app under their hands.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key !== STATIC && key !== RUNTIME) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - RUNTIME_MAX; i++) await cache.delete(keys[i]);
}

/** Answer from the cache at once and refresh it in the background. */
async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone()).then(() => trim(cache));
      return res;
    })
    .catch(() => undefined);
  return hit ?? (await update) ?? Response.error();
}

/** The page: the network first (so a deploy shows up at once), the stored copy when it is slow or offline. */
async function page(request) {
  const cache = await caches.open(STATIC);
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(reject, 4000)),
    ]);
    if (res.ok) cache.put(shell, res.clone());
    return res;
  } catch {
    return (await cache.match(shell)) ?? (await cache.match(request)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  if (NEVER_CACHE.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(page(request));
    return;
  }
  // Built files carry a hash in their name: whatever is stored under that name never changes.
  if (url.pathname.startsWith(new URL("assets/", scope).pathname)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) caches.open(STATIC).then((c) => c.put(request, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
