"use client";

import { CredentialType } from "@prisma/client";
import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { memo, useState } from "react";
import { getModelProviderLogo } from "@/features/credentials/models";
import { AiModelDialog } from "@/features/executions/components/ai-model-dialog";
import { BaseExecutionNode } from "@/features/executions/components/base-execution-node";
import { fetchGeminiRealtimeToken } from "@/features/executions/components/gemini/actions";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { LEGACY_AI_MODELS } from "@/features/executions/lib/legacy-ai-models";
import { GEMINI_CHANNEL_NAME } from "@/inngest/channels/gemini";
import type {
  AiModelFormValues,
  AiModelNodeData,
} from "@/schemas/executions/ai-model-schemas";

type GeminiNodeType = Node<AiModelNodeData>;

export const GeminiNode = memo((props: NodeProps<GeminiNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: GEMINI_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchGeminiRealtimeToken,
  });

  const handleOpenSettings = () => setDialogOpen(true);

  const handleSubmit = (values: AiModelFormValues) => {
    setNodes((nodes) =>
      nodes.map((node) => {
        if (node.id === props.id) {
          return {
            ...node,
            data: {
              ...node.data,
              ...values,
            },
          };
        }
        return node;
      }),
    );
  };

  const nodeData = props.data;
  const modelId = nodeData?.modelId ?? LEGACY_AI_MODELS.GEMINI;
  const description = nodeData?.userPrompt
    ? `${modelId}: ${nodeData.userPrompt.slice(0, 50)}...`
    : "Not configured";

  return (
    <>
      <AiModelDialog
        provider={CredentialType.GEMINI}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <BaseExecutionNode
        {...props}
        id={props.id}
        icon={getModelProviderLogo(CredentialType.GEMINI)}
        name="Gemini"
        status={nodeStatus}
        description={description}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

GeminiNode.displayName = "GeminiNode";
