const baseUrl = (process.env.MCP_BASE_URL || "https://contract-information-extractor.sidcraigau.workers.dev").replace(
  /\/$/,
  ""
);

const expectedTools = [
  "extract_contract_metadata",
  "extract_contract_clauses",
  "extract_contract_obligations"
];

async function main() {
  await checkPage("/", "Contract Information Extractor");
  await checkPage("/privacy", "Privacy");
  await checkPage("/terms", "Terms");
  await checkPage("/support", "Support");
  await checkHealth();
  await checkChallenge();
  await checkInitialize();
  await checkToolsList();
  await checkToolPositive();
  await checkToolError();
  console.log(`Production regression passed for ${baseUrl}`);
}

async function checkPage(path, expectedText) {
  const response = await fetch(`${baseUrl}${path}`);
  assert(response.status === 200, `${path} expected HTTP 200, got ${response.status}`);
  assertContentType(response, "text/html");
  const html = await response.text();
  assert(html.includes(expectedText), `${path} missing expected text`);
  assert(html.includes("sidcraigau@gmail.com"), `${path} missing support email`);
  assert(html.includes('href="/privacy"'), `${path} missing privacy navigation`);
  assert(html.includes('href="/terms"'), `${path} missing terms navigation`);
  assert(html.includes('href="/support"'), `${path} missing support navigation`);
}

async function checkHealth() {
  const response = await fetch(`${baseUrl}/health`);
  assert(response.status === 200, `/health expected HTTP 200, got ${response.status}`);
  assertContentType(response, "application/json");
  const body = await response.json();
  assert(body.status === "ok", "/health status mismatch");
  assert(body.app === "contract-information-extractor", "/health app mismatch");
  assert(body.version === "1.0.0", "/health version mismatch");
}

async function checkChallenge() {
  const response = await fetch(`${baseUrl}/.well-known/openai-apps-challenge`);
  assert(response.status === 200, `challenge expected HTTP 200, got ${response.status}`);
  assertContentType(response, "text/plain");
  const body = await response.text();
  assert(body.length > 0, "challenge returned empty text");
  assert(!body.trim().startsWith("{"), "challenge must not be JSON wrapped");
  assert(!body.trim().startsWith("<"), "challenge must not be HTML wrapped");
}

async function checkInitialize() {
  const body = await postMcp("initialize", {});
  assert(body.result?.serverInfo?.name === "contract-information-extractor", "initialize serverInfo mismatch");
  assert(body.result?.capabilities?.tools, "initialize missing tools capability");
}

async function checkToolsList() {
  const body = await postMcp("tools/list", {});
  const tools = body.result?.tools || [];
  assert(JSON.stringify(tools.map((tool) => tool.name)) === JSON.stringify(expectedTools), "tools/list names mismatch");
  for (const tool of tools) {
    assert(tool.inputSchema, `${tool.name} missing inputSchema`);
    assert(tool.outputSchema, `${tool.name} missing outputSchema`);
    assert(tool.annotations?.readOnlyHint === true, `${tool.name} missing readOnlyHint`);
    assert(tool.annotations?.destructiveHint === false, `${tool.name} destructiveHint mismatch`);
    assert(tool.annotations?.idempotentHint === true, `${tool.name} idempotentHint mismatch`);
    assert(tool.annotations?.openWorldHint === false, `${tool.name} openWorldHint mismatch`);
  }
}

async function checkToolPositive() {
  const body = await postMcp("tools/call", {
    name: "extract_contract_metadata",
    arguments: {
      contract_text:
        "Service Agreement\nParties: Alpha Ltd and Beta Inc\nEffective Date: January 1, 2026\nContract Value: USD 120,000"
    }
  });
  const structured = body.result?.structuredContent;
  assert(structured?.status === "success", "positive tool call did not succeed");
  assert(structured.contract_type === "Service Agreement", "positive tool call contract_type mismatch");
  assert(Array.isArray(structured.parties), "positive tool call parties should be array");
}

async function checkToolError() {
  const body = await postMcp("tools/call", {
    name: "extract_contract_metadata",
    arguments: {}
  });
  const structured = body.result?.structuredContent;
  assert(structured?.status === "error", "error tool call did not return structured error");
  assert(structured.errors?.[0]?.code === "missing_required_input", "error code mismatch");
  assert(structured.errors?.[0]?.field === "contract_text", "error field mismatch");
}

async function postMcp(method, params) {
  const response = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params })
  });
  assert(response.status === 200, `/mcp ${method} expected HTTP 200, got ${response.status}`);
  assertContentType(response, "application/json");
  const body = await response.json();
  assert(body.jsonrpc === "2.0", `/mcp ${method} JSON-RPC version mismatch`);
  return body;
}

function assertContentType(response, expected) {
  const contentType = response.headers.get("content-type") || "";
  assert(contentType.includes(expected), `expected content-type ${expected}, got ${contentType}`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
