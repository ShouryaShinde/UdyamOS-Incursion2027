import Invoice from "../models/Invoice.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import {
    computeLineItemsTotalPaise,
    computeTotalWithTaxPaise
} from "../utils/currency.js";
import { maskAccountNumber } from "../utils/masking.js";
import { checkBudgetAvailability } from "./budgetService.js";

const normalizeText = (value) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ").toLowerCase() : "";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Deterministic backend duplicate check by (shopOwnerId, supplierId, invoiceNumber) and optional fileHash.
 */
export const checkDuplicateInvoice = async ({
    shopOwnerId,
    supplierId,
    invoiceNumber,
    fileHash = null,
    excludeInvoiceId = null
}) => {
    const trimmedNumber = invoiceNumber.trim();
    const baseExclusion = excludeInvoiceId ? { _id: { $ne: excludeInvoiceId } } : {};

    const byNumber = await Invoice.findOne({
        ...baseExclusion,
        shopOwnerId,
        supplierId,
        invoiceNumber: new RegExp(`^${escapeRegex(trimmedNumber)}$`, "i")
    }).select("_id invoiceNumber fileHash createdAt");

    if (byNumber) {
        return {
            isDuplicate: true,
            reason: "DUPLICATE_INVOICE_NUMBER",
            message: `An invoice with number '${trimmedNumber}' already exists for this supplier.`,
            existingInvoiceId: byNumber._id
        };
    }

    if (fileHash && typeof fileHash === "string" && fileHash.trim()) {
        const byHash = await Invoice.findOne({
            ...baseExclusion,
            shopOwnerId,
            fileHash: fileHash.trim()
        }).select("_id invoiceNumber fileHash createdAt");

        if (byHash) {
            return {
                isDuplicate: true,
                reason: "DUPLICATE_FILE_HASH",
                message: `This invoice file matches an already uploaded invoice (${byHash.invoiceNumber}).`,
                existingInvoiceId: byHash._id
            };
        }
    }

    return {
        isDuplicate: false,
        reason: null,
        message: null,
        existingInvoiceId: null
    };
};

/**
 * Aggregates line items by normalized product name so item order or split lines match cleanly.
 */
const aggregateItemsByProduct = (items) => {
    const map = new Map();

    for (const item of items) {
        const key = normalizeText(item.productName);
        if (!map.has(key)) {
            map.set(key, {
                productName: item.productName.trim(),
                quantity: item.quantity,
                unitPricePaise: item.unitPricePaise,
                priceVarianceAcrossLines: false
            });
        } else {
            const existing = map.get(key);
            if (existing.unitPricePaise !== item.unitPricePaise) {
                existing.priceVarianceAcrossLines = true;
            }
            existing.quantity += item.quantity;
        }
    }

    return map;
};

/**
 * Compares invoice items and supplier identity against an optional PurchaseOrder.
 */
