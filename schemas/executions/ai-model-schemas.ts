import { z } from "zod";

export const modelIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][\w.:-]*(?:\/[a-z0-9][\w.:-]*)*$/i, "Select a model");

/**
 * Common schema for AI model node configurations.
 * Validates prompts, credentials, and the selected model for AI nodes.
 * @author Maruf Bepary
 */
export const aiModelSchema = z.object({
  variableName: z
    .string()
    .min(1, { message: "Variable name is required" })
    .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, {
      message:
        "Variable name must start with a letter or underscore and contain only letters, numbers, and underscores",
    }),
  credentialId: z.string().min(1, "Credential is required"),
  modelId: modelIdSchema,
  systemPrompt: z.string().optional(),
  userPrompt: z.string().min(1, "User prompt is required"),
});

export type AiModelFormValues = z.infer<typeof aiModelSchema>;
export type AiModelNodeData = Partial<AiModelFormValues>;
