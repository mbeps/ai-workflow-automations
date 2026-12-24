"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { CredentialType } from "@prisma/client";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCredentialsByType } from "@/features/credentials/hooks/use-credentials";
import { MODEL_PROVIDERS } from "@/features/credentials/models";
import { LEGACY_AI_MODELS } from "@/features/executions/lib/legacy-ai-models";
import {
  type AiModelFormValues,
  type AiModelNodeData,
  aiModelSchema,
} from "@/schemas/executions/ai-model-schemas";
import { useTRPC } from "@/trpc/client";

interface Props {
  provider: CredentialType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AiModelFormValues) => void;
  defaultValues?: AiModelNodeData;
}

const MODELS_STALE_MS = 5 * 60 * 1000;

export const AiModelDialog = ({
  provider,
  open,
  onOpenChange,
  onSubmit,
  defaultValues,
}: Props) => {
  const metadata = MODEL_PROVIDERS.find(({ type }) => type === provider);
  const providerName = metadata?.label ?? provider;
  const variablePlaceholder = `my${providerName}`;
  const { data: credentials, isLoading: isLoadingCredentials } =
    useCredentialsByType(provider);
  const trpc = useTRPC();
  const form = useForm<AiModelFormValues>({
    resolver: zodResolver(aiModelSchema),
    defaultValues: {
      variableName: "",
      credentialId: "",
      modelId: "",
      systemPrompt: "",
      userPrompt: "",
    },
  });
  const credentialId = form.watch("credentialId") || "";
  const variableName = form.watch("variableName") || variablePlaceholder;
  const modelQuery = useQuery(
    trpc.credentials.listModels.queryOptions(
      { id: credentialId, type: provider },
      {
        enabled: open && !!credentialId,
        staleTime: MODELS_STALE_MS,
        retry: false,
      },
    ),
  );

  useEffect(() => {
    if (open) {
      form.reset({
        variableName: defaultValues?.variableName ?? "",
        credentialId: defaultValues?.credentialId ?? "",
        modelId:
          defaultValues?.modelId ??
          (defaultValues?.credentialId && defaultValues.userPrompt
            ? LEGACY_AI_MODELS[provider]
            : ""),
        systemPrompt: defaultValues?.systemPrompt ?? "",
        userPrompt: defaultValues?.userPrompt ?? "",
      });
    }
  }, [open, defaultValues, form, provider]);

  const handleSubmit = (values: AiModelFormValues) => {
    onSubmit(values);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{providerName} Configuration</DialogTitle>
          <DialogDescription>
            Configure the AI model and prompts for this node.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-8 mt-4"
          >
            <FormField
              control={form.control}
              name="variableName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variable Name</FormLabel>
                  <FormControl>
                    <Input placeholder={variablePlaceholder} {...field} />
                  </FormControl>
                  <FormDescription>
                    Use this name to reference the result in other nodes:{" "}
                    {`{{${variableName}.text}}`}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="credentialId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{providerName} Credential</FormLabel>
                  <Select
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("modelId", "");
                    }}
                    value={field.value ?? ""}
                    disabled={isLoadingCredentials || !credentials?.length}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a credential" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {credentials?.map((credential) => (
                        <SelectItem key={credential.id} value={credential.id}>
                          <div className="flex items-center gap-2">
                            {metadata && (
                              <Image
                                src={metadata.logo}
                                alt=""
                                width={16}
                                height={16}
                              />
                            )}
                            {credential.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="modelId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Model</FormLabel>
                  <Select
                    value={field.value ?? ""}
                    onValueChange={field.onChange}
                    disabled={!modelQuery.data?.length}
                  >
                    <FormControl>
                      <SelectTrigger
                        className="w-full min-w-0"
                        title={field.value || undefined}
                      >
                        <SelectValue
                          placeholder={
                            credentialId
                              ? "Select a model"
                              : "Select a credential first"
                          }
                        >
                          {field.value || undefined}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {modelQuery.data?.map((modelId) => (
                        <SelectItem key={modelId} value={modelId}>
                          {modelId}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {modelQuery.isLoading && (
                    <FormDescription role="status">
                      Loading models…
                    </FormDescription>
                  )}
                  {modelQuery.isError && (
                    <div className="flex flex-wrap items-center gap-2">
                      <FormDescription role="status">
                        {modelQuery.error.message}
                      </FormDescription>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={modelQuery.isFetching}
                        onClick={() => void modelQuery.refetch()}
                      >
                        Retry
                      </Button>
                    </div>
                  )}
                  {modelQuery.isSuccess && !modelQuery.data.length && (
                    <FormDescription role="status">
                      No text models found for this credential.
                    </FormDescription>
                  )}
                  {modelQuery.data?.length &&
                  field.value &&
                  !modelQuery.data.includes(field.value) ? (
                    <FormDescription role="status">
                      The saved model is not in the current catalog. Select
                      another model if it no longer runs.
                    </FormDescription>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="systemPrompt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>System Prompt (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="You are a helpful assistant."
                      className="min-h-[80px] font-mono text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Sets the behavior of the assistant. Use {"{{variables}}"}{" "}
                    for simple values or {"{{json variable}}"} to stringify
                    objects
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="userPrompt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>User Prompt</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Summarize this text: {{json httpResponse.data}}"
                      className="min-h-[120px] font-mono text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    The prompt to send to the AI. Use {"{{variables}}"} for
                    simple values or {"{{json variable}}"} to stringify objects
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter className="mt-4">
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
