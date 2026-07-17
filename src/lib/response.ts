import { clausesDefaults, type ClausesResult } from "../schemas/clauses";
import { metadataDefaults, type MetadataResult } from "../schemas/metadata";
import { obligationsDefaults, type ObligationsResult } from "../schemas/obligations";
import type { ToolError } from "../schemas/shared";

export type ToolName =
  | "extract_contract_metadata"
  | "extract_contract_clauses"
  | "extract_contract_obligations";

export type ToolResult = MetadataResult | ClausesResult | ObligationsResult;

export type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: unknown;
  result?: unknown;
  error?: {
    code: number;
    message: string;
  };
};

export function mcpToolResponse(id: unknown, structuredContent: ToolResult): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [
        {
          type: "text",
          text: `${structuredContent.status}: structured contract extraction result.`
        }
      ],
      structuredContent
    }
  };
}

export function mcpError(id: unknown, code: number, message: string): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: { code, message }
  };
}

export function toolErrorResult(toolName: ToolName, error: ToolError): ToolResult {
  const result = defaultsForTool(toolName);
  result.errors.push(error);
  return result;
}

export function defaultsForTool(toolName: ToolName): ToolResult {
  switch (toolName) {
    case "extract_contract_metadata":
      return metadataDefaults();
    case "extract_contract_clauses":
      return clausesDefaults();
    case "extract_contract_obligations":
      return obligationsDefaults();
  }
}

export function isToolName(name: unknown): name is ToolName {
  return (
    name === "extract_contract_metadata" ||
    name === "extract_contract_clauses" ||
    name === "extract_contract_obligations"
  );
}