export const matchInvoiceAgainstPO = ({
    invoiceItems,
    subtotalPaise = null,
    taxRatePercent = 0,
    taxAmountPaise = 0,
    computedTotalPaise,
    invoiceSupplierId,
    purchaseOrder
}) => {
    if (!purchaseOrder) {
        return {
            matchStatus: "unmatched",
            discrepancies: [
                {
                    code: "NO_PURCHASE_ORDER",
                    severity: "warning",
                    message: "Invoice has no linked purchase order and requires owner verification."
                }
            ]
        };
    }

    const discrepancies = [];

    if (String(purchaseOrder.supplierId) !== String(invoiceSupplierId)) {
        discrepancies.push({
            code: "PO_SUPPLIER_MISMATCH",
            severity: "critical",
            message: "Purchase order belongs to a different supplier than the invoice."
        });
        return { matchStatus: "mismatched", discrepancies };
    }

    if (purchaseOrder.orderStatus === "cancelled") {
        discrepancies.push({
            code: "PO_CANCELLED",
            severity: "critical",
            message: `Linked purchase order ${purchaseOrder.orderNumber} is cancelled.`
        });
        return { matchStatus: "mismatched", discrepancies };
    }

    const poMap = aggregateItemsByProduct(purchaseOrder.productList);
    const invMap = aggregateItemsByProduct(invoiceItems);

    let hasHardMismatch = false;
    let hasPartial = false;

    for (const [key, invItem] of invMap.entries()) {
        if (invItem.priceVarianceAcrossLines) {
            hasHardMismatch = true;
            discrepancies.push({
                code: "INVOICE_INCONSISTENT_UNIT_PRICE",
                severity: "warning",
                message: `Invoice lists '${invItem.productName}' multiple times with different unit prices.`
            });
        }

        const poItem = poMap.get(key);
        if (!poItem) {
            hasHardMismatch = true;
            discrepancies.push({
                code: "ITEM_NOT_IN_PO",
                severity: "critical",
                message: `Item '${invItem.productName}' on invoice is not present in purchase order ${purchaseOrder.orderNumber}.`
            });
            continue;
        }

        if (invItem.unitPricePaise !== poItem.unitPricePaise) {
            hasHardMismatch = true;
            discrepancies.push({
                code: "UNIT_PRICE_MISMATCH",
                severity: "critical",
                message: `Unit price mismatch for '${invItem.productName}': invoice has ${invItem.unitPricePaise} paise vs PO ${poItem.unitPricePaise} paise.`
            });
        }

        if (invItem.quantity > poItem.quantity) {
            hasHardMismatch = true;
            discrepancies.push({
                code: "QUANTITY_EXCEEDS_PO",
                severity: "critical",
                message: `Quantity for '${invItem.productName}' (${invItem.quantity}) exceeds purchase order quantity (${poItem.quantity}).`
            });
        } else if (invItem.quantity < poItem.quantity) {
            hasPartial = true;
            discrepancies.push({
                code: "PARTIAL_QUANTITY",
                severity: "info",
                message: `Partial quantity billed for '${invItem.productName}': ${invItem.quantity} of ${poItem.quantity}.`
            });
        }
    }

    for (const [key, poItem] of poMap.entries()) {
        if (!invMap.has(key)) {
            hasPartial = true;
            discrepancies.push({
                code: "MISSING_PO_ITEM",
                severity: "info",
                message: `PO item '${poItem.productName}' was not billed on this invoice.`
            });
        }
    }

    const effectiveSubtotalPaise = Number.isSafeInteger(subtotalPaise)
        ? subtotalPaise
        : computeLineItemsTotalPaise(invoiceItems);
    const poSubtotalPaise = Number.isSafeInteger(purchaseOrder.subtotalPaise)
        ? purchaseOrder.subtotalPaise
        : computeLineItemsTotalPaise(purchaseOrder.productList);
    const poHasExplicitTax =
        (Number(purchaseOrder.taxRatePercent) || 0) > 0 ||
        (Number(purchaseOrder.taxAmountPaise) || 0) > 0;

    if (effectiveSubtotalPaise > poSubtotalPaise) {
        hasHardMismatch = true;
        discrepancies.push({
            code: "TOTAL_EXCEEDS_PO",
            severity: "critical",
            message: `Invoice line-item subtotal (${effectiveSubtotalPaise} paise) exceeds PO subtotal (${poSubtotalPaise} paise).`
        });
    } else if (poHasExplicitTax) {
        if (computedTotalPaise > purchaseOrder.totalAmountPaise + 1) {
            hasHardMismatch = true;
            discrepancies.push({
                code: "TOTAL_EXCEEDS_PO",
                severity: "critical",
                message: `Invoice total (${computedTotalPaise} paise) exceeds PO total (${purchaseOrder.totalAmountPaise} paise).`
            });
        } else if (
            effectiveSubtotalPaise < poSubtotalPaise &&
            !hasHardMismatch
        ) {
            hasPartial = true;
        }
    } else {
        // PO was recorded without a tax rate (pre-tax line item rates).
        // If line items match, allow invoice-level tax without flagging a spurious PO mismatch.
        if (taxAmountPaise > 0 && !hasHardMismatch && !hasPartial && effectiveSubtotalPaise === poSubtotalPaise) {
            discrepancies.push({
                code: "PO_PRETAX_TAX_APPLIED",
                severity: "info",
                message: `Line items match pre-tax PO ${purchaseOrder.orderNumber}; invoice applies ${taxRatePercent}% tax (${taxAmountPaise} paise).`
            });
        } else if (effectiveSubtotalPaise < poSubtotalPaise && !hasHardMismatch) {
            hasPartial = true;
        }
    }

    if (hasHardMismatch) {
        return { matchStatus: "mismatched", discrepancies };
    }
    if (hasPartial) {
        return { matchStatus: "partially_matched", discrepancies };
    }

    return { matchStatus: "matched", discrepancies };
};

/**
 * Verifies supplier status, current bank verification state, and checks if extracted bank details differ.
 * Never mutates supplier.bankDetails.
 */
