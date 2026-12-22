import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";
import Supplier from "../models/Supplier.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Invoice from "../models/Invoice.js";
import Payment from "../models/Payment.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import WeeklyBudget from "../models/WeeklyBudget.js";
import AuditLog from "../models/AuditLog.js";
import { getIstWeekBounds } from "../utils/weekBounds.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const SEED_EMAILS = ["owner@udyamos.test", "owner2@udyamos.test"];

const cleanupSeedOwners = async () => {
    const existingUsers = await User.find({ email: { $in: SEED_EMAILS } }).select("_id");
    if (existingUsers.length === 0) return;

    const ownerIds = existingUsers.map((u) => u._id);
    const payments = await Payment.find({ shopOwnerId: { $in: ownerIds } }).select("_id");
    const paymentIds = payments.map((p) => p._id);

    await Promise.all([
        PaymentAttempt.deleteMany({ paymentId: { $in: paymentIds } }),
        Payment.deleteMany({ shopOwnerId: { $in: ownerIds } }),
        Invoice.deleteMany({ shopOwnerId: { $in: ownerIds } }),
        PurchaseOrder.deleteMany({ shopOwnerId: { $in: ownerIds } }),
        Supplier.deleteMany({ userId: { $in: ownerIds } }),
        WeeklyBudget.deleteMany({ shopOwnerId: { $in: ownerIds } }),
        AuditLog.deleteMany({ shopOwnerId: { $in: ownerIds } }),
        User.deleteMany({ _id: { $in: ownerIds } })
    ]);
};

