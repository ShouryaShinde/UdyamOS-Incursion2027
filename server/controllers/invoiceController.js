import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Supplier from "../models/Supplier.js";
import { recordAuditLog } from "../services/auditService.js";
import { releaseBudgetAtomic, reserveBudgetAtomic } from "../services/budgetService.js";
import {
    runVerificationEngine,
    verifySupplierAndBankDetails
} from "../services/verificationEngine.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { maskAccountNumber, sanitizePayment } from "../utils/masking.js";
import { runWithOptionalTransaction } from "../utils/transaction.js";

const buildPayeeSnapshot = (supplier) => ({
    accountHolderName: supplier.bankDetails.accountHolderName,
    accountNumber: supplier.bankDetails.accountNumber,
    ifscCode: supplier.bankDetails.ifscCode,
    bankName: supplier.bankDetails.bankName,
    upiId: supplier.bankDetails.upiId ?? null
});

const buildPayerSnapshot = (user) => ({
    shopName: user?.shopname || user?.businessName || user?.name || null,
    accountHolderName: user?.payerBankDetails?.accountHolderName || user?.name || null,
    accountNumber: user?.payerBankDetails?.accountNumber || null,
    ifscCode: user?.payerBankDetails?.ifscCode || null,
    bankName: user?.payerBankDetails?.bankName || null,
    upiId: user?.payerBankDetails?.upiId || null
});

/**
 * Creates an invoice and runs all deterministic verification engine checks:
 * duplicate detection, server total recomputation, PO matching, supplier/bank verification,
 * and weekly budget check.
 */
