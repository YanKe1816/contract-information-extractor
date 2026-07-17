export const APP_NAME = "Contract Information Extractor";
export const APP_SLUG = "contract-information-extractor";
export const APP_VERSION = "1.0.0";
export const MCP_ENDPOINT = "https://contract-information-extractor.sidcraigau.workers.dev/mcp";
export const SUPPORT_EMAIL = "sidcraigau@gmail.com";
export const PROTOCOL_VERSION = "2025-06-18";

export const sharedInputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    contract_text: {
      type: "string",
      description:
        "The complete or partial contract text supplied by the user for information extraction."
    },
    request_intent: {
      type: "string",
      description:
        "Optional description of the requested action, used only to reject requests outside the tool scope."
    }
  },
  required: ["contract_text"]
} as const;

export const toolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
} as const;

export type ErrorCode =
  | "missing_required_input"
  | "invalid_input_type"
  | "empty_input"
  | "out_of_scope"
  | "internal_error";

export type ToolError = {
  code: ErrorCode;
  message: string;
  field: string;
};

export type ValidArguments = {
  contract_text: string;
  request_intent?: string;
};

