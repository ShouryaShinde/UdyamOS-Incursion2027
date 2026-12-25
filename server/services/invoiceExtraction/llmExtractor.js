import { z } from "zod";
import { AppError } from "../../utils/AppError.js";
import {
    computeLineItemsTotalPaise,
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
    totalAmountRupees: z.number().finite().nonnegative().nullable(),
    bankDetails: extractedBankDetailsSchema
});

const SYSTEM_PROMPT = [
    "You are an invoice data extraction assistant.",
    "Extract structured fields from the provided OCR text of a supplier invoice.",
    "Return strictly valid JSON matching the requested schema.",
    "Rules:",
    "- Use null for any field that is missing or unreadable. Never invent values.",
    "- Format invoiceDate and dueDate as YYYY-MM-DD when identifiable, otherwise null.",
    "- For items, extract productName, numeric quantity (> 0), and unitPriceRupees (>= 0). If a line only shows a line total and quantity, derive unitPriceRupees only when unambiguous.",
    "- For totalAmountRupees, return the grand total printed on the invoice as a number, or null if not found.",
    "- For bankDetails, extract accountHolderName, accountNumber, ifscCode, and bankName if printed on the invoice; otherwise null."
].join("\n");

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = "qwen2.5:7b-instruct";
const OLLAMA_TIMEOUT_MS = 120000;

function normalizeDateString(value) {
    if (!value || typeof value !== "string") return null;
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toISOString().slice(0, 10);
}

/**
 * Calls local Ollama to convert untrusted OCR text into a validated,
 * paise-normalized structured invoice payload with deterministic totals.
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

    const baseUrl = (process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL).replace(/\/+$/, "");
    const model = process.env.OLLAMA_MODEL || DEFAULT_OLLAMA_MODEL;
    const jsonSchema = z.toJSONSchema(extractedInvoiceSchema);

    let response;
    try {
        response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
            body: JSON.stringify({
                model,
                stream: false,
                options: { temperature: 0 },
                format: jsonSchema,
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
            throw new AppError(504, "Local Ollama extraction timed out.");
        }
        throw new AppError(
            503,
            `Could not reach local Ollama service at ${baseUrl}. Ensure Ollama is running and model '${model}' is available.`
        );
    }

    if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new AppError(
            502,
            `Ollama returned an error (${response.status}).`,
            errorText ? { upstream: errorText.slice(0, 500) } : null
        );
    }

    let envelope;
    try {
        envelope = await response.json();
    } catch {
        throw new AppError(502, "Ollama returned a non-JSON HTTP response.");
    }

    const rawContent = envelope?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
        throw new AppError(502, "Ollama returned an empty extraction response.");
    }

    let parsedJson;
    try {
        parsedJson = JSON.parse(rawContent);
    } catch {
        throw new AppError(502, "Ollama returned invalid JSON that could not be parsed.");
    }

    const validation = extractedInvoiceSchema.safeParse(parsedJson);
    if (!validation.success) {
        throw new AppError(
            502,
            "Ollama extraction output failed schema validation.",
            validation.error.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message
            }))
        );
    }

    const data = validation.data;

    let items;
    let llmReportedTotalPaise = null;
    try {
        items = data.items.map((item) => ({
            productName: item.productName,
            quantity: item.quantity,
            unitPricePaise: rupeesToPaise(item.unitPriceRupees)
        }));

        if (data.totalAmountRupees !== null) {
            llmReportedTotalPaise = rupeesToPaise(data.totalAmountRupees);
        }
    } catch (err) {
        throw new AppError(422, `Extracted monetary amount is invalid: ${err.message}`);
    }

    const totalAmountPaise = items.length > 0 ? computeLineItemsTotalPaise(items) : 0;
    const totalMismatch =
        llmReportedTotalPaise !== null &&
        items.length > 0 &&
        llmReportedTotalPaise !== totalAmountPaise;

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
        totalAmountPaise,
        llmReportedTotalPaise,
        totalMismatch,
        bankDetails: hasAnyBankField ? bankDetails : null
    };
}
