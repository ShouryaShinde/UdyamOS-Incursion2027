import AuditLog from "../models/AuditLog.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const listAuditLogs = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const {
        entityType,
        entityId,
        action,
        severity,
        page = 1,
        limit = 50
    } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (entityType) filter.entityType = entityType;
    if (entityId) filter.entityId = entityId;
    if (action) filter.action = action;
    if (severity) filter.severity = severity;

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
        AuditLog.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        AuditLog.countDocuments(filter)
    ]);

    res.status(200).json({
        success: true,
        page,
        limit,
        total,
        logs
    });
});
