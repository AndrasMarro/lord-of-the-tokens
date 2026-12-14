/**
 * Builds the production Content-Security-Policy for the static GitHub Pages bundle.
 * Injected as a <meta> tag during `vite build` (not in dev, where React Fast Refresh uses inline scripts).
 */
export function buildCsp(supabaseUrl?: string): string {
  let sbHttps = "https://*.supabase.co";
  let sbWss = "wss://*.supabase.co";
  if (supabaseUrl) {
    try {
      const u = new URL(supabaseUrl);
      sbHttps = u.origin;
      sbWss = `${u.protocol === "http:" ? "ws:" : "wss:"}//${u.host}`;
    } catch {
      /* keep wildcard fallback */
    }
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://avatars.githubusercontent.com",
    "font-src 'self'",
    `connect-src 'self' https://api.github.com ${sbHttps} ${sbWss}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
