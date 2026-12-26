/**
 * @fileoverview Rate limit tools (`routes/ratelimits.ts`).
 *
 * Rate limits are enforced per entity and driven by the entity's RevenueCat
 * entitlement. The `:rateLimitUserId` path segment is the entity slug, so the
 * tools take `entitySlug` like every other entity-scoped tool.
 */

import { z } from "zod";
import type { InProcessApi, ToolArgs, ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg, testModeArg } from "./shared.js";

const memberNote =
  "The caller must be a signed-in user (or personal API key) who is an active member of the " +
  "entity; an entity API key is refused on this route.";

const query = (args: ToolArgs) => ({
  query: args.testMode ? { testMode: true } : undefined,
});

export function rateLimitTools(_o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "get_rate_limits",
      description:
        "Get the rate limit tiers plus the entity's current entitlement, limits, and " +
        "hourly/daily/monthly usage (GET /api/v1/ratelimits/:rateLimitUserId, where " +
        "rateLimitUserId is the entity slug). When RevenueCat is not configured on the server, " +
        "static tier config is returned with zeroed usage. " +
        memberNote,
      route: "GET /api/v1/ratelimits/:rateLimitUserId",
      input: { entitySlug: entitySlugArg, testMode: testModeArg },
      run: (args: ToolArgs, api: InProcessApi) =>
        api.get(`/api/v1/ratelimits/${api.seg(args.entitySlug)}`, query(args)),
    },
    {
      name: "get_rate_limit_history",
      description:
        "Get historical usage counters for an entity " +
        "(GET /api/v1/ratelimits/:rateLimitUserId/history/:periodType, where rateLimitUserId is " +
        "the entity slug), up to 100 entries. " +
        memberNote,
      route: "GET /api/v1/ratelimits/:rateLimitUserId/history/:periodType",
      input: {
        entitySlug: entitySlugArg,
        periodType: z
          .enum(["hour", "day", "month"])
          .describe("Bucket size for the history"),
        testMode: testModeArg,
      },
      run: (args: ToolArgs, api: InProcessApi) =>
        api.get(
          `/api/v1/ratelimits/${api.seg(args.entitySlug)}/history/${api.seg(args.periodType)}`,
          query(args)
        ),
    },
  ];
}
