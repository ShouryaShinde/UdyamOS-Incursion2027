import AuditLog from "../models/AuditLog.js";
import { maskAccountNumber } from "../utils/masking.js";

const SENSITIVE_KEYS = new Set([
    "password",
    "token",
    "secret",
    "jwt",
    "authorization"
]);

const sanitizeMetadata = (value) => {
    if (value === null || value === undefined) return value;
    if (Array.isArray(value)) return value.map(sanitizeMetadata);
    if (typeof value !== "object") return value;

    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
        const lower = key.toLowerCase();
        if (SENSITIVE_KEYS.has(lower)) {
            continue;
        }
        if (lower === "accountnumber" && typeof val === "string") {
            cleaned[key] = maskAccountNumber(val);
            continue;
        }
        cleaned[key] = sanitizeMetadata(val);
    }
    return cleaned;
};

/**
 * Writes an append-only audit entry while stripping sensitive fields and masking account numbers.
 */
export const recordAuditLog = async ({
    shopOwnerId,
    actorType = "system",
    actorId = null,
    action,
    entityType,
    entityId,
    description,
    metadata = {},
    severity = "info",
    session = null
}) => {
    const payload = {
        shopOwnerId,
        actorType,
        actorId,
        action,
        entityType,
        entityId,
        description,
        metadata: sanitizeMetadata(metadata),
        severity
    };

    if (session) {
        const [created] = await AuditLog.create([payload], { session });
        return created;
    }

    return AuditLog.create(payload);
};
