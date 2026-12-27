import crypto from "crypto";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import Product from "../models/Product.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import StockMovement from "../models/StockMovement.js";
import Supplier from "../models/Supplier.js";
import { recordAuditLog } from "../services/auditService.js";
import { releaseBudgetAtomic, reserveBudgetAtomic } from "../services/budgetService.js";
import { extractInvoiceText } from "../services/ocrService.js";
import {
    attachSignedUrlToInvoice,
    attachSignedUrlsToInvoices,
    getInvoicePresignedUrl,
    uploadInvoiceToS3
} from "../services/s3Service.js";
import { generateNextOrderNumber } from "./purchaseOrderController.js";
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

const generateNextInvoiceNumber = async (shopOwnerId, supplierId) => {
    const istYear = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric"
    }).format(new Date());
    const prefix = `INV-${istYear}-`;

    const existingInvoices = await Invoice.find({
        shopOwnerId,
        invoiceNumber: { $regex: `^${prefix}\\d+$` }
    }).select("invoiceNumber");

    let maxSeq = 0;
    for (const inv of existingInvoices) {
        const suffix = Number(inv.invoiceNumber.slice(prefix.length));
        if (Number.isSafeInteger(suffix) && suffix > maxSeq) {
            maxSeq = suffix;
        }
    }

    let nextSeq = maxSeq + 1;
    let candidate = `${prefix}${String(nextSeq).padStart(3, "0")}`;
    while (
        await Invoice.exists({
            shopOwnerId,
            supplierId,
            invoiceNumber: candidate
        })
    ) {
        nextSeq += 1;
        candidate = `${prefix}${String(nextSeq).padStart(3, "0")}`;
    }

    return candidate;
};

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
        taxRatePercent = 0,
        taxAmountPaise = null,
        claimedTotalPaise = null,
        extractedData = null,
        extractedBankDetails = null,
        autoApproveIfValid = false,
        acceptPurchaseOnTheGo = false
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

    const rawInvoiceNumber =
        typeof invoiceNumber === "string" ? invoiceNumber.trim() : "";
    const isFromUploadOrExtraction = Boolean(extractedData || invoiceImageUrl);

    if (!rawInvoiceNumber && isFromUploadOrExtraction) {
        throw new AppError(
            400,
            "Invoice number is required when extracted from an uploaded invoice"
        );
    }

    const resolvedInvoiceNumber =
        rawInvoiceNumber || (await generateNextInvoiceNumber(shopOwnerId, supplier._id));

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
        taxRatePercent,
        taxAmountPaise,
        claimedTotalPaise,
        invoiceNumber: resolvedInvoiceNumber,
        fileHash,
        extractedBankDetails
    });

    if (!purchaseOrder && verification.matchedPurchaseOrder) {
        purchaseOrder = verification.matchedPurchaseOrder;
    }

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
                invoiceNumber: resolvedInvoiceNumber,
                supplierId
            },
            severity: "critical"
        });

        throw new AppError(409, verification.duplicateCheck.message, {
            code: verification.duplicateCheck.reason,
            existingInvoiceId: verification.duplicateCheck.existingInvoiceId
        });
    }

    const willCreatePoOnTheGo = Boolean(
        !purchaseOrder && acceptPurchaseOnTheGo && !verification.matchedPurchaseOrder
    );

    let pendingPoOrderNumber = null;
    if (willCreatePoOnTheGo) {
        if (!supplier.isActive) {
            throw new AppError(
                400,
                "Cannot accept purchase on the go for an inactive supplier"
            );
        }

        pendingPoOrderNumber = await generateNextOrderNumber(shopOwnerId);
        verification.matchStatus = "matched";
        verification.flags = verification.flags
            .filter((flag) => flag.code !== "NO_PURCHASE_ORDER")
            .concat({
                code: "PO_ACCEPTED_ON_THE_GO",
                severity: "info",
                message: `Owner accepted purchase on the go; confirmed Purchase Order ${pendingPoOrderNumber} auto-created and matched.`
            });
        verification.requiresOwnerReview =
            verification.duplicateCheck.isDuplicate ||
            verification.totalMismatch ||
            verification.matchStatus !== "matched" ||
            !verification.bankCheck.supplierVerified ||
            !verification.bankCheck.bankDetailsVerified ||
            verification.bankCheck.bankDetailsChanged ||
            !verification.budgetCheck.withinBudget;
        verification.isRoutineAndValid = !verification.requiresOwnerReview;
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
            reason: `Detected on invoice ${resolvedInvoiceNumber}`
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
        let autoCreatedPo = null;
        if (willCreatePoOnTheGo && pendingPoOrderNumber) {
            const [createdPo] = await PurchaseOrder.create(
                [
                    {
                        orderNumber: pendingPoOrderNumber,
                        supplierId: supplier._id,
                        productList: items,
                        subtotalPaise: verification.subtotalPaise,
                        taxRatePercent: verification.taxRatePercent,
                        taxAmountPaise: verification.taxAmountPaise,
                        totalAmountPaise: verification.computedTotalPaise,
                        orderDate: parsedInvoiceDate,
                        orderStatus: "confirmed",
                        shopOwnerId
                    }
                ],
                { session }
            );
            autoCreatedPo = createdPo;
            purchaseOrder = createdPo;
            verification.matchedPurchaseOrder = createdPo;

            await recordAuditLog({
                shopOwnerId,
                actorType: "user",
                actorId: shopOwnerId,
                action: "PURCHASE_ORDER_ACCEPTED_ON_THE_GO",
                entityType: "PurchaseOrder",
                entityId: createdPo._id,
                description: `Shop owner accepted purchase on the go; auto-created confirmed Purchase Order ${createdPo.orderNumber} for supplier '${supplier.name}'.`,
                metadata: {
                    orderNumber: createdPo.orderNumber,
                    supplierId: supplier._id,
                    totalAmountPaise: verification.computedTotalPaise
                },
                severity: "info",
                session
            });
        }

        const invoicePayload = {
            invoiceNumber: resolvedInvoiceNumber,
            supplierId,
            purchaseOrderId: purchaseOrder?._id || null,
            invoiceImageUrl,
            fileHash,
            invoiceDate: parsedInvoiceDate,
            dueDate: parsedDueDate,
            items,
            subtotalPaise: verification.subtotalPaise,
            taxRatePercent: verification.taxRatePercent,
            taxAmountPaise: verification.taxAmountPaise,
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

        return { invoice, payment, autoCreatedPo };
    });

    await result.invoice.populate([
        { path: "supplierId", select: "name email isVerified isActive" },
        { path: "purchaseOrderId", select: "orderNumber subtotalPaise taxRatePercent taxAmountPaise totalAmountPaise orderStatus" }
    ]);

    const invoiceWithSignedUrl = await attachSignedUrlToInvoice(result.invoice);

    res.status(201).json({
        success: true,
        invoice: invoiceWithSignedUrl,
        payment: result.payment ? sanitizePayment(result.payment) : null,
        autoCreatedPo: result.autoCreatedPo || null,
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
        .populate("purchaseOrderId", "orderNumber subtotalPaise taxRatePercent taxAmountPaise totalAmountPaise orderStatus")
        .sort({ createdAt: -1 });

    const invoicesWithSignedUrls = await attachSignedUrlsToInvoices(invoices);

    res.status(200).json({
        success: true,
        count: invoicesWithSignedUrls.length,
        invoices: invoicesWithSignedUrls
    });
});

