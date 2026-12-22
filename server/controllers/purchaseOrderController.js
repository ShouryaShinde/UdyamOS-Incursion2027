import PurchaseOrder from "../models/PurchaseOrder.js";
import Supplier from "../models/Supplier.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeLineItemsTotalPaise } from "../utils/currency.js";

const ALLOWED_PO_TRANSITIONS = {
    pending: new Set(["confirmed", "cancelled"]),
    confirmed: new Set(["partially_received", "completed", "cancelled"]),
    partially_received: new Set(["completed", "cancelled"]),
    completed: new Set([]),
    cancelled: new Set([])
};

export const createPurchaseOrder = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const {
        orderNumber,
        supplierId,
        productList,
        orderDate,
        expectedDeliveryDate,
        orderStatus = "pending"
    } = req.body;

    const supplier = await Supplier.findOne({ _id: supplierId, userId: shopOwnerId });
    if (!supplier) {
        throw new AppError(404, "Supplier not found for this shop owner");
    }
    if (!supplier.isActive) {
        throw new AppError(400, "Cannot create a purchase order for an inactive supplier");
    }

    const parsedOrderDate = orderDate ? new Date(orderDate) : new Date();
    const parsedExpectedDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined;
    if (parsedExpectedDate && parsedExpectedDate < parsedOrderDate) {
        throw new AppError(400, "Expected delivery date cannot be earlier than order date");
    }

    const totalAmountPaise = computeLineItemsTotalPaise(productList);

    const purchaseOrder = await PurchaseOrder.create({
        orderNumber,
        supplierId,
        productList,
        totalAmountPaise,
        orderDate: parsedOrderDate,
        expectedDeliveryDate: parsedExpectedDate,
        orderStatus,
        shopOwnerId
    });

    res.status(201).json({
        success: true,
        purchaseOrder
    });
});

export const listPurchaseOrders = asyncHandler(async (req, res) => {
    const shopOwnerId = req.user._id;
    const { supplierId, orderStatus } = req.validatedQuery || {};

    const filter = { shopOwnerId };
    if (supplierId) filter.supplierId = supplierId;
    if (orderStatus) filter.orderStatus = orderStatus;

    const purchaseOrders = await PurchaseOrder.find(filter)
        .populate("supplierId", "name email isVerified isActive")
        .sort({ createdAt: -1 });

    res.status(200).json({
        success: true,
        count: purchaseOrders.length,
        purchaseOrders
    });
});

export const getPurchaseOrderById = asyncHandler(async (req, res) => {
    const purchaseOrder = await PurchaseOrder.findOne({
        _id: req.params.id,
        shopOwnerId: req.user._id
    }).populate("supplierId", "name email isVerified isActive");

    if (!purchaseOrder) {
        throw new AppError(404, "Purchase order not found");
    }

    res.status(200).json({
        success: true,
        purchaseOrder
    });
});

export const updatePurchaseOrderStatus = asyncHandler(async (req, res) => {
    const { orderStatus } = req.body;

    const purchaseOrder = await PurchaseOrder.findOne({
        _id: req.params.id,
        shopOwnerId: req.user._id
    });

    if (!purchaseOrder) {
        throw new AppError(404, "Purchase order not found");
    }

    if (purchaseOrder.orderStatus === orderStatus) {
        return res.status(200).json({ success: true, purchaseOrder });
    }

    const allowed = ALLOWED_PO_TRANSITIONS[purchaseOrder.orderStatus];
    if (!allowed || !allowed.has(orderStatus)) {
        throw new AppError(
            409,
            `Invalid purchase order status transition from '${purchaseOrder.orderStatus}' to '${orderStatus}'`
        );
    }

    purchaseOrder.orderStatus = orderStatus;
    await purchaseOrder.save();

    res.status(200).json({
        success: true,
        purchaseOrder
    });
});
