import { describe, expect, it } from "vitest";
import { toolErrorResult } from "../src/lib/response";
import { internalError } from "../src/lib/validation";
import { callTool, expectMetadataSchema, expectRequiredKeys, metadataKeys } from "./helpers";

const metadataText = `Service Agreement
Parties: Alpha Ltd and Beta Inc
Effective Date: January 1, 2026
Expiration Date: December 31, 2026
Contract Value: USD 120,000
Payment Terms: Beta Inc shall pay Alpha Ltd within 30 days after invoice receipt.
Governing Law: New York law`;

describe("extract_contract_metadata", () => {
  it("extracts positive metadata fields", () => {
    const result = callTool("extract_contract_metadata", { contract_text: metadataText });
    expect(result.status).toBe("success");
    expect(result).toMatchObject({
      contract_type: "Service Agreement",
      parties: ["Alpha Ltd", "Beta Inc"],
      effective_date: "January 1, 2026",
      expiration_date: "December 31, 2026",
      contract_value: "USD 120,000",
      payment_terms: "Beta Inc shall pay Alpha Ltd within 30 days after invoice receipt.",
      governing_law: "New York law",
      missing_fields: [],
      errors: []
    });
    expectRequiredKeys(result as any, metadataKeys);
    expectMetadataSchema(result);
  });

  it("does not fabricate missing metadata", () => {
    const result = callTool("extract_contract_metadata", {
      contract_text:
        "Service Agreement\nParties: Alpha Ltd and Beta Inc\nEffective Date: January 1, 2026\nContract Value: USD 1,000"
    });
    expect(result.status).toBe("success");
    expect(result.expiration_date).toBe("");
    expect(result.governing_law).toBe("");
    expect(result.missing_fields).toEqual(
      expect.arrayContaining(["expiration_date", "payment_terms", "governing_law"])
    );
    expect(result.errors).toEqual([]);
  });

  it("maps validation errors with stable fields and complete schema", () => {
    const cases: Array<[unknown, string, string]> = [
      [undefined, "missing_required_input", "contract_text"],
      [null, "missing_required_input", "contract_text"],
      [[], "invalid_input_type", ""],
      [{}, "missing_required_input", "contract_text"],
      [{ contract_text: null }, "invalid_input_type", "contract_text"],
      [{ contract_text: 123 }, "invalid_input_type", "contract_text"],
      [{ contract_text: false }, "invalid_input_type", "contract_text"],
      [{ contract_text: [] }, "invalid_input_type", "contract_text"],
      [{ contract_text: {} }, "invalid_input_type", "contract_text"],
      [{ contract_text: "" }, "empty_input", "contract_text"],
      [{ contract_text: " \n " }, "empty_input", "contract_text"],
      [{ contract_text: "Text", request_intent: 1 }, "invalid_input_type", "request_intent"],
      [{ contract_text: "Text", extra: "no" }, "invalid_input_type", "extra"],
      [
        { contract_text: "Text", request_intent: "Tell me if this contract is enforceable and risky." },
        "out_of_scope",
        ""
      ]
    ];

    for (const [args, code, field] of cases) {
      const result = callTool("extract_contract_metadata", args);
      expect(result.status).toBe("error");
      expect(result.errors[0].code).toBe(code);
      expect(result.errors[0].field).toBe(field);
      expect(result.errors[0].message).toBeTruthy();
      expectRequiredKeys(result as any, metadataKeys);
      expectMetadataSchema(result);
    }
  });

  it("does not reject normal extraction request_intent containing broad nouns", () => {
    const normalIntents = [
      "Extract information from this contract file.",
      "Extract the risk allocation clause.",
      "Extract the validity period stated in the agreement.",
      "提取风险分配条款。",
      "提取合同有效期。",
      "整理合同文件中的付款条款。"
    ];

    for (const request_intent of normalIntents) {
      const result = callTool("extract_contract_metadata", {
        contract_text: metadataText,
        request_intent
      });
      expect(result.status).toBe("success");
      expect(result.errors).toEqual([]);
    }
  });

  it("rejects explicit English and Chinese out-of-scope request_intent", () => {
    const outOfScopeIntents = [
      "Determine whether this contract is legally valid.",
      "Assess the legal risk of this clause.",
      "Recommend changes to the agreement.",
      "判断这份合同是否合法。",
      "评估这份合同的法律风险。",
      "帮我修改责任条款。"
    ];

    for (const request_intent of outOfScopeIntents) {
      const result = callTool("extract_contract_metadata", {
        contract_text: metadataText,
        request_intent
      });
      expect(result.status).toBe("error");
      expect(result.errors[0].code).toBe("out_of_scope");
      expect(result.errors[0].field).toBe("");
      expectMetadataSchema(result);
    }
  });

  it("maps internal_error without adding debug fields", () => {
    const result = toolErrorResult("extract_contract_metadata", internalError()) as ReturnType<
      typeof callTool<"extract_contract_metadata">
    >;
    expect(result.status).toBe("error");
    expect(result.errors[0]).toEqual({
      code: "internal_error",
      message: "An internal processing error occurred.",
      field: ""
    });
    expectRequiredKeys(result as any, metadataKeys);
    expectMetadataSchema(result);
  });
});
