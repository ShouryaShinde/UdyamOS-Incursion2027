import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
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
import stockRoutes from "./routes/stockRoutes.js";
import salesRoutes from "./routes/salesRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import assistantRoutes from "./routes/assistantRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEGACY_UPLOAD_DIR = path.resolve(__dirname, "uploads");

const app = express();


const allowedOrigins = new Set(
    (process.env.CLIENT_URL || "")
        .split(",")
        .map((s) => s.trim().replace(/\/$/, ""))
        .filter(Boolean)
);

allowedOrigins.add("https://udyam-os-incursion2027.vercel.app");

if (process.env.NODE_ENV !== "production") {
    allowedOrigins.add("http://localhost:5173");
    allowedOrigins.add("http://127.0.0.1:5173");
}

// Middleware
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }

        return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true
}));

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (fs.existsSync(LEGACY_UPLOAD_DIR)) {
    app.use(
        "/uploads",
        express.static(LEGACY_UPLOAD_DIR, {
            dotfiles: "deny",
            index: false,
            setHeaders: (res) => {
                res.setHeader("X-Content-Type-Options", "nosniff");
            }
        })
    );
}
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
app.use("/api/stock", stockRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/assistant", assistantRoutes);

// Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;