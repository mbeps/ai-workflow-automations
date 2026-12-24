import type { CredentialType } from "@prisma/client";
import { z } from "zod";
import { modelIdSchema } from "@/schemas/executions/ai-model-schemas";

const REQUEST_TIMEOUT_MS = 10_000;

const modelIdsPageSchema = z.object({
  data: z.array(z.object({ id: z.string() })),
});

const anthropicPageSchema = modelIdsPageSchema.extend({
  has_more: z.boolean(),
  last_id: z.string().nullish(),
});

const geminiPageSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
        supportedGenerationMethods: z.array(z.string()),
      }),
    )
    .default([]),
  nextPageToken: z.string().optional(),
});

const openRouterPageSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      architecture: z.object({ output_modalities: z.array(z.string()) }),
    }),
  ),
});

async function fetchModelPage(
  url: string | URL,
  headers: HeadersInit,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    signal,
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    throw new Error(`Model listing returned HTTP ${response.status}`);
  }
  return response.json();
}

async function listAnthropicModels(apiKey: string, signal: AbortSignal) {
  const url = new URL("https://api.anthropic.com/v1/models?limit=1000");
  const headers = { "x-api-key": apiKey, "anthropic-version": "2023-06-01" };
  const models: string[] = [];

  while (true) {
    const page = anthropicPageSchema.parse(
      await fetchModelPage(url, headers, signal),
    );
    models.push(...page.data.map(({ id }) => id));
    if (!page.has_more) return models;
    if (!page.last_id)
      throw new Error("Anthropic response is missing a model cursor");
    url.searchParams.set("after_id", page.last_id);
  }
}

async function listGeminiModels(apiKey: string, signal: AbortSignal) {
  const url = new URL(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
  );
  const headers = { "x-goog-api-key": apiKey };
  const models: string[] = [];

  while (true) {
    const page = geminiPageSchema.parse(
      await fetchModelPage(url, headers, signal),
    );
    models.push(
      ...page.models
        .filter(({ supportedGenerationMethods }) =>
          supportedGenerationMethods.includes("generateContent"),
        )
        .map(({ name }) => name.replace(/^models\//, ""))
        .filter((id) => !/-(?:image|tts|native-audio)(?:-|$)/.test(id)),
    );
    if (!page.nextPageToken) return models;
    url.searchParams.set("pageToken", page.nextPageToken);
  }
}

const listModels = {
  ANTHROPIC: listAnthropicModels,
  GEMINI: listGeminiModels,
  OPENAI: async (apiKey, signal) => {
    const page = modelIdsPageSchema.parse(
      await fetchModelPage(
        "https://api.openai.com/v1/models",
        { Authorization: `Bearer ${apiKey}` },
        signal,
      ),
    );
    // ponytail: OpenAI's model list has no capability flags. Use model families
    // until OpenAI exposes text-generation compatibility in the catalog.
    return page.data
      .map(({ id }) => id)
      .filter(
        (id) =>
          /^(?:ft:)?(?:gpt-|chatgpt-|o\d)/.test(id) &&
          !/-(?:audio|image|realtime|search|instruct|transcribe|tts|moderation|embedding)(?:-|$)/.test(
            id,
          ),
      );
  },
  OPENROUTER: async (apiKey, signal) => {
    const page = openRouterPageSchema.parse(
      await fetchModelPage(
        "https://openrouter.ai/api/v1/models?output_modalities=text",
        { Authorization: `Bearer ${apiKey}` },
        signal,
      ),
    );
    return page.data
      .filter(({ architecture }) =>
        architecture.output_modalities.includes("text"),
      )
      .map(({ id }) => id);
  },
} satisfies Record<
  CredentialType,
  (apiKey: string, signal: AbortSignal) => Promise<string[]>
>;

/** Fetch the provider's text-model IDs in the format used by the execution SDK. */
export async function fetchProviderModels(
  type: CredentialType,
  apiKey: string,
) {
  const models = await listModels[type](
    apiKey,
    AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  );
  return [...new Set(models)]
    .filter((id) => modelIdSchema.safeParse(id).success)
    .sort();
}
