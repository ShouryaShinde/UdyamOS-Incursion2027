import nodemailer from "nodemailer";
import {
    formatPaymentSlipHtml,
    formatPaymentSlipText,
    generatePaymentSlipPdfBuffer
} from "./paymentSlipService.js";

let cachedEtherealAccount = null;

const createTransporter = async () => {
    const host = process.env.SMTP_HOST?.trim();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = process.env.SMTP_SECURE === "true" || port === 465;

    if (host && user && pass) {
        return {
            mode: "smtp",
            from: process.env.SMTP_FROM || user,
            transporter: nodemailer.createTransport({
                host,
                port,
                secure,
                auth: { user, pass }
            })
        };
    }

    // Optional Ethereal test inbox when no SMTP credentials are configured
    if (process.env.EMAIL_USE_ETHEREAL === "true") {
        try {
            if (!cachedEtherealAccount) {
                cachedEtherealAccount = await nodemailer.createTestAccount();
            }
            return {
                mode: "ethereal",
                from: process.env.SMTP_FROM || cachedEtherealAccount.user,
                transporter: nodemailer.createTransport({
                    host: cachedEtherealAccount.smtp.host,
                    port: cachedEtherealAccount.smtp.port,
                    secure: cachedEtherealAccount.smtp.secure,
                    auth: {
                        user: cachedEtherealAccount.user,
                        pass: cachedEtherealAccount.pass
                    }
                })
            };
        } catch (err) {
            console.warn("[UdyamOS] Ethereal account creation failed, falling back to mock JSON email:", err?.message);
        }
    }

    return {
        mode: "mock_preview",
        from: process.env.SMTP_FROM || "noreply@udyamos.local",
        transporter: nodemailer.createTransport({ jsonTransport: true })
    };
};

/**
 * Sends a Payment Slip email to the supplier's email address with both HTML body and .txt attachment.
 * Never exposes full bank account numbers (uses masked slip fields).
 */
export const sendPaymentSlipEmail = async ({ slip, recipientEmail }) => {
    if (!recipientEmail || typeof recipientEmail !== "string" || !recipientEmail.trim()) {
        return {
            sent: false,
            recipient: null,
            transportMode: null,
            messageId: null,
            previewUrl: null,
            error: "Supplier email address is not configured"
        };
    }

    const to = recipientEmail.trim().toLowerCase();
    const safeInv = String(slip.invoiceNumber || slip.slipNumber || "payment")
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-");

    try {
        const { mode, from, transporter } = await createTransporter();

        // Never claim an email was sent when no real SMTP or Ethereal transport is configured
        if (mode === "mock_preview") {
            return {
                sent: false,
                recipient: to,
                transportMode: "unconfigured",
                messageId: null,
                previewUrl: null,
                error: "Email not sent: configure SMTP_HOST, SMTP_USER, and SMTP_PASS (or EMAIL_USE_ETHEREAL=true) in server/.env and restart the backend server."
            };
        }

        const textBody = formatPaymentSlipText(slip);
        const htmlBody = formatPaymentSlipHtml(slip);
        const pdfBuffer = await generatePaymentSlipPdfBuffer(slip);
        const safeSenderName = String(slip.payer?.shopName || "UdyamOS")
            .replace(/[\r\n"]/g, "")
            .trim();

        const info = await transporter.sendMail({
            from: `"${safeSenderName} via UdyamOS" <${from}>`,
            to,
            subject: `Payment Slip ${slip.slipNumber} — ${slip.amountFormatted} for Invoice ${slip.invoiceNumber}`,
            text: textBody,
            html: htmlBody,
            attachments: [
                {
                    filename: `payment-slip-${safeInv}.pdf`,
                    content: pdfBuffer,
                    contentType: "application/pdf"
                }
            ]
        });

        if (Array.isArray(info.rejected) && info.rejected.length > 0) {
            return {
                sent: false,
                recipient: to,
                transportMode: mode,
                messageId: info.messageId || null,
                previewUrl: null,
                error: `Mail server rejected recipient: ${info.rejected.join(", ")}`
            };
        }

        const previewUrl =
            mode === "ethereal" ? nodemailer.getTestMessageUrl(info) || null : null;

        return {
            sent: true,
            recipient: to,
            transportMode: mode,
            messageId: info.messageId || null,
            previewUrl,
            error: null
        };
    } catch (err) {
        console.error("[UdyamOS] Email slip dispatch error:", err?.message || err);
        return {
            sent: false,
            recipient: to,
            transportMode: null,
            messageId: null,
            previewUrl: null,
            error: err?.message || "Failed to send payment slip email"
        };
    }
};
