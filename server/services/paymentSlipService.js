import PDFDocument from "pdfkit";
import { paiseToRupees } from "../utils/currency.js";
import { maskAccountNumber } from "../utils/masking.js";

const formatInrFromPaise = (paise) => {
    const rupees = paiseToRupees(paise);
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(rupees);
};

// PDFKit built-in Helvetica lacks the Unicode Rupee glyph (₹), so use "Rs. " for crisp rendering.
const formatPdfAmount = (paise) => {
    const rupees = paiseToRupees(paise);
    const num = new Intl.NumberFormat("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(rupees);
    return `Rs. ${num}`;
};

const formatDateIst = (dateValue) => {
    if (!dateValue) return "N/A";
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return String(dateValue);
    return d.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
};

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

/**
 * Builds a structured payment slip payload containing masked Shop Owner (payer)
 * and Supplier (payee) bank details, invoice/PO references, and mock attempt metadata.
 */
export const buildPaymentSlip = ({
    payment,
    invoice,
    supplier,
    purchaseOrder = null,
    user = null,
    attempt = null
}) => {
    const payerSource = payment.payerDetails || {};
    const payeeSource = payment.payeeDetails || {};

    const payer = {
        shopName:
            payerSource.shopName || user?.shopname || user?.businessName || user?.name || "Shop Owner",
        ownerName: user?.name || payerSource.accountHolderName || null,
        email: user?.email || null,
        phone: user?.phone || null,
        accountHolderName:
            payerSource.accountHolderName ||
            user?.payerBankDetails?.accountHolderName ||
            user?.name ||
            "Shop Owner",
        bankName: payerSource.bankName || user?.payerBankDetails?.bankName || "Mock Shop Bank",
        accountNumber: maskAccountNumber(
            payerSource.accountNumber || user?.payerBankDetails?.accountNumber || ""
        ),
        ifscCode: payerSource.ifscCode || user?.payerBankDetails?.ifscCode || "N/A",
        upiId: payerSource.upiId || user?.payerBankDetails?.upiId || null
    };

    const payee = {
        supplierName: supplier?.name || "Supplier",
        email: supplier?.email || null,
        phone: supplier?.phone || null,
        gstin: supplier?.gstin || null,
        accountHolderName: payeeSource.accountHolderName || supplier?.name || "Supplier",
        bankName: payeeSource.bankName || "N/A",
        accountNumber: maskAccountNumber(payeeSource.accountNumber || ""),
        ifscCode: payeeSource.ifscCode || "N/A",
        upiId: payeeSource.upiId || null
    };

    const amountPaise = payment.amountPaise;
    const amountFormatted = formatInrFromPaise(amountPaise);
    const items = Array.isArray(invoice?.items)
        ? invoice.items.map((it) => ({
              productName: it.productName,
              quantity: it.quantity,
              unitPricePaise: it.unitPricePaise,
              lineTotalPaise: Math.round(it.quantity * it.unitPricePaise),
              unitPriceFormatted: formatInrFromPaise(it.unitPricePaise),
              lineTotalFormatted: formatInrFromPaise(Math.round(it.quantity * it.unitPricePaise))
          }))
        : [];

    return {
        slipNumber: `SLIP-${String(payment._id).slice(-8).toUpperCase()}`,
        paymentId: String(payment._id),
        paymentMode: payment.paymentMode || "mock",
        paymentStatus: payment.paymentStatus,
        approvalStatus: payment.approvalStatus,
        transactionReference: attempt?.transactionReference || null,
        attemptNumber: attempt?.attemptNumber || null,
        idempotencyKey: attempt?.idempotencyKey || null,
        currency: payment.currency || "INR",
        amountPaise,
        amountRupees: paiseToRupees(amountPaise),
        amountFormatted,
        invoiceNumber: invoice?.invoiceNumber || "N/A",
        invoiceDate: invoice?.invoiceDate || null,
        dueDate: invoice?.dueDate || null,
        matchStatus: invoice?.matchStatus || null,
        poNumber: purchaseOrder?.orderNumber || null,
        approvedAt: payment.approvedAt || null,
        paidAt: payment.paidAt || attempt?.completedAt || null,
        generatedAt: new Date().toISOString(),
        payer,
        payee,
        items
    };
};

/**
 * Formats a Payment Slip as downloadable plain text.
 */
export const formatPaymentSlipText = (slip) => {
    const lines = [
        "UdyamOS — Official Payment Slip (Mock Payment Mode)",
        "================================================================",
        `Slip Number           : ${slip.slipNumber}`,
        `Transaction Reference : ${slip.transactionReference || "Pending Execution"}`,
        `Payment Status        : ${String(slip.paymentStatus || "").toUpperCase()}`,
        `Payment Mode          : Mock Payment System (${slip.paymentMode})`,
        `Paid / Settled At     : ${formatDateIst(slip.paidAt || slip.approvedAt)}`,
        `Amount Paid           : ${slip.amountFormatted} (${slip.currency})`,
        "----------------------------------------------------------------",
        "PAID FROM (SHOP OWNER):",
        `  Shop / Business     : ${slip.payer.shopName}`,
        `  Owner Name          : ${slip.payer.ownerName || "N/A"}`,
        `  Account Holder      : ${slip.payer.accountHolderName}`,
        `  Bank                : ${slip.payer.bankName}`,
        `  Account Number      : ${slip.payer.accountNumber || "N/A"}`,
        `  IFSC Code           : ${slip.payer.ifscCode}`,
        `  UPI ID              : ${slip.payer.upiId || "N/A"}`,
        "----------------------------------------------------------------",
        "PAID TO (SUPPLIER):",
        `  Supplier Name       : ${slip.payee.supplierName}`,
        `  Supplier Email      : ${slip.payee.email || "N/A"}`,
        `  GSTIN               : ${slip.payee.gstin || "N/A"}`,
        `  Account Holder      : ${slip.payee.accountHolderName}`,
        `  Bank                : ${slip.payee.bankName}`,
        `  Account Number      : ${slip.payee.accountNumber || "N/A"}`,
        `  IFSC Code           : ${slip.payee.ifscCode}`,
        `  UPI ID              : ${slip.payee.upiId || "N/A"}`,
        "----------------------------------------------------------------",
        "INVOICE & ORDER DETAILS:",
        `  Invoice Number      : ${slip.invoiceNumber}`,
        `  Purchase Order #    : ${slip.poNumber || "None"}`,
        `  Match Status        : ${slip.matchStatus || "N/A"}`,
        `  Invoice Date        : ${formatDateIst(slip.invoiceDate)}`,
        `  Due Date            : ${formatDateIst(slip.dueDate)}`
    ];

    if (slip.items.length > 0) {
        lines.push("  Line Items:");
        slip.items.forEach((it, idx) => {
            lines.push(
                `    ${idx + 1}. ${it.productName} | Qty: ${it.quantity} x ${it.unitPriceFormatted} = ${it.lineTotalFormatted}`
            );
        });
    }

    lines.push("================================================================");
    lines.push("Generated by UdyamOS — Synthetic / Mock Payment Confirmation");
    return lines.join("\n");
};

/**
 * Formats a Payment Slip as a clean HTML email body for the supplier.
 */
export const formatPaymentSlipHtml = (slip) => {
    const itemRows = slip.items
        .map(
            (it) => `
            <tr>
                <td style="padding:8px;border-bottom:1px solid #e4e4df;">${escapeHtml(it.productName)}</td>
                <td style="padding:8px;border-bottom:1px solid #e4e4df;text-align:right;">${escapeHtml(it.quantity)}</td>
                <td style="padding:8px;border-bottom:1px solid #e4e4df;text-align:right;">${escapeHtml(it.unitPriceFormatted)}</td>
                <td style="padding:8px;border-bottom:1px solid #e4e4df;text-align:right;font-weight:bold;">${escapeHtml(it.lineTotalFormatted)}</td>
            </tr>`
        )
        .join("");

    return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e4e4df;border-radius:12px;overflow:hidden;color:#111111;">
        <div style="background:#FFC914;padding:20px 24px;border-bottom:1px solid #111111;">
            <p style="margin:0;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">UdyamOS Payment Slip</p>
            <h1 style="margin:6px 0 0;font-size:22px;">${escapeHtml(slip.amountFormatted)} Paid for ${escapeHtml(slip.invoiceNumber)}</h1>
        </div>
        <div style="padding:20px 24px;background:#ffffff;">
            <p style="margin:0 0 16px;font-size:14px;">
                Hello <strong>${escapeHtml(slip.payee.supplierName)}</strong>,<br/>
                A mock payment confirmation has been issued by <strong>${escapeHtml(slip.payer.shopName)}</strong>.
            </p>
            <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;background:#f5f6f1;border-radius:8px;">
                <tr><td style="padding:8px 12px;color:#666;">Slip Number</td><td style="padding:8px 12px;font-weight:bold;">${escapeHtml(slip.slipNumber)}</td></tr>
                <tr><td style="padding:8px 12px;color:#666;">Transaction Ref</td><td style="padding:8px 12px;font-weight:bold;">${escapeHtml(slip.transactionReference || "N/A")}</td></tr>
                <tr><td style="padding:8px 12px;color:#666;">Status</td><td style="padding:8px 12px;font-weight:bold;text-transform:uppercase;">${escapeHtml(slip.paymentStatus)} (Mock)</td></tr>
                <tr><td style="padding:8px 12px;color:#666;">Paid At</td><td style="padding:8px 12px;font-weight:bold;">${escapeHtml(formatDateIst(slip.paidAt || slip.approvedAt))}</td></tr>
                <tr><td style="padding:8px 12px;color:#666;">Purchase Order</td><td style="padding:8px 12px;font-weight:bold;">${escapeHtml(slip.poNumber || "None")}</td></tr>
            </table>
            <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;">
                <tr>
                    <td style="width:50%;vertical-align:top;padding:12px;border:1px solid #e4e4df;">
                        <div style="font-size:11px;font-weight:bold;color:#666;text-transform:uppercase;">Paid From (Shop Owner)</div>
                        <div style="font-weight:bold;margin-top:4px;">${escapeHtml(slip.payer.shopName)}</div>
                        <div>${escapeHtml(slip.payer.accountHolderName)}</div>
                        <div style="color:#666;">${escapeHtml(slip.payer.bankName)} · ${escapeHtml(slip.payer.accountNumber || "N/A")}</div>
                        <div style="color:#666;">IFSC: ${escapeHtml(slip.payer.ifscCode)}</div>
                    </td>
                    <td style="width:50%;vertical-align:top;padding:12px;border:1px solid #e4e4df;">
                        <div style="font-size:11px;font-weight:bold;color:#666;text-transform:uppercase;">Paid To (Supplier)</div>
                        <div style="font-weight:bold;margin-top:4px;">${escapeHtml(slip.payee.supplierName)}</div>
                        <div>${escapeHtml(slip.payee.accountHolderName)}</div>
                        <div style="color:#666;">${escapeHtml(slip.payee.bankName)} · ${escapeHtml(slip.payee.accountNumber || "N/A")}</div>
                        <div style="color:#666;">IFSC: ${escapeHtml(slip.payee.ifscCode)}</div>
                    </td>
                </tr>
            </table>
            ${
                itemRows
                    ? `<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
                        <thead>
                            <tr style="background:#f5f6f1;text-align:left;">
                                <th style="padding:8px;">Item</th>
                                <th style="padding:8px;text-align:right;">Qty</th>
                                <th style="padding:8px;text-align:right;">Rate</th>
                                <th style="padding:8px;text-align:right;">Total</th>
                            </tr>
                        </thead>
                        <tbody>${itemRows}</tbody>
                    </table>`
                    : ""
            }
            <p style="margin:0;font-size:12px;color:#666;">A PDF copy of this payment slip is attached for your records.</p>
        </div>
    </div>`;
};

const drawKeyValueRow = (doc, x, y, label, value, maxWidth, labelWidth = 92) => {
    doc.font("Helvetica").fontSize(8.5).fillColor("#666666").text(label, x, y, {
        width: labelWidth,
        lineBreak: false
    });
    const safeValue = String(value ?? "N/A");
    const valueHeight = doc.heightOfString(safeValue, {
        width: maxWidth - labelWidth
    });
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#111111").text(safeValue, x + labelWidth, y, {
        width: maxWidth - labelWidth
    });
    return Math.max(13, valueHeight + 3);
};

/**
 * Generates a styled A4 PDF payment slip matching the UdyamOS design system.
 * Returns a Promise resolving to a Buffer.
 */
export const generatePaymentSlipPdfBuffer = (slip) =>
    new Promise((resolve, reject) => {
        const doc = new PDFDocument({
            size: "A4",
            margin: 0,
            info: {
                Title: `UdyamOS Payment Slip - ${slip.invoiceNumber || slip.slipNumber}`,
                Author: "UdyamOS",
                Subject: `Payment Slip ${slip.slipNumber}`
            }
        });

        const chunks = [];
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);

        const PAGE_W = doc.page.width; // 595.28
        const PAGE_H = doc.page.height; // 841.89
        const M = 40;
        const CONTENT_W = PAGE_W - M * 2;

        const COLORS = {
            yellow: "#FFC914",
            softYellow: "#FFF4C2",
            ink: "#111111",
            muted: "#666666",
            surface: "#F5F6F1",
            zebra: "#FAFAF7",
            border: "#E4E4DF",
            white: "#FFFFFF",
            greenBg: "#E7F6EC",
            greenText: "#166534",
            redBg: "#FEE2E2",
            redText: "#991B1B"
        };

        const statusUpper = String(slip.paymentStatus || "pending").toUpperCase();
        const isSuccess = statusUpper === "SUCCESS" || statusUpper === "PAID";
        const isFailed = statusUpper === "FAILED" || statusUpper === "CANCELLED";

        const badgeBg = isSuccess ? COLORS.ink : isFailed ? COLORS.redBg : COLORS.white;
        const badgeText = isSuccess ? COLORS.yellow : isFailed ? COLORS.redText : COLORS.ink;
        const badgeLabel = isSuccess ? "PAID (MOCK)" : `${statusUpper} (MOCK)`;

        // 1. Header Banner
        const HEADER_H = 104;
        doc.rect(0, 0, PAGE_W, HEADER_H).fill(COLORS.yellow);
        doc.rect(0, HEADER_H - 4, PAGE_W, 4).fill(COLORS.ink);

        // Brand Monogram Badge
        doc.roundedRect(M, 28, 42, 42, 10).fill(COLORS.ink);
        doc.font("Helvetica-Bold").fontSize(22).fillColor(COLORS.yellow).text("U", M, 39, {
            width: 42,
            align: "center",
            lineBreak: false
        });

        // Title & subtitle
        doc.font("Helvetica-Bold").fontSize(20).fillColor(COLORS.ink).text("UdyamOS", M + 54, 30, {
            lineBreak: false
        });
        doc.font("Helvetica-Bold")
            .fontSize(8.5)
            .fillColor(COLORS.ink)
            .text("OFFICIAL PAYMENT SLIP  ·  MOCK PAYMENT SYSTEM", M + 54, 55, {
                lineBreak: false
            });

        // Status pill & Slip ID on right
        const pillW = 118;
        const pillH = 24;
        const pillX = PAGE_W - M - pillW;
        doc.roundedRect(pillX, 29, pillW, pillH, 12).fill(badgeBg);
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor(badgeText).text(badgeLabel, pillX, 37, {
            width: pillW,
            align: "center",
            lineBreak: false
        });
        doc.font("Helvetica-Bold")
            .fontSize(9)
            .fillColor(COLORS.ink)
            .text(slip.slipNumber || "SLIP-N/A", pillX - 30, 61, {
                width: pillW + 30,
                align: "right",
                lineBreak: false
            });

        let y = HEADER_H + 26;

        // 2. Hero Amount & Transaction Summary Card
        const heroH = 98;
        doc.roundedRect(M, y, CONTENT_W, heroH, 12)
            .fillAndStroke(COLORS.surface, COLORS.border);

        const headline = isSuccess
            ? "Payment Confirmed"
            : isFailed
            ? "Payment Not Completed"
            : "Payment Pending Execution";
        doc.font("Helvetica-Bold").fontSize(13).fillColor(COLORS.ink).text(headline, M + 20, y + 18, {
            lineBreak: false
        });

        const txMetaY = y + 40;
        const metaLeftW = 285;
        let my = txMetaY;
        my += drawKeyValueRow(
            doc,
            M + 20,
            my,
            "Transaction Ref",
            slip.transactionReference || "Pending Execution",
            metaLeftW,
            88
        );
        my += drawKeyValueRow(
            doc,
            M + 20,
            my,
            "Settled / Date",
            formatDateIst(slip.paidAt || slip.approvedAt || slip.generatedAt),
            metaLeftW,
            88
        );
        drawKeyValueRow(
            doc,
            M + 20,
            my,
            "Purchase Order",
            slip.poNumber || "None linked",
            metaLeftW,
            88
        );

        // Vertical divider inside hero card
        doc.moveTo(PAGE_W - M - 190, y + 16)
            .lineTo(PAGE_W - M - 190, y + heroH - 16)
            .strokeColor(COLORS.border)
            .lineWidth(1)
            .stroke();

        // Amount right side
        doc.font("Helvetica-Bold")
            .fontSize(8)
            .fillColor(COLORS.muted)
            .text("TOTAL AMOUNT", PAGE_W - M - 178, y + 22, {
                width: 158,
                align: "right",
                lineBreak: false
            });
        doc.font("Helvetica-Bold")
            .fontSize(22)
            .fillColor(COLORS.ink)
            .text(formatPdfAmount(slip.amountPaise), PAGE_W - M - 182, y + 38, {
                width: 162,
                align: "right",
                lineBreak: false
            });
        doc.font("Helvetica")
            .fontSize(8.5)
            .fillColor(COLORS.muted)
            .text(
                `Currency: ${slip.currency || "INR"}  ·  Mode: Mock`,
                PAGE_W - M - 178,
                y + 68,
                { width: 158, align: "right", lineBreak: false }
            );

        y += heroH + 20;

        // 3. Party Details (Two-column cards: Paid From & Paid To)
        const colGap = 16;
        const cardW = (CONTENT_W - colGap) / 2;
        const cardInnerW = cardW - 28;
        const cardH = 148;

        // Left Card: Paid From (Shop Owner)
        doc.roundedRect(M, y, cardW, cardH, 10).fillAndStroke(COLORS.surface, COLORS.border);
        doc.save();
        doc.roundedRect(M, y, cardW, cardH, 10).clip();
        doc.rect(M, y, cardW, 5).fill(COLORS.yellow);
        doc.restore();

        doc.font("Helvetica-Bold")
            .fontSize(7.5)
            .fillColor(COLORS.muted)
            .text("PAID FROM  (SHOP OWNER)", M + 14, y + 16, { lineBreak: false });
        doc.font("Helvetica-Bold")
            .fontSize(12)
            .fillColor(COLORS.ink)
            .text(slip.payer?.shopName || "Shop Owner", M + 14, y + 29, {
                width: cardInnerW,
                lineBreak: false,
                ellipsis: true
            });

        let py = y + 51;
        py += drawKeyValueRow(
            doc,
            M + 14,
            py,
            "Holder",
            slip.payer?.accountHolderName || "N/A",
            cardInnerW,
            62
        );
        py += drawKeyValueRow(doc, M + 14, py, "Bank", slip.payer?.bankName || "N/A", cardInnerW, 62);
        py += drawKeyValueRow(
            doc,
            M + 14,
            py,
            "Account #",
            slip.payer?.accountNumber || "N/A",
            cardInnerW,
            62
        );
        py += drawKeyValueRow(doc, M + 14, py, "IFSC", slip.payer?.ifscCode || "N/A", cardInnerW, 62);
        if (slip.payer?.upiId) {
            py += drawKeyValueRow(doc, M + 14, py, "UPI ID", slip.payer.upiId, cardInnerW, 62);
        }
        if (slip.payer?.email) {
            drawKeyValueRow(doc, M + 14, py, "Email", slip.payer.email, cardInnerW, 62);
        }

        // Right Card: Paid To (Supplier)
        const rightX = M + cardW + colGap;
        doc.roundedRect(rightX, y, cardW, cardH, 10).fillAndStroke(COLORS.surface, COLORS.border);
        doc.save();
        doc.roundedRect(rightX, y, cardW, cardH, 10).clip();
        doc.rect(rightX, y, cardW, 5).fill(COLORS.ink);
        doc.restore();

        doc.font("Helvetica-Bold")
            .fontSize(7.5)
            .fillColor(COLORS.muted)
            .text("PAID TO  (SUPPLIER)", rightX + 14, y + 16, { lineBreak: false });
        doc.font("Helvetica-Bold")
            .fontSize(12)
            .fillColor(COLORS.ink)
            .text(slip.payee?.supplierName || "Supplier", rightX + 14, y + 29, {
                width: cardInnerW,
                lineBreak: false,
                ellipsis: true
            });

        let sy = y + 51;
        sy += drawKeyValueRow(
            doc,
            rightX + 14,
            sy,
            "Holder",
            slip.payee?.accountHolderName || "N/A",
            cardInnerW,
            62
        );
        sy += drawKeyValueRow(
            doc,
            rightX + 14,
            sy,
            "Bank",
            slip.payee?.bankName || "N/A",
            cardInnerW,
            62
        );
        sy += drawKeyValueRow(
            doc,
            rightX + 14,
            sy,
            "Account #",
            slip.payee?.accountNumber || "N/A",
            cardInnerW,
            62
        );
        sy += drawKeyValueRow(
            doc,
            rightX + 14,
            sy,
            "IFSC",
            slip.payee?.ifscCode || "N/A",
            cardInnerW,
            62
        );
        if (slip.payee?.upiId) {
            sy += drawKeyValueRow(
                doc,
                rightX + 14,
                sy,
                "UPI ID",
                slip.payee.upiId,
                cardInnerW,
                62
            );
        }
        if (slip.payee?.email) {
            drawKeyValueRow(doc, rightX + 14, sy, "Email", slip.payee.email, cardInnerW, 62);
        }

        y += cardH + 22;

        // 4. Invoice Reference Strip
        doc.font("Helvetica-Bold")
            .fontSize(9)
            .fillColor(COLORS.ink)
            .text("INVOICE BREAKDOWN", M, y, { lineBreak: false });
        y += 14;

        const stripH = 40;
        doc.roundedRect(M, y, CONTENT_W, stripH, 8).fillAndStroke(COLORS.white, COLORS.border);
        const colW = CONTENT_W / 4;
        const invMeta = [
            { label: "INVOICE NUMBER", value: slip.invoiceNumber || "N/A" },
            { label: "INVOICE DATE", value: slip.invoiceDate ? formatDateIst(slip.invoiceDate).split(",")[0] : "N/A" },
            { label: "DUE DATE", value: slip.dueDate ? formatDateIst(slip.dueDate).split(",")[0] : "N/A" },
            { label: "MATCH STATUS", value: String(slip.matchStatus || "N/A").replace(/_/g, " ").toUpperCase() }
        ];
        invMeta.forEach((entry, idx) => {
            const cx = M + idx * colW + 12;
            doc.font("Helvetica-Bold")
                .fontSize(6.8)
                .fillColor(COLORS.muted)
                .text(entry.label, cx, y + 9, { width: colW - 18, lineBreak: false });
            doc.font("Helvetica-Bold")
                .fontSize(9)
                .fillColor(COLORS.ink)
                .text(entry.value, cx, y + 21, {
                    width: colW - 18,
                    lineBreak: false,
                    ellipsis: true
                });
        });

        y += stripH + 14;

        // 5. Line Items Table
        const drawTableHeader = (topY) => {
            doc.roundedRect(M, topY, CONTENT_W, 26, 5).fill(COLORS.ink);
            doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.white);
            doc.text("#", M + 12, topY + 9, { width: 24, lineBreak: false });
            doc.text("ITEM DESCRIPTION", M + 38, topY + 9, { width: 225, lineBreak: false });
            doc.text("QTY", M + 270, topY + 9, { width: 55, align: "right", lineBreak: false });
            doc.text("UNIT PRICE", M + 335, topY + 9, { width: 82, align: "right", lineBreak: false });
            doc.text("LINE TOTAL", M + 423, topY + 9, { width: 80, align: "right", lineBreak: false });
            return topY + 26;
        };

        y = drawTableHeader(y);

        const items = Array.isArray(slip.items) ? slip.items : [];
        if (items.length === 0) {
            doc.rect(M, y, CONTENT_W, 28).fillAndStroke(COLORS.white, COLORS.border);
            doc.font("Helvetica")
                .fontSize(9)
                .fillColor(COLORS.muted)
                .text("No line items recorded.", M + 12, y + 9, { lineBreak: false });
            y += 28;
        } else {
            items.forEach((it, idx) => {
                const desc = String(it.productName || "Item");
                const descH = doc.heightOfString(desc, { width: 225 });
                const rowH = Math.max(26, descH + 12);

                if (y + rowH > PAGE_H - 150) {
                    doc.addPage();
                    y = 40;
                    y = drawTableHeader(y);
                }

                const bg = idx % 2 === 0 ? COLORS.white : COLORS.zebra;
                doc.rect(M, y, CONTENT_W, rowH).fill(bg);
                doc.moveTo(M, y + rowH)
                    .lineTo(M + CONTENT_W, y + rowH)
                    .strokeColor(COLORS.border)
                    .lineWidth(0.75)
                    .stroke();

                doc.font("Helvetica")
                    .fontSize(9)
                    .fillColor(COLORS.muted)
                    .text(String(idx + 1), M + 12, y + 8, { width: 24, lineBreak: false });
                doc.font("Helvetica-Bold")
                    .fontSize(9)
                    .fillColor(COLORS.ink)
                    .text(desc, M + 38, y + 8, { width: 225 });
                doc.font("Helvetica")
                    .fontSize(9)
                    .fillColor(COLORS.ink)
                    .text(String(it.quantity), M + 270, y + 8, {
                        width: 55,
                        align: "right",
                        lineBreak: false
                    });
                doc.font("Helvetica")
                    .fontSize(9)
                    .fillColor(COLORS.ink)
                    .text(formatPdfAmount(it.unitPricePaise), M + 335, y + 8, {
                        width: 82,
                        align: "right",
                        lineBreak: false
                    });
                doc.font("Helvetica-Bold")
                    .fontSize(9)
                    .fillColor(COLORS.ink)
                    .text(formatPdfAmount(it.lineTotalPaise), M + 423, y + 8, {
                        width: 80,
                        align: "right",
                        lineBreak: false
                    });

                y += rowH;
            });
        }

        // Totals Summary Box
        y += 12;
        if (y + 110 > PAGE_H - 60) {
            doc.addPage();
            y = 40;
        }
        const totalBoxW = 240;
        const totalBoxX = M + CONTENT_W - totalBoxW;
        doc.roundedRect(totalBoxX, y, totalBoxW, 42, 8)
            .fillAndStroke(COLORS.softYellow, COLORS.ink);
        doc.font("Helvetica-Bold")
            .fontSize(9.5)
            .fillColor(COLORS.ink)
            .text(isSuccess ? "TOTAL PAID" : "TOTAL AMOUNT", totalBoxX + 14, y + 16, {
                width: 90,
                lineBreak: false
            });
        doc.font("Helvetica-Bold")
            .fontSize(13.5)
            .fillColor(COLORS.ink)
            .text(formatPdfAmount(slip.amountPaise), totalBoxX + 100, y + 14, {
                width: totalBoxW - 114,
                align: "right",
                lineBreak: false
            });

        y += 62;

        // 6. Verification & Compliance Callout
        doc.roundedRect(M, y, CONTENT_W, 46, 8).fillAndStroke(COLORS.surface, COLORS.border);
        doc.save();
        doc.roundedRect(M, y, CONTENT_W, 46, 8).clip();
        doc.rect(M, y, 5, 46).fill(COLORS.yellow);
        doc.restore();
        doc.font("Helvetica-Bold")
            .fontSize(8.5)
            .fillColor(COLORS.ink)
            .text("Verified by UdyamOS Deterministic Controls", M + 18, y + 10, {
                lineBreak: false
            });
        doc.font("Helvetica")
            .fontSize(8)
            .fillColor(COLORS.muted)
            .text(
                "Invoice totals, duplicate prevention, PO matching, supplier bank verification, and atomic weekly budget reservation were validated server-side. Account numbers are masked for security.",
                M + 18,
                y + 23,
                { width: CONTENT_W - 30 }
            );

        // 7. Footer (anchored near bottom of current page)
        const footerY = PAGE_H - 52;
        doc.moveTo(M, footerY)
            .lineTo(PAGE_W - M, footerY)
            .strokeColor(COLORS.border)
            .lineWidth(0.75)
            .stroke();
        doc.font("Helvetica")
            .fontSize(7.5)
            .fillColor(COLORS.muted)
            .text(
                "UdyamOS — Synthetic / Mock Payment Confirmation (No real banking credentials or transfers were used).",
                M,
                footerY + 10,
                { width: CONTENT_W - 130, lineBreak: false }
            );
        doc.font("Helvetica-Bold")
            .fontSize(7.5)
            .fillColor(COLORS.ink)
            .text(`Generated: ${formatDateIst(slip.generatedAt)}`, PAGE_W - M - 160, footerY + 10, {
                width: 160,
                align: "right",
                lineBreak: false
            });

        doc.end();
    });
