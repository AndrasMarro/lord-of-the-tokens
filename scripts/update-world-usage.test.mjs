import test from "node:test";
import assert from "node:assert/strict";
import { parseOpenRouterRankings } from "./update-world-usage.mjs";

function wrapFlight(entries) {
  const payload = JSON.stringify(entries);
  const escaped = JSON.stringify(payload);
  return `<html><script>self.__next_f.push([1,${escaped}])</script></html>`;
}

test("parseOpenRouterRankings picks the latest date, merges snapshot suffixes, deduplicates variants, and returns top 10", () => {
  const entries = [
    // Older day: must be ignored
    { date: "2026-12-14 00:00:00", model_permaslug: "anthropic/claude-opus-5-5", variant: "standard", total_completion_tokens: 9999999, total_prompt_tokens: 9999999 },
    // Latest day: two dated snapshots of the same model merge together
    { date: "2026-12-15 00:00:00", model_permaslug: "anthropic/claude-sonnet-5-5-20261017", variant: "standard", total_completion_tokens: 300, total_prompt_tokens: 700 },
    { date: "2026-12-15 00:00:00", model_permaslug: "anthropic/claude-sonnet-5-5-20260910", variant: "standard", total_completion_tokens: 200, total_prompt_tokens: 800 },
    // Exact duplicate (date + permaslug + variant) overwrites rather than doubles
    { date: "2026-12-15 00:00:00", model_permaslug: "anthropic/claude-sonnet-5-5-20260910", variant: "standard", total_completion_tokens: 200, total_prompt_tokens: 800 },
    // Different variant adds to the same model
    { date: "2026-12-15 00:00:00", model_permaslug: "openai/gpt-5-codex", variant: "standard", total_completion_tokens: 100, total_prompt_tokens: 400 },
    { date: "2026-12-15 00:00:00", model_permaslug: "openai/gpt-5-codex", variant: "extended", total_completion_tokens: 50, total_prompt_tokens: 250 },
    // Extra models to verify top-10 slicing and descending order
    ...Array.from({ length: 10 }, (_, i) => ({
      date: "2026-12-15 00:00:00",
      model_permaslug: `vendor${i}/model-${i}`,
      variant: "standard",
      total_completion_tokens: 10 + i,
      total_prompt_tokens: 100 + i * 10,
    })),
  ];

  const snapshot = parseOpenRouterRankings(wrapFlight(entries));
  assert.equal(snapshot.source, "OpenRouter");
  assert.equal(snapshot.date, "2026-12-15");
  assert.equal(snapshot.models.length, 10);
  assert.deepEqual(snapshot.models[0], { author: "anthropic", model: "claude-sonnet-5-5", tokens: 2000 });
  assert.deepEqual(snapshot.models[1], { author: "openai", model: "gpt-5-codex", tokens: 800 });
  assert.equal(snapshot.models[2].model, "model-9");
  assert.ok(snapshot.models.every((m, idx) => idx === 0 || snapshot.models[idx - 1].tokens >= m.tokens));
});

test("parseOpenRouterRankings throws when page format changes (< 5 rows)", () => {
  assert.throws(() => parseOpenRouterRankings("<html><body>changed</body></html>"), /probably changed/);
});