export const createInvoice = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const {
        invoiceNumber,
        supplierId,
        purchaseOrderId = null,
        invoiceImageUrl = null,
        fileHash = null,
        invoiceDate,
        dueDate,
        items,
        claimedTotalPaise = null,
        extractedData = null,
        extractedBankDetails = null,
        autoApproveIfValid = false
    } = req.body;

    const parsedInvoiceDate = new Date(invoiceDate);
    const parsedDueDate = new Date(dueDate);
    if (parsedDueDate < parsedInvoiceDate) {
        throw new AppError(400, "Due date cannot be earlier than invoice date");
    }

    const supplier = await Supplier.findOne({ _id: supplierId, userId: shopOwnerId });
    if (!supplier) {
        throw new AppError(404, "Supplier not found for this shop owner");
    }

    let purchaseOrder = null;
    if (purchaseOrderId) {
        purchaseOrder = await PurchaseOrder.findOne({
            _id: purchaseOrderId,
            shopOwnerId
        });
        if (!purchaseOrder) {
            throw new AppError(404, "Referenced purchase order not found for this shop owner");
        }
    }

    const verification = await runVerificationEngine({
        shopOwnerId,
        supplier,
        purchaseOrder,
        items,
        claimedTotalPaise,
        invoiceNumber,
        fileHash,
        extractedBankDetails
    });

    if (verification.isDuplicate) {
        await recordAuditLog({
            shopOwnerId,
            actorType: "system",
            actorId: shopOwnerId,
            action: "DUPLICATE_INVOICE_DETECTED",
            entityType: "Invoice",
            entityId: verification.duplicateCheck.existingInvoiceId,
            description: verification.duplicateCheck.message,
            metadata: {
                reason: verification.duplicateCheck.reason,
                invoiceNumber,
                supplierId
            },
            severity: "critical"
        });

        throw new AppError(409, verification.duplicateCheck.message, {
            code: verification.duplicateCheck.reason,
            existingInvoiceId: verification.duplicateCheck.existingInvoiceId
        });
    }

    // If extracted bank details differ from verified supplier bank details,
    // record a pending history entry without modifying verified bankDetails.
    if (
        verification.bankCheck.bankDetailsChanged &&
        extractedBankDetails?.accountHolderName &&
        extractedBankDetails?.accountNumber &&
        extractedBankDetails?.ifscCode &&
        extractedBankDetails?.bankName
    ) {
        supplier.bankDetailsHistory.push({
            accountHolderName: extractedBankDetails.accountHolderName,
            accountNumber: extractedBankDetails.accountNumber,
            ifscCode: extractedBankDetails.ifscCode,
            bankName: extractedBankDetails.bankName,
            upiId: extractedBankDetails.upiId ?? null,
            verificationStatus: "pending",
            changedAt: new Date(),
            verifiedAt: null,
            changedBy: shopOwnerId,
            reason: `Detected on invoice ${invoiceNumber}`
        });
        await supplier.save();
    }

    const canAutoApprove = Boolean(autoApproveIfValid && verification.isRoutineAndValid);
    const initialPaymentStatus = canAutoApprove
        ? "approved"
        : verification.requiresOwnerReview
            ? "pending_approval"
            : "unpaid";

    const result = await runWithOptionalTransaction(async (session) => {
        const invoicePayload = {
            invoiceNumber,
            supplierId,
            purchaseOrderId: purchaseOrder?._id || null,
            invoiceImageUrl,
            fileHash,
            invoiceDate: parsedInvoiceDate,
            dueDate: parsedDueDate,
            items,
            totalAmountPaise: verification.computedTotalPaise,
            extractedData,
            matchStatus: verification.matchStatus,
            paymentStatus: initialPaymentStatus,
            shopOwnerId
        };

        const [invoice] = await Invoice.create([invoicePayload], { session });

        let payment = null;
        if (canAutoApprove) {
            await reserveBudgetAtomic({
                shopOwnerId,
                amountPaise: verification.computedTotalPaise,
                session
            });

            const [createdPayment] = await Payment.create(
                [
                    {
                        invoiceId: invoice._id,
                        supplierId: supplier._id,
                        shopOwnerId,
                        amountPaise: verification.computedTotalPaise,
                        currency: "INR",
                        payeeDetails: buildPayeeSnapshot(supplier),
                        payerDetails: buildPayerSnapshot(req.user),
                        bankDetailsVersion: verification.bankCheck.bankDetailsVersion,
                        approvalStatus: "not_required",
                        paymentStatus: "pending",
                        paymentMode: "mock",
                        approvedAt: new Date()
                    }
                ],
                { session }
            );
            payment = createdPayment;
        }

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "INVOICE_UPLOADED",
            entityType: "Invoice",
            entityId: invoice._id,
            description: `Invoice '${invoice.invoiceNumber}' submitted for supplier '${supplier.name}' (total ${verification.computedTotalPaise} paise).`,
            metadata: {
                supplierId: supplier._id,
                purchaseOrderId: purchaseOrder?._id || null,
                totalAmountPaise: verification.computedTotalPaise
            },
            severity: "info",
            session
        });

        await recordAuditLog({
            shopOwnerId,
            actorType: "system",
            action:
                verification.matchStatus === "matched"
                    ? "INVOICE_MATCHED"
                    : "INVOICE_MISMATCHED",
            entityType: "Invoice",
            entityId: invoice._id,
            description:
                verification.matchStatus === "matched"
                    ? `Invoice '${invoice.invoiceNumber}' matched purchase order ${purchaseOrder.orderNumber}.`
                    : `Invoice '${invoice.invoiceNumber}' classified as '${verification.matchStatus}'.`,
            metadata: {
                matchStatus: verification.matchStatus,
                flagCount: verification.flags.length
            },
            severity: verification.matchStatus === "matched" ? "info" : "warning",
            session
        });

        if (verification.bankCheck.bankDetailsChanged) {
            await recordAuditLog({
                shopOwnerId,
                actorType: "system",
                action: "BANK_DETAILS_CHANGED",
                entityType: "Supplier",
                entityId: supplier._id,
                description: `Invoice '${invoice.invoiceNumber}' carried different bank details (${maskAccountNumber(extractedBankDetails?.accountNumber || "")}) than verified record for '${supplier.name}'.`,
                metadata: {
                    invoiceId: invoice._id,
                    accountNumber: extractedBankDetails?.accountNumber || null
                },
                severity: "critical",
                session
            });
        }

        if (verification.requiresOwnerReview) {
            await recordAuditLog({
                shopOwnerId,
                actorType: "system",
                action: "PAYMENT_FLAGGED",
                entityType: "Invoice",
                entityId: invoice._id,
                description: `Invoice '${invoice.invoiceNumber}' flagged for owner review: ${verification.flags.map((f) => f.message).join(" ")}`,
                metadata: {
                    flags: verification.flags
                },
                severity: verification.flags.some((f) => f.severity === "critical")
                    ? "critical"
                    : "warning",
                session
            });
        } else if (canAutoApprove) {
            await recordAuditLog({
                shopOwnerId,
                actorType: "system",
                action: "PAYMENT_APPROVED",
                entityType: "Payment",
                entityId: payment._id,
                description: `Routine invoice '${invoice.invoiceNumber}' passed all checks and reserved ${verification.computedTotalPaise} paise in weekly budget.`,
                metadata: {
                    invoiceId: invoice._id,
                    amountPaise: verification.computedTotalPaise
                },
                severity: "info",
                session
            });
        }

        return { invoice, payment };
    });

    res.status(201).json({
        success: true,
        invoice: result.invoice,
        payment: result.payment ? sanitizePayment(result.payment) : null,
        verification
    });
});

