/**
 * @fileoverview Invitee-side invitation tools (`routes/invitations.ts`).
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";

const tokenArg = z
  .string()
  .describe(
    "Invitation token, from the invitation email link or list_my_invitations"
  );

export function invitationTools(_o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "list_my_invitations",
      description:
        "List pending invitations addressed to the authenticated user's email (GET /api/v1/invitations). " +
        "Returns an empty list when the caller's identity carries no email. Requires a signed-in " +
        "user or personal API key.",
      route: "GET /api/v1/invitations",
    },
    {
      name: "accept_invitation",
      description:
        "Accept an invitation and join the entity as the authenticated user " +
        "(POST /api/v1/invitations/:token/accept). `token` is the invitation token from the email " +
        "link or list_my_invitations.",
      route: "POST /api/v1/invitations/:token/accept",
      input: { token: tokenArg },
    },
    {
      name: "decline_invitation",
      description:
        "Decline an invitation (POST /api/v1/invitations/:token/decline).",
      route: "POST /api/v1/invitations/:token/decline",
      input: { token: tokenArg },
    },
  ];
}
