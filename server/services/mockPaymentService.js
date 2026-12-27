import crypto from "crypto";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Supplier from "../models/Supplier.js";
import { AppError } from "../utils/AppError.js";
import { runWithOptionalTransaction } from "../utils/transaction.js";
import { recordAuditLog } from "./auditService.js";
import {
    commitBudgetAtomic,
    releaseBudgetAtomic,
    reserveBudgetAtomic
} from "./budgetService.js";
import { sendPaymentSlipEmail } from "./emailService.js";
import { buildPaymentSlip } from "./paymentSlipService.js";

const buildMockTransactionRef = () => {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `MOCK-PAY-${datePart}-${randPart}`;
};

const syncPurchaseOrderOnPaymentSuccess = async ({ invoiceId, shopOwnerId, session }) => {
    const invoice = await Invoice.findOneAndUpdate(
        { _id: invoiceId, shopOwnerId },
        { $set: { paymentStatus: "paid" } },
        { returnDocument: "after", session: session || undefined }
    );

    if (invoice?.purchaseOrderId) {
        const nextPoStatus =
            invoice.matchStatus === "partially_matched" ? "partially_received" : "completed";
        await PurchaseOrder.updateOne(
            {
                _id: invoice.purchaseOrderId,
                shopOwnerId,
                orderStatus: { $nin: ["completed", "cancelled"] }
            },
            { $set: { orderStatus: nextPoStatus } },
            { session: session || undefined }
        );
    }

    return invoice;
};

/**
 * Loads full linked entities and builds a masked Payment Slip for a Payment document.
 */
export const loadPaymentSlipContext = async ({ paymentId, shopOwnerId, user = null }) => {
    const payment = await Payment.findOne({ _id: paymentId, shopOwnerId });
    if (!payment) {
        throw new AppError(404, "Payment not found");
    }

    const [invoice, supplier, attempts] = await Promise.all([
        Invoice.findOne({ _id: payment.invoiceId, shopOwnerId }),
        Supplier.findOne({ _id: payment.supplierId, userId: shopOwnerId }),
        PaymentAttempt.find({ paymentId: payment._id }).sort({ attemptNumber: -1 })
    ]);

    const purchaseOrder = invoice?.purchaseOrderId
        ? await PurchaseOrder.findOne({ _id: invoice.purchaseOrderId, shopOwnerId })
        : null;

    const preferredAttempt =
        attempts.find((a) => a.status === "success") || attempts[0] || null;

    const slip = buildPaymentSlip({
        payment,
        invoice,
        supplier,
        purchaseOrder,
        user,
        attempt: preferredAttempt
    });

    return { payment, invoice, supplier, purchaseOrder, attempts, preferredAttempt, slip };
};

/**
 * Executes a mock payment attempt for an approved Payment, enforcing:
 * - Idempotency via `idempotencyKey`
 * - Blocking retries if an `unknown` attempt exists (must reconcile first)
 * - Atomic budget commit (`reserved -> spent`) on success or release on definitive failure
 * - Automatic payment slip generation + supplier email dispatch on success
 */
