import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import User from "../models/User.js";
import Product from "../models/Product.js";
import StockMovement from "../models/StockMovement.js";
import Sale from "../models/Sale.js";
import Supplier from "../models/Supplier.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Invoice from "../models/Invoice.js";
import WeeklyBudget from "../models/WeeklyBudget.js";
import { getIstWeekBounds } from "../utils/weekBounds.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const SEED_USER = {
    name: "Rajesh Kulkarni",
    email: "demo.shop@udyamos.test",
    password: "DemoShop@123",
    shopname: "Shree Laxmi Kirana Store",
    phone: "9000011111",
    businessAddress: {
        street: "12 MG Road",
        city: "Pune",
        state: "Maharashtra",
        pincode: "411001"
    }
};

const SEED_PRODUCTS = [
    {
        productName: "Sunflower Oil 1 L",
        sku: "OIL-1L",
        category: "Edible Oil",
        unit: "pouches",
        quantity: 4,
        reorderLevel: 6,
        unitPricePaise: 14500
    },
    {
        productName: "Basmati Rice 5 kg",
        sku: "RICE-5KG",
        category: "Grains",
        unit: "bags",
        quantity: 12,
        reorderLevel: 5,
        unitPricePaise: 46000
    },
    {
        productName: "Sugar 1 kg",
        sku: "SUGAR-1KG",
        category: "Essentials",
        unit: "packs",
        quantity: 3,
        reorderLevel: 10,
        unitPricePaise: 4400
    },
    {
        productName: "Toor Dal 1 kg",
        sku: "DAL-1KG",
        category: "Pulses",
        unit: "packs",
        quantity: 18,
        reorderLevel: 8,
        unitPricePaise: 16500
    }
];