const runSeed = async () => {
    await connectDB();
    await cleanupSeedOwners();

    const now = new Date();
    const { weekStart: currentWeekStart, weekEnd: currentWeekEnd } = getIstWeekBounds(now);
    const prevWeekRef = new Date(currentWeekStart.getTime() - 24 * 60 * 60 * 1000);
    const { weekStart: prevWeekStart, weekEnd: prevWeekEnd } = getIstWeekBounds(prevWeekRef);

    // 1. Users (Shop Owners)
    const owner1 = await User.create({
        name: "Aarav Sharma",
        email: "owner@udyamos.test",
        password: "TestOwner@123",
        shopname: "Sharma Kirana & Wholesale",
        phone: "9876543210",
        businessAddress: {
            street: "14 Market Yard",
            city: "Pune",
            state: "Maharashtra",
            pincode: "411037"
        },
        isActive: true
    });

    const owner2 = await User.create({
        name: "Priya Nair",
        email: "owner2@udyamos.test",
        password: "TestOwner@123",
        shopname: "Nair Provisions",
        phone: "9123456780",
        businessAddress: {
            street: "88 MG Road",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560001"
        },
        isActive: true
    });

    // 2. Suppliers (Synthetic test bank details only)
    const supplier1 = await Supplier.create({
        name: "FreshHarvest Agro Traders",
        email: "billing@freshharvest.test",
        phone: "9820011223",
        gstin: "27TESTF1234A1Z5",
        address: {
            street: "Plot 9, APMC Yard",
            city: "Pune",
            state: "Maharashtra",
            pincode: "411037"
        },
        bankDetails: {
            accountHolderName: "FreshHarvest Agro Traders",
            accountNumber: "0000111122223301",
            ifscCode: "MOCK0001001",
            bankName: "Mock National Bank",
            upiId: "freshharvest@mockupi"
        },
        bankDetailsHistory: [
            {
                accountHolderName: "FreshHarvest Agro Traders",
                accountNumber: "0000111122223301",
                ifscCode: "MOCK0001001",
                bankName: "Mock National Bank",
                upiId: "freshharvest@mockupi",
                verificationStatus: "verified",
                changedAt: prevWeekStart,
                verifiedAt: prevWeekStart,
                changedBy: owner1._id,
                reason: "Initial supplier onboarding"
            }
        ],
        bankDetailsVerifiedAt: prevWeekStart,
        isVerified: true,
        isActive: true,
        userId: owner1._id
    });

    const supplier2 = await Supplier.create({
        name: "Deccan Packaging Co",
        email: "accounts@deccanpack.test",
        phone: "9820044556",
        gstin: "27TESTD5678B1Z9",
        address: {
            street: "Sector 7, Bhosari MIDC",
            city: "Pune",
            state: "Maharashtra",
            pincode: "411026"
        },
        bankDetails: {
            accountHolderName: "Deccan Packaging Co",
            accountNumber: "0000111122224401",
            ifscCode: "MOCK0002001",
            bankName: "Mock Commercial Bank",
            upiId: "deccanpack@mockupi"
        },
        bankDetailsHistory: [
            {
                accountHolderName: "Deccan Packaging Co",
                accountNumber: "0000111122224401",
                ifscCode: "MOCK0002001",
                bankName: "Mock Commercial Bank",
                upiId: "deccanpack@mockupi",
                verificationStatus: "verified",
                changedAt: prevWeekStart,
                verifiedAt: prevWeekStart,
                changedBy: owner1._id,
                reason: "Initial supplier onboarding"
            },
            {
                accountHolderName: "Deccan Packaging Co",
                accountNumber: "0000999988884402",
                ifscCode: "MOCK0002099",
                bankName: "Mock Metro Bank",
                upiId: "deccannew@mockupi",
                verificationStatus: "pending",
                changedAt: now,
                verifiedAt: null,
                changedBy: owner1._id,
                reason: "Requested bank account update on invoice"
            }
        ],
        bankDetailsVerifiedAt: prevWeekStart,
        isVerified: true,
        isActive: true,
        userId: owner1._id
    });

    const supplier3 = await Supplier.create({
        name: "Metro Dairy Supplies",
        email: "sales@metrodairy.test",
        phone: "9820077889",
        gstin: "27TESTM9012C1Z3",
        address: {
            street: "Shop 22, Dairy Lane",
            city: "Nashik",
            state: "Maharashtra",
            pincode: "422001"
        },
        bankDetails: {
            accountHolderName: "Metro Dairy Supplies",
            accountNumber: "0000111122225501",
            ifscCode: "MOCK0003001",
            bankName: "Mock Cooperative Bank",
            upiId: null
        },
        bankDetailsHistory: [
            {
                accountHolderName: "Metro Dairy Supplies",
                accountNumber: "0000111122225501",
                ifscCode: "MOCK0003001",
                bankName: "Mock Cooperative Bank",
                upiId: null,
                verificationStatus: "pending",
                changedAt: now,
                verifiedAt: null,
                changedBy: owner1._id,
                reason: "Awaiting first bank verification"
            }
        ],
        bankDetailsVerifiedAt: null,
        isVerified: false,
        isActive: true,
        userId: owner1._id
    });

    const owner2Supplier = await Supplier.create({
        name: "Coastal Spices",
        email: "billing@coastalspices.test",
        phone: "9845011223",
        bankDetails: {
            accountHolderName: "Coastal Spices",
            accountNumber: "0000777766661101",
            ifscCode: "MOCK0004001",
            bankName: "Mock Coastal Bank",
            upiId: "coastal@mockupi"
        },
        bankDetailsHistory: [
            {
                accountHolderName: "Coastal Spices",
                accountNumber: "0000777766661101",
                ifscCode: "MOCK0004001",
                bankName: "Mock Coastal Bank",
                upiId: "coastal@mockupi",
                verificationStatus: "verified",
                changedAt: prevWeekStart,
                verifiedAt: prevWeekStart,
                changedBy: owner2._id,
                reason: "Initial supplier onboarding"
            }
        ],
        bankDetailsVerifiedAt: prevWeekStart,
        isVerified: true,
        isActive: true,
        userId: owner2._id
    });

    // 3. Weekly Budgets (Consistent with Payment 1 reserved=1250000 and Payment 2 spent=850000)
    await WeeklyBudget.insertMany([
        {
            shopOwnerId: owner1._id,
            weekStart: currentWeekStart,
            weekEnd: currentWeekEnd,
            budgetLimitPaise: 5000000, // ₹50,000.00
            reservedAmountPaise: 1250000, // ₹12,500.00
            spentAmountPaise: 850000 // ₹8,500.00
        },
        {
            shopOwnerId: owner1._id,
            weekStart: prevWeekStart,
            weekEnd: prevWeekEnd,
            budgetLimitPaise: 4000000, // ₹40,000.00
            reservedAmountPaise: 0,
            spentAmountPaise: 3200000 // ₹32,000.00
        },
        {
            shopOwnerId: owner2._id,
            weekStart: currentWeekStart,
            weekEnd: currentWeekEnd,
            budgetLimitPaise: 3000000, // ₹30,000.00
            reservedAmountPaise: 0,
            spentAmountPaise: 0
        }
    ]);

    // 4. Purchase Orders
    const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    const threeDaysAhead = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const [po1, po2, po3, po4] = await PurchaseOrder.insertMany([
        {
            orderNumber: "PO-2026-001",
            supplierId: supplier1._id,
            productList: [
                { productName: "Basmati Rice 25kg", quantity: 10, unitPricePaise: 100000 },
                { productName: "Toor Dal 10kg", quantity: 5, unitPricePaise: 50000 }
            ],
            totalAmountPaise: 1250000,
            orderDate: twoDaysAgo,
            expectedDeliveryDate: threeDaysAhead,
            orderStatus: "confirmed",
            shopOwnerId: owner1._id
        },
        {
            orderNumber: "PO-2026-002",
            supplierId: supplier1._id,
            productList: [
                { productName: "Refined Sunflower Oil 15L", quantity: 4, unitPricePaise: 200000 },
                { productName: "Rock Salt 1kg", quantity: 10, unitPricePaise: 5000 }
            ],
            totalAmountPaise: 850000,
            orderDate: twoDaysAgo,
            expectedDeliveryDate: now,
            orderStatus: "completed",
            shopOwnerId: owner1._id
        },
        {
            orderNumber: "PO-2026-003",
            supplierId: supplier2._id,
            productList: [
                { productName: "Corrugated Boxes", quantity: 100, unitPricePaise: 4000 }
            ],
            totalAmountPaise: 400000,
            orderDate: twoDaysAgo,
            expectedDeliveryDate: threeDaysAhead,
            orderStatus: "confirmed",
            shopOwnerId: owner1._id
        },
        {
            orderNumber: "PO-2026-004",
            supplierId: supplier1._id,
            productList: [
                { productName: "Wheat Flour 50kg", quantity: 10, unitPricePaise: 180000 }
            ],
            totalAmountPaise: 1800000,
            orderDate: now,
            expectedDeliveryDate: threeDaysAhead,
            orderStatus: "confirmed",
            shopOwnerId: owner1._id
        }
    ]);

    // 5. Invoices (Covering matched/approved, matched/paid, mismatched/pending_approval, unmatched/pending_approval, partial/unpaid)
    const dueInSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [inv1, inv2, inv3, inv4, inv5] = await Invoice.insertMany([
        {
            invoiceNumber: "INV-FH-101",
            supplierId: supplier1._id,
            purchaseOrderId: po1._id,
            invoiceImageUrl: "uploads/synthetic/inv-fh-101.png",
            fileHash: "seed-sha256-inv-fh-101",
            invoiceDate: now,
            dueDate: dueInSevenDays,
            items: [
                { productName: "Basmati Rice 25kg", quantity: 10, unitPricePaise: 100000 },
                { productName: "Toor Dal 10kg", quantity: 5, unitPricePaise: 50000 }
            ],
            totalAmountPaise: 1250000,
            matchStatus: "matched",
            paymentStatus: "approved",
            shopOwnerId: owner1._id
        },
        {
            invoiceNumber: "INV-FH-100",
            supplierId: supplier1._id,
            purchaseOrderId: po2._id,
            invoiceImageUrl: "uploads/synthetic/inv-fh-100.png",
            fileHash: "seed-sha256-inv-fh-100",
            invoiceDate: twoDaysAgo,
            dueDate: dueInSevenDays,
            items: [
                { productName: "Refined Sunflower Oil 15L", quantity: 4, unitPricePaise: 200000 },
                { productName: "Rock Salt 1kg", quantity: 10, unitPricePaise: 5000 }
            ],
            totalAmountPaise: 850000,
            matchStatus: "matched",
            paymentStatus: "paid",
            shopOwnerId: owner1._id
        },
        {
            invoiceNumber: "INV-DP-201",
            supplierId: supplier2._id,
            purchaseOrderId: po3._id,
            invoiceImageUrl: "uploads/synthetic/inv-dp-201.png",
            fileHash: "seed-sha256-inv-dp-201",
            invoiceDate: now,
            dueDate: dueInSevenDays,
            items: [
                { productName: "Corrugated Boxes", quantity: 100, unitPricePaise: 4500 } // ₹45 vs ₹40 on PO-2026-003
            ],
            totalAmountPaise: 450000,
            matchStatus: "mismatched",
            paymentStatus: "pending_approval",
            shopOwnerId: owner1._id
        },
        {
            invoiceNumber: "INV-MD-301",
            supplierId: supplier3._id,
            purchaseOrderId: null,
            invoiceImageUrl: "uploads/synthetic/inv-md-301.png",
            fileHash: "seed-sha256-inv-md-301",
            invoiceDate: now,
            dueDate: dueInSevenDays,
            items: [
                { productName: "Full Cream Milk Crate", quantity: 20, unitPricePaise: 15000 }
            ],
            totalAmountPaise: 300000,
            matchStatus: "unmatched",
            paymentStatus: "pending_approval",
            shopOwnerId: owner1._id
        },
        {
            invoiceNumber: "INV-FH-102",
            supplierId: supplier1._id,
            purchaseOrderId: po4._id,
            invoiceImageUrl: "uploads/synthetic/inv-fh-102.png",
            fileHash: "seed-sha256-inv-fh-102",
            invoiceDate: now,
            dueDate: dueInSevenDays,
            items: [
                { productName: "Wheat Flour 50kg", quantity: 5, unitPricePaise: 180000 }
            ],
            totalAmountPaise: 900000,
            matchStatus: "partially_matched",
            paymentStatus: "unpaid",
            shopOwnerId: owner1._id
        }
    ]);

    // 6. Payments & PaymentAttempts
    const supplier1VerifiedVersion = supplier1.bankDetailsHistory[0]._id;

    const [payment1, payment2] = await Payment.insertMany([
        {
            invoiceId: inv1._id,
            supplierId: supplier1._id,
            shopOwnerId: owner1._id,
            amountPaise: 1250000,
            currency: "INR",
            payeeDetails: {
                accountHolderName: supplier1.bankDetails.accountHolderName,
                accountNumber: supplier1.bankDetails.accountNumber,
                ifscCode: supplier1.bankDetails.ifscCode,
                bankName: supplier1.bankDetails.bankName,
                upiId: supplier1.bankDetails.upiId
            },
            bankDetailsVersion: supplier1VerifiedVersion,
            approvalStatus: "approved",
            paymentStatus: "pending",
            paymentMode: "mock",
            approvedAt: now,
            paidAt: null
        },
        {
            invoiceId: inv2._id,
            supplierId: supplier1._id,
            shopOwnerId: owner1._id,
            amountPaise: 850000,
            currency: "INR",
            payeeDetails: {
                accountHolderName: supplier1.bankDetails.accountHolderName,
                accountNumber: supplier1.bankDetails.accountNumber,
                ifscCode: supplier1.bankDetails.ifscCode,
                bankName: supplier1.bankDetails.bankName,
                upiId: supplier1.bankDetails.upiId
            },
            bankDetailsVersion: supplier1VerifiedVersion,
            approvalStatus: "not_required",
            paymentStatus: "success",
            paymentMode: "mock",
            approvedAt: twoDaysAgo,
            paidAt: twoDaysAgo
        }
    ]);

    await PaymentAttempt.create({
        paymentId: payment2._id,
        attemptNumber: 1,
        amountPaise: 850000,
        status: "success",
        transactionReference: "MOCK-TXN-20261222-0001",
        idempotencyKey: "seed-idem-inv-fh-100-att-1",
        failureReason: null,
        initiatedAt: twoDaysAgo,
        completedAt: twoDaysAgo
    });

    // 7. Audit Logs
    await AuditLog.insertMany([
        {
            shopOwnerId: owner1._id,
            actorType: "user",
            actorId: owner1._id,
            action: "INVOICE_UPLOADED",
            entityType: "Invoice",
            entityId: inv2._id,
            description: "Invoice 'INV-FH-100' uploaded for FreshHarvest Agro Traders (850000 paise).",
            metadata: { invoiceNumber: "INV-FH-100", amountPaise: 850000 },
            severity: "info"
        },
        {
            shopOwnerId: owner1._id,
            actorType: "system",
            action: "PAYMENT_SUCCESS",
            entityType: "Payment",
            entityId: payment2._id,
            description: "Mock payment completed for invoice 'INV-FH-100' (850000 paise).",
            metadata: { transactionReference: "MOCK-TXN-20261222-0001" },
            severity: "info"
        },
        {
            shopOwnerId: owner1._id,
            actorType: "user",
            actorId: owner1._id,
            action: "PAYMENT_APPROVED",
            entityType: "Payment",
            entityId: payment1._id,
            description: "Owner approved invoice 'INV-FH-101' (1250000 paise) and reserved weekly budget.",
            metadata: { invoiceId: inv1._id, amountPaise: 1250000 },
            severity: "info"
        },
        {
            shopOwnerId: owner1._id,
            actorType: "system",
            action: "BANK_DETAILS_CHANGED",
            entityType: "Supplier",
            entityId: supplier2._id,
            description: "Pending bank-detail change recorded for Deccan Packaging Co (XXXXXXXX4402). Existing verified details preserved.",
            metadata: { verificationStatus: "pending" },
            severity: "warning"
        },
        {
            shopOwnerId: owner1._id,
            actorType: "system",
            action: "INVOICE_MISMATCHED",
            entityType: "Invoice",
            entityId: inv3._id,
            description: "Invoice 'INV-DP-201' flagged: unit price (4500 paise) exceeds PO-2026-003 unit price (4000 paise).",
            metadata: { matchStatus: "mismatched" },
            severity: "critical"
        },
        {
            shopOwnerId: owner1._id,
            actorType: "system",
            action: "PAYMENT_FLAGGED",
            entityType: "Invoice",
            entityId: inv4._id,
            description: "Invoice 'INV-MD-301' flagged for owner review: no linked purchase order and Metro Dairy Supplies bank details are unverified.",
            metadata: { matchStatus: "unmatched" },
            severity: "warning"
        }
    ]);

    console.log("Seeded synthetic UdyamOS test data successfully:");
    console.log({
        users: [
            { email: owner1.email, id: String(owner1._id), password: "TestOwner@123" },
            { email: owner2.email, id: String(owner2._id), password: "TestOwner@123" }
        ],
        suppliers: {
            verified: String(supplier1._id),
            verifiedWithPendingBankChange: String(supplier2._id),
            unverified: String(supplier3._id),
            owner2Supplier: String(owner2Supplier._id)
        },
        purchaseOrders: [po1.orderNumber, po2.orderNumber, po3.orderNumber, po4.orderNumber].map(
            (orderNumber, i) => ({ orderNumber, id: String([po1, po2, po3, po4][i]._id) })
        ),
        invoices: [inv1, inv2, inv3, inv4, inv5].map((inv) => ({
            invoiceNumber: inv.invoiceNumber,
            id: String(inv._id),
            matchStatus: inv.matchStatus,
            paymentStatus: inv.paymentStatus
        })),
        payments: [
            { id: String(payment1._id), status: payment1.paymentStatus, amountPaise: payment1.amountPaise },
            { id: String(payment2._id), status: payment2.paymentStatus, amountPaise: payment2.amountPaise }
        ]
    });

    await mongoose.connection.close();
};

runSeed().catch(async (err) => {
    console.error("Seed failed:", err);
    if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
    }
    process.exit(1);
});
