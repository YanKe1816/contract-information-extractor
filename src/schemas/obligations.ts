export const obligationsOutputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: ["success", "error"] },
    party_a_name: { type: "string" },
    party_b_name: { type: "string" },
    party_a_obligations: { type: "array", items: { type: "string" } },
    party_b_obligations: { type: "array", items: { type: "string" } },
    deliverables: { type: "array", items: { type: "string" } },
    deadlines: { type: "array", items: { type: "string" } },
    dependencies: { type: "array", items: { type: "string" } },
    missing_fields: { type: "array", items: { type: "string" } },
    source_text: { type: "string" },
    errors: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          code: {
            type: "string",
            enum: [
              "missing_required_input",
              "invalid_input_type",
              "empty_input",
              "out_of_scope",
              "internal_error"
            ]
          },
          message: { type: "string" },
          field: { type: "string" }
        },
        required: ["code", "message", "field"]
      }
    }
  },
  required: [
    "status",
    "party_a_name",
    "party_b_name",
    "party_a_obligations",
    "party_b_obligations",
    "deliverables",
    "deadlines",
    "dependencies",
    "missing_fields",
    "source_text",
    "errors"
  ]
} as const;

export type ObligationsResult = {
  status: "success" | "error";
  party_a_name: string;
  party_b_name: string;
  party_a_obligations: string[];
  party_b_obligations: string[];
  deliverables: string[];
  deadlines: string[];
  dependencies: string[];
  missing_fields: string[];
  source_text: string;
  errors: import("./shared").ToolError[];
};

export const obligationsDefaults = (): ObligationsResult => ({
  status: "error",
  party_a_name: "",
  party_b_name: "",
  party_a_obligations: [],
  party_b_obligations: [],
  deliverables: [],
  deadlines: [],
  dependencies: [],
  missing_fields: [],
  source_text: "",
  errors: []
});

