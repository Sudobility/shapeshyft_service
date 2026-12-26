/**
 * @fileoverview MCP tool definitions for the routes this package serves
 * @description One tool per route in `src/routes/*.ts`, plus the server's
 * `GET /` and `GET /health`, declared with the full paths the API shells serve
 * them at. The shells add tools for their own routes and mount the registry
 * with `@sudobility/mcp_service`; their route-coverage tests fail when a route
 * here has no tool, so a route and its tool change together.
 */

import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "./options.js";
import { aiTools } from "./tools/ai.js";
import { analyticsTools } from "./tools/analytics.js";
import { endpointTools } from "./tools/endpoints.js";
import { entityTools } from "./tools/entities.js";
import { entityApiKeyTools } from "./tools/entity-api-keys.js";
import { healthTools } from "./tools/health.js";
import { invitationTools } from "./tools/invitations.js";
import { projectTools } from "./tools/projects.js";
import { providerTools } from "./tools/providers.js";
import { rateLimitTools } from "./tools/ratelimits.js";
import { settingsTools } from "./tools/settings.js";
import { storageTools } from "./tools/storage.js";
import { userApiKeyTools } from "./tools/user-api-keys.js";
import { userTools } from "./tools/users.js";

export type { ServiceMcpToolsOptions } from "./options.js";

export function createServiceMcpTools(
  options: ServiceMcpToolsOptions
): ToolSpec[] {
  return [
    // Public
    ...healthTools(options),
    ...providerTools(options),
    // Project API key
    ...aiTools(options),
    // Signed-in user or API key
    ...userTools(options),
    ...entityTools(options),
    ...invitationTools(options),
    ...projectTools(options),
    ...endpointTools(options),
    ...analyticsTools(options),
    ...rateLimitTools(options),
    ...storageTools(options),
    ...entityApiKeyTools(options),
    ...userApiKeyTools(options),
    ...settingsTools(options),
  ];
}