export const verifySupplierAndBankDetails = ({ supplier, extractedBankDetails = null }) => {
    const flags = [];

    if (!supplier.isActive) {
        flags.push({
            code: "SUPPLIER_INACTIVE",
            severity: "critical",
            message: `Supplier '${supplier.name}' is currently inactive.`
        });
    }

    const latestVerifiedEntry = [...(supplier.bankDetailsHistory || [])]
        .reverse()
        .find((entry) => entry.verificationStatus === "verified");

    const hasPendingBankChange = (supplier.bankDetailsHistory || []).some(
        (entry) => entry.verificationStatus === "pending"
    );

    const bankDetailsVerified = Boolean(
        supplier.isVerified &&
        supplier.bankDetailsVerifiedAt &&
        latestVerifiedEntry
    );

    if (!supplier.isVerified) {
        flags.push({
            code: "SUPPLIER_UNVERIFIED",
            severity: "warning",
            message: `Supplier '${supplier.name}' identity is not marked verified.`
        });
    }

    if (!supplier.bankDetailsVerifiedAt || !latestVerifiedEntry) {
        flags.push({
            code: "BANK_DETAILS_UNVERIFIED",
            severity: "critical",
            message: `Supplier '${supplier.name}' does not have verified bank details on record.`
        });
    }

    if (hasPendingBankChange) {
        flags.push({
            code: "PENDING_BANK_CHANGE_REVIEW",
            severity: "warning",
            message: `Supplier '${supplier.name}' has a pending bank-detail change awaiting owner review.`
        });
    }

    let bankDetailsChanged = false;
    if (extractedBankDetails && supplier.bankDetails) {
        const current = supplier.bankDetails;
        const accountDiffers =
            extractedBankDetails.accountNumber &&
            extractedBankDetails.accountNumber.trim() !== current.accountNumber.trim();
        const ifscDiffers =
            extractedBankDetails.ifscCode &&
            extractedBankDetails.ifscCode.trim().toUpperCase() !== current.ifscCode.trim().toUpperCase();
        const holderDiffers =
            extractedBankDetails.accountHolderName &&
            normalizeText(extractedBankDetails.accountHolderName) !== normalizeText(current.accountHolderName);
        const upiDiffers =
            extractedBankDetails.upiId &&
            current.upiId &&
            extractedBankDetails.upiId.trim().toLowerCase() !== current.upiId.trim().toLowerCase();

        if (accountDiffers || ifscDiffers || holderDiffers || upiDiffers) {
            bankDetailsChanged = true;
            flags.push({
                code: "EXTRACTED_BANK_DETAILS_CHANGED",
                severity: "critical",
                message: `Bank details on the invoice (${maskAccountNumber(extractedBankDetails.accountNumber || "")}) differ from verified supplier bank details (${maskAccountNumber(current.accountNumber)}). Verified details were preserved; owner review is required.`
            });
        }
    }

    return {
        supplierVerified: Boolean(supplier.isVerified),
        bankDetailsVerified,
        bankDetailsChanged,
        bankDetailsVersion: latestVerifiedEntry?._id || null,
        flags
    };
};

/**
 * Searches open purchase orders for the same owner & supplier and returns the first
 * exact line-item & total match when the user did not manually link a PO.
 */
export const findAutoMatchingPurchaseOrder = async ({
    shopOwnerId,
    supplierId,
    items,
    subtotalPaise = null,
    taxRatePercent = 0,
    taxAmountPaise = 0,
    computedTotalPaise
}) => {
    // Exclude POs that already have an active/paid matched invoice to avoid double-linking
    const billedPoIds = await Invoice.distinct("purchaseOrderId", {
        shopOwnerId,
        purchaseOrderId: { $ne: null },
        paymentStatus: { $in: ["approved", "processing", "paid"] }
    });

    const candidates = await PurchaseOrder.find({
        shopOwnerId,
        supplierId,
        _id: { $nin: billedPoIds },
        orderStatus: { $in: ["pending", "confirmed", "partially_received"] }
    }).sort({ orderDate: 1, createdAt: 1 });

    for (const po of candidates) {
        const result = matchInvoiceAgainstPO({
            invoiceItems: items,
            subtotalPaise,
            taxRatePercent,
            taxAmountPaise,
            computedTotalPaise,
            invoiceSupplierId: supplierId,
            purchaseOrder: po
        });
        if (result.matchStatus === "matched") {
            return po;
        }
    }

    return null;
};

/**
 * Runs all deterministic verification engine checks for an invoice.
 */
