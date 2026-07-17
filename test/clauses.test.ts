import { describe, expect, it } from "vitest";
import { callTool, clausesKeys, expectClausesSchema, expectRequiredKeys } from "./helpers";

const clausesText = `Payment
Beta Inc shall pay Alpha Ltd within 30 days after receipt of a valid invoice.

Termination
Either party may terminate this Agreement with 30 days written notice.

Confidentiality
Each party shall keep confidential information confidential.

Liability
Each party's liability is limited to direct damages stated in this section.

Intellectual Property
Alpha Ltd retains ownership of pre-existing intellectual property.

Delivery
Alpha Ltd will deliver the onboarding report by March 15, 2026.`;

describe("extract_contract_clauses", () => {
  it("extracts titled clauses without merging neighboring clauses", () => {
    const result = callTool("extract_contract_clauses", { contract_text: clausesText });
    expect(result.status).toBe("success");
    expect(result.payment_clause).toContain("Payment");
    expect(result.payment_clause).toContain("valid invoice");
    expect(result.payment_clause).not.toContain("Termination");
    expect(result.termination_clause).toContain("30 days written notice");
    expect(result.confidentiality_clause).toContain("confidential information");
    expect(result.liability_clause).toContain("direct damages");
    expect(result.intellectual_property_clause).toContain("pre-existing intellectual property");
    expect(result.delivery_clause).toContain("onboarding report");
    expect(result.missing_fields).toEqual([]);
    expect(result.errors).toEqual([]);
    expectRequiredKeys(result as any, clausesKeys);
    expectClausesSchema(result);
  });

  it("returns missing clause fields without tool error", () => {
    const result = callTool("extract_contract_clauses", {
      contract_text: "Payment\nBuyer shall pay within 10 days.\n\nDelivery\nSeller will deliver the widgets."
    });
    expect(result.status).toBe("success");
    expect(result.payment_clause).toContain("Buyer shall pay");
    expect(result.liability_clause).toBe("");
    expect(result.missing_fields).toEqual(
      expect.arrayContaining([
        "termination_clause",
        "confidentiality_clause",
        "liability_clause",
        "intellectual_property_clause"
      ])
    );
    expect(result.errors).toEqual([]);
    expectClausesSchema(result);
  });

  it("validates all required negative input scenarios", () => {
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
      [{ contract_text: "Text", request_intent: {} }, "invalid_input_type", "request_intent"],
      [{ contract_text: "Text", extra: true }, "invalid_input_type", "extra"],
      [{ contract_text: "Text", request_intent: "Rewrite the clause to be safer." }, "out_of_scope", ""]
    ];

    for (const [args, code, field] of cases) {
      const result = callTool("extract_contract_clauses", args);
      expect(result.status).toBe("error");
      expect(result.errors[0].code).toBe(code);
      expect(result.errors[0].field).toBe(field);
      expectRequiredKeys(result as any, clausesKeys);
      expectClausesSchema(result);
    }
  });
});
