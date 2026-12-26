/**
 * The MCP tool definitions for this package's routes. The shells check that
 * every mounted route has a tool; this checks the list itself is well formed.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createToolRegistry, parseRoute } from "@sudobility/mcp_service";
import { assertRouteCoverage } from "@sudobility/mcp_service/testing";
import { Hono } from "hono";
import { createServiceMcpTools } from "../../src/mcp/index.js";
import { createShapeshyftService } from "../../src/service.js";
import { offlineConfig } from "../utils/fakes.js";

const options = {
  productName: "ShapeShyft",
  keyPrefixes: { user: "shyft_", entity: "shyftent", project: "sk_live_" },
  endpointBindingInput: {
    create: { llm_key_id: z.string().uuid().describe("LLM key UUID") },
    update: {
      llm_key_id: z.string().uuid().optional().describe("LLM key UUID"),
    },
  },
};

describe("createServiceMcpTools", () => {
  const tools = createServiceMcpTools(options);

  it("registers without a duplicate name or malformed route", () => {
    const registry = createToolRegistry("ShapeShyft").addAll(tools);
    expect(registry.list()).toHaveLength(tools.length);

    const names = tools.map(tool => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("describes every tool and every input field", () => {
    for (const tool of tools) {
      expect(tool.description.trim(), tool.name).not.toBe("");
      for (const [key, schema] of Object.entries(tool.input ?? {})) {
        expect(schema.description, `${tool.name}.${key}`).toBeTruthy();
      }
    }
  });

  it("declares only routes this package serves", () => {
    const registry = createToolRegistry("ShapeShyft").addAll(tools);
    const routes = registry.routes();
    expect(routes.length).toBeGreaterThan(0);
    for (const route of routes) {
      const { path } = parseRoute(route);
      expect(
        path === "/" || path === "/health" || path.startsWith("/api/v1/"),
        route
      ).toBe(true);
    }
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("has exactly one tool route per route the service mounts", () => {
    // The app as createApiServer assembles it: `/`, `/health`, and the
    // service's routes under /api/v1.
    const app = new Hono();
    app.get("/", c => c.text("banner"));
    app.get("/health", c => c.text("ok"));
    app.route(
      "/api/v1",
      createShapeshyftService(offlineConfig()).buildRoutes()
    );

    const registry = createToolRegistry("ShapeShyft").addAll(tools);
    assertRouteCoverage(app, registry);
    // 56 routes under /api/v1 from src/routes, plus the two above.
    expect(registry.routes()).toHaveLength(58);
  });

  it("adds the product's endpoint binding to create and update", () => {
    const byName = new Map(tools.map(tool => [tool.name, tool]));
    expect(byName.get("create_endpoint")?.input).toHaveProperty("llm_key_id");
    expect(byName.get("update_endpoint")?.input).toHaveProperty("llm_key_id");

    const bare = createServiceMcpTools({
      ...options,
      endpointBindingInput: undefined,
    });
    const create = bare.find(tool => tool.name === "create_endpoint");
    expect(create?.input).not.toHaveProperty("llm_key_id");
  });

  it("uses the product's name and key prefixes in descriptions", () => {
    const router = createServiceMcpTools({
      productName: "ShapeRouter",
      keyPrefixes: { user: "rtr_", entity: "rtrent", project: "rk_live_" },
    });
    const text = router.map(tool => tool.description).join("\n");
    expect(text).not.toContain("ShapeShyft");
    expect(text).not.toContain("shyft");
    expect(text).not.toContain("sk_live_");
    expect(text).toContain("ShapeRouter");
    expect(text).toContain("rk_live_");
  });
});
