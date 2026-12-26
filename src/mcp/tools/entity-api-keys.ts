/**
 * @fileoverview Entity API key tools (`routes/entity-api-keys.ts`): key
 * lifecycle for a workspace.
 *
 * An entity API key authenticates a caller as the *entity* rather than as a
 * person, so CI jobs, scripts, and headless MCP clients keep working when the
 * member who created them leaves. Only a hash is stored, so the plaintext
 * appears exactly once, in the create response.
 *
 * Listing works with any credential. Creating, renaming, and revoking require
 * a *human* identity (a signed-in user or a personal API key): the API refuses
 * key lifecycle operations from an entity-key caller, so a leaked key cannot
 * mint more of itself.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg } from "./shared.js";

const keyIdArg = z
  .string()
  .uuid()
  .describe("Entity API key UUID (the `id` field from list_entity_api_keys)");

export function entityApiKeyTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  const entityKey = `${o.keyPrefixes.entity}_...`;
  const humanOnly =
    "Requires a signed-in user or a personal API key with canManageApiKeys (Manager or Owner); " +
    "an entity API key cannot manage API keys (403).";

  return [
    {
      name: "list_entity_api_keys",
      description:
        "List an entity's API keys (GET /api/v1/entities/:entitySlug/api-keys). Secrets are never " +
        "returned: each item has id, keyName, keyPrefix, isActive, lastUsedAt, createdByUserId. " +
        "Needs canViewApiKeys, which every active member has.",
      route: "GET /api/v1/entities/:entitySlug/api-keys",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "create_entity_api_key",
      description:
        `Create an entity API key, \`${entityKey}\` (POST /api/v1/entities/:entitySlug/api-keys). ` +
        "The response is the ONLY place the plaintext key appears: it is stored hashed and can " +
        "never be read back, so a lost key is rotated rather than recovered. Surface it to the " +
        "user immediately. A headless client uses it by sending `X-API-Key`. " +
        humanOnly +
        "\n\n" +
        'Example: create_entity_api_key({ entitySlug: "acme", key_name: "CI deploy" })',
      route: "POST /api/v1/entities/:entitySlug/api-keys",
      input: {
        entitySlug: entitySlugArg,
        key_name: z
          .string()
          .min(1)
          .max(255)
          .describe("Label for the key, e.g. 'CI deploy'"),
      },
    },
    {
      name: "update_entity_api_key",
      description:
        "Rename an entity API key or toggle whether it is active " +
        "(PUT /api/v1/entities/:entitySlug/api-keys/:keyId). Pass key_name, is_active, or both " +
        "(at least one). Deactivating stops it authenticating immediately while keeping the " +
        "record and its usage history. " +
        humanOnly,
      route: "PUT /api/v1/entities/:entitySlug/api-keys/:keyId",
      input: {
        entitySlug: entitySlugArg,
        keyId: keyIdArg,
        key_name: z.string().min(1).max(255).optional().describe("New label"),
        is_active: z
          .boolean()
          .optional()
          .describe(
            "false disables the key without deleting it; true re-enables it"
          ),
      },
    },
    {
      name: "revoke_entity_api_key",
      description:
        "Permanently revoke an entity API key (DELETE /api/v1/entities/:entitySlug/api-keys/:keyId). " +
        "Any integration using it stops working at once and the key cannot be restored: prefer " +
        "update_entity_api_key with is_active:false if you may want it back. " +
        humanOnly,
      route: "DELETE /api/v1/entities/:entitySlug/api-keys/:keyId",
      input: { entitySlug: entitySlugArg, keyId: keyIdArg },
    },
  ];
}
