/**
 * @fileoverview Project tools (`routes/projects.ts`).
 *
 * A project groups endpoints under one caller-facing API key. The key is
 * generated automatically at project creation, encrypted at rest, and is the
 * credential passed to invoke_endpoint.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg, projectIdArg } from "./shared.js";

const projectNamePattern = /^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/;

export function projectTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  const projectKey = `${o.keyPrefixes.project}...`;

  return [
    {
      name: "list_projects",
      description:
        "List the projects in an entity (GET /api/v1/entities/:entitySlug/projects). Each project " +
        "has uuid, project_name (the slug used in AI URLs), display_name, is_active, and " +
        "api_key_prefix. The full API key is never included here; use get_project_api_key.",
      route: "GET /api/v1/entities/:entitySlug/projects",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "get_project",
      description:
        "Get one project by UUID (GET /api/v1/entities/:entitySlug/projects/:projectId).",
      route: "GET /api/v1/entities/:entitySlug/projects/:projectId",
      input: { entitySlug: entitySlugArg, projectId: projectIdArg },
    },
    {
      name: "create_project",
      description:
        `Create a project (POST /api/v1/entities/:entitySlug/projects). A project API key (${projectKey}) ` +
        "is generated automatically. `project_name` must be lowercase alphanumeric with optional " +
        "hyphens (no leading/trailing hyphen) and must be unique within the entity (409 otherwise): " +
        "it becomes the :projectName segment of the public AI URL. Requires manager or owner role.\n\n" +
        'Example: create_project({ entitySlug: "acme", project_name: "support-tools", ' +
        'display_name: "Support Tools" })',
      route: "POST /api/v1/entities/:entitySlug/projects",
      input: {
        entitySlug: entitySlugArg,
        project_name: z
          .string()
          .min(1)
          .max(255)
          .regex(projectNamePattern)
          .describe(
            "URL slug, lowercase alphanumeric + hyphens, e.g. 'support-tools'"
          ),
        display_name: z
          .string()
          .min(1)
          .max(255)
          .describe("Human-readable name"),
        description: z
          .string()
          .max(1000)
          .nullish()
          .describe("Optional description (max 1000 chars)"),
      },
    },
    {
      name: "update_project",
      description:
        "Update a project (PUT /api/v1/entities/:entitySlug/projects/:projectId). Only the fields " +
        "you pass are changed. Renaming `project_name` changes the public AI URL and breaks " +
        "existing callers. Setting `is_active: false` makes every endpoint in the project return " +
        "404 on invocation. Requires manager or owner role.",
      route: "PUT /api/v1/entities/:entitySlug/projects/:projectId",
      input: {
        entitySlug: entitySlugArg,
        projectId: projectIdArg,
        project_name: z
          .string()
          .min(1)
          .max(255)
          .regex(projectNamePattern)
          .optional()
          .describe(
            "New URL slug, lowercase alphanumeric + hyphens; changes the public AI URL"
          ),
        display_name: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe("New human-readable name"),
        description: z
          .string()
          .max(1000)
          .nullish()
          .describe("New description (max 1000 chars); null clears it"),
        is_active: z
          .boolean()
          .optional()
          .describe("false pauses the project: its endpoints return 404"),
      },
    },
    {
      name: "delete_project",
      description:
        "Delete a project and its endpoints (DELETE /api/v1/entities/:entitySlug/projects/:projectId). " +
        "Irreversible: the project API key stops working immediately. Confirm with the user " +
        "first. Requires manager or owner role.",
      route: "DELETE /api/v1/entities/:entitySlug/projects/:projectId",
      input: { entitySlug: entitySlugArg, projectId: projectIdArg },
    },
    {
      name: "get_project_api_key",
      description:
        "Reveal a project's full API key (GET /api/v1/entities/:entitySlug/projects/:projectId/api-key). " +
        `Returns { api_key }: the ${projectKey} value callers send as \`Authorization: Bearer\` when ` +
        "invoking endpoints, and the `apiKey` argument of invoke_endpoint. Treat it as a secret: it " +
        "grants LLM spend against the entity's rate limits. 404 if the project has no key configured.",
      route: "GET /api/v1/entities/:entitySlug/projects/:projectId/api-key",
      input: { entitySlug: entitySlugArg, projectId: projectIdArg },
    },
    {
      name: "refresh_project_api_key",
      description:
        "Rotate a project's API key " +
        "(POST /api/v1/entities/:entitySlug/projects/:projectId/api-key/refresh). Returns " +
        "{ api_key, api_key_prefix, api_key_created_at }. The previous key stops working " +
        "immediately, so every caller must be updated: confirm with the user first. Requires " +
        "manager or owner role.",
      route:
        "POST /api/v1/entities/:entitySlug/projects/:projectId/api-key/refresh",
      input: { entitySlug: entitySlugArg, projectId: projectIdArg },
      annotations: { destructiveHint: true },
    },
  ];
}
