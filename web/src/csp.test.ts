import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import { buildCsp } from "./csp";

describe("buildCsp", () => {
  it("locks script-src to self without unsafe-inline or unsafe-eval, and allows the configured Supabase HTTPS+WSS origin and GitHub API/avatars", () => {
    const csp = buildCsp("https://zrjsyqykhciowqbdtrxa.supabase.co");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).not.toMatch(/script-src[^;]*unsafe-eval/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("img-src 'self' data: https://avatars.githubusercontent.com");
    expect(csp).toContain("https://zrjsyqykhciowqbdtrxa.supabase.co");
    expect(csp).toContain("wss://zrjsyqykhciowqbdtrxa.supabase.co");
    expect(csp).toContain("https://api.github.com");
    expect(csp).not.toContain("frame-ancestors"); // ignored in <meta> CSP
  });

  it("falls back to *.supabase.co when no URL is passed", () => {
    const csp = buildCsp(undefined);
    expect(csp).toContain("https://*.supabase.co");
    expect(csp).toContain("wss://*.supabase.co");
  });
});

describe("index.html hardening", () => {
  it("has no inline executable <script> tags so script-src 'self' works cleanly", () => {
    // Strip JSON-LD data blocks and external <script src=...> tags; no inline JS should remain.
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    const inlineExec = scripts.filter(
      ([, attrs, body]) => !/application\/ld\+json/i.test(attrs) && !/\bsrc=/i.test(attrs) && body.trim().length > 0,
    );
    expect(inlineExec).toHaveLength(0);
  });

  it("sets a referrer policy meta tag", () => {
    expect(html).toMatch(/<meta\s+name="referrer"\s+content="strict-origin-when-cross-origin"/i);
  });
});
