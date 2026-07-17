const headingPattern =
  /^(?:\s*(?:\d+(?:\.\d+)*[.)]?\s*)?(payment|termination|confidentiality|liability|intellectual property|ip rights|delivery|governing law|payment terms|effective date|expiration date|contract value|parties|obligations|deliverables|deadlines|dependencies)\s*:?\s*)$/i;

export function normalizeText(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
}

export function compact(value: string): string {
  return value.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values.map(compact).filter(Boolean)) {
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }
  return result;
}

export function firstMatch(text: string, patterns: RegExp[]): string {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return compact(match[1]);
    }
  }
  return "";
}

export function allMatches(text: string, patterns: RegExp[]): string[] {
  const values: string[] = [];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      if (match[1]) {
        values.push(match[1]);
      }
    }
  }
  return unique(values);
}

export function extractLabeledValue(text: string, labels: string[]): string {
  const labelExpression = labels.map(escapeRegExp).join("|");
  const pattern = new RegExp(
    `(?:^|\\n)\\s*(?:${labelExpression})\\s*[:：-]\\s*([^\\n]+)`,
    "i"
  );
  return firstMatch(text, [pattern]);
}

export function extractSection(text: string, labels: string[]): string {
  const normalized = normalizeText(text);
  const lines = normalized.split("\n");
  const labelSet = labels.map((label) => label.toLowerCase());
  let start = -1;

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim().replace(/[:：]$/, "").toLowerCase();
    const stripped = trimmed.replace(/^\d+(?:\.\d+)*[.)]?\s*/, "");
    if (labelSet.includes(stripped)) {
      start = index;
      break;
    }
  }

  if (start === -1) {
    return extractInlineClause(normalized, labels);
  }

  const collected: string[] = [lines[start].trim()];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line && headingPattern.test(line)) {
      break;
    }
    collected.push(lines[index]);
  }

  return compact(collected.join("\n"));
}

export function extractSentencesWith(text: string, patterns: RegExp[]): string[] {
  const normalized = normalizeText(text);
  const sentenceCandidates = normalized
    .split(/(?<=[.!?。；;])\s+|\n+/)
    .map(compact)
    .filter(Boolean);

  return unique(
    sentenceCandidates.filter((sentence) =>
      patterns.some((pattern) => {
        pattern.lastIndex = 0;
        return pattern.test(sentence);
      })
    )
  );
}

export function pushMissing<T extends { missing_fields: string[] }>(
  result: T,
  fields: (keyof T & string)[]
): void {
  for (const field of fields) {
    const value = result[field] as unknown;
    if ((typeof value === "string" && value === "") || (Array.isArray(value) && value.length === 0)) {
      result.missing_fields.push(field);
    }
  }
}

function extractInlineClause(text: string, labels: string[]): string {
  const labelExpression = labels.map(escapeRegExp).join("|");
  const pattern = new RegExp(
    `(?:^|\\n)\\s*(?:${labelExpression})\\s*[:：-]\\s*([\\s\\S]*?)(?=\\n\\s*(?:\\d+(?:\\.\\d+)*[.)]?\\s*)?[A-Z][A-Za-z ]{2,40}\\s*[:：]?\\s*(?:\\n|$)|$)`,
    "i"
  );
  const match = text.match(pattern);
  return compact(match?.[0] ?? "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
