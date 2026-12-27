import crypto from "crypto";
import path from "path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import s3 from "../config/s3config.js";
import { AppError } from "../utils/AppError.js";

const MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf"
};

const DEFAULT_SIGNED_URL_EXPIRY_SECONDS = 900; // 15 minutes

function getBucketAndRegion() {
    const bucket = process.env.AWS_S3_BUCKET?.trim();
    const region = process.env.AWS_REGION?.trim();
    if (!bucket || !region) {
        throw new AppError(
            503,
            "AWS S3 is not configured. Set AWS_REGION and AWS_S3_BUCKET in server/.env and restart the server."
        );
    }
    return { bucket, region };
}

function sanitizeBaseName(originalname = "invoice") {
    const rawExt = path.extname(originalname).toLowerCase();
    const base = path.basename(originalname, rawExt);
    const cleaned =
        base
            .replace(/[^a-zA-Z0-9_-]+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 60) || "invoice";
    return { cleaned, rawExt };
}

export function buildInvoiceS3Key({ shopOwnerId, originalname = "invoice", mimetype = "" }) {
    const { cleaned, rawExt } = sanitizeBaseName(originalname);
    const safeExt = MIME_TO_EXT[mimetype] || rawExt || ".bin";
    const idPrefix = shopOwnerId ? String(shopOwnerId) : "shared";
    const uniqueId = crypto.randomUUID().slice(0, 8);
    return `invoices/${idPrefix}/${Date.now()}-${uniqueId}-${cleaned}${safeExt}`;
}

/**
 * Uploads an invoice Buffer from Multer memoryStorage to AWS S3 and returns its S3 object key
 * along with a temporary presigned GET URL for immediate UI preview.
 */
export async function uploadInvoiceToS3({
    buffer,
    mimetype,
    originalname = "invoice",
    shopOwnerId
}) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw new AppError(400, "Uploaded invoice file buffer is empty.");
    }

    const { bucket } = getBucketAndRegion();
    const key = buildInvoiceS3Key({ shopOwnerId, originalname, mimetype });

    try {
        await s3.send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: buffer,
                ContentType: mimetype || "application/octet-stream"
            })
        );
    } catch (err) {
        if (err instanceof AppError) throw err;
        throw new AppError(
            502,
            `Failed to upload invoice file to AWS S3: ${err?.message || "unknown S3 error"}`
        );
    }

    const signedUrl = await getInvoicePresignedUrl(key);
    return { bucket, key, signedUrl };
}

/**
 * Generates a temporary presigned GET URL for an S3 key.
 * Legacy `/uploads/...` paths and full `http(s)://` URLs are returned untouched.
 */
export async function getInvoicePresignedUrl(
    storedKeyOrUrl,
    expiresIn = DEFAULT_SIGNED_URL_EXPIRY_SECONDS
) {
    if (!storedKeyOrUrl || typeof storedKeyOrUrl !== "string") return null;
    const trimmed = storedKeyOrUrl.trim();
    if (!trimmed) return null;

    if (
        trimmed.startsWith("/uploads/") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://")
    ) {
        return trimmed;
    }

    const bucket = process.env.AWS_S3_BUCKET?.trim();
    const region = process.env.AWS_REGION?.trim();
    if (!bucket || !region) {
        return null;
    }

    const command = new GetObjectCommand({
        Bucket: bucket,
        Key: trimmed
    });

    return getSignedUrl(s3, command, { expiresIn });
}

/**
 * Attaches `invoiceImageSignedUrl` for client rendering while keeping `invoiceImageUrl`
 * strictly as the S3 image key stored in MongoDB.
 */
export async function attachSignedUrlToInvoice(invoiceDoc) {
    if (!invoiceDoc) return invoiceDoc;
    const obj = typeof invoiceDoc.toObject === "function" ? invoiceDoc.toObject() : { ...invoiceDoc };

    if (obj.invoiceImageUrl) {
        try {
            obj.invoiceImageSignedUrl = await getInvoicePresignedUrl(obj.invoiceImageUrl);
        } catch (err) {
            console.warn("[UdyamOS] Could not sign invoice image URL:", err?.message || err);
            obj.invoiceImageSignedUrl = null;
        }
    } else {
        obj.invoiceImageSignedUrl = null;
    }

    return obj;
}

export async function attachSignedUrlsToInvoices(invoiceDocs) {
    if (!Array.isArray(invoiceDocs)) return [];
    return Promise.all(invoiceDocs.map((doc) => attachSignedUrlToInvoice(doc)));
}

export async function deleteInvoiceFromS3(key) {
    if (!key || typeof key !== "string") return false;
    if (key.startsWith("/uploads/") || key.startsWith("http://") || key.startsWith("https://")) {
        return false;
    }
    const { bucket } = getBucketAndRegion();
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return true;
}
