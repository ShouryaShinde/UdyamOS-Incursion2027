import { z } from "zod";
import { AppError } from "../../utils/AppError.js";
import {
    computeTotalWithTaxPaise,
    rupeesToPaise
} from "../../utils/currency.js";

const extractedLineItemSchema = z.object({
    productName: z.string().trim().min(1),
    quantity: z.number().finite().positive(),
    unitPriceRupees: z.number().finite().nonnegative()
});

const extractedBankDetailsSchema = z
    .object({
        accountHolderName: z.string().trim().nullable(),
        accountNumber: z.string().trim().nullable(),
        ifscCode: z.string().trim().nullable(),
        bankName: z.string().trim().nullable()
    })
    .nullable();

export const extractedInvoiceSchema = z.object({
    invoiceNumber: z.string().trim().nullable(),
    supplierName: z.string().trim().nullable(),
    invoiceDate: z.string().trim().nullable(),
    dueDate: z.string().trim().nullable(),
    items: z.array(extractedLineItemSchema),
    subtotalRupees: z.number().finite().nonnegative().nullable(),
    taxRatePercent: z.number().finite().min(0).max(100).nullable(),
    taxAmountRupees: z.number().finite().nonnegative().nullable(),
    totalAmountRupees: z.number().finite().nonnegative().nullable(),
    bankDetails: extractedBankDetailsSchema
});

// Strict JSON Schema for Groq Structured Outputs (every object requires additionalProperties: false and all keys in required)
const GROQ_INVOICE_JSON_SCHEMA = {
    type: "object",
    properties: {
        invoiceNumber: { type: ["string", "null"] },
        supplierName: { type: ["string", "null"] },
        invoiceDate: { type: ["string", "null"] },
        dueDate: { type: ["string", "null"] },
        items: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    productName: { type: "string" },
                    quantity: { type: "number" },
                    unitPriceRupees: { type: "number" }
                },
                required: ["productName", "quantity", "unitPriceRupees"],
                additionalProperties: false
            }
        },
        subtotalRupees: { type: ["number", "null"] },
        taxRatePercent: { type: ["number", "null"] },
        taxAmountRupees: { type: ["number", "null"] },
        totalAmountRupees: { type: ["number", "null"] },
        bankDetails: {
            anyOf: [
                {
                    type: "object",
                    properties: {
                        accountHolderName: { type: ["string", "null"] },
                        accountNumber: { type: ["string", "null"] },
                        ifscCode: { type: ["string", "null"] },
                        bankName: { type: ["string", "null"] }
                    },
                    required: [
                        "accountHolderName",
                        "accountNumber",
                        "ifscCode",
                        "bankName"
                    ],
                    additionalProperties: false
                },
                { type: "null" }
            ]
        }
    },
    required: [
        "invoiceNumber",
        "supplierName",
        "invoiceDate",
        "dueDate",
        "items",
        "subtotalRupees",
        "taxRatePercent",
        "taxAmountRupees",
        "totalAmountRupees",
        "bankDetails"
    ],
    additionalProperties: false
};

const SYSTEM_PROMPT = [
    "You are an invoice data extraction assistant.",
    "Extract structured fields from the provided OCR text of a supplier invoice.",
    "Return strictly valid JSON matching the requested schema.",
    "Rules:",
    "- Use null for any field that is missing or unreadable. Never invent values.",
    "- Format invoiceDate and dueDate as YYYY-MM-DD when identifiable, otherwise null.",
    "- For items, extract productName, numeric quantity (> 0), and unitPriceRupees (>= 0) using the pre-tax item rate/unit price. If a line only shows a line total and quantity, derive unitPriceRupees only when unambiguous.",
    "- For subtotalRupees, return the pre-tax Sub Total printed on the invoice as a number, or null if not shown.",
    "- For taxRatePercent, return the tax/GST percentage as a plain number (e.g. 5 for '5.00%', 18 for 'GST 18%'), or null if not shown.",
    "- For taxAmountRupees, return the numeric tax amount if explicitly printed on the invoice, or null if only a tax percentage is printed.",
    "- For totalAmountRupees, return the final grand total (including tax) printed on the invoice as a number, or null if not found.",
    "- For bankDetails, extract accountHolderName, accountNumber, ifscCode, and bankName if printed on the invoice; otherwise null."
].join("\n");

const DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_TIMEOUT_MS = 60000;

function normalizeDateString(value) {
    if (!value || typeof value !== "string") return null;
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
}

/**
 * Calls Groq Cloud (`openai/gpt-oss-20b`) to convert untrusted OCR text into a
 * validated, paise-normalized structured invoice payload with deterministic totals.
 *
 * @param {string} ocrText
 * @returns {Promise<{
 *   invoiceNumber: string | null,
 *   supplierName: string | null,
 *   invoiceDate: string | null,
 *   dueDate: string | null,
 *   items: Array<{ productName: string, quantity: number, unitPricePaise: number }>,
 *   totalAmountPaise: number,
 *   llmReportedTotalPaise: number | null,
 *   totalMismatch: boolean,
 *   bankDetails: {
 *     accountHolderName: string | null,
 *     accountNumber: string | null,
 *     ifscCode: string | null,
 *     bankName: string | null
 *   } | null
 * }>}
 */
