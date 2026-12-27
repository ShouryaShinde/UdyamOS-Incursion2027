import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Supplier from "../models/Supplier.js";
import { recordAuditLog } from "../services/auditService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { maskAccountNumber, sanitizeSupplier } from "../utils/masking.js";

export const createSupplier = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const {
        name,
        email,
        phone,
        bankDetails,
        address,
        gstin,
        markVerified = false,
        verificationReason = "Initial supplier onboarding"
    } = req.body;

    const now = new Date();
    const initialHistoryEntry = {
        accountHolderName: bankDetails.accountHolderName,
        accountNumber: bankDetails.accountNumber,
        ifscCode: bankDetails.ifscCode,
        bankName: bankDetails.bankName,
        upiId: bankDetails.upiId ?? null,
        verificationStatus: markVerified ? "verified" : "pending",
        changedAt: now,
        verifiedAt: markVerified ? now : null,
        changedBy: shopOwnerId,
        reason: verificationReason
    };

    const supplier = await Supplier.create({
        name,
        email,
        phone,
        bankDetails,
        address,
        gstin,
        isVerified: Boolean(markVerified),
        bankDetailsVerifiedAt: markVerified ? now : null,
        userId: shopOwnerId,
        bankDetailsHistory: [initialHistoryEntry]
    });

    if (markVerified) {
        await recordAuditLog({
            shopOwnerId,
            actorType: "user",
            actorId: shopOwnerId,
            action: "BANK_DETAILS_CHANGED",
            entityType: "Supplier",
            entityId: supplier._id,
            description: `Supplier '${supplier.name}' onboarded with verified bank account ${maskAccountNumber(bankDetails.accountNumber)}.`,
            metadata: {
                verificationStatus: "verified",
                ifscCode: bankDetails.ifscCode,
                accountNumber: bankDetails.accountNumber
            },
            severity: "info"
        });
    }

    res.status(201).json({
        success: true,
        supplier: sanitizeSupplier(supplier)
    });
});

export const listSuppliers = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { isActive, isVerified } = req.validatedQuery || {};

    const filter = { userId: shopOwnerId };
    if (typeof isActive === "boolean") filter.isActive = isActive;
    if (typeof isVerified === "boolean") filter.isVerified = isVerified;

    const suppliers = await Supplier.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        count: suppliers.length,
        suppliers: suppliers.map(sanitizeSupplier)
    });
});

export const getSupplierById = asyncHandler(async (req, res) => {
    const supplier = await Supplier.findOne({
        _id: req.params.id,
        userId: req.user._id
    });

    if (!supplier) {
        throw new AppError(404, "Supplier not found");
    }

    res.status(200).json({
        success: true,
        supplier: sanitizeSupplier(supplier)
    });
});

export const updateSupplier = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const allowedFields = ["name", "email", "phone", "address", "gstin", "isActive"];
    const updates = {};

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            if ((field === "phone" || field === "gstin") && req.body[field] === "") {
                updates[field] = undefined;
            } else {
                updates[field] = req.body[field];
            }
        }
    }

    const unsetFields = {};
    for (const field of ["phone", "gstin"]) {
        if (field in updates && (updates[field] === undefined || updates[field] === null)) {
            delete updates[field];
            unsetFields[field] = "";
        }
    }

    const mongoUpdate = {};
    if (Object.keys(updates).length > 0) mongoUpdate.$set = updates;
    if (Object.keys(unsetFields).length > 0) mongoUpdate.$unset = unsetFields;

    const supplier = await Supplier.findOneAndUpdate(
        { _id: req.params.id, userId: shopOwnerId },
        Object.keys(mongoUpdate).length > 0 ? mongoUpdate : { $set: {} },
        { new: true, runValidators: true }
    );

    if (!supplier) {
        throw new AppError(404, "Supplier not found");
    }

    await recordAuditLog({
        shopOwnerId,
        actorType: "user",
        actorId: shopOwnerId,
        action: "SUPPLIER_UPDATED",
        entityType: "Supplier",
        entityId: supplier._id,
        description: `Updated details for supplier '${supplier.name}'.`,
        metadata: { updatedFields: Object.keys(updates).concat(Object.keys(unsetFields)) },
        severity: "info"
    });

    res.status(200).json({
        success: true,
        supplier: sanitizeSupplier(supplier)
    });
});

