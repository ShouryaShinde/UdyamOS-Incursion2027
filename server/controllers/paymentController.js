import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import Supplier from "../models/Supplier.js";
import { recordAuditLog } from "../services/auditService.js";
import { releaseBudgetAtomic, reserveBudgetAtomic } from "../services/budgetService.js";
import {
    dispatchAndRecordSlipEmail,
    executeMockPayment,
    loadPaymentSlipContext,
    reconcileUnknownAttempt
} from "../services/mockPaymentService.js";
import {
    formatPaymentSlipText,
    generatePaymentSlipPdfBuffer
} from "../services/paymentSlipService.js";
import { verifySupplierAndBankDetails } from "../services/verificationEngine.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sanitizePayment } from "../utils/masking.js";
import { runWithOptionalTransaction } from "../utils/transaction.js";

export const listPayments = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { approvalStatus, paymentStatus, supplierId } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (approvalStatus) filter.approvalStatus = approvalStatus;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (supplierId) filter.supplierId = supplierId;

    const payments = await Payment.find(filter)
        .populate({
            path: "invoiceId",
            select: "invoiceNumber totalAmountPaise dueDate matchStatus purchaseOrderId",
            populate: { path: "purchaseOrderId", select: "orderNumber" }
        })
        .populate("supplierId", "name email gstin isVerified")
        .sort({ createdAt: -1 });

    const paymentIds = payments.map((p) => p._id);
    const allAttempts = paymentIds.length
        ? await PaymentAttempt.find({ paymentId: { $in: paymentIds } }).sort({
              attemptNumber: -1
          })
        : [];

    const latestAttemptByPayment = new Map();
    for (const att of allAttempts) {
        const key = String(att.paymentId);
        if (!latestAttemptByPayment.has(key)) {
            latestAttemptByPayment.set(key, att);
        }
    }

    const enrichedPayments = payments.map((p) => {
        const sanitized = sanitizePayment(p);
        const latest = latestAttemptByPayment.get(String(p._id)) || null;
        return {
            ...sanitized,
            latestAttempt: latest
                ? {
                      _id: latest._id,
                      attemptNumber: latest.attemptNumber,
                      status: latest.status,
                      transactionReference: latest.transactionReference,
                      failureReason: latest.failureReason,
                      completedAt: latest.completedAt
                  }
                : null
        };
    });

    res.status(200).json({
        success: true,
        count: enrichedPayments.length,
        payments: enrichedPayments
    });
});

export const getPaymentById = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const payment = await Payment.findOne({ _id: req.params.id, shopOwnerId })
        .populate({
            path: "invoiceId",
            select: "invoiceNumber totalAmountPaise dueDate matchStatus paymentStatus purchaseOrderId",
            populate: { path: "purchaseOrderId", select: "orderNumber" }
        })
        .populate("supplierId", "name email gstin isVerified");

    if (!payment) {
        throw new AppError(404, "Payment not found");
    }

    const attempts = await PaymentAttempt.find({ paymentId: payment._id }).sort({
        attemptNumber: 1
    });

    res.status(200).json({
        success: true,
        payment: sanitizePayment(payment),
        attempts
    });
});

