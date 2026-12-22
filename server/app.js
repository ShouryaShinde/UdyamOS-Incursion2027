import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import ocrRoutes from "./routes/ocrRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import supplierRoutes from "./routes/supplierRoutes.js";
import purchaseOrderRoutes from "./routes/purchaseOrderRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import budgetRoutes from "./routes/budgetRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";

const app = express();

// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
}

// Routes
app.get("/", (req, res) => {
    res.json({
        message: "API is running",
    });
});

app.use("/api/ocr", ocrRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/purchase-orders", purchaseOrderRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/audit-logs", auditRoutes);

// Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;