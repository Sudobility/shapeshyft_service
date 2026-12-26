/**
 * @fileoverview Entity cloud storage tools (`routes/storage.ts`).
 *
 * Storage is only needed when an endpoint sets `output_media_format: "url"`:
 * generated images/audio/video are uploaded to the entity's bucket and
 * returned as signed URLs that expire after 7 days. Credentials are encrypted
 * at rest and never returned by the API.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { entitySlugArg } from "./shared.js";

const credentialsArg = z
  .record(z.string(), z.unknown())
  .describe(
    "Provider credentials. GCS: the full service account JSON " +
      "({ type: 'service_account', project_id, private_key_id, private_key, client_email, client_id, ... }). " +
      "S3: { access_key_id, secret_access_key, region }. Encrypted at rest and never returned."
  );

export function storageTools(_o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "get_storage_config",
      description:
        "Get the entity's cloud storage configuration (GET /api/v1/entities/:entitySlug/storage). " +
        "Returns provider, bucket, and path_prefix; never the credentials. 404 when none is configured.",
      route: "GET /api/v1/entities/:entitySlug/storage",
      input: { entitySlug: entitySlugArg },
    },
    {
      name: "set_storage_config",
      description:
        "Create or replace the entity's storage configuration " +
        "(POST /api/v1/entities/:entitySlug/storage, upsert). The credentials must match the " +
        "provider. Requires manager or owner role.\n\n" +
        'Example: set_storage_config({ entitySlug: "acme", provider: "s3", bucket: "my-media", ' +
        'path_prefix: "generated/", credentials: { access_key_id: "AKIA...", ' +
        'secret_access_key: "...", region: "us-east-1" } })',
      route: "POST /api/v1/entities/:entitySlug/storage",
      input: {
        entitySlug: entitySlugArg,
        provider: z.enum(["gcs", "s3"]).describe("Cloud storage provider"),
        bucket: z.string().min(1).max(255).describe("Bucket name"),
        path_prefix: z
          .string()
          .max(500)
          .optional()
          .describe("Optional key prefix for uploaded objects"),
        credentials: credentialsArg,
      },
    },
    {
      name: "update_storage_config",
      description:
        "Partially update the storage configuration (PUT /api/v1/entities/:entitySlug/storage). " +
        "Credentials are optional here: omit them to keep the stored ones. The provider cannot be " +
        "changed; use set_storage_config for that. 404 when none is configured. Requires manager " +
        "or owner role.",
      route: "PUT /api/v1/entities/:entitySlug/storage",
      input: {
        entitySlug: entitySlugArg,
        bucket: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe("New bucket name"),
        path_prefix: z
          .string()
          .max(500)
          .nullable()
          .optional()
          .describe("New key prefix; null removes it"),
        credentials: credentialsArg
          .optional()
          .describe(
            "Replacement credentials (same shape as set_storage_config); omit to keep the stored ones"
          ),
      },
    },
    {
      name: "delete_storage_config",
      description:
        "Delete the entity's storage configuration (DELETE /api/v1/entities/:entitySlug/storage). " +
        "Endpoints with output_media_format 'url' will fail until storage is configured again. " +
        "Requires manager or owner role.",
      route: "DELETE /api/v1/entities/:entitySlug/storage",
      input: { entitySlug: entitySlugArg },
    },
  ];
}
