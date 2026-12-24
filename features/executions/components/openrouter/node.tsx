"use client";

import { CredentialType } from "@prisma/client";
import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { memo, useState } from "react";
import { getModelProviderLogo } from "@/features/credentials/models";
import { AiModelDialog } from "@/features/executions/components/ai-model-dialog";
import { BaseExecutionNode } from "@/features/executions/components/base-execution-node";
import { fetchOpenRouterRealtimeToken } from "@/features/executions/components/openrouter/actions";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { LEGACY_AI_MODELS } from "@/features/executions/lib/legacy-ai-models";
import { OPENROUTER_CHANNEL_NAME } from "@/inngest/channels/openrouter";
import type {
  AiModelFormValues,
  AiModelNodeData,
} from "@/schemas/executions/ai-model-schemas";

type OpenRouterNodeType = Node<AiModelNodeData>;

export const OpenRouterNode = memo((props: NodeProps<OpenRouterNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: OPENROUTER_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchOpenRouterRealtimeToken,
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
  const modelId = nodeData?.modelId ?? LEGACY_AI_MODELS.OPENROUTER;
  const description = nodeData?.userPrompt
    ? `${modelId}: ${nodeData.userPrompt.slice(0, 50)}...`
    : "Not configured";

  return (
    <>
      <AiModelDialog
        provider={CredentialType.OPENROUTER}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <BaseExecutionNode
        {...props}
        id={props.id}
        icon={getModelProviderLogo(CredentialType.OPENROUTER)}
        name="OpenRouter"
        status={nodeStatus}
        description={description}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

OpenRouterNode.displayName = "OpenRouterNode";
