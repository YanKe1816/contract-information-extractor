import { describe, expect, it } from "vitest";
import { callTool, expectObligationsSchema, expectRequiredKeys, obligationsKeys } from "./helpers";

const obligationsText = `Service Agreement
Party A: Alpha Ltd
Party B: Beta Inc
Alpha Ltd shall provide implementation services and will deliver the onboarding report.
Beta Inc must provide access credentials and shall pay invoices within 30 days.
Deliverables: onboarding report and configuration checklist.
Deadline: Alpha Ltd must complete setup no later than March 15, 2026.
Dependencies: Alpha Ltd's delivery is subject to Beta Inc providing access credentials.`;

describe("extract_contract_obligations", () => {
  it("extracts party mapping, obligations, deliverables, deadlines, and dependencies", () => {
    const result = callTool("extract_contract_obligations", { contract_text: obligationsText });
    expect(result.status).toBe("success");
    expect(result.party_a_name).toBe("Alpha Ltd");
    expect(result.party_b_name).toBe("Beta Inc");
    expect(result.party_a_obligations.join(" ")).toContain("implementation services");
    expect(result.party_b_obligations.join(" ")).toContain("access credentials");
    expect(result.deliverables.join(" ")).toContain("onboarding report");
    expect(result.deadlines.join(" ")).toContain("March 15, 2026");
    expect(result.dependencies.join(" ")).toContain("subject to Beta Inc");
    expect(result.missing_fields).toEqual([]);
    expect(result.errors).toEqual([]);
    expectRequiredKeys(result as any, obligationsKeys);
    expectObligationsSchema(result);
  });

  it("does not invent absent deadlines or dependencies", () => {
    const result = callTool("extract_contract_obligations", {
      contract_text:
        "Party A: Alpha Ltd\nParty B: Beta Inc\nAlpha Ltd shall provide services.\nBeta Inc shall pay invoices."
    });
    expect(result.status).toBe("success");
    expect(result.deadlines).toEqual([]);
    expect(result.dependencies).toEqual([]);
    expect(result.missing_fields).toEqual(expect.arrayContaining(["deliverables", "deadlines", "dependencies"]));
    expect(result.errors).toEqual([]);
    expectObligationsSchema(result);
  });

  it("attributes English obligations to the action-bearing subject only", () => {
    const cases = [
      {
        text: "Party A: Buyer\nParty B: Seller\nBuyer shall pay Seller within 30 days.",
        partyAIncludes: "Buyer shall pay Seller",
        partyBExcludes: "Buyer shall pay Seller"
      },
      {
        text: "Party A: Buyer\nParty B: Seller\nSeller shall deliver the goods to Buyer by March 15, 2026.",
        partyBIncludes: "Seller shall deliver the goods to Buyer",
        partyAExcludes: "Seller shall deliver the goods to Buyer",
        deadline: "March 15, 2026",
        deliverable: "deliver the goods"
      },
      {
        text: "Party A: Provider\nParty B: Client\nProvider must deliver the final report to Client.",
        partyAIncludes: "Provider must deliver the final report",
        partyBExcludes: "Provider must deliver the final report"
      },
      {
        text: "Party A: Client\nParty B: Provider\nClient shall provide the required data to Provider.",
        partyAIncludes: "Client shall provide the required data",
        partyBExcludes: "Client shall provide the required data"
      }
    ];

    for (const item of cases) {
      const result = callTool("extract_contract_obligations", { contract_text: item.text });
      const partyA = result.party_a_obligations.join(" ");
      const partyB = result.party_b_obligations.join(" ");
      if (item.partyAIncludes) {
        expect(partyA).toContain(item.partyAIncludes);
      }
      if (item.partyBIncludes) {
        expect(partyB).toContain(item.partyBIncludes);
      }
      if (item.partyAExcludes) {
        expect(partyA).not.toContain(item.partyAExcludes);
      }
      if (item.partyBExcludes) {
        expect(partyB).not.toContain(item.partyBExcludes);
      }
      if (item.deadline) {
        expect(result.deadlines.join(" ")).toContain(item.deadline);
      }
      if (item.deliverable) {
        expect(result.deliverables.join(" ")).toContain(item.deliverable);
      }
      expectObligationsSchema(result);
    }
  });

  it("attributes Chinese obligations without relying on word-boundary matching", () => {
    const partyAText = `甲方：杭州甲公司
乙方：上海乙公司
甲方应当在五日内向乙方支付服务费。`;
    const partyAResult = callTool("extract_contract_obligations", { contract_text: partyAText });
    expect(partyAResult.party_a_name).toBe("杭州甲公司");
    expect(partyAResult.party_b_name).toBe("上海乙公司");
    expect(partyAResult.party_a_obligations.join(" ")).toContain("甲方应当在五日内向乙方支付服务费");
    expect(partyAResult.party_b_obligations.join(" ")).not.toContain("甲方应当在五日内向乙方支付服务费");
    expect(partyAResult.deadlines.join(" ")).toContain("五日内");
    expectObligationsSchema(partyAResult);

    const partyBText = `甲方：杭州甲公司
乙方：上海乙公司
乙方必须在收到付款后交付最终报告。`;
    const partyBResult = callTool("extract_contract_obligations", { contract_text: partyBText });
    expect(partyBResult.party_b_obligations.join(" ")).toContain("乙方必须在收到付款后交付最终报告");
    expect(partyBResult.party_a_obligations.join(" ")).not.toContain("乙方必须在收到付款后交付最终报告");
    expect(partyBResult.deliverables.join(" ")).toContain("最终报告");
    expect(partyBResult.dependencies.join(" ")).toContain("收到付款后");
    expectObligationsSchema(partyBResult);
  });

  it("matches known Chinese party names and does not guess unclear subjects", () => {
    const result = callTool("extract_contract_obligations", {
      contract_text: `甲方：杭州甲公司
乙方：上海乙公司
杭州甲公司应当提供项目资料。上海乙公司必须交付设计文件。双方应配合项目沟通。`
    });

    expect(result.party_a_obligations).toEqual(["杭州甲公司应当提供项目资料。"]);
    expect(result.party_b_obligations).toEqual(["上海乙公司必须交付设计文件。"]);
    expect(result.party_a_obligations.join(" ")).not.toContain("双方应配合");
    expect(result.party_b_obligations.join(" ")).not.toContain("双方应配合");
    expectObligationsSchema(result);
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
      [{ contract_text: "Text", request_intent: [] }, "invalid_input_type", "request_intent"],
      [{ contract_text: "Text", extra: "x" }, "invalid_input_type", "extra"],
      [{ contract_text: "Text", request_intent: "Which party is more at fault for breach?" }, "out_of_scope", ""]
    ];

    for (const [args, code, field] of cases) {
      const result = callTool("extract_contract_obligations", args);
      expect(result.status).toBe("error");
      expect(result.errors[0].code).toBe(code);
      expect(result.errors[0].field).toBe(field);
      expectRequiredKeys(result as any, obligationsKeys);
      expectObligationsSchema(result);
    }
  });
});