export const executeMockPayment = async ({
    paymentId,
    shopOwnerId,
    actorId,
    user = null,
    idempotencyKey = null,
    simulateOutcome = "success",
    failureReason = null
}) => {
    const trimmedKey =
        typeof idempotencyKey === "string" && idempotencyKey.trim()
            ? idempotencyKey.trim()
            : null;

    // Idempotent lookup before starting a transaction
    if (trimmedKey) {
        const existingAttempt = await PaymentAttempt.findOne({ idempotencyKey: trimmedKey });
        if (existingAttempt) {
            if (String(existingAttempt.paymentId) !== String(paymentId)) {
                throw new AppError(
                    409,
                    "Idempotency key has already been used for a different payment"
                );
            }
            const ctx = await loadPaymentSlipContext({ paymentId, shopOwnerId, user });
            return {
                idempotentReplay: true,
                payment: ctx.payment,
                attempt: existingAttempt,
                slip: ctx.slip,
                emailResult: null
            };
        }
    }

    const txResult = await runWithOptionalTransaction(async (session) => {
        const payment = await Payment.findOne({ _id: paymentId, shopOwnerId }).session(
            session || null
        );
        if (!payment) {
            throw new AppError(404, "Payment not found");
        }

        if (!["approved", "not_required"].includes(payment.approvalStatus)) {
            throw new AppError(
                409,
                `Payment cannot be executed while approvalStatus is '${payment.approvalStatus}'`
            );
        }

        if (payment.paymentStatus === "success") {
            throw new AppError(409, "Payment has already been completed");
        }

        if (payment.paymentStatus === "cancelled") {
            throw new AppError(409, "Cancelled payment cannot be executed");
        }

        if (payment.paymentStatus === "processing") {
            throw new AppError(409, "Payment is already processing");
        }

        const existingAttempts = await PaymentAttempt.find({ paymentId: payment._id })
            .sort({ attemptNumber: -1 })
            .session(session || null);

        const unknownAttempt = existingAttempts.find((a) => a.status === "unknown");
        if (unknownAttempt || payment.paymentStatus === "unknown") {
            throw new AppError(
                409,
                `Attempt #${unknownAttempt?.attemptNumber || "?"} has status 'unknown' and must be reconciled before retrying.`
            );
        }

        // If retrying after a definitive failure (whose reservation was previously released),
        // re-reserve the budget atomically before running the next attempt.
        if (payment.paymentStatus === "failed") {
            await reserveBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });
        }

        const attemptNumber = (existingAttempts[0]?.attemptNumber || 0) + 1;
        const resolvedIdemKey =
            trimmedKey || `mock_${payment._id}_${attemptNumber}_${crypto.randomUUID()}`;
        const now = new Date();

        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId,
            action: "PAYMENT_INITIATED",
            entityType: "Payment",
            entityId: payment._id,
            description: `Initiated mock payment attempt #${attemptNumber} for ${payment.amountPaise} paise.`,
            metadata: {
                attemptNumber,
                idempotencyKey: resolvedIdemKey,
                paymentMode: "mock"
            },
            severity: "info",
            session
        });

        let attempt;
        if (simulateOutcome === "success") {
            const txRef = buildMockTransactionRef();
            const [createdAttempt] = await PaymentAttempt.create(
                [
                    {
                        paymentId: payment._id,
                        attemptNumber,
                        amountPaise: payment.amountPaise,
                        status: "success",
                        transactionReference: txRef,
                        idempotencyKey: resolvedIdemKey,
                        failureReason: null,
                        initiatedAt: now,
                        completedAt: now
                    }
                ],
                { session }
            );
            attempt = createdAttempt;

            await commitBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });

            payment.paymentStatus = "success";
            payment.paidAt = now;
            await payment.save({ session });

            await syncPurchaseOrderOnPaymentSuccess({
                invoiceId: payment.invoiceId,
                shopOwnerId,
                session
            });

            await recordAuditLog({
                shopOwnerId,
                actorType: "system",
                actorId,
                action: "PAYMENT_SUCCESS",
                entityType: "Payment",
                entityId: payment._id,
                description: `Mock payment succeeded (Ref: ${txRef}) and moved ${payment.amountPaise} paise from reserved to spent budget.`,
                metadata: {
                    attemptNumber,
                    transactionReference: txRef,
                    amountPaise: payment.amountPaise
                },
                severity: "info",
                session
            });
        } else if (simulateOutcome === "failed") {
            const reasonText = failureReason || "Mock gateway declined test transaction";
            const [createdAttempt] = await PaymentAttempt.create(
                [
                    {
                        paymentId: payment._id,
                        attemptNumber,
                        amountPaise: payment.amountPaise,
                        status: "failed",
                        transactionReference: null,
                        idempotencyKey: resolvedIdemKey,
                        failureReason: reasonText,
                        initiatedAt: now,
                        completedAt: now
                    }
                ],
                { session }
            );
            attempt = createdAttempt;

            await releaseBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });

            payment.paymentStatus = "failed";
            await payment.save({ session });

            await Invoice.updateOne(
                { _id: payment.invoiceId, shopOwnerId },
                { $set: { paymentStatus: "failed" } },
                { session }
            );

            await recordAuditLog({
                shopOwnerId,
                actorType: "system",
                actorId,
                action: "PAYMENT_FAILED",
                entityType: "Payment",
                entityId: payment._id,
                description: `Mock payment attempt #${attemptNumber} failed (${reasonText}). Budget reservation released.`,
                metadata: {
                    attemptNumber,
                    failureReason: reasonText,
                    amountPaise: payment.amountPaise
                },
                severity: "warning",
                session
            });
        } else {
            // simulateOutcome === "unknown": leave budget reserved and require reconciliation
            const [createdAttempt] = await PaymentAttempt.create(
                [
                    {
                        paymentId: payment._id,
                        attemptNumber,
                        amountPaise: payment.amountPaise,
                        status: "unknown",
                        transactionReference: null,
                        idempotencyKey: resolvedIdemKey,
                        failureReason: "Timeout waiting for mock gateway confirmation",
                        initiatedAt: now,
                        completedAt: null
                    }
                ],
                { session }
            );
            attempt = createdAttempt;

            payment.paymentStatus = "unknown";
            await payment.save({ session });
        }

        return { payment, attempt };
    });

    const ctx = await loadPaymentSlipContext({ paymentId, shopOwnerId, user });
    let emailResult = null;

    if (txResult.attempt.status === "success") {
        emailResult = await dispatchAndRecordSlipEmail({
            payment: ctx.payment,
            slip: ctx.slip,
            recipientEmail: ctx.supplier?.email
        });
    }

    return {
        idempotentReplay: false,
        payment: ctx.payment,
        attempt: txResult.attempt,
        slip: ctx.slip,
        emailResult
    };
};

