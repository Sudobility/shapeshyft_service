/**
 * @fileoverview Inputs and helpers shared by the MCP tool definitions
 */

import { z } from "zod";
import {
  callRoute,
  parseRoute,
  type InProcessApi,
  type ToolArgs,
  type ToolCallContext,
  type ToolSpec,
} from "@sudobility/mcp_service";

export const entitySlugArg = z
  .string()
  .min(1)
  .max(12)
  .describe("Entity slug, 1-12 chars (from list_entities)");

export const projectIdArg = z
  .string()
  .uuid()
  .describe("Project UUID (from list_projects)");

export const endpointIdArg = z
  .string()
  .uuid()
  .describe("Endpoint UUID (from list_endpoints)");

export const testModeArg = z
  .boolean()
  .optional()
  .describe(
    "Set true to resolve entitlements against RevenueCat sandbox purchases"
  );

/** Optional on purpose: the tool fills in the caller's own UID. */
export const userIdArg = z
  .string()
  .min(1)
  .max(128)
  .optional()
  .describe(
    "Firebase UID of the user. Must be the caller's own (403 otherwise); " +
      "omit it to use the caller's UID."
  );

/** The caller's Firebase UID: the signed-in user, else whoever the key belongs to. */
export async function resolveUserId(
  userId: unknown,
  api: InProcessApi,
  ctx: ToolCallContext
): Promise<string> {
  if (typeof userId === "string" && userId) return userId;
  if (ctx.userId) return ctx.userId;
  const me = await api.get<{ firebase_uid?: string }>("/api/v1/users/me");
  if (!me?.firebase_uid) {
    throw new Error(
      "Could not determine the authenticated user. Pass userId explicitly."
    );
  }
  return me.firebase_uid;
}

/**
 * The default handler for a `/users/:userId/...` route, with `userId`
 * defaulting to the caller. `spec.route` stays the single source of the path.
 */
export function withOwnUserId(
  spec: Omit<ToolSpec, "run"> & { route: string }
): ToolSpec {
  const route = parseRoute(spec.route);
  return {
    ...spec,
    run: async (args: ToolArgs, api, ctx) =>
      callRoute(
        spec,
        route,
        { ...args, userId: await resolveUserId(args.userId, api, ctx) },
        api
      ),
  };
}
