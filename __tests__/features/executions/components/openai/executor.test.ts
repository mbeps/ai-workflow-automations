import { describe, it, expect, beforeEach, vi } from 'vitest';
import '@/__tests__/__mocks__/encryption';
import { openAiExecutor } from '@/features/executions/components/openai/executor';
import { prismaMock } from '@/__tests__/__mocks__/prisma';
import { stepMock, publishMock } from '@/__tests__/__mocks__/inngest';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { NonRetriableError } from 'inngest';

vi.mock('ai', () => ({
  generateText: vi.fn(),
}));

describe('openAiExecutor', () => {
  const baseParams = {
    nodeId: 'node_1',
    userId: 'user_123',
    context: {},
    step: stepMock,
    publish: publishMock,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should throw error if required field is missing', async () => {
    await expect(openAiExecutor({ ...baseParams, data: {} }))
      .rejects.toThrow(NonRetriableError);
  });

  it.each([
    { modelId: undefined, expected: 'gpt-4' },
    { modelId: 'gpt-selected', expected: 'gpt-selected' },
  ])('should execute with model $expected', async ({ modelId, expected }) => {
    const data = { variableName: 'v1', credentialId: 'c1', userPrompt: 'hello', modelId };
    stepMock.run.mockResolvedValue({ value: 'encrypted_key' });
    (generateText as any).mockResolvedValue({
      steps: [{ content: [{ type: 'text', text: 'response' }] }]
    });

    const result = await openAiExecutor({ ...baseParams, data });

    expect(vi.mocked(createOpenAI).mock.results[0].value).toHaveBeenCalledWith(expected);
    expect(result).toEqual({ v1: { text: 'response' } });
  });
});
