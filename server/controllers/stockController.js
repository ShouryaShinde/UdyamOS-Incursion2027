import crypto from "crypto";
import Product from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { runWithOptionalTransaction } from "../utils/transaction.js";

const formatProduct = (doc) => {
    const obj = typeof doc.toObject === "function" ? doc.toObject() : doc;
    return {
        ...obj,
        isLowStock: obj.quantity <= obj.reorderLevel,
        stockValuePaise: Math.round(obj.quantity * obj.unitPricePaise)
    };
};

export const listProducts = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { search, lowOnly } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (search) {
        const safeRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [
            { productName: safeRegex },
            { category: safeRegex },
            { sku: safeRegex }
        ];
    }

    const docs = await Product.find(filter).sort({ productName: 1 });
    const allFormatted = docs.map(formatProduct);

    const allOwnerDocs = search
        ? await Product.find({ shopOwnerId }).select("quantity reorderLevel unitPricePaise")
        : docs;

    const lowStockCount = allOwnerDocs.filter((p) => p.quantity <= p.reorderLevel).length;
    const totalValuePaise = allOwnerDocs.reduce(
        (sum, p) => sum + Math.round(p.quantity * p.unitPricePaise),
        0
    );

    const filtered = lowOnly
        ? allFormatted.filter((p) => p.isLowStock)
        : allFormatted;

    res.status(200).json({
        success: true,
        count: filtered.length,
        totalProducts: allOwnerDocs.length,
        lowStockCount,
        totalValuePaise,
        products: filtered
    });
});

export const createStockEntry = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const {
        type,
        productId,
        newProduct,
        quantity,
        unitPricePaise,
        idempotencyKey
    } = req.body;

    const resolvedKey =
        idempotencyKey?.trim() ||
        `stock-entry:${crypto.randomUUID()}`;

    const existingMovement = await StockMovement.findOne({
        shopOwnerId,
        idempotencyKey: resolvedKey
    });

    if (existingMovement) {
        const currentProduct = await Product.findOne({
            _id: existingMovement.productId,
            shopOwnerId
        });
        return res.status(200).json({
            success: true,
            duplicate: true,
            product: currentProduct ? formatProduct(currentProduct) : null,
            movement: existingMovement
        });
    }

    const outcome = await runWithOptionalTransaction(async (session) => {
        if (productId) {
            const product = await Product.findOne({ _id: productId, shopOwnerId }).session(
                session || null
            );
            if (!product) {
                throw new AppError(404, "Product not found for this shop owner");
            }

            let delta;
            if (type === "opening") {
                delta = quantity - product.quantity;
                product.quantity = quantity;
            } else if (type === "purchase") {
                delta = quantity;
                product.quantity += quantity;
            } else {
                delta = quantity;
                const nextQty = product.quantity + delta;
                if (nextQty < 0) {
                    throw new AppError(409, "Adjustment cannot reduce stock below zero");
                }
                product.quantity = nextQty;
            }

            if (unitPricePaise !== undefined) {
                product.unitPricePaise = unitPricePaise;
            }

            await product.save({ session });

            let movement = null;
            if (delta !== 0) {
                const [created] = await StockMovement.create(
                    [
                        {
                            shopOwnerId,
                            productId: product._id,
                            type,
                            quantity: delta,
                            sourceId: null,
                            idempotencyKey: resolvedKey
                        }
                    ],
                    { session }
                );
                movement = created;
            }

            return { product, movement };
        }

        if (type === "adjustment" && quantity < 0) {
            throw new AppError(400, "New product cannot start with negative stock");
        }

        const skuValue = newProduct.sku?.trim() || null;
        const [product] = await Product.create(
            [
                {
                    shopOwnerId,
                    productName: newProduct.productName.trim(),
                    sku: skuValue,
                    category: newProduct.category?.trim() || "General",
                    unit: newProduct.unit?.trim() || "units",
                    quantity,
                    reorderLevel: newProduct.reorderLevel ?? 0,
                    unitPricePaise: unitPricePaise ?? newProduct.unitPricePaise ?? 0
                }
            ],
            { session }
        );

        const [movement] = await StockMovement.create(
            [
                {
                    shopOwnerId,
                    productId: product._id,
                    type,
                    quantity,
                    sourceId: null,
                    idempotencyKey: resolvedKey
                }
            ],
            { session }
        );

        return { product, movement };
    });

    res.status(201).json({
        success: true,
        duplicate: false,
        product: formatProduct(outcome.product),
        movement: outcome.movement
    });
});

export const listStockMovements = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { productId, type, limit = 50 } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (productId) filter.productId = productId;
    if (type) filter.type = type;

    const movements = await StockMovement.find(filter)
        .populate("productId", "productName unit sku")
        .sort({ createdAt: -1 })
        .limit(limit);

    res.status(200).json({
        success: true,
        count: movements.length,
        movements
    });
});
