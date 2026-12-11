/** Who makes a tool or a model, and where to read more. Links go to the maker's own site, checked 2026-12-11 (DeepSeek, Kimi, Tencent, NVIDIA, Amazon added 2026-12-12). */
export type Glyph = "spark" | "prompt" | "peak" | "slash" | "diamond" | "whale" | "moon" | "eye" | "wave" | "penguin" | "zed" | "hexa" | "blocks" | "loop" | "smile";
export type Brand = { id: string; name: string; url: string; color: string; glyph: Glyph };

export const BRANDS = {
  anthropic: { id: "anthropic", name: "Anthropic", url: "https://www.anthropic.com/claude", color: "#d97757", glyph: "spark" },
  openai: { id: "openai", name: "OpenAI", url: "https://openai.com", color: "#10a37f", glyph: "prompt" },
  google: { id: "google", name: "Google", url: "https://deepmind.google/models/gemini/", color: "#4285f4", glyph: "peak" },
  xai: { id: "xai", name: "xAI", url: "https://x.ai", color: "#71717a", glyph: "slash" },
  perplexity: { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai", color: "#20b8cd", glyph: "diamond" },
  deepseek: { id: "deepseek", name: "DeepSeek", url: "https://www.deepseek.com/en", color: "#4d6bfe", glyph: "whale" },
  zai: { id: "zai", name: "Z.ai", url: "https://z.ai", color: "#2563eb", glyph: "zed" },
  qwen: { id: "qwen", name: "Qwen", url: "https://qwen.ai", color: "#7c3aed", glyph: "hexa" },
  moonshot: { id: "moonshot", name: "Moonshot AI (Kimi)", url: "https://www.kimi.com", color: "#0ea5e9", glyph: "moon" },
  minimax: { id: "minimax", name: "MiniMax", url: "https://www.minimax.io", color: "#ef4444", glyph: "wave" },
  mistral: { id: "mistral", name: "Mistral AI", url: "https://mistral.ai", color: "#f97316", glyph: "blocks" },
  meta: { id: "meta", name: "Meta", url: "https://www.llama.com", color: "#2563eb", glyph: "loop" },
  nvidia: { id: "nvidia", name: "NVIDIA", url: "https://www.nvidia.com/en-us/ai/", color: "#76b900", glyph: "eye" },
  tencent: { id: "tencent", name: "Tencent Hunyuan", url: "https://hunyuan.tencent.com", color: "#0ea5e9", glyph: "penguin" },
  amazon: { id: "amazon", name: "Amazon Nova", url: "https://aws.amazon.com/nova/", color: "#f59e0b", glyph: "smile" },
} satisfies Record<string, Brand>;

export type BrandId = keyof typeof BRANDS;

/** The product page of each tool; the mark shows the maker's colour. */
export const TOOL_BRAND: Record<string, { brand: BrandId; url: string }> = {
  "claude-code": { brand: "anthropic", url: "https://www.anthropic.com/claude-code" },
  codex: { brand: "openai", url: "https://openai.com/codex" },
  antigravity: { brand: "google", url: "https://antigravity.google" },
  grok: { brand: "xai", url: "https://x.ai/grok" },
  perplexity: { brand: "perplexity", url: "https://www.perplexity.ai" },
};

const RULES: Array<[RegExp, BrandId]> = [
  [/claude|opus|sonnet|haiku|anthropic/, "anthropic"],
  [/gpt|codex|openai|chatgpt|^o\d/, "openai"],
  [/gemini|gemma|google|antigravity/, "google"],
  [/grok|^x-?ai/, "xai"],
  [/sonar|perplexity|pplx/, "perplexity"],
  [/deepseek/, "deepseek"],
  [/glm|z-ai|zhipu/, "zai"],
  [/qwen|alibaba/, "qwen"],
  [/kimi|moonshot/, "moonshot"],
  [/minimax/, "minimax"],
  [/mistral|mixtral|codestral/, "mistral"],
  [/nvidia|nemotron/, "nvidia"],
  [/tencent|hunyuan|^hy\d/, "tencent"],
  [/amazon|^nova/, "amazon"],
  [/llama|^meta/, "meta"],
];

/** The maker of a model, guessed from its name or its OpenRouter author. Unknown models get no brand. */
export function brandOfModel(model: string, author?: string): Brand | null {
  const names = [author, model].filter((x): x is string => !!x).map((x) => x.toLowerCase());
  for (const n of names) for (const [re, id] of RULES) if (re.test(n)) return BRANDS[id];
  return null;
}

export function brandOfTool(tool: string): { brand: Brand; url: string } | null {
  const b = TOOL_BRAND[tool];
  return b ? { brand: BRANDS[b.brand], url: b.url } : null;
}
