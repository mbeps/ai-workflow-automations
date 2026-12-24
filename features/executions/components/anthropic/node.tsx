"use client";

import { CredentialType } from "@prisma/client";
import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { memo, useState } from "react";
import { getModelProviderLogo } from "@/features/credentials/models";
import { AiModelDialog } from "@/features/executions/components/ai-model-dialog";
import { fetchAnthropicRealtimeToken } from "@/features/executions/components/anthropic/actions";
import { BaseExecutionNode } from "@/features/executions/components/base-execution-node";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { LEGACY_AI_MODELS } from "@/features/executions/lib/legacy-ai-models";
import { ANTHROPIC_CHANNEL_NAME } from "@/inngest/channels/anthropic";
import type {
  AiModelFormValues,
  AiModelNodeData,
} from "@/schemas/executions/ai-model-schemas";

type AnthropicNodeType = Node<AiModelNodeData>;

export const AnthropicNode = memo((props: NodeProps<AnthropicNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: ANTHROPIC_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchAnthropicRealtimeToken,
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
  const modelId = nodeData?.modelId ?? LEGACY_AI_MODELS.ANTHROPIC;
  const description = nodeData?.userPrompt
    ? `${modelId}: ${nodeData.userPrompt.slice(0, 50)}...`
    : "Not configured";

  return (
    <>
      <AiModelDialog
        provider={CredentialType.ANTHROPIC}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <BaseExecutionNode
        {...props}
        id={props.id}
        icon={getModelProviderLogo(CredentialType.ANTHROPIC)}
        name="Anthropic"
        status={nodeStatus}
        description={description}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

AnthropicNode.displayName = "AnthropicNode";
