import { defineAgent } from "eve";

export default defineAgent({
  model: "anthropic/claude-sonnet-5",
  reasoning: "high",
  limits: {
    // Satu investigasi insiden atau satu review PR jarang lewat dari ini.
    // Sesi terjadwal tidak bisa meminta lanjut, jadi batas ini juga rem biaya.
    sessionUsage: ({ window }) =>
      window.inputTokens - window.cacheReadTokens >= 2_000_000 || (window.costUsd ?? 0) >= 5,
    sessionTimeoutMs: 14 * 24 * 60 * 60 * 1000,
  },
});