export const listInvoices = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { supplierId, matchStatus, paymentStatus } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (supplierId) filter.supplierId = supplierId;
    if (matchStatus) filter.matchStatus = matchStatus;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const invoices = await Invoice.find(filter)
        .populate("supplierId", "name email isVerified isActive")
        .populate("purchaseOrderId", "orderNumber totalAmountPaise orderStatus")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        count: invoices.length,
        invoices
    });
});

export const getInvoiceById = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const invoice = await Invoice.findOne({ _id: req.params.id, shopOwnerId })
        .populate("supplierId", "name email isVerified isActive bankDetailsVerifiedAt")
        .populate("purchaseOrderId", "orderNumber totalAmountPaise orderStatus productList");

    if (!invoice) {
        throw new AppError(404, "Invoice not found");
    }

    const payment = await Payment.findOne({ invoiceId: invoice._id, shopOwnerId });

    res.status(200).json({
        success: true,
        invoice,
        payment: payment ? sanitizePayment(payment) : null
    });
});

/**
 * Re-runs all deterministic verification checks on an existing invoice
 * (e.g., after the owner verifies supplier bank details or updates weekly budget).
 */
export const verifyInvoice = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const invoice = await Invoice.findOne({ _id: req.params.id, shopOwnerId });
    if (!invoice) {
        throw new AppError(404, "Invoice not found");
    }

    const supplier = await Supplier.findOne({ _id: invoice.supplierId, userId: shopOwnerId });
    if (!supplier) {
        throw new AppError(404, "Linked supplier not found");
    }

    const purchaseOrder = invoice.purchaseOrderId
        ? await PurchaseOrder.findOne({ _id: invoice.purchaseOrderId, shopOwnerId })
        : null;

    const verification = await runVerificationEngine({
        shopOwnerId,
        supplier,
        purchaseOrder,
        items: invoice.items,
        claimedTotalPaise: invoice.totalAmountPaise,
        invoiceNumber: invoice.invoiceNumber,
        fileHash: invoice.fileHash,
        extractedBankDetails: req.body?.extractedBankDetails || null,
        excludeInvoiceId: invoice._id
    });

    if (!["approved", "processing", "paid", "rejected"].includes(invoice.paymentStatus)) {
        invoice.matchStatus = verification.matchStatus;
        invoice.paymentStatus = verification.requiresOwnerReview ? "pending_approval" : "unpaid";
        await invoice.save();
    }

    await recordAuditLog({
        shopOwnerId,
        actorType: "user",
        actorId: shopOwnerId,
        action: "INVOICE_PROCESSED",
        entityType: "Invoice",
        entityId: invoice._id,
        description: `Re-verified invoice '${invoice.invoiceNumber}': matchStatus='${verification.matchStatus}', requiresOwnerReview=${verification.requiresOwnerReview}.`,
        metadata: {
            matchStatus: verification.matchStatus,
            requiresOwnerReview: verification.requiresOwnerReview,
            flags: verification.flags
        },
        severity: verification.requiresOwnerReview ? "warning" : "info"
    });

    res.status(200).json({
        success: true,
        invoice,
        verification
    });
});

/**
 * Owner explicitly approves or rejects an invoice.
 * Approval enforces verified supplier bank details, creates Payment with payee snapshot,
 * and atomically reserves weekly budget.
 */