export const approvePayment = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const payment = await Payment.findOne({ _id: req.params.id, shopOwnerId });
    if (!payment) {
        throw new AppError(404, "Payment not found");
    }

    if (payment.approvalStatus !== "pending") {
        throw new AppError(
            409,
            `Payment approvalStatus is '${payment.approvalStatus}' and cannot be approved`
        );
    }

    if (payment.paymentStatus !== "pending") {
        throw new AppError(
            409,
            `Cannot approve payment in '${payment.paymentStatus}' execution state`
        );
    }

    const supplier = await Supplier.findOne({ _id: payment.supplierId, userId: shopOwnerId });
    if (!supplier || !supplier.isActive) {
        throw new AppError(400, "Cannot approve payment: supplier is missing or inactive");
    }

    const bankCheck = verifySupplierAndBankDetails({ supplier });
    if (!bankCheck.supplierVerified || !bankCheck.bankDetailsVerified || !bankCheck.bankDetailsVersion) {
        throw new AppError(
            400,
            "Cannot approve payment: supplier bank details must be verified first",
            { flags: bankCheck.flags }
        );
    }

    const updatedPayment = await runWithOptionalTransaction(async (session) => {
        await reserveBudgetAtomic({
            shopOwnerId,
            amountPaise: payment.amountPaise,
            session
        });

        payment.payeeDetails = {
            accountHolderName: supplier.bankDetails.accountHolderName,
            accountNumber: supplier.bankDetails.accountNumber,
            ifscCode: supplier.bankDetails.ifscCode,
            bankName: supplier.bankDetails.bankName,
            upiId: supplier.bankDetails.upiId ?? null
        };
        payment.payerDetails = {
            shopName: req.user?.shopname || req.user?.businessName || req.user?.name || null,
            accountHolderName: req.user?.payerBankDetails?.accountHolderName || req.user?.name || null,
            accountNumber: req.user?.payerBankDetails?.accountNumber || null,
            ifscCode: req.user?.payerBankDetails?.ifscCode || null,
            bankName: req.user?.payerBankDetails?.bankName || null,
            upiId: req.user?.payerBankDetails?.upiId || null
        };
        payment.bankDetailsVersion = bankCheck.bankDetailsVersion;
        payment.approvalStatus = "approved";
        payment.approvedAt = new Date();
        await payment.save({ session });

        await Invoice.updateOne(
            { _id: payment.invoiceId, shopOwnerId },
            { $set: { paymentStatus: "approved" } },
            { session }
        );

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "PAYMENT_APPROVED",
            entityType: "Payment",
            entityId: payment._id,
            description: `Approved payment of ${payment.amountPaise} paise and reserved weekly budget.`,
            metadata: { invoiceId: payment.invoiceId, amountPaise: payment.amountPaise },
            severity: "info",
            session
        });

        return payment;
    });

    res.status(200).json({
        success: true,
        payment: sanitizePayment(updatedPayment)
    });
});

export const rejectPayment = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { reason = null } = req.body || {};

    const payment = await Payment.findOne({ _id: req.params.id, shopOwnerId });
    if (!payment) {
        throw new AppError(404, "Payment not found");
    }

    if (["processing", "success", "unknown"].includes(payment.paymentStatus)) {
        throw new AppError(
            409,
            `Cannot reject payment while execution status is '${payment.paymentStatus}'`
        );
    }

    if (payment.approvalStatus === "rejected") {
        throw new AppError(409, "Payment is already rejected");
    }

    const updatedPayment = await runWithOptionalTransaction(async (session) => {
        if (
            ["approved", "not_required"].includes(payment.approvalStatus) &&
            payment.paymentStatus === "pending"
        ) {
            await releaseBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });
        }

        payment.approvalStatus = "rejected";
        payment.paymentStatus = "cancelled";
        await payment.save({ session });

        await Invoice.updateOne(
            { _id: payment.invoiceId, shopOwnerId },
            { $set: { paymentStatus: "rejected" } },
            { session }
        );

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "PAYMENT_REJECTED",
            entityType: "Payment",
            entityId: payment._id,
            description: `Payment rejected${reason ? `: ${reason}` : "."}`,
            metadata: { invoiceId: payment.invoiceId, reason },
            severity: "warning",
            session
        });

        return payment;
    });

    res.status(200).json({
        success: true,
        payment: sanitizePayment(updatedPayment)
    });
});

