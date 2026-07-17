import { compact, extractLabeledValue, firstMatch, normalizeText, pushMissing, unique } from "../lib/extraction";
import { metadataDefaults, metadataOutputSchema, type MetadataResult } from "../schemas/metadata";
import { sharedInputSchema, toolAnnotations, type ValidArguments } from "../schemas/shared";

export const metadataTool = {
  name: "extract_contract_metadata",
  title: "Extract Contract Metadata",
  description:
    "Use this tool when the user wants to extract explicitly stated contract metadata from supplied contract text, including contract type, parties, effective date, expiration date, contract value, payment terms, and governing law. It returns only information found in the supplied text. It does not determine contract validity, legality, enforceability, risk, or provide legal advice.",
  inputSchema: sharedInputSchema,
  outputSchema: metadataOutputSchema,
  annotations: toolAnnotations
} as const;

export function extractContractMetadata(args: ValidArguments): MetadataResult {
  const text = normalizeText(args.contract_text);
  const result = metadataDefaults();
  result.status = "success";
  result.source_text = text;

  result.contract_type =
    extractLabeledValue(text, ["Contract Type", "Agreement Type", "合同类型"]) ||
    firstMatch(text, [
      /^\s*((?:[A-Z][A-Za-z]+(?:\s+|$)){1,5}(?:Agreement|Contract))\s*$/m,
      /^\s*(Service Agreement|Supply Agreement|Non-Disclosure Agreement|NDA|Master Services Agreement)\s*$/im
    ]);

  result.parties = extractParties(text);
  result.effective_date = extractLabeledValue(text, ["Effective Date", "Commencement Date", "生效日期"]);
  result.expiration_date = extractLabeledValue(text, [
    "Expiration Date",
    "Expiry Date",
    "End Date",
    "Termination Date",
    "到期日",
    "终止日期"
  ]);
  result.contract_value = extractLabeledValue(text, [
    "Contract Value",
    "Agreement Value",
    "Total Value",
    "Fees",
    "合同金额"
  ]);
  result.payment_terms =
    extractLabeledValue(text, ["Payment Terms", "Payment", "付款条件"]) ||
    firstMatch(text, [/\b(payment terms are [^.]+[.])/i, /\b(invoice[^.]+(?:days|upon receipt)[^.]*[.])/i]);
  result.governing_law = extractLabeledValue(text, ["Governing Law", "Applicable Law", "准据法"]);

  pushMissing(result, [
    "contract_type",
    "parties",
    "effective_date",
    "expiration_date",
    "contract_value",
    "payment_terms",
    "governing_law"
  ]);
  result.missing_fields = unique(result.missing_fields);
  return result;
}

function extractParties(text: string): string[] {
  const labeled = extractLabeledValue(text, ["Parties", "Contracting Parties", "双方", "当事方"]);
  if (labeled) {
    return unique(labeled.split(/\s*(?:,|;| and | 与 | 和 )\s*/i));
  }

  const betweenMatch = text.match(/\bbetween\s+(.+?)\s+(?:and|&)\s+(.+?)(?:\.|\n|$)/i);
  if (betweenMatch?.[1] && betweenMatch[2]) {
    return unique([betweenMatch[1], betweenMatch[2]].map(cleanParty));
  }

  const roleMatch = text.match(/\b(?:Party A|Buyer|Client|Customer|Provider|Seller|Vendor)\s*[:：-]\s*([^\n;]+)[\s\S]*?\b(?:Party B|Buyer|Client|Customer|Provider|Seller|Vendor)\s*[:：-]\s*([^\n;]+)/i);
  if (roleMatch?.[1] && roleMatch[2]) {
    return unique([roleMatch[1], roleMatch[2]].map(cleanParty));
  }

  return [];
}

function cleanParty(value: string): string {
  return compact(value.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\b(?:dated|effective)\b.*$/i, ""));
}

