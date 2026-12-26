/**
 * @fileoverview Entity (workspace / organization), member, and entity-side
 * invitation tools (`routes/entities.ts`).
 *
 * An entity is the tenant that owns provider credentials, projects, and
 * endpoints. Every user gets one `personal` entity and can create
 * `organization` entities (creator role: owner). The entity slug is the
 * `:entitySlug` path segment everywhere else in the API, and is also the
 * public `organizationPath` in AI URLs.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg } from "./shared.js";

const roleArg = z
  .enum(["owner", "manager", "member"])
  .describe(
    "owner: full access including member management (organizations only); " +
      "manager: manage projects/endpoints/keys; member: read-only"
  );

const memberIdArg = z
  .string()
  .describe(
    "Firebase UID of the member (the `userId` field from list_entity_members), not the membership row id"
  );

const invitationIdArg = z
  .string()
  .describe("Invitation UUID (the `id` field from list_entity_invitations)");

export function entityTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "list_entities",
      description:
        "List every entity (personal workspace + organizations) the authenticated user belongs to " +
        "(GET /api/v1/entities). Each item includes entitySlug, entityType, displayName, and the " +
        "caller's userRole. Start here to discover the slug other tools need.",
      route: "GET /api/v1/entities",
    },
    {
      name: "create_entity",
      description:
        "Create an organization entity (POST /api/v1/entities). The caller becomes its owner. " +
        "Personal entities are created automatically on first login and cannot be created here. " +
        "Requires a signed-in user or personal API key.",
      route: "POST /api/v1/entities",
      input: {
        displayName: z
          .string()
          .min(1)
          .describe("Human-readable name, e.g. 'Acme Support'"),
        entitySlug: z
          .string()
          .optional()
          .describe(
            "Desired slug, 1-12 alphanumeric chars. Auto-generated when omitted."
          ),
        description: z.string().optional().describe("Optional description"),
      },
    },
    {
      name: "get_entity",
      description:
        "Get one entity by slug along with the caller's role (GET /api/v1/entities/:entitySlug). " +
        "403 if the caller is not a member.",
      route: "GET /api/v1/entities/:entitySlug",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "update_entity",
      description:
        "Update an entity's display name, description, or avatar (PUT /api/v1/entities/:entitySlug). " +
        "Only the fields you pass are changed. Requires owner or manager role.",
      route: "PUT /api/v1/entities/:entitySlug",
      input: {
        entitySlug: entitySlugArg,
        displayName: z.string().optional().describe("New display name"),
        description: z.string().optional().describe("New description"),
        avatarUrl: z.string().optional().describe("New avatar image URL"),
      },
    },
    {
      name: "delete_entity",
      description:
        "Delete an organization entity (DELETE /api/v1/entities/:entitySlug). Owner only. " +
        "Personal entities cannot be deleted. Irreversible: this also removes the projects, " +
        "endpoints, and keys it owns. Confirm with the user first.",
      route: "DELETE /api/v1/entities/:entitySlug",
      input: { entitySlug: entitySlugArg },
    },

    // Members
    {
      name: "list_entity_members",
      description:
        "List the members of an entity with their roles (GET /api/v1/entities/:entitySlug/members). " +
        "The `userId` field on each member is the Firebase UID used by the member management tools.",
      route: "GET /api/v1/entities/:entitySlug/members",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "update_member_role",
      description:
        "Change a member's role (PUT /api/v1/entities/:entitySlug/members/:memberId). " +
        "`memberId` is the member's Firebase UID (the `userId` field from list_entity_members), " +
        "not the membership row id. Requires owner role; a signed-in user or personal API key " +
        `only (an entity API key, ${o.keyPrefixes.entity}_..., cannot manage members).`,
      route: "PUT /api/v1/entities/:entitySlug/members/:memberId",
      input: {
        entitySlug: entitySlugArg,
        memberId: memberIdArg,
        role: roleArg,
      },
    },
    {
      name: "remove_entity_member",
      description:
        "Remove a member from an entity (DELETE /api/v1/entities/:entitySlug/members/:memberId). " +
        "`memberId` is the member's Firebase UID. Requires owner role.",
      route: "DELETE /api/v1/entities/:entitySlug/members/:memberId",
      input: { entitySlug: entitySlugArg, memberId: memberIdArg },
    },

    // Invitations (entity side)
    {
      name: "list_entity_invitations",
      description:
        "List pending invitations for an entity (GET /api/v1/entities/:entitySlug/invitations). " +
        "Requires owner role.",
      route: "GET /api/v1/entities/:entitySlug/invitations",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "invite_member",
      description:
        "Invite someone to an entity by email (POST /api/v1/entities/:entitySlug/invitations). " +
        "Sends an invitation email (when email delivery is configured) and returns the invitation " +
        "record including the `token` the invitee uses to accept. Invitations expire after 14 days. Requires owner role.",
      route: "POST /api/v1/entities/:entitySlug/invitations",
      input: {
        entitySlug: entitySlugArg,
        email: z.string().describe("Email address to invite"),
        role: roleArg,
      },
    },
    {
      name: "renew_invitation",
      description:
        "Renew a pending invitation with a fresh 14-day expiry and resend the email " +
        "(PUT /api/v1/entities/:entitySlug/invitations/:invitationId). Requires owner role.",
      route: "PUT /api/v1/entities/:entitySlug/invitations/:invitationId",
      input: { entitySlug: entitySlugArg, invitationId: invitationIdArg },
    },
    {
      name: "cancel_invitation",
      description:
        "Cancel a pending invitation (DELETE /api/v1/entities/:entitySlug/invitations/:invitationId). " +
        "Requires owner role.",
      route: "DELETE /api/v1/entities/:entitySlug/invitations/:invitationId",
      input: { entitySlug: entitySlugArg, invitationId: invitationIdArg },
    },
  ];
}