export const cancelPayment = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const payment = await Payment.findOne({ _id: req.params.id, shopOwnerId });
    if (!payment) {
        throw new AppError(404, "Payment not found");
    }

    if (["processing", "success", "unknown", "cancelled"].includes(payment.paymentStatus)) {
        throw new AppError(
            409,
            `Cannot cancel payment in '${payment.paymentStatus}' state`
        );
    }

    const updatedPayment = await runWithOptionalTransaction(async (session) => {
        if (
            payment.paymentStatus === "pending" &&
            ["approved", "not_required"].includes(payment.approvalStatus)
        ) {
            await releaseBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });
        }

        payment.paymentStatus = "cancelled";
        await payment.save({ session });

        await Invoice.updateOne(
            { _id: payment.invoiceId, shopOwnerId },
            { $set: { paymentStatus: "unpaid" } },
            { session }
        );

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "PAYMENT_FAILED",
            entityType: "Payment",
            entityId: payment._id,
            description: "Payment cancelled by shop owner and budget reservation released.",
            metadata: { invoiceId: payment.invoiceId, cancelled: true },
            severity: "info",
            session
        });

        return payment;
    });

    res.status(200).json({
        success: true,
        payment: sanitizePayment(updatedPayment)
    });
});

/**
 * Executes a mock payment attempt for an approved Payment, commits reserved budget,
 * generates a Payment Slip, and emails it to the supplier.
 */
export const executePayment = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const idempotencyKey =
        req.get("Idempotency-Key") || req.body?.idempotencyKey || null;
    const { simulateOutcome = "success", failureReason = null } = req.body || {};

    const result = await executeMockPayment({
        paymentId: req.params.id,
        shopOwnerId,
        actorId: shopOwnerId,
        user: req.user,
        idempotencyKey,
        simulateOutcome,
        failureReason
    });

    res.status(result.idempotentReplay ? 200 : 201).json({
        success: true,
        idempotentReplay: result.idempotentReplay,
        payment: sanitizePayment(result.payment),
        attempt: result.attempt,
        slip: result.slip,
        emailResult: result.emailResult
    });
});

/**
 * Reconciles an `unknown` PaymentAttempt to `success` or `failed`.
 */
export const reconcilePaymentAttempt = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { resolvedStatus, failureReason = null } = req.body;

    const result = await reconcileUnknownAttempt({
        paymentId: req.params.id,
        attemptId: req.params.attemptId,
        shopOwnerId,
        actorId: shopOwnerId,
        user: req.user,
        resolvedStatus,
        failureReason
    });

    res.status(200).json({
        success: true,
        payment: sanitizePayment(result.payment),
        attempt: result.attempt,
        slip: result.slip,
        emailResult: result.emailResult
    });
});

/**
 * Returns the generated Payment Slip (JSON, PDF via ?format=pdf, or .txt via ?format=txt).
 */
export const getPaymentSlip = asyncHandler(async (req, res) => {
    const ctx = await loadPaymentSlipContext({
        paymentId: req.params.id,
        shopOwnerId: req.user._id,
        user: req.user
    });

    const safeInv = String(ctx.slip.invoiceNumber || ctx.slip.slipNumber)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-");

    if (req.query?.format === "pdf") {
        const pdfBuffer = await generatePaymentSlipPdfBuffer(ctx.slip);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="payment-slip-${safeInv}.pdf"`
        );
        return res.status(200).send(pdfBuffer);
    }

    if (req.query?.format === "txt") {
        const text = formatPaymentSlipText(ctx.slip);
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="payment-slip-${safeInv}.txt"`
        );
        return res.status(200).send(text);
    }

    return res.status(200).json({
        success: true,
        slip: ctx.slip,
        emailStatus: ctx.payment.slipEmail || null
    });
});

/**
 * Sends or resends the Payment Slip email to the supplier's email address.
 */
export const sendPaymentSlip = asyncHandler(async (req, res) => {
    const ctx = await loadPaymentSlipContext({
        paymentId: req.params.id,
        shopOwnerId: req.user._id,
        user: req.user
    });

    if (ctx.payment.paymentStatus !== "success") {
        throw new AppError(
            409,
            "Payment slip can only be emailed after payment execution succeeds"
        );
    }

    const emailResult = await dispatchAndRecordSlipEmail({
        payment: ctx.payment,
        slip: ctx.slip,
        recipientEmail: ctx.supplier?.email
    });

    res.status(emailResult.sent ? 200 : 502).json({
        success: emailResult.sent,
        slip: ctx.slip,
        emailResult,
        payment: sanitizePayment(ctx.payment)
    });
});
