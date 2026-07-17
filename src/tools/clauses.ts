import { extractSection, normalizeText, pushMissing, unique } from "../lib/extraction";
import { clausesDefaults, clausesOutputSchema, type ClausesResult } from "../schemas/clauses";
import { sharedInputSchema, toolAnnotations, type ValidArguments } from "../schemas/shared";

export const clausesTool = {
  name: "extract_contract_clauses",
  title: "Extract Contract Clauses",
  description:
    "Use this tool when the user wants to extract key clauses that are explicitly present in supplied contract text, including payment, termination, confidentiality, liability, intellectual property, and delivery clauses. It preserves the stated content and does not modify, recommend, compare, rate, or assess clauses.",
  inputSchema: sharedInputSchema,
  outputSchema: clausesOutputSchema,
  annotations: toolAnnotations
} as const;

export function extractContractClauses(args: ValidArguments): ClausesResult {
  const text = normalizeText(args.contract_text);
  const result = clausesDefaults();
  result.status = "success";
  result.source_text = text;

  result.payment_clause = extractSection(text, ["Payment"]);
  result.termination_clause = extractSection(text, ["Termination"]);
  result.confidentiality_clause = extractSection(text, ["Confidentiality"]);
  result.liability_clause = extractSection(text, ["Liability"]);
  result.intellectual_property_clause = extractSection(text, ["Intellectual Property", "IP Rights"]);
  result.delivery_clause = extractSection(text, ["Delivery"]);

  pushMissing(result, [
    "payment_clause",
    "termination_clause",
    "confidentiality_clause",
    "liability_clause",
    "intellectual_property_clause",
    "delivery_clause"
  ]);
  result.missing_fields = unique(result.missing_fields);
  return result;
}