export const runVerificationEngine = async ({
    shopOwnerId,
    supplier,
    purchaseOrder = null,
    autoMatchedPo = false,
    items,
    taxRatePercent = 0,
    taxAmountPaise = null,
    claimedTotalPaise = null,
    invoiceNumber,
    fileHash = null,
    extractedBankDetails = null,
    referenceDate = new Date(),
    excludeInvoiceId = null
}) => {
    const flags = [];

    // 1. Server-side arithmetic recomputation (never trust frontend/LLM totals)
    const {
        subtotalPaise,
        taxRatePercent: resolvedTaxRatePercent,
        taxAmountPaise: resolvedTaxAmountPaise,
        totalAmountPaise: computedTotalPaise
    } = computeTotalWithTaxPaise({
        items,
        taxRatePercent,
        taxAmountPaise
    });

    const totalMismatch =
        claimedTotalPaise !== null &&
        claimedTotalPaise !== undefined &&
        Math.abs(claimedTotalPaise - computedTotalPaise) > 1;

    if (totalMismatch) {
        flags.push({
            code: "CLAIMED_TOTAL_MISMATCH",
            severity: "critical",
            message: `Claimed invoice total (${claimedTotalPaise} paise) differs from server-recomputed total (${computedTotalPaise} paise).`
        });
    }

    // 2. Duplicate invoice check
    const duplicateCheck = await checkDuplicateInvoice({
        shopOwnerId,
        supplierId: supplier._id,
        invoiceNumber,
        fileHash,
        excludeInvoiceId
    });

    if (duplicateCheck.isDuplicate) {
        flags.push({
            code: duplicateCheck.reason,
            severity: "critical",
            message: duplicateCheck.message
        });
    }

    // 3. Purchase Order matching check (auto-discover an exact matching open PO if none selected)
    let resolvedPurchaseOrder = purchaseOrder;
    let wasAutoMatched = Boolean(autoMatchedPo);
    if (!resolvedPurchaseOrder) {
        const candidatePo = await findAutoMatchingPurchaseOrder({
            shopOwnerId,
            supplierId: supplier._id,
            items,
            subtotalPaise,
            taxRatePercent: resolvedTaxRatePercent,
            taxAmountPaise: resolvedTaxAmountPaise,
            computedTotalPaise
        });
        if (candidatePo) {
            resolvedPurchaseOrder = candidatePo;
            wasAutoMatched = true;
            flags.push({
                code: "AUTO_MATCHED_PO",
                severity: "info",
                message: `Automatically matched with open Purchase Order ${candidatePo.orderNumber} based on matching supplier, items, quantities, and prices.`
            });
        }
    }

    const poMatch = matchInvoiceAgainstPO({
        invoiceItems: items,
        subtotalPaise,
        taxRatePercent: resolvedTaxRatePercent,
        taxAmountPaise: resolvedTaxAmountPaise,
        computedTotalPaise,
        invoiceSupplierId: supplier._id,
        purchaseOrder: resolvedPurchaseOrder
    });
    flags.push(...poMatch.discrepancies);

    // 4. Supplier & bank verification check
    const bankCheck = verifySupplierAndBankDetails({
        supplier,
        extractedBankDetails
    });
    flags.push(...bankCheck.flags);

    // 5. Weekly budget availability check (non-mutating; actual reservation is atomic on approval)
    const budgetCheck = await checkBudgetAvailability(
        shopOwnerId,
        computedTotalPaise,
        referenceDate
    );

    if (!budgetCheck.hasBudget) {
        flags.push({
            code: "WEEKLY_BUDGET_NOT_CONFIGURED",
            severity: "warning",
            message: "No weekly budget is configured for the current week."
        });
    } else if (!budgetCheck.withinBudget) {
        flags.push({
            code: "WEEKLY_BUDGET_EXCEEDED",
            severity: "critical",
            message: `Invoice total (${computedTotalPaise} paise) exceeds available weekly budget (${budgetCheck.availableAmountPaise} paise).`
        });
    }

    const requiresOwnerReview =
        duplicateCheck.isDuplicate ||
        totalMismatch ||
        poMatch.matchStatus !== "matched" ||
        !bankCheck.supplierVerified ||
        !bankCheck.bankDetailsVerified ||
        bankCheck.bankDetailsChanged ||
        !budgetCheck.withinBudget;

    return {
        isDuplicate: duplicateCheck.isDuplicate,
        duplicateCheck,
        subtotalPaise,
        taxRatePercent: resolvedTaxRatePercent,
        taxAmountPaise: resolvedTaxAmountPaise,
        computedTotalPaise,
        totalMismatch,
        matchStatus: poMatch.matchStatus,
        matchedPurchaseOrder: resolvedPurchaseOrder,
        autoMatchedPo: wasAutoMatched,
        bankCheck,
        budgetCheck,
        requiresOwnerReview,
        isRoutineAndValid: !requiresOwnerReview,
        flags
    };
};