export const decideInvoice = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { decision, confirmOverride = false, reason = null } = req.body; // 'approve' | 'reject'

    const invoice = await Invoice.findOne({ _id: req.params.id, shopOwnerId });
    if (!invoice) {
        throw new AppError(404, "Invoice not found");
    }

    if (["processing", "paid"].includes(invoice.paymentStatus)) {
        throw new AppError(
            409,
            `Cannot change decision for invoice already in '${invoice.paymentStatus}' state`
        );
    }

    if (decision === "reject") {
        if (invoice.paymentStatus === "rejected") {
            throw new AppError(409, "Invoice is already rejected");
        }

        const updated = await runWithOptionalTransaction(async (session) => {
            const existingPayment = await Payment.findOne({
                invoiceId: invoice._id,
                shopOwnerId
            }).session(session || null);

            if (existingPayment) {
                if (["processing", "success", "unknown"].includes(existingPayment.paymentStatus)) {
                    throw new AppError(
                        409,
                        `Cannot reject invoice while payment is '${existingPayment.paymentStatus}'`
                    );
                }
                if (
                    ["approved", "not_required"].includes(existingPayment.approvalStatus) &&
                    existingPayment.paymentStatus === "pending"
                ) {
                    await releaseBudgetAtomic({
                        shopOwnerId,
                        amountPaise: existingPayment.amountPaise,
                        session
                    });
                }
                existingPayment.approvalStatus = "rejected";
                existingPayment.paymentStatus = "cancelled";
                await existingPayment.save({ session });
            }

            invoice.paymentStatus = "rejected";
            await invoice.save({ session });

            await recordAuditLog({
                shopOwnerId,
                actorType: "user",
                actorId: shopOwnerId,
                action: "PAYMENT_REJECTED",
                entityType: "Invoice",
                entityId: invoice._id,
                description: `Owner rejected invoice '${invoice.invoiceNumber}'${reason ? `: ${reason}` : "."}`,
                metadata: { reason },
                severity: "warning",
                session
            });

            return { invoice, payment: existingPayment };
        });

        return res.status(200).json({
            success: true,
            invoice: updated.invoice,
            payment: updated.payment ? sanitizePayment(updated.payment) : null
        });
    }

    // decision === "approve"
    if (invoice.paymentStatus === "approved") {
        throw new AppError(409, "Invoice is already approved");
    }

    const supplier = await Supplier.findOne({ _id: invoice.supplierId, userId: shopOwnerId });
    if (!supplier || !supplier.isActive) {
        throw new AppError(400, "Cannot approve payment: supplier is missing or inactive");
    }

    const bankCheck = verifySupplierAndBankDetails({ supplier });
    if (!bankCheck.supplierVerified || !bankCheck.bankDetailsVerified || !bankCheck.bankDetailsVersion) {
        throw new AppError(
            400,
            "Cannot approve payment: supplier identity and bank details must be verified first",
            { flags: bankCheck.flags }
        );
    }

    if (invoice.matchStatus === "mismatched" && !confirmOverride) {
        throw new AppError(
            409,
            "Invoice is currently 'mismatched'. Pass confirmOverride=true to explicitly approve despite discrepancy."
        );
    }

    const existingPayment = await Payment.findOne({ invoiceId: invoice._id, shopOwnerId });
    if (existingPayment && existingPayment.paymentStatus !== "cancelled") {
        throw new AppError(409, "A payment record already exists for this invoice");
    }

    const approvedResult = await runWithOptionalTransaction(async (session) => {
        await reserveBudgetAtomic({
            shopOwnerId,
            amountPaise: invoice.totalAmountPaise,
            session
        });

        const now = new Date();
        let payment;
        if (existingPayment) {
            existingPayment.payeeDetails = buildPayeeSnapshot(supplier);
            existingPayment.payerDetails = buildPayerSnapshot(req.user);
            existingPayment.bankDetailsVersion = bankCheck.bankDetailsVersion;
            existingPayment.amountPaise = invoice.totalAmountPaise;
            existingPayment.approvalStatus = "approved";
            existingPayment.paymentStatus = "pending";
            existingPayment.approvedAt = now;
            payment = await existingPayment.save({ session });
        } else {
            const [created] = await Payment.create(
                [
                    {
                        invoiceId: invoice._id,
                        supplierId: supplier._id,
                        shopOwnerId,
                        amountPaise: invoice.totalAmountPaise,
                        currency: "INR",
                        payeeDetails: buildPayeeSnapshot(supplier),
                        payerDetails: buildPayerSnapshot(req.user),
                        bankDetailsVersion: bankCheck.bankDetailsVersion,
                        approvalStatus: "approved",
                        paymentStatus: "pending",
                        paymentMode: "mock",
                        approvedAt: now
                    }
                ],
                { session }
            );
            payment = created;
        }

        invoice.paymentStatus = "approved";
        await invoice.save({ session });

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "PAYMENT_APPROVED",
            entityType: "Payment",
            entityId: payment._id,
            description: `Owner approved invoice '${invoice.invoiceNumber}' (${invoice.totalAmountPaise} paise) and reserved weekly budget.`,
            metadata: {
                invoiceId: invoice._id,
                amountPaise: invoice.totalAmountPaise,
                confirmOverride,
                reason
            },
            severity: confirmOverride ? "warning" : "info",
            session
        });

        return { invoice, payment };
    });

    res.status(200).json({
        success: true,
        invoice: approvedResult.invoice,
        payment: sanitizePayment(approvedResult.payment)
    });
});
