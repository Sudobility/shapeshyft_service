/**
 * @fileoverview LLM provider / model catalog tools (`routes/providers.ts`).
 * Public, no auth. The catalog is served by the API itself, so clients always
 * see the current model list, capabilities, and pricing.
 */

import { z } from "zod";
import type { ToolSpec } from "@sudobility/mcp_service";
import type { ServiceMcpToolsOptions } from "../options.js";

const providerArg = z
  .string()
  .min(1)
  .describe(
    "Provider id from list_providers, e.g. 'openai', 'anthropic', 'gemini', 'groq' " +
      "(lm_studio covers any OpenAI-compatible self-hosted server). 404 for an unknown id."
  );

export function providerTools(o: ServiceMcpToolsOptions): ToolSpec[] {
  return [
    {
      name: "list_providers",
      description:
        `List every LLM provider ${o.productName} supports (GET /api/v1/providers). Each entry has id, ` +
        "name, description, defaultModel, allowsCustomModel, and requiresEndpointUrl. " +
        "No authentication required.",
      route: "GET /api/v1/providers",
    },
    {
      name: "get_provider",
      description:
        "Get the configuration for one provider (GET /api/v1/providers/:provider), including its " +
        "default model and whether it requires a custom endpoint URL. No authentication required.",
      route: "GET /api/v1/providers/:provider",
      input: { provider: providerArg },
    },
    {
      name: "list_provider_models",
      description:
        "List the models available for a provider with capabilities and pricing " +
        "(GET /api/v1/providers/:provider/models). Capabilities cover visionInput, audioInput, " +
        "videoInput, imageOutput, audioOutput, videoOutput, webSearch, and supported media input " +
        "formats. Pricing is in cents (text per 1M tokens, images per image, audio/video per " +
        "minute). Call this before choosing a `model` for an endpoint so multimodal and web-search " +
        "requirements are actually supported. No authentication required.",
      route: "GET /api/v1/providers/:provider/models",
      input: { provider: providerArg },
    },
  ];
}
