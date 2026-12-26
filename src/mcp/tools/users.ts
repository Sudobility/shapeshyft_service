/**
 * @fileoverview User tools (`routes/users.ts`).
 *
 * The `/users/:userId` routes require `userId` to be the caller's own Firebase
 * UID (403 otherwise), so the tools default it to the caller.
 */

import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { testModeArg, userIdArg, withOwnUserId } from "./shared.js";

export function userTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "get_current_user",
      description:
        "Identify the authenticated caller (GET /api/v1/users/me): firebase_uid, email, siteAdmin, " +
        "display_name, and auth_method ('firebase' for a signed-in user, 'api_key' for a personal " +
        "API key). Use it to confirm which account this connection acts as, and to learn the " +
        "Firebase UID the /users/:userId/* routes are keyed by.",
      route: "GET /api/v1/users/me",
    },
    withOwnUserId({
      name: "get_user_info",
      description:
        "Get the authenticated user's profile, including whether they are a site admin " +
        "(GET /api/v1/users/:userId). Site-admin-owned entities are exempt from rate limiting. " +
        "403 when userId is not the caller's own.",
      route: "GET /api/v1/users/:userId",
      input: { userId: userIdArg },
    }),
    withOwnUserId({
      name: "get_user_subscription",
      description:
        "Get the user's subscription status from RevenueCat " +
        "(GET /api/v1/users/:userId/subscriptions): hasSubscription, entitlements, " +
        "subscriptionStartedAt, platform, productIdentifier, expiresDate, willRenew, " +
        `managementUrl. Note that ${o.productName} rate limits are resolved per *entity*, so use ` +
        "get_rate_limits for effective quotas.",
      route: "GET /api/v1/users/:userId/subscriptions",
      input: { userId: userIdArg, testMode: testModeArg },
    }),
  ];
}