export const getInvoiceById = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const invoice = await Invoice.findOne({ _id: req.params.id, shopOwnerId })
        .populate("supplierId", "name email isVerified isActive bankDetailsVerifiedAt")
        .populate("purchaseOrderId", "orderNumber subtotalPaise taxRatePercent taxAmountPaise totalAmountPaise orderStatus productList");

    if (!invoice) {
        throw new AppError(404, "Invoice not found");
    }

    const [payment, invoiceWithSignedUrl] = await Promise.all([
        Payment.findOne({ invoiceId: invoice._id, shopOwnerId }),
        attachSignedUrlToInvoice(invoice)
    ]);

    res.status(200).json({
        success: true,
        invoice: invoiceWithSignedUrl,
        payment: payment ? sanitizePayment(payment) : null
    });
});

export const getInvoiceImageUrl = asyncHandler(async (req, res) => {
    const invoice = await Invoice.findOne({
        _id: req.params.id,
        shopOwnerId: req.user._id
    }).select("invoiceImageUrl");

    if (!invoice) {
        throw new AppError(404, "Invoice not found");
    }

    if (!invoice.invoiceImageUrl) {
        throw new AppError(404, "This invoice does not have an uploaded file.");
    }

    const signedUrl = await getInvoicePresignedUrl(invoice.invoiceImageUrl);
    if (!signedUrl) {
        throw new AppError(503, "Could not generate presigned URL for invoice image.");
    }

    res.status(200).json({
        success: true,
        key: invoice.invoiceImageUrl,
        signedUrl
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
        taxRatePercent: invoice.taxRatePercent || 0,
        taxAmountPaise: invoice.taxAmountPaise ?? null,
        claimedTotalPaise: invoice.totalAmountPaise,
        invoiceNumber: invoice.invoiceNumber,
        fileHash: invoice.fileHash,
        extractedBankDetails: req.body?.extractedBankDetails || null,
        excludeInvoiceId: invoice._id
    });

    if (!invoice.purchaseOrderId && verification.matchedPurchaseOrder) {
        invoice.purchaseOrderId = verification.matchedPurchaseOrder._id;
    }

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

const suggestItemsFromTranscript = (transcript, ownerProducts) => {
    if (!transcript || typeof transcript !== "string") return [];
    const lines = transcript
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length >= 2);

    const suggestions = [];
    for (const line of lines) {
        const lower = line.toLowerCase();
        const match = ownerProducts.find((prod) =>
            lower.includes(prod.productName.toLowerCase())
        );
        if (!match) continue;
        const numbers = line.match(/\d+(?:\.\d{1,2})?/g) || [];
        const qty = numbers.length >= 1 ? Number(numbers[0]) : 1;
        suggestions.push({
            rawLine: line,
            productName: match.productName,
            matchedProductId: match._id,
            quantity: Number.isFinite(qty) && qty > 0 ? qty : 1,
            unitPricePaise: match.unitPricePaise,
            needsCheck: true
        });
    }
    return suggestions;
};

export const uploadInvoiceFile = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const rawText = typeof req.body?.rawText === "string" ? req.body.rawText.trim() : "";

    if (!req.file && !rawText) {
        throw new AppError(400, "Please attach an invoice file or paste bill text.");
    }

    let fileInfo = null;
    let fileHash = null;
    let transcript = rawText || null;
    let ocrStatus = rawText ? "text_provided" : "skipped";
    let ocrMode = null;

    if (req.file) {
        if (!Buffer.isBuffer(req.file.buffer)) {
            throw new AppError(400, "Uploaded file buffer is missing.");
        }

        const fileBuffer = req.file.buffer;
        fileHash = crypto.createHash("sha256").update(fileBuffer).digest("hex");

        const s3Upload = await uploadInvoiceToS3({
            buffer: fileBuffer,
            mimetype: req.file.mimetype,
            originalname: req.file.originalname,
            shopOwnerId
        });

        fileInfo = {
            key: s3Upload.key,
            filename: s3Upload.key,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            path: s3Upload.key,
            url: s3Upload.signedUrl
        };

        const isImage = ["image/jpeg", "image/png", "image/webp"].includes(req.file.mimetype);
        if (isImage) {
            try {
                const ocrResult = await extractInvoiceText({
                    buffer: fileBuffer,
                    filename: req.file.originalname,
                    mimetype: req.file.mimetype
                });
                transcript = ocrResult.transcript || null;
                ocrMode = ocrResult.modelMode || null;
                ocrStatus = transcript ? "completed" : "empty";
            } catch (err) {
                console.warn("[UdyamOS] OCR service unavailable:", err?.message || err);
                ocrStatus = "unavailable";
            }
        } else {
            ocrStatus = "manual_review";
        }
    }

    const duplicateByHash = fileHash
        ? await Invoice.findOne({ shopOwnerId, fileHash }).select("invoiceNumber _id")
        : null;

    const ownerProducts = await Product.find({ shopOwnerId }).select(
        "productName unit unitPricePaise quantity reorderLevel"
    );
    const suggestedItems = suggestItemsFromTranscript(transcript, ownerProducts);

    res.status(req.file ? 201 : 200).json({
        success: true,
        file: fileInfo,
        fileHash,
        duplicateWarning: duplicateByHash
            ? {
                  existingInvoiceId: duplicateByHash._id,
                  invoiceNumber: duplicateByHash.invoiceNumber
              }
            : null,
        ocrStatus,
        ocrMode,
        transcript,
        suggestedItems
    });
});

