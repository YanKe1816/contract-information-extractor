export const clausesOutputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: ["success", "error"] },
    payment_clause: { type: "string" },
    termination_clause: { type: "string" },
    confidentiality_clause: { type: "string" },
    liability_clause: { type: "string" },
    intellectual_property_clause: { type: "string" },
    delivery_clause: { type: "string" },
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
    "payment_clause",
    "termination_clause",
    "confidentiality_clause",
    "liability_clause",
    "intellectual_property_clause",
    "delivery_clause",
    "missing_fields",
    "source_text",
    "errors"
  ]
} as const;

export type ClausesResult = {
  status: "success" | "error";
  payment_clause: string;
  termination_clause: string;
  confidentiality_clause: string;
  liability_clause: string;
  intellectual_property_clause: string;
  delivery_clause: string;
  missing_fields: string[];
  source_text: string;
  errors: import("./shared").ToolError[];
};

export const clausesDefaults = (): ClausesResult => ({
  status: "error",
  payment_clause: "",
  termination_clause: "",
  confidentiality_clause: "",
  liability_clause: "",
  intellectual_property_clause: "",
  delivery_clause: "",
  missing_fields: [],
  source_text: "",
  errors: []
});

