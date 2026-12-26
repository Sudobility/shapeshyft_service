/**
 * @fileoverview Options for the shared MCP tool definitions
 */

export interface ServiceMcpToolsOptions {
  /** "ShapeShyft" / "ShapeRouter": used in descriptions. */
  productName: string;
  /** e.g. { user: "shyft_", entity: "shyftent", project: "sk_live_" } for descriptions. */
  keyPrefixes: { user: string; entity: string; project: string };
  /**
   * Zod raw shapes for the product's endpoint binding fields, added to the
   * inputs of `create_endpoint` / `update_endpoint`. They mirror the
   * `endpointBinding` the product passes to `createShapeshyftService`
   * (both ShapeShyft and ShapeRouter use `llm_key_id`), each with a
   * `.describe()`. Omitted: the tools expose only the shared fields.
   */
  endpointBindingInput?: {
    create: Record<string, any>;
    update: Record<string, any>;
  };
}
