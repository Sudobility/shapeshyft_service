/**
 * @fileoverview AI invocation tools (`routes/ai.ts`): public routes that
 * authenticate with a PROJECT API key, not the user.
 *
 * URL shape: /api/v1/ai/:organizationPath/:projectName/:endpointName[/prompt]
 *   - organizationPath: the entity slug that owns the project
 *   - projectName / endpointName: the lowercase slug names, not UUIDs
 *
 * The endpoint's configured `http_method` must match the request method, or
 * the API answers 405. That is why each tool declares both routes and picks
 * one at call time.
 */

import { z } from "zod";
import type {
  ApiRequestOptions,
  InProcessApi,
  ToolArgs,
  ToolSpec,
} from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";

const AI_PATH = "/api/v1/ai/:organizationPath/:projectName/:endpointName";

const slugPattern = /^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/;

/** GET requests carry input as query parameters, so values must be strings. */
function toQuery(
  input: Record<string, unknown> | undefined,
  testMode: boolean | undefined
): Record<string, string | boolean> {
  const query: Record<string, string | boolean> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (value === undefined) continue;
    query[key] = typeof value === "string" ? value : JSON.stringify(value);
  }
  if (testMode) query["testMode"] = true;
  return query;
}

function callAi(suffix: string) {
  return async (args: ToolArgs, api: InProcessApi): Promise<unknown> => {
    const path =
      `/api/v1/ai/${api.seg(args.organizationPath)}/${api.seg(args.projectName)}` +
      `/${api.seg(args.endpointName)}${suffix}`;
    const input = args.input as Record<string, unknown> | undefined;
    const testMode = args.testMode as boolean | undefined;

    // The route reads the project key from `Authorization: Bearer`. With no
    // `apiKey` the connection's own credential is forwarded untouched, which
    // only authenticates when the client connected with a project key.
    const options: ApiRequestOptions = args.apiKey
      ? {
          headers: {
            authorization: `Bearer ${args.apiKey}`,
            "x-api-key": null,
          },
        }
      : {};

    return (args.method ?? "POST") === "GET"
      ? api.request("GET", path, {
          ...options,
          query: toQuery(input, testMode),
        })
      : api.request("POST", path, {
          ...options,
          body: input ?? {},
          query: testMode ? { testMode: true } : undefined,
        });
  };
}

export function aiTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  const projectKey = `${o.keyPrefixes.project}...`;

  const common = {
    organizationPath: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[a-zA-Z0-9_]+$/)
      .describe(
        "Organization path: the slug of the entity that owns the project (from list_entities)"
      ),
    projectName: z
      .string()
      .min(1)
      .max(255)
      .regex(slugPattern)
      .describe(
        "Project slug (`project_name`), e.g. 'support-tools'; not the UUID"
      ),
    endpointName: z
      .string()
      .min(1)
      .max(255)
      .regex(slugPattern)
      .describe(
        "Endpoint slug (`endpoint_name`), e.g. 'classify-ticket'; not the UUID"
      ),
    input: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        "Input payload for the endpoint. POST sends it as the JSON body; GET flattens it into " +
          "query parameters (non-string values are JSON-stringified). Five field names are " +
          "reserved and never reach the model: `context` overrides the endpoint's configured " +
          "system context for this call; `web_search: false` disables web search on an endpoint " +
          "that has it enabled; `max_output_tokens` lowers the output ceiling for this call; " +
          "`llm_provider` (with optional `llm_model`) runs this call on another provider the " +
          "entity has an active key for. Media can be passed as data URLs " +
          "(data:image/png;base64,...) or gs:// URLs."
      ),
    method: z
      .enum(["GET", "POST"])
      .optional()
      .describe(
        "HTTP method; must match the endpoint's configured http_method (405 otherwise). Default POST."
      ),
    apiKey: z
      .string()
      .optional()
      .describe(
        `Project API key (${projectKey}) of the project that owns the endpoint; get it with ` +
          "get_project_api_key. If omitted, the connection's own credential is forwarded, which " +
          "only works when this MCP client connected with a project key."
      ),
    testMode: z
      .boolean()
      .optional()
      .describe(
        "Set true to evaluate rate limits against RevenueCat sandbox purchases"
      ),
  };

  const authNote =
    `Authenticates with the PROJECT API key (${projectKey}), not the signed-in user: pass it as ` +
    "`apiKey` (get it with get_project_api_key). ";

  return [
    {
      name: "invoke_endpoint",
      description:
        `Execute a ${o.productName} AI endpoint and get structured JSON back ` +
        "(GET|POST /api/v1/ai/:organizationPath/:projectName/:endpointName). " +
        authNote +
        "Returns { output, usage: { tokens_input, tokens_output, latency_ms, estimated_cost_cents, " +
        "finish_reason? }, truncated?, generated_media? }, where `output` conforms to the endpoint's " +
        "output schema; `truncated: true` means the output hit the token ceiling. This calls the LLM: " +
        "it spends tokens and counts against the entity's rate limits. " +
        "Common failures: 401 invalid/missing key, 403 caller IP not in the endpoint allowlist, " +
        "404 unknown or inactive project/endpoint, 405 wrong HTTP method, 429 rate limited.\n\n" +
        'Example: invoke_endpoint({ organizationPath: "acme", projectName: "support-tools", ' +
        'endpointName: "classify-ticket", apiKey: "' +
        projectKey +
        '", input: { text: "My invoice was charged twice." } })',
      route: [`POST ${AI_PATH}`, `GET ${AI_PATH}`],
      input: common,
      run: callAi(""),
      annotations: { readOnlyHint: false, openWorldHint: true },
    },
    {
      name: "preview_endpoint_prompt",
      description:
        `Return the prompt ${o.productName} would build for an endpoint WITHOUT calling the LLM ` +
        "(GET|POST /api/v1/ai/:organizationPath/:projectName/:endpointName/prompt). " +
        authNote +
        "No tokens are spent and no usage is recorded (rate limits are still checked). Use it to " +
        "debug instructions, context, and the schema-derived output requirements before spending " +
        "money on a real invocation. Returns { prompt }. With `llm_provider` in `input` it also " +
        "returns `request` ({ provider, model, method, url, headers, auth, body }): the exact " +
        "provider call an invocation would make, for sending with your own provider key (400 for " +
        "providers that cannot be described: Gemini, Jev, LM Studio, Whisper).",
      route: [`POST ${AI_PATH}/prompt`, `GET ${AI_PATH}/prompt`],
      input: common,
      run: callAi("/prompt"),
      annotations: { readOnlyHint: true },
    },
  ];
}
