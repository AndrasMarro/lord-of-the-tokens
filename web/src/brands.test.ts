import { describe, expect, it } from "vitest";
import { brandOfModel, brandOfTool } from "./brands";

describe("brands", () => {
  it("knows the maker of common models, with dots or dashes", () => {
    expect(brandOfModel("claude-opus-5.5")?.id).toBe("anthropic");
    expect(brandOfModel("gpt-5-codex")?.id).toBe("openai");
    expect(brandOfModel("o3")?.id).toBe("openai");
    expect(brandOfModel("gemini-3-pro")?.id).toBe("google");
    expect(brandOfModel("grok-4.6-build")?.id).toBe("xai");
    expect(brandOfModel("sonar-pro")?.id).toBe("perplexity");
  });
  it("prefers the author of an OpenRouter row", () => {
    expect(brandOfModel("hy4-flash", "tencent")?.id).toBe("tencent");
    expect(brandOfModel("some-model", "moonshotai")?.id).toBe("moonshot");
    expect(brandOfModel("nemotron-3-super", "nvidia")?.id).toBe("nvidia");
    expect(brandOfModel("minimax-m3", "minimax")?.id).toBe("minimax");
    expect(brandOfModel("nova-pro", "amazon")?.id).toBe("amazon");
    expect(brandOfModel("deepseek-v4.1-flash", "deepseek")?.name).toBe("DeepSeek");
    expect(brandOfModel("glm-5.3-flash", "z-ai")?.id).toBe("zai");
    expect(brandOfModel("some-model", "deepseek")?.id).toBe("deepseek");
  });
  it("returns nothing for unknown models and has a page for every tool", () => {
    expect(brandOfModel("totally-unknown")).toBeNull();
    for (const t of ["claude-code", "codex", "antigravity", "grok", "perplexity"]) expect(brandOfTool(t)?.url).toMatch(/^https:\/\//);
    expect(brandOfTool("nope")).toBeNull();
  });
});