export async function extractStructuredInvoice(ocrText) {
    if (!ocrText || typeof ocrText !== "string" || !ocrText.trim()) {
        throw new AppError(400, "OCR text is empty; cannot extract structured invoice data.");
    }

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
        throw new AppError(
            503,
            "GROQ_API_KEY is not configured. Add GROQ_API_KEY to server/.env and restart the server."
        );
    }

    const baseUrl = (process.env.GROQ_BASE_URL || DEFAULT_GROQ_BASE_URL).replace(/\/+$/, "");
    const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;

    let response;
    try {
        response = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`
            },
            signal: AbortSignal.timeout(GROQ_TIMEOUT_MS),
            body: JSON.stringify({
                model,
                temperature: 0,
                stream: false,
                response_format: {
                    type: "json_schema",
                    json_schema: {
                        name: "extracted_invoice",
                        strict: true,
                        schema: GROQ_INVOICE_JSON_SCHEMA
                    }
                },
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    {
                        role: "user",
                        content: `Extract structured invoice data from this OCR text:\n\n${ocrText.trim()}`
                    }
                ]
            })
        });
    } catch (err) {
        if (err?.name === "TimeoutError" || err?.name === "AbortError") {
            throw new AppError(504, "Groq Cloud extraction timed out.");
        }
        throw new AppError(
            503,
            `Could not reach Groq Cloud API at ${baseUrl} for model '${model}'.`
        );
    }

    if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new AppError(
            502,
            `Groq Cloud returned an error (${response.status}).`,
            errorText ? { upstream: errorText.slice(0, 500) } : null
        );
    }

    let envelope;
    try {
        envelope = await response.json();
    } catch {
        throw new AppError(502, "Groq Cloud returned a non-JSON HTTP response.");
    }

    const rawContent = envelope?.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
        throw new AppError(502, "Groq Cloud returned an empty extraction response.");
    }

    let parsedJson;
    try {
        parsedJson = JSON.parse(rawContent);
    } catch {
        throw new AppError(502, "Groq Cloud returned invalid JSON that could not be parsed.");
    }

    const validation = extractedInvoiceSchema.safeParse(parsedJson);
    if (!validation.success) {
        throw new AppError(
            502,
            "Groq Cloud extraction output failed schema validation.",
            validation.error.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message
            }))
        );
    }

    const data = validation.data;

    let items;
    let extractedTaxAmountPaise = null;
    let llmReportedTotalPaise = null;
    try {
        items = data.items.map((item) => ({
            productName: item.productName,
            quantity: item.quantity,
            unitPricePaise: rupeesToPaise(item.unitPriceRupees)
        }));

        if (data.taxAmountRupees !== null && data.taxAmountRupees !== undefined) {
            extractedTaxAmountPaise = rupeesToPaise(data.taxAmountRupees);
        }

        if (data.totalAmountRupees !== null && data.totalAmountRupees !== undefined) {
            llmReportedTotalPaise = rupeesToPaise(data.totalAmountRupees);
        }
    } catch (err) {
        throw new AppError(422, `Extracted monetary amount is invalid: ${err.message}`);
    }

    let subtotalPaise = 0;
    let taxRatePercent = data.taxRatePercent ?? 0;
    let taxAmountPaise = 0;
    let totalAmountPaise = 0;

    if (items.length > 0) {
        const totals = computeTotalWithTaxPaise({
            items,
            taxRatePercent,
            taxAmountPaise: extractedTaxAmountPaise
        });
        subtotalPaise = totals.subtotalPaise;
        taxRatePercent = totals.taxRatePercent;
        taxAmountPaise = totals.taxAmountPaise;
        totalAmountPaise = totals.totalAmountPaise;
    }

    const totalMismatch =
        llmReportedTotalPaise !== null &&
        items.length > 0 &&
        Math.abs(llmReportedTotalPaise - totalAmountPaise) > 1;

    const bankDetails = data.bankDetails
        ? {
              accountHolderName: data.bankDetails.accountHolderName || null,
              accountNumber: data.bankDetails.accountNumber || null,
              ifscCode: data.bankDetails.ifscCode
                  ? data.bankDetails.ifscCode.toUpperCase()
                  : null,
              bankName: data.bankDetails.bankName || null
          }
        : null;

    const hasAnyBankField =
        bankDetails && Object.values(bankDetails).some((v) => Boolean(v));

    return {
        invoiceNumber: data.invoiceNumber || null,
        supplierName: data.supplierName || null,
        invoiceDate: normalizeDateString(data.invoiceDate),
        dueDate: normalizeDateString(data.dueDate),
        items,
        subtotalPaise,
        taxRatePercent,
        taxAmountPaise,
        totalAmountPaise,
        llmReportedTotalPaise,
        totalMismatch,
        bankDetails: hasAnyBankField ? bankDetails : null
    };
}
