import AuditLog from "../models/AuditLog.js";
import Invoice from "../models/Invoice.js";
import Product from "../models/Product.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Supplier from "../models/Supplier.js";
import { getWeekBudgetDoc } from "../services/budgetService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeWeeklySalesIst } from "./salesController.js";

const formatInrFromPaise = (paise) => {
    const rupees = (Number(paise) || 0) / 100;
    return `₹${rupees.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

export const askAssistantController = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const question = String(req.body?.question || "").trim();
    const q = question.toLowerCase();

    if (/budget|limit|spend|spent|cap|reserve|बजट/.test(q)) {
        const { budget } = await getWeekBudgetDoc(shopOwnerId, new Date());
        if (!budget) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "You have not set a weekly budget limit for this week yet. Set one on the Invoices page.",
                highlight: null
            });
        }
        const avail =
            budget.budgetLimitPaise - budget.reservedAmountPaise - budget.spentAmountPaise;
        return res.status(200).json({
            success: true,
            answered: true,
            text: `Weekly limit: ${formatInrFromPaise(budget.budgetLimitPaise)}. Spent: ${formatInrFromPaise(budget.spentAmountPaise)}. Reserved: ${formatInrFromPaise(budget.reservedAmountPaise)}. Available: ${formatInrFromPaise(Math.max(0, avail))}.`,
            highlight: null
        });
    }

    if (/low|stock|inventory|product|item|reorder|available|कम|कमी|स्टॉक/.test(q)) {
        const products = await Product.find({ shopOwnerId }).sort({ quantity: 1 });
        if (products.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "You haven't added any products yet. Add opening stock or purchases on the Stock page first.",
                highlight: null
            });
        }

        const matchedProduct = products.find((p) =>
            q.includes(p.productName.toLowerCase())
        );
        if (matchedProduct) {
            const isLow = matchedProduct.quantity <= matchedProduct.reorderLevel;
            return res.status(200).json({
                success: true,
                answered: true,
                text: `${matchedProduct.productName} has ${matchedProduct.quantity} ${matchedProduct.unit} in stock (reorder at ${matchedProduct.reorderLevel} ${matchedProduct.unit}). Price: ${formatInrFromPaise(matchedProduct.unitPricePaise)}.`,
                highlight: isLow ? "Running low — consider restocking." : null
            });
        }

        const lowItems = products.filter((p) => p.quantity <= p.reorderLevel);
        if (lowItems.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: `All ${products.length} products are above their reorder level right now.`,
                highlight: "No low-stock items."
            });
        }

        const preview = lowItems
            .slice(0, 5)
            .map((p) => `${p.productName} (${p.quantity} ${p.unit})`)
            .join(", ");
        return res.status(200).json({
            success: true,
            answered: true,
            text: `${lowItems.length} ${lowItems.length === 1 ? "product is" : "products are"} running low: ${preview}${lowItems.length > 5 ? ` and ${lowItems.length - 5} more` : ""}.`,
            highlight: "Reorder soon to avoid running out."
        });
    }

    if (/sale|revenue|sold|today|week|earning|बिक्री|विक्री/.test(q)) {
        const sales = await computeWeeklySalesIst(shopOwnerId, new Date());
        const weekTotalPaise = sales.weeklySales.reduce((s, d) => s + d.amountPaise, 0);
        if (weekTotalPaise === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "No sales have been recorded this week yet (Asia/Kolkata). Record a sale from the Dashboard or Stock page.",
                highlight: null
            });
        }
        const bestDay = [...sales.weeklySales].sort((a, b) => b.amountPaise - a.amountPaise)[0];
        return res.status(200).json({
            success: true,
            answered: true,
            text: `Sales today: ${formatInrFromPaise(sales.salesTodayPaise)}. Total this week: ${formatInrFromPaise(weekTotalPaise)}. Highest day: ${bestDay.day} (${formatInrFromPaise(bestDay.amountPaise)}).`,
            highlight: null
        });
    }

    if (/invoice|bill|pending|approval|flag|hold|check|मंज़ूरी|बिल/.test(q)) {
        const invoices = await Invoice.find({ shopOwnerId })
            .populate("supplierId", "name")
            .sort({ createdAt: -1 });
        if (invoices.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "You have no invoices saved yet. Upload your first supplier bill to get started.",
                highlight: null
            });
        }
        const pending = invoices.filter((i) => i.paymentStatus === "pending_approval");
        const unconfirmedStock = invoices.filter((i) => !i.stockConfirmedAt);
        if (pending.length > 0) {
            const summary = pending
                .slice(0, 3)
                .map(
                    (inv) =>
                        `${inv.supplierId?.name || "Supplier"} ${inv.invoiceNumber} (${formatInrFromPaise(inv.totalAmountPaise)})`
                )
                .join(", ");
            return res.status(200).json({
                success: true,
                answered: true,
                text: `${pending.length} ${pending.length === 1 ? "invoice needs" : "invoices need"} your review: ${summary}.`,
                highlight: `${unconfirmedStock.length} invoice(s) awaiting stock confirmation.`
            });
        }
        return res.status(200).json({
            success: true,
            answered: true,
            text: `You have ${invoices.length} invoice(s) and none are waiting for payment approval.`,
            highlight:
                unconfirmedStock.length > 0
                    ? `${unconfirmedStock.length} invoice(s) still need stock confirmation.`
                    : null
        });
    }

    if (/supplier|vendor|bank|पुरवठादार|सप्लायर/.test(q)) {
        const suppliers = await Supplier.find({ userId: shopOwnerId, isActive: true }).select(
            "name isVerified"
        );
        if (suppliers.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "No suppliers are added yet. Add a supplier from the Stock or Invoices page.",
                highlight: null
            });
        }
        const unverified = suppliers.filter((s) => !s.isVerified).length;
        return res.status(200).json({
            success: true,
            answered: true,
            text: `You have ${suppliers.length} active supplier(s). ${unverified} still need bank verification.`,
            highlight: null
        });
    }

    if (/order|po\b|purchase order/.test(q)) {
        const orders = await PurchaseOrder.find({ shopOwnerId }).select("orderNumber orderStatus totalAmountPaise");
        if (orders.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "No purchase orders are recorded yet.",
                highlight: null
            });
        }
        const open = orders.filter((o) =>
            ["pending", "confirmed", "partially_received"].includes(o.orderStatus)
        );
        return res.status(200).json({
            success: true,
            answered: true,
            text: `You have ${orders.length} purchase order(s), with ${open.length} currently open.`,
            highlight: null
        });
    }

    if (/activity|audit|log|recent|why/.test(q)) {
        const logs = await AuditLog.find({ shopOwnerId })
            .sort({ createdAt: -1 })
            .limit(3)
            .select("description");
        if (logs.length === 0) {
            return res.status(200).json({
                success: true,
                answered: true,
                text: "There is no recent activity recorded yet.",
                highlight: null
            });
        }
        return res.status(200).json({
            success: true,
            answered: true,
            text: logs.map((l) => l.description).join(" "),
            highlight: null
        });
    }

    return res.status(200).json({
        success: true,
        answered: false,
        text: "I can only answer from your shop's saved data (sales, stock, low items, invoices, suppliers, purchase orders, and weekly budget). I couldn't answer that question from your records.",
        highlight: "Try asking: \"Which products are low?\" or \"How were sales this week?\""
    });
});
