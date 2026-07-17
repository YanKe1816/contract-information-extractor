import { expect } from "vitest";
import worker, { handleToolCall } from "../src/index";
import type { ToolName } from "../src/lib/response";
import type { ToolResult } from "../src/lib/response";
import type { ClausesResult } from "../src/schemas/clauses";
import type { MetadataResult } from "../src/schemas/metadata";
import type { ObligationsResult } from "../src/schemas/obligations";
import type { ToolError } from "../src/schemas/shared";

export const baseUrl = "https://contract-information-extractor.sidcraigau.workers.dev";

export async function fetchWorker(path: string, init?: RequestInit): Promise<Response> {
  return worker.fetch(new Request(`${baseUrl}${path}`, init), {
    OPENAI_APPS_CHALLENGE: "local-challenge-token"
  });
}

export async function fetchWorkerWithEnv(
  path: string,
  env: { OPENAI_APPS_CHALLENGE?: string },
  init?: RequestInit
): Promise<Response> {
  return worker.fetch(new Request(`${baseUrl}${path}`, init), env);
}

export async function mcp(method: string, params?: unknown, id: unknown = 1): Promise<any> {
  const response = await fetchWorker("/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
  });
  return response.json();
}

type ResultForTool<T extends ToolName> = T extends "extract_contract_metadata"
  ? MetadataResult
  : T extends "extract_contract_clauses"
    ? ClausesResult
    : T extends "extract_contract_obligations"
      ? ObligationsResult
      : ToolResult;

export function callTool<T extends ToolName>(name: T, args: unknown): ResultForTool<T> {
  const response = handleToolCall("test", { name, arguments: args });
  const result = response.result as { structuredContent: ToolResult };
  return result.structuredContent as ResultForTool<T>;
}

export function expectRequiredKeys(result: Record<string, unknown>, keys: string[]): void {
  expect(Object.keys(result).sort()).toEqual(keys.sort());
}

export function expectStringFields(result: Record<string, unknown>, fields: string[]): void {
  for (const field of fields) {
    expect(typeof result[field], `${field} should be a string`).toBe("string");
  }
}

export function expectStringArrayFields(result: Record<string, unknown>, fields: string[]): void {
  for (const field of fields) {
    expect(Array.isArray(result[field]), `${field} should be an array`).toBe(true);
    expect((result[field] as unknown[]).every((item) => typeof item === "string")).toBe(true);
  }
}

export function expectErrorArray(result: { errors: ToolError[] }): void {
  expect(Array.isArray(result.errors)).toBe(true);
  for (const error of result.errors) {
    expect(Object.keys(error).sort()).toEqual(["code", "field", "message"]);
    expect(["missing_required_input", "invalid_input_type", "empty_input", "out_of_scope", "internal_error"]).toContain(
      error.code
    );
    expect(typeof error.message).toBe("string");
    expect(typeof error.field).toBe("string");
  }
}

export function expectMetadataSchema(result: MetadataResult): void {
  expectRequiredKeys(result as unknown as Record<string, unknown>, metadataKeys);
  expect(["success", "error"]).toContain(result.status);
  expectStringFields(result as unknown as Record<string, unknown>, [
    "status",
    "contract_type",
    "effective_date",
    "expiration_date",
    "contract_value",
    "payment_terms",
    "governing_law",
    "source_text"
  ]);
  expectStringArrayFields(result as unknown as Record<string, unknown>, ["parties", "missing_fields"]);
  expectErrorArray(result);
}

export function expectClausesSchema(result: ClausesResult): void {
  expectRequiredKeys(result as unknown as Record<string, unknown>, clausesKeys);
  expect(["success", "error"]).toContain(result.status);
  expectStringFields(result as unknown as Record<string, unknown>, [
    "status",
    "payment_clause",
    "termination_clause",
    "confidentiality_clause",
    "liability_clause",
    "intellectual_property_clause",
    "delivery_clause",
    "source_text"
  ]);
  expectStringArrayFields(result as unknown as Record<string, unknown>, ["missing_fields"]);
  expectErrorArray(result);
}

export function expectObligationsSchema(result: ObligationsResult): void {
  expectRequiredKeys(result as unknown as Record<string, unknown>, obligationsKeys);
  expect(["success", "error"]).toContain(result.status);
  expectStringFields(result as unknown as Record<string, unknown>, [
    "status",
    "party_a_name",
    "party_b_name",
    "source_text"
  ]);
  expectStringArrayFields(result as unknown as Record<string, unknown>, [
    "party_a_obligations",
    "party_b_obligations",
    "deliverables",
    "deadlines",
    "dependencies",
    "missing_fields"
  ]);
  expectErrorArray(result);
}

export const metadataKeys = [
  "status",
  "contract_type",
  "parties",
  "effective_date",
  "expiration_date",
  "contract_value",
  "payment_terms",
  "governing_law",
  "missing_fields",
  "source_text",
  "errors"
];

export const clausesKeys = [
  "status",
  "payment_clause",
  "termination_clause",
  "confidentiality_clause",
  "liability_clause",
  "intellectual_property_clause",
  "delivery_clause",
  "missing_fields",
  "source_text",
  "errors"
];

export const obligationsKeys = [
  "status",
  "party_a_name",
  "party_b_name",
  "party_a_obligations",
  "party_b_obligations",
  "deliverables",
  "deadlines",
  "dependencies",
  "missing_fields",
  "source_text",
  "errors"
];