/**
 * Confirms extracted invoice items and increases product stock ONCE.
 * Completely decoupled from payment approval — never touches Payment or WeeklyBudget.
 */
export const confirmInvoiceStock = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const invoiceId = req.params.id;
    const { items } = req.body;

    const outcome = await runWithOptionalTransaction(async (session) => {
        const now = new Date();
        const existingCheck = await Invoice.findOne({ _id: invoiceId, shopOwnerId }).session(
            session || null
        );
        if (!existingCheck) {
            throw new AppError(404, "Invoice not found");
        }

        const locked = await Invoice.findOneAndUpdate(
            { _id: invoiceId, shopOwnerId, stockConfirmedAt: null },
            { $set: { stockConfirmedAt: now } },
            { returnDocument: "before", session: session || undefined }
        );

        if (!locked) {
            return {
                alreadyConfirmed: true,
                invoice: existingCheck,
                stockChanges: []
            };
        }

        const aggregated = new Map();
        for (const line of items) {
            const qty = line.quantity;
            if (!Number.isFinite(qty) || qty <= 0) continue;

            let targetProduct = null;
            if (line.productId) {
                targetProduct = await Product.findOne({
                    _id: line.productId,
                    shopOwnerId
                }).session(session || null);
                if (!targetProduct) {
                    throw new AppError(404, "Selected product was not found for this shop owner");
                }
            } else if (line.newProduct?.productName) {
                const name = line.newProduct.productName.trim();
                targetProduct = await Product.findOne({
                    shopOwnerId,
                    productName: name
                }).session(session || null);

                if (!targetProduct) {
                    const [created] = await Product.create(
                        [
                            {
                                shopOwnerId,
                                productName: name,
                                sku: line.newProduct.sku?.trim() || null,
                                category: line.newProduct.category?.trim() || "General",
                                unit: line.newProduct.unit?.trim() || "units",
                                quantity: 0,
                                reorderLevel: line.newProduct.reorderLevel ?? 0,
                                unitPricePaise: line.unitPricePaise ?? 0
                            }
                        ],
                        { session }
                    );
                    targetProduct = created;
                }
            } else {
                continue;
            }

            const key = String(targetProduct._id);
            const prev = aggregated.get(key);
            if (prev) {
                prev.quantity += qty;
                if (line.unitPricePaise !== undefined) {
                    prev.unitPricePaise = line.unitPricePaise;
                }
            } else {
                aggregated.set(key, {
                    product: targetProduct,
                    quantity: qty,
                    unitPricePaise: line.unitPricePaise
                });
            }
        }

        const stockChanges = [];
        for (const { product: targetProduct, quantity: qty, unitPricePaise } of aggregated.values()) {
            const idempotencyKey = `invoice:${invoiceId}:product:${targetProduct._id}`;
            const before = targetProduct.quantity;

            await StockMovement.create(
                [
                    {
                        shopOwnerId,
                        productId: targetProduct._id,
                        type: "purchase",
                        quantity: qty,
                        sourceId: existingCheck._id,
                        idempotencyKey
                    }
                ],
                { session }
            );

            const updateFields = { $inc: { quantity: qty } };
            if (unitPricePaise !== undefined) {
                updateFields.$set = { unitPricePaise };
            }

            const updatedProduct = await Product.findOneAndUpdate(
                { _id: targetProduct._id, shopOwnerId },
                updateFields,
                { returnDocument: "after", session: session || undefined }
            );

            stockChanges.push({
                productId: updatedProduct._id,
                productName: updatedProduct.productName,
                unit: updatedProduct.unit,
                before,
                added: qty,
                after: updatedProduct.quantity
            });
        }

        const updatedInvoice = await Invoice.findById(invoiceId).session(session || null);

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "INVOICE_PROCESSED",
            entityType: "Invoice",
            entityId: existingCheck._id,
            description: `Owner confirmed stock for invoice '${existingCheck.invoiceNumber}' (${stockChanges.length} product(s) increased). Payment status unchanged.`,
            metadata: {
                stockConfirmedAt: now,
                itemCount: stockChanges.length
            },
            severity: "info",
            session
        });

        return {
            alreadyConfirmed: false,
            invoice: updatedInvoice,
            stockChanges
        };
    });

    res.status(200).json({
        success: true,
        alreadyConfirmed: outcome.alreadyConfirmed,
        message: outcome.alreadyConfirmed
            ? "Stock for this invoice was already confirmed."
            : "Stock updated.",
        invoice: outcome.invoice,
        stockChanges: outcome.stockChanges
    });
});
