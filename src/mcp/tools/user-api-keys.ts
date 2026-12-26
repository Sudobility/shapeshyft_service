/**
 * @fileoverview Personal API key tools (`routes/user-api-keys.ts`).
 *
 * A personal key authenticates its owner against the admin routes, for clients
 * that cannot sign in. Distinct from the project API key, which lets callers
 * invoke a published AI endpoint, and from an entity API key, which acts as a
 * workspace.
 *
 * Creating and revealing a key require a signed-in user: the API refuses both
 * when the caller authenticated with an API key, so a leaked key cannot mint
 * more credentials.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { userIdArg, withOwnUserId } from "./shared.js";

const keyIdArg = z
  .string()
  .uuid()
  .describe("Personal API key UUID (from list_api_keys)");

export function userApiKeyTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  const personalKey = `${o.keyPrefixes.user}...`;
  const signedInOnly =
    "REQUIRES A SIGNED-IN USER: the API answers 403 when this connection authenticated with an " +
    "API key, so a leaked key cannot mint or read more.";

  return [
    withOwnUserId({
      name: "list_api_keys",
      description:
        "List the user's personal API keys (GET /api/v1/users/:userId/api-keys). Returns metadata " +
        "only: uuid, key_name, key_prefix, is_active, last_used_at, created_at. Secrets never " +
        "appear here; use reveal_api_key for that. Newest first.",
      route: "GET /api/v1/users/:userId/api-keys",
      input: { userId: userIdArg },
    }),
    withOwnUserId({
      name: "create_api_key",
      description:
        `Create a personal API key (POST /api/v1/users/:userId/api-keys). The full \`${personalKey}\` ` +
        "value is returned in this response: surface it to the user immediately and treat it as " +
        "a secret (do not write it into files, commits, or summaries). A personal key lets a " +
        "script or headless client act as this user by sending it as `X-API-Key`.\n\n" +
        signedInOnly,
      route: "POST /api/v1/users/:userId/api-keys",
      input: {
        userId: userIdArg,
        key_name: z
          .string()
          .min(1)
          .max(255)
          .describe(
            "Label for the key, e.g. 'CI on build server' (max 255 chars)"
          ),
      },
    }),
    withOwnUserId({
      name: "get_api_key",
      description:
        "Get one personal API key's metadata (GET /api/v1/users/:userId/api-keys/:keyId). " +
        "The secret is not included.",
      route: "GET /api/v1/users/:userId/api-keys/:keyId",
      input: { userId: userIdArg, keyId: keyIdArg },
    }),
    withOwnUserId({
      name: "reveal_api_key",
      description:
        "Reveal an existing personal API key's full value " +
        "(GET /api/v1/users/:userId/api-keys/:keyId/reveal), so it can be copied again. " +
        signedInOnly +
        " Treat the result as a secret: do not write it into files, commits, or summaries.",
      route: "GET /api/v1/users/:userId/api-keys/:keyId/reveal",
      input: { userId: userIdArg, keyId: keyIdArg },
    }),
    withOwnUserId({
      name: "update_api_key",
      description:
        "Rename a personal API key or toggle whether it is accepted " +
        "(PUT /api/v1/users/:userId/api-keys/:keyId). `is_active: false` blocks the key without " +
        "deleting it, which is the reversible way to cut off a client you are unsure about. " +
        "Takes effect immediately.",
      route: "PUT /api/v1/users/:userId/api-keys/:keyId",
      input: {
        userId: userIdArg,
        keyId: keyIdArg,
        key_name: z.string().min(1).max(255).optional().describe("New label"),
        is_active: z
          .boolean()
          .optional()
          .describe("false blocks the key; true re-enables it"),
      },
    }),
    withOwnUserId({
      name: "delete_api_key",
      description:
        "Permanently revoke a personal API key (DELETE /api/v1/users/:userId/api-keys/:keyId). " +
        "Irreversible, and anything using the key stops working at once: confirm with the user " +
        "first. Prefer update_api_key({ is_active: false }) when the intent is to pause access.",
      route: "DELETE /api/v1/users/:userId/api-keys/:keyId",
      input: { userId: userIdArg, keyId: keyIdArg },
    }),
  ];
}
