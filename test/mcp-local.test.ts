import { describe, expect, it } from "vitest";
import {
  clausesKeys,
  expectRequiredKeys,
  fetchWorker,
  fetchWorkerWithEnv,
  mcp,
  metadataKeys,
  obligationsKeys
} from "./helpers";

describe("MCP local routes and protocol", () => {
  it("serves GET /", async () => {
    const response = await fetchWorker("/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain("Contract Information Extractor");
  });

  it("serves review shell pages with shared identity, navigation, and support email", async () => {
    const routes = ["/", "/privacy", "/terms", "/support"];
    for (const route of routes) {
      const response = await fetchWorker(route);
      const html = await response.text();
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("text/html; charset=utf-8");
      expect(html).toContain("Contract Information Extractor");
      expect(html).toContain('href="/"');
      expect(html).toContain('href="/privacy"');
      expect(html).toContain('href="/terms"');
      expect(html).toContain('href="/support"');
      expect(html).toContain("sidcraigau@gmail.com");
      expect(html).toContain('href="mailto:sidcraigau@gmail.com"');
      expect(html).toContain("Last updated: July 17, 2026");
      expect(html).not.toContain(["Multi", "App Hub"].join("-"));
      expect(html).not.toContain(["AI Delivery", "Evidence Checker"].join(" "));
      expect(html).not.toContain(["Customer Info", "Validator"].join(" "));
      expect(html).not.toContain(["Product Listing", "Validator"].join(" "));
      expect(html).not.toContain(["alaska", "flashing", "comparisons", "pot"].join("-"));
      expect(html).not.toContain(["try", "cloudflare"].join(""));
      expect(html.toLowerCase()).not.toContain(["lorem", "ipsum"].join(" "));
      expect(html).not.toContain(["support", "@"].join(""));
      expect(html).not.toContain(["test", ".com"].join(""));
    }
  });

  it("serves challenge route as exact raw plain text and fails safely when missing", async () => {
    const response = await fetchWorkerWithEnv("/.well-known/openai-apps-challenge", {
      OPENAI_APPS_CHALLENGE: "raw-local-value"
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/plain; charset=utf-8");
    expect(await response.text()).toBe("raw-local-value");

    const missing = await fetchWorkerWithEnv("/.well-known/openai-apps-challenge", {});
    expect(missing.status).toBe(503);
    expect(missing.headers.get("content-type")).toContain("text/plain; charset=utf-8");
    expect(await missing.text()).toBe("OPENAI_APPS_CHALLENGE is not configured.");
  });

  it("serves GET /health", async () => {
    const response = await fetchWorker("/health");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      app: "contract-information-extractor",
      version: "1.0.0"
    });
  });

  it("supports initialize", async () => {
    const body = await mcp("initialize", {}, "init-1");
    expect(body.id).toBe("init-1");
    expect(body.result.serverInfo).toEqual({
      name: "contract-information-extractor",
      version: "1.0.0"
    });
    expect(body.result.capabilities).toEqual({ tools: {} });
    expect(body.result.protocolVersion).toBeTruthy();
  });

  it("lists exactly three tools with schemas and annotations", async () => {
    const body = await mcp("tools/list");
    const tools = body.result.tools;
    expect(tools.map((tool: any) => tool.name)).toEqual([
      "extract_contract_metadata",
      "extract_contract_clauses",
      "extract_contract_obligations"
    ]);
    for (const tool of tools) {
      expect(tool.title).toBeTruthy();
      expect(tool.description).toContain("supplied contract text");
      expect(tool.inputSchema.required).toEqual(["contract_text"]);
      expect(tool.inputSchema.additionalProperties).toBe(false);
      expect(tool.outputSchema.required.length).toBeGreaterThan(0);
      expect(tool.outputSchema.additionalProperties).toBe(false);
      expect(tool.annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      });
    }
  });

  it("supports tools/call with structuredContent", async () => {
    const body = await mcp("tools/call", {
      name: "extract_contract_metadata",
      arguments: {
        contract_text:
          "Service Agreement\nParties: Alpha Ltd and Beta Inc\nEffective Date: January 1, 2026\nPayment Terms: Beta Inc shall pay invoices within 30 days."
      }
    });
    expect(body.result.structuredContent.status).toBe("success");
    expect(body.result.content[0].type).toBe("text");
    expectRequiredKeys(body.result.structuredContent, metadataKeys);
  });

  it("returns JSON-RPC errors for unknown method, unknown tool, and malformed requests", async () => {
    await expect(mcp("unknown/method")).resolves.toMatchObject({
      error: { code: -32601, message: "Method not found" }
    });
    await expect(
      mcp("tools/call", { name: "unknown_tool", arguments: { contract_text: "Text" } })
    ).resolves.toMatchObject({
      error: { code: -32602, message: "Unknown tool" }
    });

    const malformedJson = await fetchWorker("/mcp", { method: "POST", body: "{" });
    await expect(malformedJson.json()).resolves.toMatchObject({
      error: { code: -32700, message: "Parse error" }
    });

    const invalidRpc = await fetchWorker("/mcp", {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: 1 })
    });
    await expect(invalidRpc.json()).resolves.toMatchObject({
      error: { code: -32600, message: "Invalid JSON-RPC request" }
    });
  });

  it("keeps all required output keys on validation errors for every tool", async () => {
    const cases = [
      ["extract_contract_metadata", metadataKeys],
      ["extract_contract_clauses", clausesKeys],
      ["extract_contract_obligations", obligationsKeys]
    ] as const;

    for (const [name, keys] of cases) {
      const body = await mcp("tools/call", { name, arguments: {} });
      const structured = body.result.structuredContent;
      expect(structured.status).toBe("error");
      expect(structured.errors[0].code).toBe("missing_required_input");
      expect(structured.errors[0].field).toBe("contract_text");
      expectRequiredKeys(structured, [...keys]);
    }
  });
});