export const deleteSupplier = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const supplier = await Supplier.findOne({
        _id: req.params.id,
        userId: shopOwnerId
    });

    if (!supplier) {
        throw new AppError(404, "Supplier not found");
    }

    const [hasInvoices, hasOrders, hasPayments] = await Promise.all([
        Invoice.exists({ shopOwnerId, supplierId: supplier._id }),
        PurchaseOrder.exists({ shopOwnerId, supplierId: supplier._id }),
        Payment.exists({ shopOwnerId, supplierId: supplier._id })
    ]);

    if (hasInvoices || hasOrders || hasPayments) {
        throw new AppError(
            409,
            `Cannot delete supplier '${supplier.name}' because it is linked to existing invoices, purchase orders, or payments. Edit the supplier and mark it inactive instead.`
        );
    }

    await Supplier.deleteOne({ _id: supplier._id, userId: shopOwnerId });

    await recordAuditLog({
        shopOwnerId,
        actorType: "user",
        actorId: shopOwnerId,
        action: "SUPPLIER_DELETED",
        entityType: "Supplier",
        entityId: supplier._id,
        description: `Deleted supplier '${supplier.name}'.`,
        metadata: { supplierName: supplier.name, email: supplier.email },
        severity: "warning"
    });

    res.status(200).json({
        success: true,
        deleted: true,
        id: supplier._id
    });
});

/**
 * Proposes new bank details for a supplier as a 'pending' history entry.
 * Never overwrites current verified bankDetails until explicitly approved.
 */
export const proposeBankDetailsChange = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { accountHolderName, accountNumber, ifscCode, bankName, upiId, reason } = req.body;

    const supplier = await Supplier.findOne({
        _id: req.params.id,
        userId: shopOwnerId
    });

    if (!supplier) {
        throw new AppError(404, "Supplier not found");
    }

    supplier.bankDetailsHistory.push({
        accountHolderName,
        accountNumber,
        ifscCode,
        bankName,
        upiId: upiId ?? null,
        verificationStatus: "pending",
        changedAt: new Date(),
        verifiedAt: null,
        changedBy: shopOwnerId,
        reason: reason || "Bank details update requested"
    });

    await supplier.save();

    const latestEntry = supplier.bankDetailsHistory[supplier.bankDetailsHistory.length - 1];

    await recordAuditLog({
        shopOwnerId,
        actorType: "user",
        actorId: shopOwnerId,
        action: "BANK_DETAILS_CHANGED",
        entityType: "Supplier",
        entityId: supplier._id,
        description: `Pending bank-detail change recorded for supplier '${supplier.name}' (${maskAccountNumber(accountNumber)}). Existing verified details remain unchanged until reviewed.`,
        metadata: {
            historyEntryId: latestEntry._id,
            verificationStatus: "pending",
            ifscCode: latestEntry.ifscCode,
            accountNumber
        },
        severity: "warning"
    });

    res.status(201).json({
        success: true,
        message: "Bank detail change recorded as pending review",
        historyEntryId: latestEntry._id,
        supplier: sanitizeSupplier(supplier)
    });
});

/**
 * Owner explicitly verifies or rejects a pending bankDetailsHistory entry.
 */
export const reviewBankDetailsChange = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { id, historyId } = req.params;
    const { decision, reason } = req.body; // 'verified' | 'rejected'

    const supplier = await Supplier.findOne({ _id: id, userId: shopOwnerId });
    if (!supplier) {
        throw new AppError(404, "Supplier not found");
    }

    const entry = supplier.bankDetailsHistory.id(historyId);
    if (!entry) {
        throw new AppError(404, "Bank-detail history entry not found");
    }

    if (entry.verificationStatus !== "pending") {
        throw new AppError(409, `Bank-detail entry has already been ${entry.verificationStatus}`);
    }

    const now = new Date();
    entry.verificationStatus = decision;
    if (reason) {
        entry.reason = reason;
    }

    if (decision === "verified") {
        entry.verifiedAt = now;
        supplier.bankDetails = {
            accountHolderName: entry.accountHolderName,
            accountNumber: entry.accountNumber,
            ifscCode: entry.ifscCode,
            bankName: entry.bankName,
            upiId: entry.upiId ?? null
        };
        supplier.bankDetailsVerifiedAt = now;
        supplier.isVerified = true;
    }

    await supplier.save();

    await recordAuditLog({
        shopOwnerId,
        actorType: "user",
        actorId: shopOwnerId,
        action: "BANK_DETAILS_CHANGED",
        entityType: "Supplier",
        entityId: supplier._id,
        description:
            decision === "verified"
                ? `Verified updated bank details (${maskAccountNumber(entry.accountNumber)}) for supplier '${supplier.name}'.`
                : `Rejected pending bank-detail change (${maskAccountNumber(entry.accountNumber)}) for supplier '${supplier.name}'.`,
        metadata: {
            historyEntryId: entry._id,
            verificationStatus: decision,
            accountNumber: entry.accountNumber
        },
        severity: decision === "verified" ? "info" : "warning"
    });

    res.status(200).json({
        success: true,
        supplier: sanitizeSupplier(supplier)
    });
});
