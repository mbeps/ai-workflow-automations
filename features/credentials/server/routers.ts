import { TRPCError } from "@trpc/server";
import { unstable_cache } from "next/cache";
import { fetchProviderModels } from "@/features/credentials/server/provider-models";
import prisma from "@/lib/db";
import { decrypt, encrypt } from "@/lib/encryption";
import {
  credentialByTypeSchema,
  credentialGetManySchema,
  credentialIdSchema,
  credentialUpdateSchema,
  credentialUpsertSchema,
} from "@/schemas/credentials/credential-router-schemas";
import {
  createTRPCRouter,
  premiumProcedure,
  protectedProcedure,
} from "@/trpc/init";

const MODELS_CACHE_SECONDS = 15 * 60;

/**
 * tRPC router for credential management.
 * Provides procedures for creating, reading, updating, and deleting AI provider
 * credentials (OpenAI, Anthropic, Gemini, OpenRouter) with AES-256-GCM encryption
 * for API keys at rest. Credential encryption/decryption uses PBKDF2-SHA512 key
 * derivation with per-call salt and IV. Premium tier required for creation;
 * all queries scoped to authenticated user.
 *
 * @author Maruf Bepary
 */
export const credentialsRouter = createTRPCRouter({
  create: premiumProcedure
    .input(credentialUpsertSchema)
    .mutation(({ ctx, input }) => {
      const { name, value, type } = input;

      return prisma.credential.create({
        data: {
          name,
          userId: ctx.auth.user.id,
          type,
          value: encrypt(value),
        },
      });
    }),
  remove: protectedProcedure
    .input(credentialIdSchema)
    .mutation(({ ctx, input }) => {
      return prisma.credential.delete({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
      });
    }),
  update: protectedProcedure
    .input(credentialUpdateSchema)
    .mutation(({ ctx, input }) => {
      const { id, name, type, value } = input;

      return prisma.credential.update({
        where: { id, userId: ctx.auth.user.id },
        data: {
          name,
          type,
          value: encrypt(value),
        },
      });
    }),
  getOne: protectedProcedure
    .input(credentialIdSchema)
    .query(({ ctx, input }) => {
      return prisma.credential.findUniqueOrThrow({
        where: { id: input.id, userId: ctx.auth.user.id },
      });
    }),
  getMany: protectedProcedure
    .input(credentialGetManySchema)
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search } = input;

      const [items, totalCount] = await Promise.all([
        prisma.credential.findMany({
          skip: (page - 1) * pageSize,
          take: pageSize,
          where: {
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
          orderBy: {
            updatedAt: "desc",
          },
        }),
        prisma.credential.count({
          where: {
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        }),
      ]);

      const totalPages = Math.ceil(totalCount / pageSize);
      const hasNextPage = page < totalPages;
      const hasPreviousPage = page > 1;

      return {
        items,
        page,
        pageSize,
        totalCount,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      };
    }),
  getByType: protectedProcedure
    .input(credentialByTypeSchema)
    .query(({ input, ctx }) => {
      const { type } = input;

      return prisma.credential.findMany({
        where: { type, userId: ctx.auth.user.id },
        orderBy: {
          updatedAt: "desc",
        },
      });
    }),
  listModels: protectedProcedure
    .input(credentialIdSchema.extend(credentialByTypeSchema.shape))
    .query(async ({ ctx, input }) => {
      const credential = await prisma.credential.findUnique({
        where: { id: input.id, type: input.type, userId: ctx.auth.user.id },
        select: { id: true, updatedAt: true, value: true },
      });
      if (!credential) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Credential not found",
        });
      }

      // Cache only model IDs, after checking ownership. Credential edits get a new key.
      const getModels = unstable_cache(
        () => fetchProviderModels(input.type, decrypt(credential.value)),
        [
          "provider-models",
          input.type,
          credential.id,
          credential.updatedAt.toISOString(),
        ],
        { revalidate: MODELS_CACHE_SECONDS },
      );
      try {
        return await getModels();
      } catch {
        throw new TRPCError({
          code: "BAD_GATEWAY",
          message:
            "Could not load models. Check your credential and try again.",
        });
      }
    }),
});