async function run() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is missing in server/.env");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("[Seed] Connected to MongoDB.");

    // 1. User (create only if missing; never delete or overwrite existing data)
    let user = await User.findOne({ email: SEED_USER.email });
    if (!user) {
        user = await User.create(SEED_USER);
        console.log(`[Seed] Created test user: ${user.email}`);
    } else {
        console.log(`[Seed] Reusing existing test user: ${user.email}`);
    }
    const shopOwnerId = user._id;

    // 2. Products + opening StockMovements (idempotent)
    const productBySku = new Map();
    for (const def of SEED_PRODUCTS) {
        let product = await Product.findOne({ shopOwnerId, productName: def.productName });
        if (!product) {
            product = await Product.create({ shopOwnerId, ...def });
            console.log(`[Seed] Created product: ${product.productName}`);
        } else {
            console.log(`[Seed] Product exists: ${product.productName}`);
        }
        productBySku.set(def.sku, product);

        const openingKey = `seed:opening:${def.sku}`;
        const existingMove = await StockMovement.findOne({ shopOwnerId, idempotencyKey: openingKey });
        if (!existingMove) {
            await StockMovement.create({
                shopOwnerId,
                productId: product._id,
                type: "opening",
                quantity: def.quantity,
                sourceId: null,
                idempotencyKey: openingKey
            });
        }
    }

    // 3. Weekly sales in current IST week (idempotent)
    const now = new Date();
    const { weekStart, weekEnd } = getIstWeekBounds(now);
    const DAY_MS = 24 * 60 * 60 * 1000;
    const clampToWeek = (ts) =>
        new Date(Math.min(weekEnd.getTime() - 1000, Math.max(weekStart.getTime() + 60_000, ts)));

    const rice = productBySku.get("RICE-5KG");
    const dal = productBySku.get("DAL-1KG");
    const oil = productBySku.get("OIL-1L");
    const sugar = productBySku.get("SUGAR-1KG");

    const seedSales = [
        {
            key: "seed:sale:day1",
            saleDate: clampToWeek(weekStart.getTime() + 10 * 60 * 60 * 1000),
            items: [
                { productId: rice._id, quantity: 2, unitPricePaise: rice.unitPricePaise },
                { productId: dal._id, quantity: 3, unitPricePaise: dal.unitPricePaise }
            ]
        },
        {
            key: "seed:sale:day2",
            saleDate: clampToWeek(Math.min(now.getTime() - DAY_MS, weekStart.getTime() + 34 * 60 * 60 * 1000)),
            items: [
                { productId: oil._id, quantity: 3, unitPricePaise: oil.unitPricePaise },
                { productId: sugar._id, quantity: 5, unitPricePaise: sugar.unitPricePaise }
            ]
        },
        {
            key: "seed:sale:today",
            saleDate: clampToWeek(now.getTime() - 30 * 60 * 1000),
            items: [
                { productId: rice._id, quantity: 1, unitPricePaise: rice.unitPricePaise },
                { productId: oil._id, quantity: 2, unitPricePaise: oil.unitPricePaise },
                { productId: dal._id, quantity: 2, unitPricePaise: dal.unitPricePaise }
            ]
        }
    ];

    for (const s of seedSales) {
        const existingSale = await Sale.findOne({ shopOwnerId, idempotencyKey: s.key });
        if (!existingSale) {
            const totalAmountPaise = s.items.reduce(
                (sum, item) => sum + Math.round(item.quantity * item.unitPricePaise),
                0
            );
            await Sale.create({
                shopOwnerId,
                saleDate: s.saleDate,
                items: s.items,
                totalAmountPaise,
                idempotencyKey: s.key
            });
            console.log(`[Seed] Created sale: ${s.key} (${totalAmountPaise} paise)`);
        } else {
            console.log(`[Seed] Sale exists: ${s.key}`);
        }
    }

    // 4. Verified Supplier (idempotent)
    let supplier = await Supplier.findOne({ userId: shopOwnerId, email: "billing@ganeshagro.test" });
    if (!supplier) {
        supplier = await Supplier.create({
            userId: shopOwnerId,
            name: "Shree Ganesh Agro Traders",
            email: "billing@ganeshagro.test",
            phone: "9822001122",
            gstin: "27AABCS1429B1Z5",
            address: { city: "Pune", state: "Maharashtra" },
            bankDetails: {
                accountHolderName: "Shree Ganesh Agro Traders",
                accountNumber: "50100012344821",
                ifscCode: "HDFC0000123",
                bankName: "HDFC Bank",
                upiId: "ganeshagro@okhdfcbank"
            },
            isVerified: true,
            isActive: true,
            bankDetailsVerifiedAt: now,
            bankDetailsHistory: [
                {
                    accountHolderName: "Shree Ganesh Agro Traders",
                    accountNumber: "50100012344821",
                    ifscCode: "HDFC0000123",
                    bankName: "HDFC Bank",
                    upiId: "ganeshagro@okhdfcbank",
                    verificationStatus: "verified",
                    changedAt: now,
                    verifiedAt: now,
                    changedBy: shopOwnerId,
                    reason: "Initial verified payee details"
                }
            ]
        });
        console.log(`[Seed] Created supplier: ${supplier.name}`);
    } else {
        console.log(`[Seed] Supplier exists: ${supplier.name}`);
    }

    // 5. Purchase Order (idempotent)
    let po = await PurchaseOrder.findOne({ shopOwnerId, orderNumber: "PO-SEED-101" });
    if (!po) {
        const productList = [
            { productName: "Sunflower Oil 1 L", quantity: 10, unitPricePaise: 14500 },
            { productName: "Sugar 1 kg", quantity: 20, unitPricePaise: 4400 }
        ];
        const totalAmountPaise = productList.reduce(
            (sum, i) => sum + Math.round(i.quantity * i.unitPricePaise),
            0
        );
        po = await PurchaseOrder.create({
            shopOwnerId,
            orderNumber: "PO-SEED-101",
            supplierId: supplier._id,
            productList,
            totalAmountPaise,
            orderStatus: "confirmed"
        });
        console.log(`[Seed] Created purchase order: ${po.orderNumber}`);
    } else {
        console.log(`[Seed] Purchase order exists: ${po.orderNumber}`);
    }

    // 6. Invoice awaiting review & stock confirmation (idempotent)
    let invoice = await Invoice.findOne({
        shopOwnerId,
        supplierId: supplier._id,
        invoiceNumber: "INV-SEED-101"
    });
    if (!invoice) {
        const items = [
            { productName: "Sunflower Oil 1 L", quantity: 10, unitPricePaise: 14500 },
            { productName: "Sugar 1 kg", quantity: 20, unitPricePaise: 4400 }
        ];
        const totalAmountPaise = items.reduce(
            (sum, i) => sum + Math.round(i.quantity * i.unitPricePaise),
            0
        );
        invoice = await Invoice.create({
            shopOwnerId,
            invoiceNumber: "INV-SEED-101",
            supplierId: supplier._id,
            purchaseOrderId: po._id,
            invoiceDate: now,
            dueDate: new Date(now.getTime() + 7 * DAY_MS),
            items,
            totalAmountPaise,
            matchStatus: "matched",
            paymentStatus: "pending_approval",
            stockConfirmedAt: null
        });
        console.log(`[Seed] Created invoice: ${invoice.invoiceNumber}`);
    } else {
        console.log(`[Seed] Invoice exists: ${invoice.invoiceNumber}`);
    }

    // 7. Weekly Budget for current IST week (idempotent)
    let budget = await WeeklyBudget.findOne({ shopOwnerId, weekStart });
    if (!budget) {
        budget = await WeeklyBudget.create({
            shopOwnerId,
            weekStart,
            weekEnd,
            budgetLimitPaise: 5000000, // ₹50,000
            reservedAmountPaise: 0,
            spentAmountPaise: 0
        });
        console.log("[Seed] Created weekly budget: ₹50,000");
    } else {
        console.log("[Seed] Weekly budget exists.");
    }

    console.log("\n[Seed] Done. No existing data was deleted.");
    console.log(`[Seed] Test Account -> Email: ${SEED_USER.email} | Password: ${SEED_USER.password}`);
    await mongoose.disconnect();
}

run().catch(async (err) => {
    console.error("[Seed] Failed:", err);
    await mongoose.disconnect();
    process.exit(1);
});
