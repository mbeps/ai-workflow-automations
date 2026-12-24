import { afterEach, expect, it, vi } from "vitest";
import { fetchProviderModels } from "@/features/credentials/server/provider-models";

afterEach(() => vi.unstubAllGlobals());

it.each([
  {
    provider: "OPENAI",
    body: { data: [{ id: "gpt-current" }, { id: "gpt-image-current" }] },
    expected: "gpt-current",
  },
  {
    provider: "ANTHROPIC",
    body: { data: [{ id: "claude-current" }], has_more: false },
    expected: "claude-current",
  },
  {
    provider: "OPENROUTER",
    body: {
      data: [
        { id: "vendor/text", architecture: { output_modalities: ["text"] } },
        { id: "vendor/image", architecture: { output_modalities: ["image"] } },
      ],
    },
    expected: "vendor/text",
  },
] as const)("returns selectable text-model IDs for $provider", async ({ provider, body, expected }) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));

  await expect(fetchProviderModels(provider, "test-key")).resolves.toEqual([expected]);
});

it("paginates Gemini and returns only text-generation model IDs", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({
      models: [
        { name: "models/gemini-a", supportedGenerationMethods: ["generateContent"] },
        { name: "models/embedding", supportedGenerationMethods: ["embedContent"] },
      ],
      nextPageToken: "next",
    }))
    .mockResolvedValueOnce(Response.json({
      models: [{ name: "models/gemini-b", supportedGenerationMethods: ["generateContent"] }],
    }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(fetchProviderModels("GEMINI", "test-key")).resolves.toEqual(["gemini-a", "gemini-b"]);
  expect(fetchMock.mock.calls[1][0].searchParams.get("pageToken")).toBe("next");
  expect(fetchMock.mock.calls[1][1].headers).toEqual({ "x-goog-api-key": "test-key" });
});

it("rejects provider failures instead of treating them as an empty catalog", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));

  await expect(fetchProviderModels("OPENAI", "test-key")).rejects.toThrow("HTTP 401");
});
