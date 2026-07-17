import { extractContractClauses, clausesTool } from "./tools/clauses";
import { extractContractMetadata, metadataTool } from "./tools/metadata";
import { extractContractObligations, obligationsTool } from "./tools/obligations";
import { APP_SLUG, APP_VERSION, PROTOCOL_VERSION } from "./schemas/shared";
import { internalError, validateToolArguments } from "./lib/validation";
import { isToolName, mcpError, mcpToolResponse, toolErrorResult, type JsonRpcResponse } from "./lib/response";
import homePage from "./pages/home.html";
import privacyPage from "./pages/privacy.html";
import termsPage from "./pages/terms.html";
import supportPage from "./pages/support.html";

const tools = [metadataTool, clausesTool, obligationsTool] as const;
const REVIEW_SHELL_REVISION = "2026-07-17-chatgpt-assistance-wording";

export interface Env {
  OPENAI_APPS_CHALLENGE?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") {
      return html(homePage);
    }

    if (request.method === "GET" && url.pathname === "/privacy") {
      return html(privacyPage);
    }

    if (request.method === "GET" && url.pathname === "/terms") {
      return html(termsPage);
    }

    if (request.method === "GET" && url.pathname === "/support") {
      return html(supportPage);
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "ok", app: APP_SLUG, version: APP_VERSION });
    }

    if (request.method === "GET" && url.pathname === "/.well-known/openai-apps-challenge") {
      if (env.OPENAI_APPS_CHALLENGE) {
        return text(env.OPENAI_APPS_CHALLENGE);
      }
      return text("OPENAI_APPS_CHALLENGE is not configured.", 503);
    }

    if (request.method === "POST" && url.pathname === "/mcp") {
      return handleMcp(request);
    }

    return json({ error: "not_found" }, 404);
  }
};

export async function handleMcp(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json(mcpError(null, -32700, "Parse error"));
  }

  if (!isJsonRpcRequest(payload)) {
    return json(mcpError(null, -32600, "Invalid JSON-RPC request"));
  }

  const { id, method, params } = payload;
  switch (method) {
    case "initialize":
      return json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          serverInfo: {
            name: APP_SLUG,
            version: APP_VERSION
          },
          capabilities: {
            tools: {}
          }
        }
      } satisfies JsonRpcResponse);
    case "tools/list":
      return json({
        jsonrpc: "2.0",
        id,
        result: { tools }
      } satisfies JsonRpcResponse);
    case "tools/call":
      return json(handleToolCall(id, params));
    default:
      return json(mcpError(id, -32601, "Method not found"));
  }
}

export function handleToolCall(id: unknown, params: unknown): JsonRpcResponse {
  if (!isObject(params) || typeof params.name !== "string") {
    return mcpError(id, -32602, "Invalid tools/call params");
  }

  if (!isToolName(params.name)) {
    return mcpError(id, -32602, "Unknown tool");
  }

  const validation = validateToolArguments(params.arguments);
  if (!validation.ok) {
    return mcpToolResponse(id, toolErrorResult(params.name, validation.error));
  }

  try {
    switch (params.name) {
      case "extract_contract_metadata":
        return mcpToolResponse(id, extractContractMetadata(validation.value));
      case "extract_contract_clauses":
        return mcpToolResponse(id, extractContractClauses(validation.value));
      case "extract_contract_obligations":
        return mcpToolResponse(id, extractContractObligations(validation.value));
    }
  } catch {
    return mcpToolResponse(id, toolErrorResult(params.name, internalError()));
  }
}

function isJsonRpcRequest(value: unknown): value is {
  jsonrpc: "2.0";
  id: unknown;
  method: string;
  params?: unknown;
} {
  return isObject(value) && value.jsonrpc === "2.0" && typeof value.method === "string" && "id" in value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" }
  });
}

function html(body: string): Response {
  return new Response(body, {
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}

function text(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8" }
  });
}
