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
            <p style="margin:0;font-size:12px;color:#666;">A plain-text copy of this payment slip is attached for your records.</p>
        </div>
    </div>`;
};
