import Invoice from "../models/Invoice.js";
import Product from "../models/Product.js";
import { getWeekBudgetDoc } from "../services/budgetService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeWeeklySalesIst } from "./salesController.js";

export const getDashboardSummary = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const now = new Date();

    const [
        salesData,
        products,
        pendingApprovalsCount,
        recentInvoices,
        budgetRes
    ] = await Promise.all([
        computeWeeklySalesIst(shopOwnerId, now),
        Product.find({ shopOwnerId })
            .select("productName sku category unit quantity reorderLevel unitPricePaise")
            .sort({ quantity: 1 }),
        Invoice.countDocuments({ shopOwnerId, paymentStatus: "pending_approval" }),
        Invoice.find({ shopOwnerId })
            .populate("supplierId", "name email isVerified")
            .sort({ createdAt: -1 })
            .limit(5),
        getWeekBudgetDoc(shopOwnerId, now)
    ]);

    const lowStockItems = products
        .filter((p) => p.quantity <= p.reorderLevel)
        .map((p) => ({
            _id: p._id,
            productName: p.productName,
            quantity: p.quantity,
            reorderLevel: p.reorderLevel,
            unit: p.unit
        }));

    res.status(200).json({
        success: true,
        timezone: "Asia/Kolkata",
        salesTodayPaise: salesData.salesTodayPaise,
        weeklySales: salesData.weeklySales,
        totalProducts: products.length,
        lowStockCount: lowStockItems.length,
        lowStockItems: lowStockItems.slice(0, 5),
        pendingApprovalsCount,
        recentInvoices,
        budget: budgetRes.budget || null
    });
});