/**
 * Reconciles an `unknown` PaymentAttempt to a definitive `success` or `failed` state.
 */
export const reconcileUnknownAttempt = async ({
    paymentId,
    attemptId,
    shopOwnerId,
    actorId,
    user = null,
    resolvedStatus,
    failureReason = null
}) => {
    const txResult = await runWithOptionalTransaction(async (session) => {
        const payment = await Payment.findOne({ _id: paymentId, shopOwnerId }).session(
            session || null
        );
        if (!payment) {
            throw new AppError(404, "Payment not found");
        }

        const attempt = await PaymentAttempt.findOne({
            _id: attemptId,
            paymentId: payment._id
        }).session(session || null);
        if (!attempt) {
            throw new AppError(404, "Payment attempt not found");
        }

        if (attempt.status !== "unknown") {
            throw new AppError(
                409,
                `Only 'unknown' attempts can be reconciled (current status: '${attempt.status}')`
            );
        }

        const now = new Date();
        if (resolvedStatus === "success") {
            const txRef = attempt.transactionReference || buildMockTransactionRef();
            attempt.status = "success";
            attempt.transactionReference = txRef;
            attempt.failureReason = null;
            attempt.completedAt = now;
            await attempt.save({ session });

            await commitBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });

            payment.paymentStatus = "success";
            payment.paidAt = now;
            await payment.save({ session });

            await syncPurchaseOrderOnPaymentSuccess({
                invoiceId: payment.invoiceId,
                shopOwnerId,
                session
            });

            await recordAuditLog({
                shopOwnerId,
                actorType: "user",
                actorId,
                action: "PAYMENT_SUCCESS",
                entityType: "Payment",
                entityId: payment._id,
                description: `Reconciled unknown attempt #${attempt.attemptNumber} as succeeded (Ref: ${txRef}).`,
                metadata: { attemptNumber: attempt.attemptNumber, transactionReference: txRef },
                severity: "info",
                session
            });
        } else {
            const reasonText = failureReason || "Reconciled as failed";
            attempt.status = "failed";
            attempt.failureReason = reasonText;
            attempt.completedAt = now;
            await attempt.save({ session });

            await releaseBudgetAtomic({
                shopOwnerId,
                amountPaise: payment.amountPaise,
                session
            });

            payment.paymentStatus = "failed";
            await payment.save({ session });

            await Invoice.updateOne(
                { _id: payment.invoiceId, shopOwnerId },
                { $set: { paymentStatus: "failed" } },
                { session }
            );

            await recordAuditLog({
                shopOwnerId,
                actorType: "user",
                actorId,
                action: "PAYMENT_FAILED",
                entityType: "Payment",
                entityId: payment._id,
                description: `Reconciled unknown attempt #${attempt.attemptNumber} as failed (${reasonText}). Budget reservation released.`,
                metadata: { attemptNumber: attempt.attemptNumber, failureReason: reasonText },
                severity: "warning",
                session
            });
        }

        return { payment, attempt };
    });

    const ctx = await loadPaymentSlipContext({ paymentId, shopOwnerId, user });
    let emailResult = null;
    if (txResult.attempt.status === "success") {
        emailResult = await dispatchAndRecordSlipEmail({
            payment: ctx.payment,
            slip: ctx.slip,
            recipientEmail: ctx.supplier?.email
        });
    }

    return {
        payment: ctx.payment,
        attempt: txResult.attempt,
        slip: ctx.slip,
        emailResult
    };
};

/**
 * Dispatches the payment slip email to the supplier and updates `payment.slipEmail` status.
 */
export const dispatchAndRecordSlipEmail = async ({ payment, slip, recipientEmail }) => {
    const emailResult = await sendPaymentSlipEmail({ slip, recipientEmail });

    payment.slipEmail = {
        status: emailResult.sent ? "sent" : "failed",
        recipient: emailResult.recipient,
        sentAt: emailResult.sent ? new Date() : null,
        messageId: emailResult.messageId,
        previewUrl: emailResult.previewUrl,
        transportMode: emailResult.transportMode,
        error: emailResult.error
    };
    await payment.save();

    return emailResult;
};
