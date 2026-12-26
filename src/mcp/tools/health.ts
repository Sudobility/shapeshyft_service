/**
 * @fileoverview Tools for the server's own routes: the banner and health check
 * (`src/server/api-server.ts`). Public, no auth.
 */

import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";

export function healthTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "get_api_info",
      description:
        `Get the ${o.productName} API banner (GET /): the service name, version, and status. ` +
        "Useful for confirming which deployment this MCP server belongs to. No authentication required.",
      route: "GET /",
    },
    {
      name: "check_api_health",
      description:
        `Check that the ${o.productName} API is up and can reach its database (GET /health). ` +
        "Returns { status: 'healthy', version, detail: { database: 'connected' } }. When the " +
        "database is unreachable the route answers HTTP 503 with status 'unhealthy', which this " +
        "tool reports as an error carrying that body. No authentication required.",
      route: "GET /health",
    },
  ];
}
