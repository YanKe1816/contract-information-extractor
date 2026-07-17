export const metadataOutputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: ["success", "error"] },
    contract_type: { type: "string" },
    parties: { type: "array", items: { type: "string" } },
    effective_date: { type: "string" },
    expiration_date: { type: "string" },
    contract_value: { type: "string" },
    payment_terms: { type: "string" },
    governing_law: { type: "string" },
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
    "contract_type",
    "parties",
    "effective_date",
    "expiration_date",
    "contract_value",
    "payment_terms",
    "governing_law",
    "missing_fields",
    "source_text",
    "errors"
  ]
} as const;

export type MetadataResult = {
  status: "success" | "error";
  contract_type: string;
  parties: string[];
  effective_date: string;
  expiration_date: string;
  contract_value: string;
  payment_terms: string;
  governing_law: string;
  missing_fields: string[];
  source_text: string;
  errors: import("./shared").ToolError[];
};

export const metadataDefaults = (): MetadataResult => ({
  status: "error",
  contract_type: "",
  parties: [],
  effective_date: "",
  expiration_date: "",
  contract_value: "",
  payment_terms: "",
  governing_law: "",
  missing_fields: [],
  source_text: "",
  errors: []
});

