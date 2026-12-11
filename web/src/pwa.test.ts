import { describe, expect, it } from "vitest";
import sw from "../public/sw.js?raw";
import manifestText from "../public/manifest.webmanifest?raw";

const files = Object.keys(import.meta.glob("../public/*.{png,svg}", { query: "?url" })).map((f) => f.split("/").pop());

describe("installable app", () => {
  it("keeps the two placeholders vite.config.ts fills in after the build", () => {
    expect(sw).toContain('"__BUILD__"');
    expect(sw).toContain("/*__PRECACHE__*/ []");
  });

  it("never lets the service worker touch other origins or the installer script", () => {
    expect(sw).toContain("url.origin !== self.location.origin");
    expect(sw).toMatch(/NEVER_CACHE = .*setup\\\.js/);
  });

  it("has a manifest whose icons exist, with a maskable one", () => {
    const m = JSON.parse(manifestText);
    expect(m.display).toBe("standalone");
    for (const i of m.icons) expect(files).toContain(i.src);
    expect(m.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
    expect(m.icons.some((i: { sizes: string }) => i.sizes === "512x512")).toBe(true);
  });
});
