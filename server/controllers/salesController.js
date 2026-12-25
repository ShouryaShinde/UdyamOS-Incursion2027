import crypto from "crypto";
import Product from "../models/Product.js";
import Sale from "../models/Sale.js";
import StockMovement from "../models/StockMovement.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeLineItemsTotalPaise } from "../utils/currency.js";
import { runWithOptionalTransaction } from "../utils/transaction.js";
import { getIstWeekBounds } from "../utils/weekBounds.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const getIstDateKey = (date) => {
    const shifted = new Date(new Date(date).getTime() + IST_OFFSET_MS);
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const d = String(shifted.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export const computeWeeklySalesIst = async (shopOwnerId, referenceDate = new Date()) => {
    const { weekStart, weekEnd } = getIstWeekBounds(referenceDate);
    const todayKey = getIstDateKey(referenceDate);

    const sales = await Sale.find({
        shopOwnerId,
        saleDate: { $gte: weekStart, $lte: weekEnd }
    }).select("saleDate totalAmountPaise");

    const totalsByKey = new Map();
    for (const sale of sales) {
        const key = getIstDateKey(sale.saleDate);
        totalsByKey.set(key, (totalsByKey.get(key) || 0) + sale.totalAmountPaise);
    }

    const weeklySales = DAY_LABELS.map((day, idx) => {
        const bucketDate = new Date(weekStart.getTime() + idx * DAY_MS);
        const dateKey = getIstDateKey(bucketDate);
        return {
            day,
            dateKey,
            amountPaise: totalsByKey.get(dateKey) || 0
        };
    });

    const salesTodayPaise = totalsByKey.get(todayKey) || 0;

    return {
        weekStart,
        weekEnd,
        todayKey,
        salesTodayPaise,
        weeklySales
    };
};

export const recordSale = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { items, saleDate, idempotencyKey } = req.body;
    const resolvedKey = idempotencyKey?.trim() || `sale:${crypto.randomUUID()}`;

    const existingSale = await Sale.findOne({ shopOwnerId, idempotencyKey: resolvedKey });
    if (existingSale) {
        return res.status(200).json({
            success: true,
            duplicate: true,
            sale: existingSale
        });
    }

    const parsedDate = saleDate ? new Date(saleDate) : new Date();
    const totalAmountPaise = computeLineItemsTotalPaise(items);

    const qtyByProduct = new Map();
    for (const item of items) {
        qtyByProduct.set(
            item.productId,
            (qtyByProduct.get(item.productId) || 0) + item.quantity
        );
    }

    let outcome;
    try {
        outcome = await runWithOptionalTransaction(async (session) => {
            const dupInsideTx = await Sale.findOne({
                shopOwnerId,
                idempotencyKey: resolvedKey
            }).session(session || null);

            if (dupInsideTx) {
                return { duplicate: true, sale: dupInsideTx, updatedProducts: [] };
            }

            const [sale] = await Sale.create(
                [
                    {
                        shopOwnerId,
                        saleDate: parsedDate,
                        items,
                        totalAmountPaise,
                        idempotencyKey: resolvedKey
                    }
                ],
                { session }
            );

            const updatedProducts = [];
            for (const [productId, requiredQty] of qtyByProduct.entries()) {
                const updated = await Product.findOneAndUpdate(
                    {
                        _id: productId,
                        shopOwnerId,
                        quantity: { $gte: requiredQty }
                    },
                    { $inc: { quantity: -requiredQty } },
                    { returnDocument: "after", session: session || undefined }
                );

                if (!updated) {
                    const exists = await Product.findOne({
                        _id: productId,
                        shopOwnerId
                    }).session(session || null);
                    if (!exists) {
                        throw new AppError(404, "Product not found for this shop owner");
                    }
                    throw new AppError(
                        409,
                        `Not enough stock for ${exists.productName}. Available: ${exists.quantity} ${exists.unit}.`
                    );
                }

                await StockMovement.create(
                    [
                        {
                            shopOwnerId,
                            productId: updated._id,
                            type: "sale",
                            quantity: -requiredQty,
                            sourceId: sale._id,
                            idempotencyKey: `sale:${sale._id}:product:${updated._id}`
                        }
                    ],
                    { session }
                );

                updatedProducts.push({
                    productId: updated._id,
                    productName: updated.productName,
                    remainingQuantity: updated.quantity,
                    unit: updated.unit
                });
            }

            return { duplicate: false, sale, updatedProducts };
        });
    } catch (err) {
        if (err?.code === 11000) {
            const existing = await Sale.findOne({ shopOwnerId, idempotencyKey: resolvedKey });
            if (existing) {
                return res.status(200).json({
                    success: true,
                    duplicate: true,
                    sale: existing
                });
            }
        }
        throw err;
    }

    res.status(outcome.duplicate ? 200 : 201).json({
        success: true,
        duplicate: outcome.duplicate,
        sale: outcome.sale,
        updatedProducts: outcome.updatedProducts
    });
});

export const listSales = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { limit = 50 } = req.validatedQuery || {};

    const sales = await Sale.find({ shopOwnerId })
        .populate("items.productId", "productName unit")
        .sort({ saleDate: -1 })
        .limit(limit);

    res.status(200).json({
        success: true,
        count: sales.length,
        sales
    });
});

export const getWeeklySales = asyncHandler(async (req, res) => {
    const data = await computeWeeklySalesIst(req.user._id, new Date());
    res.status(200).json({
        success: true,
        timezone: "Asia/Kolkata",
        ...data
    });
});
