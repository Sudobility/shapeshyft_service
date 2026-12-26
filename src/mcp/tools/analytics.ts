/**
 * @fileoverview Usage analytics tools (`routes/analytics.ts`).
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg } from "./shared.js";

const dateArg = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export function analyticsTools(_o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "get_analytics",
      description:
        "Get usage analytics for an entity (GET /api/v1/entities/:entitySlug/analytics). Returns " +
        "{ aggregate, by_endpoint[] } where each block has total_requests, successful_requests, " +
        "failed_requests, total_tokens_input, total_tokens_output, total_estimated_cost_cents, " +
        "and average_latency_ms. Costs are in cents. One row is recorded per invocation, " +
        "including failures. The caller must be an active member of the entity.\n\n" +
        'Example: get_analytics({ entitySlug: "acme", start_date: "2026-08-01", end_date: "2026-08-17" })',
      route: "GET /api/v1/entities/:entitySlug/analytics",
      input: {
        entitySlug: entitySlugArg,
        start_date: dateArg
          .optional()
          .describe("Inclusive start date, YYYY-MM-DD (UTC)"),
        end_date: dateArg
          .optional()
          .describe("Inclusive end date, YYYY-MM-DD (UTC)"),
        project_id: z
          .string()
          .uuid()
          .optional()
          .describe("Limit to one project UUID"),
        endpoint_id: z
          .string()
          .uuid()
          .optional()
          .describe("Limit to one endpoint UUID"),
      },
    },
  ];
}
