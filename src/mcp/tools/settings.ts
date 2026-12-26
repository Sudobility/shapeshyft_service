/**
 * @fileoverview User settings tools (`routes/settings.ts`).
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { userIdArg, withOwnUserId } from "./shared.js";

export function settingsTools(_o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    withOwnUserId({
      name: "get_user_settings",
      description:
        "Get the user's settings (GET /api/v1/users/:userId/settings): organization_name and " +
        "organization_path. When nothing has been saved yet the API returns generated defaults " +
        "with `is_default: true` and an organization_path derived from the first 8 characters of " +
        "the UID.",
      route: "GET /api/v1/users/:userId/settings",
      input: { userId: userIdArg },
    }),
    withOwnUserId({
      name: "update_user_settings",
      description:
        "Create or update the user's settings (PUT /api/v1/users/:userId/settings, upsert). " +
        "`organization_path` may contain only letters, numbers, and underscores and must be " +
        "globally unique: 409 if it is already taken.",
      route: "PUT /api/v1/users/:userId/settings",
      input: {
        userId: userIdArg,
        organization_name: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe("Display name of the organization"),
        organization_path: z
          .string()
          .min(1)
          .max(255)
          .regex(/^[a-zA-Z0-9_]+$/)
          .optional()
          .describe("URL path segment; letters, numbers, and underscores only"),
      },
    }),
  ];
}
