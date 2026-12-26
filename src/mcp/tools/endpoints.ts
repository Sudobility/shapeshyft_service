/**
 * @fileoverview Endpoint tools (`routes/endpoints.ts`).
 *
 * An endpoint is one LLM interaction: which credential/model to use, the JSON
 * Schemas for input and output, the instructions and system context, plus
 * access controls. The output schema is turned into the provider's native
 * structured-output mechanism.
 *
 * The fields that bind an endpoint to a provider credential differ per product
 * (see `createEndpointSchemas`); the product supplies their inputs through
 * `endpointBindingInput`.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";
import { endpointIdArg, entitySlugArg, projectIdArg } from "./shared.js";

const ENDPOINTS = "/api/v1/entities/:entitySlug/projects/:projectId/endpoints";

const endpointNamePattern = /^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/;

const jsonSchemaArg = z
  .record(z.string(), z.unknown())
  .describe(
    "JSON Schema object, e.g. { type: 'object', properties: {...}, required: [...] }"
  );

const mediaOutputArg = z
  .object({
    audio: z
      .boolean()
      .optional()
      .describe(
        "Sound effects (legacy TTS endpoints may use this flag for speech)"
      ),
    voice: z.boolean().optional().describe("Synthesized speech"),
    music: z.boolean().optional().describe("Generated music"),
    image: z.boolean().optional().describe("Generated images"),
    video: z.boolean().optional().describe("Generated video"),
  })
  .nullish()
  .describe(
    "Declares which media types this endpoint generates. Only set it for models whose " +
      "capabilities report the matching output (check list_provider_models)."
  );

const outputMediaFormatArg = z
  .enum(["base64", "url"])
  .nullish()
  .describe(
    "How generated media is returned: 'base64' inlines the bytes; 'url' uploads to the entity's " +
      "configured GCS/S3 bucket and returns a signed URL valid for 7 days (needs a storage config)."
  );

export function endpointTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  const binding = o.endpointBindingInput ?? { create: {}, update: {} };

  return [
    {
      name: "list_endpoints",
      description:
        "List the endpoints in a project " +
        "(GET /api/v1/entities/:entitySlug/projects/:projectId/endpoints). Each item includes uuid, " +
        "endpoint_name, http_method, provider binding, model, input/output schemas, instructions, " +
        "context, is_active, ip_allowlist, temperature, max_output_tokens, and media settings.",
      route: `GET ${ENDPOINTS}`,
      input: { entitySlug: entitySlugArg, projectId: projectIdArg },
    },
    {
      name: "get_endpoint",
      description:
        "Get one endpoint's full configuration " +
        "(GET /api/v1/entities/:entitySlug/projects/:projectId/endpoints/:endpointId).",
      route: `GET ${ENDPOINTS}/:endpointId`,
      input: {
        entitySlug: entitySlugArg,
        projectId: projectIdArg,
        endpointId: endpointIdArg,
      },
    },
    {
      name: "create_endpoint",
      description:
        "Create an AI endpoint (POST /api/v1/entities/:entitySlug/projects/:projectId/endpoints). " +
        "`endpoint_name` must be lowercase alphanumeric with optional hyphens and unique within " +
        "the project (409 otherwise): it becomes the :endpointName segment of the public AI URL. " +
        "Leave `model` unset to use the provider default. `output_schema` is what makes the " +
        "response structured; `instructions` says what to do, `context` is the system prompt. " +
        "Requires manager or owner role.\n\n" +
        "Example:\n" +
        "create_endpoint({\n" +
        '  entitySlug: "acme",\n' +
        '  projectId: "<uuid>",\n' +
        '  endpoint_name: "classify-ticket",\n' +
        '  display_name: "Classify Support Ticket",\n' +
        '  instructions: "Classify the support ticket and extract the customer sentiment.",\n' +
        '  input_schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },\n' +
        '  output_schema: { type: "object", properties: {\n' +
        '    category: { type: "string", enum: ["billing", "bug", "feature", "other"] },\n' +
        '    sentiment: { type: "string", enum: ["positive", "neutral", "negative"] },\n' +
        '    summary: { type: "string", description: "One sentence summary" }\n' +
        '  }, required: ["category", "sentiment", "summary"] }\n' +
        "})",
      route: `POST ${ENDPOINTS}`,
      input: {
        entitySlug: entitySlugArg,
        projectId: projectIdArg,
        endpoint_name: z
          .string()
          .min(1)
          .max(255)
          .regex(endpointNamePattern)
          .describe("URL slug, lowercase alphanumeric + hyphens"),
        display_name: z
          .string()
          .min(1)
          .max(255)
          .describe("Human-readable name"),
        ...binding.create,
        http_method: z
          .enum(["GET", "POST"])
          .optional()
          .describe(
            "Method callers must use. Default POST. GET reads input from query params."
          ),
        model: z
          .string()
          .max(255)
          .nullish()
          .describe(
            "Model id from list_provider_models. Omit to use the provider's default model."
          ),
        input_schema: jsonSchemaArg
          .nullish()
          .describe(
            "JSON Schema documenting the caller's input payload. Stored and shown to callers, " +
              "but the invocation path does not reject payloads that violate it."
          ),
        output_schema: jsonSchemaArg
          .nullish()
          .describe(
            "JSON Schema the LLM response must conform to: the core of structured output"
          ),
        instructions: z
          .string()
          .max(10000)
          .nullish()
          .describe("Task instructions for the LLM (max 10000 chars)"),
        context: z
          .string()
          .max(10000)
          .nullish()
          .describe(
            "System context/prompt sent with every request (max 10000 chars)"
          ),
        web_search: z
          .boolean()
          .optional()
          .describe(
            "Enable provider web search (only for models whose capabilities report webSearch). Default false."
          ),
        temperature: z
          .number()
          .min(0)
          .max(2)
          .nullish()
          .describe(
            "Sampling temperature. Omit to leave it to the provider. 0 is repeatable (the same " +
              "prompt gives the same answer); higher values make a generative endpoint produce " +
              "something different each time. 0-2 is OpenAI's and Gemini's range; Anthropic's is " +
              "0-1 and it refuses more."
          ),
        max_output_tokens: z
          .number()
          .int()
          .positive()
          .max(1_000_000)
          .nullish()
          .describe(
            "Output token ceiling. Omit for the platform default; pass null for no ceiling. An " +
              "invocation that hits it returns `truncated: true`."
          ),
        expects_media_output: mediaOutputArg,
        output_media_format: outputMediaFormatArg,
        transcription_extraction_model: z
          .string()
          .max(255)
          .nullish()
          .describe(
            "For Whisper/transcription models: the model used for the second pass that extracts " +
              "structured data from the transcript. Must belong to the same provider."
          ),
      },
    },
    {
      name: "update_endpoint",
      description:
        "Update an endpoint (PUT /api/v1/entities/:entitySlug/projects/:projectId/endpoints/:endpointId). " +
        "Only the fields you pass are changed. `is_active: false` makes invocations return 404. " +
        "`ip_allowlist` restricts callers to the listed IPv4 addresses; pass an empty array or " +
        "null to allow all. Renaming `endpoint_name` changes the public URL and breaks existing " +
        "callers. Requires manager or owner role.",
      route: `PUT ${ENDPOINTS}/:endpointId`,
      input: {
        entitySlug: entitySlugArg,
        projectId: projectIdArg,
        endpointId: endpointIdArg,
        endpoint_name: z
          .string()
          .min(1)
          .max(255)
          .regex(endpointNamePattern)
          .optional()
          .describe("New URL slug; changes the public AI URL"),
        display_name: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe("New human-readable name"),
        ...binding.update,
        http_method: z
          .enum(["GET", "POST"])
          .optional()
          .describe("Method callers must use"),
        model: z
          .string()
          .max(255)
          .nullish()
          .describe(
            "Model id; null falls back to the provider's default model"
          ),
        input_schema: jsonSchemaArg
          .nullish()
          .describe("New input JSON Schema; null clears it"),
        output_schema: jsonSchemaArg
          .nullish()
          .describe("New output JSON Schema; null clears it"),
        instructions: z
          .string()
          .max(10000)
          .nullish()
          .describe(
            "New task instructions (max 10000 chars); null clears them"
          ),
        context: z
          .string()
          .max(10000)
          .nullish()
          .describe("New system context (max 10000 chars); null clears it"),
        is_active: z
          .boolean()
          .optional()
          .describe("false pauses the endpoint: invocations return 404"),
        ip_allowlist: z
          .array(z.string())
          .nullish()
          .describe(
            "Allowed caller IPv4 addresses; null or an empty array means no restriction"
          ),
        web_search: z
          .boolean()
          .optional()
          .describe("Enable or disable provider web search"),
        temperature: z
          .number()
          .min(0)
          .max(2)
          .nullish()
          .describe(
            "Sampling temperature: 0 is repeatable, higher is more varied. Pass null to clear it " +
              "and leave sampling to the provider. 0-2 for OpenAI and Gemini; Anthropic refuses above 1."
          ),
        max_output_tokens: z
          .number()
          .int()
          .positive()
          .max(1_000_000)
          .nullish()
          .describe("Output token ceiling; null removes the ceiling"),
        expects_media_output: mediaOutputArg,
        output_media_format: outputMediaFormatArg,
        transcription_extraction_model: z
          .string()
          .max(255)
          .nullish()
          .describe(
            "Model for the structured-extraction pass of a transcription endpoint; null clears it"
          ),
      },
    },
    {
      name: "delete_endpoint",
      description:
        "Delete an endpoint " +
        "(DELETE /api/v1/entities/:entitySlug/projects/:projectId/endpoints/:endpointId). " +
        "Irreversible; callers get 404 afterwards. To pause an endpoint instead, use " +
        "update_endpoint with is_active: false. Requires manager or owner role.",
      route: `DELETE ${ENDPOINTS}/:endpointId`,
      input: {
        entitySlug: entitySlugArg,
        projectId: projectIdArg,
        endpointId: endpointIdArg,
      },
    },
  ];
}
