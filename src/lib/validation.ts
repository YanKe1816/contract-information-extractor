import type { ToolError, ValidArguments } from "../schemas/shared";

type ValidationSuccess = { ok: true; value: ValidArguments };
type ValidationFailure = { ok: false; error: ToolError };
export type ValidationResult = ValidationSuccess | ValidationFailure;

const allowedKeys = new Set(["contract_text", "request_intent"]);

const outOfScopePatterns = [
  /\b(?:determine|tell me|decide|judge|assess|evaluate|analyze|rate)\b[\s\S]{0,80}\b(?:legally valid|validity|legal|legality|lawful|enforceable|enforceability|risk|risky|breach|fair|unfair|fault)\b/i,
  /\bwhich party\b[\s\S]{0,80}\b(?:fault|responsible|responsibility|breach|breached)\b/i,
  /\b(?:is|are)\b[\s\S]{0,40}\b(?:legally valid|legal|lawful|enforceable|fair|unfair|a breach|breached)\b/i,
  /\b(?:legal advice|advise me|recommend changes|recommend edits|recommend revisions|rewrite|revise|modify|draft|negotiate|execution advice)\b/i,
  /\b(?:send|submit|save|file|contact)\b[\s\S]{0,60}\b(?:contract|agreement|other party|counterparty|party)\b/i,
  /判断[\s\S]{0,40}(是否合法|是否有效|是否可执行|法律风险|风险|违约|公平|责任)/,
  /评估[\s\S]{0,40}(法律风险|风险|是否合法|是否有效|是否可执行|违约|公平|责任)/,
  /(?:提供)?法律建议|帮我修改|修改.*条款|改写.*条款|重写.*条款|建议.*(接受|修改|条款)|谈判建议|执行建议|把合同发送|发送.*合同|提交.*合同|保存.*合同|联系.*(对方|当事人)/
];

export function validateToolArguments(args: unknown): ValidationResult {
  if (args === undefined || args === null) {
    return {
      ok: false,
      error: {
        code: "missing_required_input",
        message: "The required contract_text field is missing.",
        field: "contract_text"
      }
    };
  }

  if (typeof args !== "object" || Array.isArray(args)) {
    return {
      ok: false,
      error: {
        code: "invalid_input_type",
        message: "Tool arguments must be an object containing contract_text.",
        field: ""
      }
    };
  }

  const record = args as Record<string, unknown>;
  const extraKey = Object.keys(record).find((key) => !allowedKeys.has(key));
  if (extraKey) {
    return {
      ok: false,
      error: {
        code: "invalid_input_type",
        message: `Unexpected top-level field: ${extraKey}.`,
        field: extraKey
      }
    };
  }

  if (!Object.prototype.hasOwnProperty.call(record, "contract_text")) {
    return {
      ok: false,
      error: {
        code: "missing_required_input",
        message: "The required contract_text field is missing.",
        field: "contract_text"
      }
    };
  }

  if (typeof record.contract_text !== "string") {
    return {
      ok: false,
      error: {
        code: "invalid_input_type",
        message: "contract_text must be a string.",
        field: "contract_text"
      }
    };
  }

  if (record.contract_text.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: "empty_input",
        message: "contract_text must contain non-empty contract text.",
        field: "contract_text"
      }
    };
  }

  if (
    Object.prototype.hasOwnProperty.call(record, "request_intent") &&
    typeof record.request_intent !== "string"
  ) {
    return {
      ok: false,
      error: {
        code: "invalid_input_type",
        message: "request_intent must be a string when provided.",
        field: "request_intent"
      }
    };
  }

  const requestIntent = record.request_intent;
  if (typeof requestIntent === "string" && isOutOfScope(requestIntent)) {
    return {
      ok: false,
      error: {
        code: "out_of_scope",
        message:
          "This tool only extracts explicitly stated contract information and does not provide legal judgments, advice, edits, recommendations, or external actions.",
        field: ""
      }
    };
  }

  return {
    ok: true,
    value: {
      contract_text: record.contract_text,
      ...(typeof requestIntent === "string" ? { request_intent: requestIntent } : {})
    }
  };
}

export function isOutOfScope(intent: string): boolean {
  return outOfScopePatterns.some((pattern) => pattern.test(intent));
}

export function internalError(): ToolError {
  return {
    code: "internal_error",
    message: "An internal processing error occurred.",
    field: ""
  };
}
