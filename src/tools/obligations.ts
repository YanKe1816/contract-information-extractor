import {
  extractLabeledValue,
  extractSentencesWith,
  normalizeText,
  pushMissing,
  unique
} from "../lib/extraction";
import { obligationsDefaults, obligationsOutputSchema, type ObligationsResult } from "../schemas/obligations";
import { sharedInputSchema, toolAnnotations, type ValidArguments } from "../schemas/shared";
import { extractContractMetadata } from "./metadata";

export const obligationsTool = {
  name: "extract_contract_obligations",
  title: "Extract Contract Obligations",
  description:
    "Use this tool when the user wants to organize obligations, deliverables, deadlines, and dependencies explicitly stated in supplied contract text. It identifies the first two contract parties as Party A and Party B and returns only obligations directly supported by the text. It does not assign fault, compare responsibility, predict breach, or provide execution or legal advice.",
  inputSchema: sharedInputSchema,
  outputSchema: obligationsOutputSchema,
  annotations: toolAnnotations
} as const;

const obligationWords = [
  /\b(?:must|shall|is required to|are required to|agrees to|will provide|will deliver|must complete)\b/i,
  /应当|必须|负责|应提供|应交付/
];

type PartyMatch = {
  name: string;
  aliases: string[];
};

export function extractContractObligations(args: ValidArguments): ObligationsResult {
  const text = normalizeText(args.contract_text);
  const result = obligationsDefaults();
  result.status = "success";
  result.source_text = text;

  const parties = extractContractMetadata(args).parties;
  const partyA = resolveParty(text, parties[0] || "", [
    ["Party A", "甲方"],
    ["Client"],
    ["Buyer"]
  ]);
  const partyB = resolveParty(text, parties[1] || "", [
    ["Party B", "乙方"],
    ["Provider"],
    ["Seller"]
  ]);
  const roleFallback = scanRoleParties(text);

  result.party_a_name = partyA.name || roleFallback[0]?.name || "";
  result.party_b_name = partyB.name || roleFallback[1]?.name || "";

  const partyAAliases = unique([
    ...partyA.aliases,
    ...(roleFallback[0]?.name === result.party_a_name ? roleFallback[0].aliases : []),
    result.party_a_name
  ]);
  const partyBAliases = unique([
    ...partyB.aliases,
    ...(roleFallback[1]?.name === result.party_b_name ? roleFallback[1].aliases : []),
    result.party_b_name
  ]);

  const obligationSentences = splitSentences(text).filter((sentence) =>
    obligationWords.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(sentence);
    })
  );
  result.party_a_obligations = filterByObligationSubject(obligationSentences, partyAAliases);
  result.party_b_obligations = filterByObligationSubject(obligationSentences, partyBAliases);
  result.deliverables = extractSentencesWith(text, [
    /\b(?:deliverable|deliverables|will deliver|shall deliver|must deliver|delivery of|deliver the goods|provide the following)\b/i,
    /交付物|应交付|交付|最终报告|设计文件/
  ]);
  result.deadlines = extractSentencesWith(text, [
    /\b(?:deadline|due date|no later than|by \w+ \d{1,2}, \d{4}|within \d+ (?:days|business days))\b/i,
    /截止|不迟于|期限|日内|五日内/
  ]);
  result.dependencies = extractSentencesWith(text, [
    /\b(?:depends on|dependent on|subject to|conditioned upon|provided that|after receiving|upon receipt)\b/i,
    /取决于|依赖|前提|收到.*后|在.*之后/
  ]);

  pushMissing(result, [
    "party_a_name",
    "party_b_name",
    "party_a_obligations",
    "party_b_obligations",
    "deliverables",
    "deadlines",
    "dependencies"
  ]);
  result.missing_fields = unique(result.missing_fields);
  return result;
}

function resolveParty(text: string, fallbackName: string, labelGroups: string[][]): PartyMatch {
  for (const labels of labelGroups) {
    const name = extractLabeledValue(text, labels);
    if (name) {
      return {
        name,
        aliases: unique([...labels, name])
      };
    }
  }

  return {
    name: fallbackName,
    aliases: fallbackName ? [fallbackName] : []
  };
}

function scanRoleParties(text: string): PartyMatch[] {
  const roles = ["Buyer", "Seller", "Client", "Provider", "Party A", "Party B", "甲方", "乙方"];
  const matches = roles
    .map((role) => ({ role, index: text.indexOf(role) }))
    .filter((match) => match.index >= 0)
    .sort((left, right) => left.index - right.index);

  const result: PartyMatch[] = [];
  for (const match of matches) {
    if (!result.some((party) => party.name === match.role)) {
      result.push({ name: match.role, aliases: [match.role] });
    }
    if (result.length === 2) {
      break;
    }
  }
  return result;
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。；;])\s*|\n+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function filterByObligationSubject(sentences: string[], aliases: string[]): string[] {
  const terms = aliases.filter(Boolean);
  if (terms.length === 0) {
    return [];
  }
  return unique(sentences.filter((sentence) => terms.some((term) => isObligationSubject(sentence, term))));
}

function isObligationSubject(sentence: string, term: string): boolean {
  const escaped = escapeRegExp(term);
  const boundary = isAsciiTerm(term)
    ? { left: "(?<![A-Za-z0-9])", right: "(?![A-Za-z0-9])" }
    : { left: "", right: "" };
  const englishVerb = "(?:shall|must|is required to|are required to|agrees to|will provide|will deliver|must complete)";
  const chineseVerb = "(?:应当|必须|负责|应提供|应交付)";
  const pattern = new RegExp(
    `^\\s*${boundary.left}${escaped}${boundary.right}\\s*(?:${englishVerb}|${chineseVerb})`,
    "i"
  );
  return pattern.test(sentence);
}

function isAsciiTerm(value: string): boolean {
  return /^[A-Za-z0-9 .&'-]+$/.test(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
