# UdyamOS — Backend Data Flow Context & Operations Log

> **Maintained by:** AI Assistant (for the Backend Data Flow track — Database Models, Controllers, Routes, Middleware & Services)  
> **Reference Specs:** [`docs/AI_CONTEXT.md`](./AI_CONTEXT.md) | [`docs/DATABASE_SPECIFICATION.md`](./DATABASE_SPECIFICATION.md)

---

## 1. Agent Working Context

### Scope & Team Division
- **Team size:** 4 members.
- **Current Track Scope:** Database Models, Controllers, Routes, Middleware, and backend data-flow Services in `server/`.
- **Integration Touchpoints:**
  - Teammate OCR pipeline already present in `server/ocr-engine/main.py`, `server/services/ocrService.js`, `server/controllers/ocrController.js`, and `server/routes/ocrRoutes.js` (expects Multer `uploadMiddleware` to populate `req.file`).
  - Frontend client lives in `client/` (Vite + React, `CLIENT_URL` in `server/.env-example`).

### Technical Conventions & Non-Negotiable Invariants
1. **Stack (`server/package.json`):** Node.js (ES Modules `"type": "module"`), Express `^5.3.0`, Mongoose `^9.13.6`, Zod `^4.6.7`, `jsonwebtoken`, `bcryptjs`, `multer`, `cors`, `cookie-parser`, `dotenv`.
2. **Money:** Integer paise everywhere (`*Paise` fields, `Number.isSafeInteger`). Helpers in `server/utils/currency.js` (`rupeesToPaise`, `paiseToRupees`). Recompute all totals on the server.
3. **Ownership Scoping:** Derive `shopOwnerId` / `userId` strictly from authenticated JWT/session (`req.user`), never from `req.body` or params. Cross-check referenced `Supplier`, `PurchaseOrder`, `Invoice`, `Payment` belong to the same owner.
4. **AI / OCR Boundary:** OCR and LLM outputs are untrusted inputs — validate types/enums/totals with Zod and backend logic. Never let AI handle auth, duplicate detection, bank verification, budget enforcement, or payment status.
5. **Bank Details Safety:** Never silently overwrite `Supplier.bankDetails` from extracted invoices; changes create a `bankDetailsHistory` entry requiring explicit owner verification. Mask account numbers in API responses and logs.
6. **Budget & Payment Safety:**
   - Explicit timezone (`Asia/Kolkata`) for `WeeklyBudget` boundaries.
   - Atomic conditional updates for reservations (`spentAmountPaise + reservedAmountPaise + requestedAmountPaise <= budgetLimitPaise`).
   - Mock payment mode only (`paymentMode: "mock"`). Separate `Payment` (overall obligation + payee snapshot) from `PaymentAttempt` (`attemptNumber`, unique `idempotencyKey`). Reconcile `unknown` attempts before retrying.
7. **Auditability:** Append-only `AuditLog` entries for significant state transitions (`INVOICE_*`, `BANK_DETAILS_CHANGED`, `PAYMENT_*`), without secrets or full bank account numbers.

---

## 2. Current Codebase Snapshot (Verified 2026-12-22)

### Existing Files in `server/`
- **Entry & Config:** `server/server.js`, `server/app.js`, `server/config/db.js`, `server/.env-example`, `server/seed/seedData.js` (`npm run seed` / `node seed/seedData.js`)
- **Utils:** `server/utils/currency.js` (`rupeesToPaise`, `paiseToRupees`, `computeLineItemsTotalPaise`), `server/utils/AppError.js`, `server/utils/asyncHandler.js`, `server/utils/masking.js`, `server/utils/weekBounds.js`, `server/utils/validators.js`, `server/utils/transaction.js`
- **Middleware:** `server/middleware/authMiddleware.js`, `server/middleware/validateMiddleware.js`, `server/middleware/errorMiddleware.js`
- **Models (`server/models/`):** All 8 specification models (`User.js`, `Supplier.js`, `PurchaseOrder.js`, `Invoice.js`, `Payment.js`, `PaymentAttempt.js`, `WeeklyBudget.js`, `AuditLog.js`)
- **Services:** `server/services/verificationEngine.js`, `server/services/budgetService.js`, `server/services/auditService.js`
- **Controllers:** `authController.js`, `supplierController.js`, `purchaseOrderController.js`, `invoiceController.js`, `budgetController.js`, `paymentController.js`, `auditController.js`
- **Routes:** `authRoutes.js` (`/api/auth`), `supplierRoutes.js` (`/api/suppliers`), `purchaseOrderRoutes.js` (`/api/purchase-orders`), `invoiceRoutes.js` (`/api/invoices`), `budgetRoutes.js` (`/api/budgets`), `paymentRoutes.js` (`/api/payments`), `auditRoutes.js` (`/api/audit-logs`)
- **OCR Module (Untouched per user instruction):** `server/routes/ocrRoutes.js` (mounted at `/api/ocr`), `server/controllers/ocrController.js`, `server/services/ocrService.js`, `server/ocr-engine/main.py`

### Schema & Code Audit Findings
- **Resolved in Phase 1 (2026-12-22):**
  1. Created `server/models/WeeklyBudget.js` with `shopOwnerId`, `weekStart`, `weekEnd` (`> weekStart`), paise fields, `availableAmountPaise` virtual, and unique `{ shopOwnerId: 1, weekStart: 1 }` index.
  2. Fixed `server/models/User.js`: switched `"bcrypt"` import to `"bcryptjs"`, added missing `await` on `bcrypt.hash`, added `businessName` alias on `shopname`, added `phone`, `businessAddress`, `isActive`, and `toJSON` transform stripping `password`.
  3. Fixed `server/models/Invoice.js`: renamed `matchSatus` to `matchStatus`, added `fileHash` + non-unique lookup index, added `"failed"` to `paymentStatus` enum, added `dueDate >= invoiceDate` validation, trimmed `invoiceNumber`, and added `{ shopOwnerId: 1, createdAt: -1 }` index.
  4. Added minor schema polish & query indexes to `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js`.
- **Remaining Open Integration Item:**
  - Structured LLM extraction JSON -> `Invoice` creation and RazorpayX Test Mode payout execution remain to be wired. (`server/routes/ocrRoutes.js` now uses `uploadMiddleware.js` + `requireAuth`.)

---

## 3. Planned Implementation Roadmap (Data Flow)

- [x] **Phase 1 — Finalize Models & Fixes:** Created `WeeklyBudget.js`; fixed `User.js` and `Invoice.js`; refined `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js`. Verified all 8 models load and validate in Node.js.
- [x] **Phase 2 — Core Middleware & Helpers:** Built `authMiddleware.js` (JWT + owner scoping), `validateMiddleware.js` (Zod v4 + ObjectId checks), `errorMiddleware.js`, `masking.js`, `weekBounds.js` (`Asia/Kolkata`), `auditService.js`, `validators.js`, and `transaction.js`.
- [x] **Phase 3 — Auth, Supplier & PurchaseOrder Flows:** Built `authController`/`authRoutes`, `supplierController`/`supplierRoutes` (including bank-detail change proposal & owner review), and `purchaseOrderController`/`purchaseOrderRoutes` (server-recomputed totals + state transitions).
- [x] **Phase 4 — Invoice Verification Engine & Decision Flows:** Built `verificationEngine.js` (duplicate detection, server arithmetic recomputation, PO line-item matching, supplier/bank verification, extracted-bank-detail diffing, budget availability check) and `invoiceController`/`invoiceRoutes`.
- [x] **Phase 5 (Data-Flow Half) — Weekly Budget & Payment Lifecycle Control:** Built `budgetService.js` (atomic conditional reservation/release/commit), `budgetController`/`budgetRoutes`, and `paymentController`/`paymentRoutes` (approve/reject/cancel + `PaymentAttempt` listing; mock payment sandbox executor deferred per user scope).
- [x] **Phase 6 — Audit & Activity Feed:** Built `auditController`/`auditRoutes` (`/api/audit-logs`).
- [ ] **Phase 7 — Teammate Integrations & E2E DB Tests:** Plug in LLM extraction JSON into invoice workflow, wire mock payment sandbox executor (`PaymentAttempt` execution & reconciliation), and run integration tests against MongoDB.

---

## 4. Prompt & Operations Log

### Entry #1 — 2026-12-22
- **Prompt Summary:** Read `docs/AI_CONTEXT.md` and `docs/DATABASE_SPECIFICATION.md` to understand UdyamOS; note that 7 models have been implemented; focus on Database Models, Controllers, and Routes (data flow) in a 4-person team; create and maintain a context file + prompt/operations log for upcoming work.
- **Operations Performed:**
  - Read `docs/AI_CONTEXT.md` and `docs/DATABASE_SPECIFICATION.md`.
  - Inspected `server/` directory structure, `server/package.json`, `server/app.js`, `server/server.js`, `server/config/db.js`, `server/utils/currency.js`, and OCR files (`ocrRoutes.js`, `ocrController.js`, `ocrService.js`).
  - Audited all 7 existing Mongoose models (`User.js`, `Supplier.js`, `PurchaseOrder.js`, `Invoice.js`, `Payment.js`, `PaymentAttempt.js`, `AuditLog.js`).
  - Created `docs/AGENT_DATAFLOW_LOG.md` to track context, schema audit findings, data-flow roadmap, and future prompt/operation entries.
- **Next Suggested Action:** Resolve the Phase 1 model items (`WeeklyBudget.js`, `User.js` `bcryptjs`/`await` fix, `Invoice.js` `matchSatus` typo) before implementing auth, supplier, and purchase-order routes/controllers.

### Entry #2 — 2026-12-22
- **Prompt Summary:** Apply relevant updates to `server/models/` while leaving OCR-related files untouched.
- **Operations Performed:**
  - Searched `client/src/` and `server/` for existing references to `shopname`, `businessName`, `matchSatus`, `matchStatus`, and `WeeklyBudget` (none outside `User.js` and `Invoice.js`).
  - Created `server/models/WeeklyBudget.js` (with `weekEnd > weekStart` validation, `availableAmountPaise` virtual, and unique `{ shopOwnerId: 1, weekStart: 1 }` index).
  - Updated `server/models/User.js` (`bcryptjs`, `await bcrypt.hash`, `businessName` alias on `shopname`, `phone`, `businessAddress`, `isActive`, `toJSON` password stripping).
  - Updated `server/models/Invoice.js` (`matchStatus` typo fix, `fileHash`, `"failed"` in `paymentStatus`, `dueDate >= invoiceDate` validation, `trim`, indexes).
  - Updated `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js` with consistent trimming/validation messages and supporting query indexes.
  - Verified all 8 models import and validate cleanly via Node.js (`validateSync()`).
  - Verified no OCR files (`ocrRoutes.js`, `ocrController.js`, `ocrService.js`, `ocr-engine/`) were modified.
- **Next Suggested Action:** Move to Phase 2 (auth & owner-scoping middleware, error/validation helpers, account masking, and audit-log helper) and Phase 3 (Auth, Supplier, and PurchaseOrder controllers & routes).

### Entry #3 — 2026-12-22
- **Prompt Summary:** Design and implement Controllers, Routes, and full Verification Engine checks; skip LLM extracted JSON and Payment sandbox service; leave OCR files untouched.
- **Operations Performed:**
  - Added utilities & middleware: `AppError.js`, `asyncHandler.js`, `masking.js`, `weekBounds.js`, `validators.js`, `transaction.js`, `computeLineItemsTotalPaise` in `currency.js`, `authMiddleware.js`, `validateMiddleware.js`, `errorMiddleware.js`.
  - Built services: `auditService.js`, `budgetService.js` (atomic conditional `$expr` reserve/release/commit), and `verificationEngine.js` (duplicate number/hash check, server arithmetic recomputation, PO matching, supplier/bank verification & diff detection, budget availability check, routine vs owner-review classification).
  - Built controllers & routes: `auth`, `suppliers`, `purchase-orders`, `invoices`, `budgets`, `payments`, and `audit-logs`, mounted in `server/app.js` with `cookie-parser`, `morgan`, `notFoundHandler`, and `errorHandler`.
  - Updated `server/.env-example` with `JWT_SECRET` and `JWT_EXPIRES_IN`.
  - Smoke-tested `app.js`, verification engine functions, currency/masking/week-bounds helpers, and HTTP routes (`/`, `/api/invoices` unauthenticated `401`, unknown route `404`).
- **Next Suggested Action:** Add `JWT_SECRET` to `server/.env`, then run end-to-end API tests against MongoDB or integrate the LLM extraction / payment sandbox modules when ready.

### Entry #4 — 2026-12-22
- **Prompt Summary:** Insert synthetic dummy data into MongoDB so the team can test and validate the models, verification engine, controllers, and routes.
- **Operations Performed:**
  - Created idempotent seed script `server/seed/seedData.js` and added `"seed": "node seed/seedData.js"` to `server/package.json`.
  - Executed `node seed/seedData.js` against MongoDB Atlas (`ac-lmnbe0e-shard-00-02.sswrywc.mongodb.net`), inserting synthetic records across all 8 collections:
    - 2 Users (`owner@udyamos.test`, `owner2@udyamos.test`, password `TestOwner@123`) for multi-owner isolation testing.
    - 4 Suppliers (verified `FreshHarvest Agro Traders`, verified with pending bank change `Deccan Packaging Co`, unverified `Metro Dairy Supplies`, and owner2's `Coastal Spices`).
    - 3 WeeklyBudgets (Owner 1 current IST week: limit `5000000` / reserved `1250000` / spent `850000` paise; Owner 1 previous week; Owner 2 current week).
    - 4 PurchaseOrders (`PO-2026-001`..`PO-2026-004`).
    - 5 Invoices (`INV-FH-101` matched/approved, `INV-FH-100` matched/paid, `INV-DP-201` mismatched/pending_approval, `INV-MD-301` unmatched/pending_approval, `INV-FH-102` partially_matched/unpaid).
    - 2 Payments + 1 PaymentAttempt (`MOCK-TXN-20261222-0001`).
    - 6 AuditLogs covering upload, match/mismatch, bank-detail change, flagging, approval, and payment success.
- **Next Suggested Action:** Log in via `POST /api/auth/login` with `owner@udyamos.test` / `TestOwner@123` (ensure `JWT_SECRET` is set in `server/.env`) and test supplier bank-change review, invoice verification/decision, budget reservation, and owner isolation.

### Entry #5 — 2026-12-23
- **Prompt Summary:** Connect the server Login/Sign Up logic with the frontend pages and ensure details are stored in MongoDB.
- **Operations Performed:**
  - Inspected `client/src/pages/LoginPage.jsx`, `client/src/pages/SignupPage.jsx`, `client/src/context/AuthContext.jsx`, `client/src/services/api.js`, `client/.env`, and `server/.env` settings.
  - Added phone-number normalization + lookup (`email` or `phone`) in `server/controllers/authController.js` and `server/routes/authRoutes.js`, plus a partial unique index on `phone` in `server/models/User.js` (`phone` stored when provided as normalized 10-digit string).
  - Updated `server/app.js` CORS configuration to allow comma-separated `CLIENT_URL` entries and local Vite origins (`http://localhost:5173`, `http://127.0.0.1:5173`) in non-production (fixing mismatch with `CLIENT_URL=https://localhost:5173` in `.env`).
  - Added `getMeRequest` in `client/src/services/api.js` and session hydration/validation (`GET /api/auth/me`) in `client/src/context/AuthContext.jsx`.
  - Verified `client` Vite production build (`vite build`) and executed an end-to-end auth test against MongoDB Atlas (`register` -> DB persistence check -> email login -> phone login -> `GET /api/auth/me` -> CORS `http://localhost:5173` -> `401` invalid password -> `409` duplicate email).
- **Next Suggested Action:** Start `server` and `client` dev servers to test Login/Sign Up interactively in the browser, or wire the remaining `client/src/services/api.js` endpoints (`/budgets/current`, `/invoices/:id/decision`) to match the new backend routes.

### Entry #6 — 2026-12-23
- **Prompt Summary:** Update frontend forms to add payment-relevant fields, and update `docs/AI_CONTEXT.md` to reflect RazorpayX Test Mode with dummy payee and supplier details.
- **Operations Performed:**
  - Updated `docs/AI_CONTEXT.md` (Sections 1, 4, 9) to document RazorpayX Test Mode / mock payment execution with dummy payee and supplier details and current implementation status.
  - Updated `client/src/services/api.js` & `client/src/context/AppDataContext.jsx` to align with backend routes and integer-paise conversions (`/api/suppliers`, `/api/suppliers/:id/bank-details/:historyId/review`, `/api/purchase-orders`, `/api/invoices`, `/api/invoices/:id/decision`, `/api/budgets/current`, `/api/payments`, `/api/payments/:id/{approve,reject,cancel}`).
  - Updated `client/src/pages/SignupPage.jsx` with optional initial weekly budget cap (`weeklyBudget`).
  - Updated `client/src/components/MasterDataDrawer.jsx` with required supplier `email`, `phone`, `accountHolderName`, `bankName`, `accountNumber`, `ifscCode`, optional `upiId`, `markVerified` toggle, inline pending bank-detail verification actions, and `supplierId`-linked Purchase Order form.
  - Updated `client/src/pages/InvoicesPage.jsx`, `client/src/pages/UploadInvoicePage.jsx`, and `client/src/pages/DashboardPage.jsx` with a full `New Invoice & Payment Check` form (supplier, optional PO, invoice/due dates, line items, optional invoice bank-details diff check, `autoApproveIfValid`), mismatch override checkbox, `Payment Queue (RazorpayX Test Payee Snapshot)` controls, and reserved-budget display.
- **Next Suggested Action:** Wire the RazorpayX Test Mode payout executor onto `Payment` and `PaymentAttempt` when ready for payout execution testing.

### Entry #7 — 2026-12-23
- **Prompt Summary:** Allow the Shop Owner to enter and update their own (demo/dummy) bank details in the UI, persist them in MongoDB, execute payouts via the developer's RazorpayX account, and display the Shop Owner's payer details on generated payment slips.
- **Operations Performed:**
  - Added `payerBankDetails` to `server/models/User.js` (with `toJSON` account-number masking) and `payerDetails` snapshot to `server/models/Payment.js` (masked via `sanitizePayment` in `server/utils/masking.js`).
  - Added `PATCH /api/auth/me` (`updateProfileSchema`, `updateMe`) in `server/routes/authRoutes.js` & `server/controllers/authController.js` (preserving existing unmasked `accountNumber` when masked/placeholder submitted) and snapshotted `payerDetails` onto `Payment` in `invoiceController.js` and `paymentController.js`.
  - Updated `client/src/pages/SignupPage.jsx` with optional `payerBankDetails`, added `OwnerProfileModal.jsx` + header/sidebar triggers in `Layout.jsx`, and updated `ReceiptModal.jsx`, `format.js`, and `InvoicesPage.jsx` to display & download payment slips showing **Paid From (Shop Owner)** and **Paid To (Supplier)**.
  - Verified end-to-end against MongoDB Atlas (`register`, `PATCH /api/auth/me` account preservation, `Payment` `payerDetails` + `payeeDetails` snapshots) and passed `vite build` + `eslint` with zero errors.
### Entry #8 — 2026-12-23
- **Prompt Summary:** Wire the frontend Invoice Upload page to the backend OCR pipeline using Multer so uploaded invoice images are received by the backend and forwarded to the OCR model (S3 out of scope).
- **Operations Performed:**
  - Created `server/middleware/uploadMiddleware.js` using `multer` disk storage (`os.tmpdir()/udyamos-ocr-uploads`, UUID filenames), validating allowed image MIME types & extensions (`image/jpeg`, `image/png`, `image/webp`; `.jpg`, `.jpeg`, `.png`, `.webp`) and enforcing a 10 MB file size limit with `AppError` errors.
  - Updated `server/middleware/errorMiddleware.js` to return clean `413` / `400` responses for `MulterError`.
  - Updated `server/controllers/ocrController.js` to use `asyncHandler` / `AppError` and clean up temporary uploaded files in a `finally` block.
  - Updated `server/routes/ocrRoutes.js` to enforce `requireAuth` and attach `upload.single("invoice")` on `POST /api/ocr/extract` (no changes to `server/ocr-engine/main.py` or `server/services/ocrService.js`).
  - Added `extractInvoiceOCR(file)` in `client/src/services/api.js` sending `FormData` (`invoice` field) to `/api/ocr/extract` without manually setting `Content-Type`.
  - Updated `client/src/pages/UploadInvoicePage.jsx` to call `extractInvoiceOCR` on image upload, display loading/error states, and render the extracted OCR transcript (`modelMode`, `filename`, copy-to-clipboard button, image preview).
  - Verified `client` `vite build` passes cleanly, unauthenticated `POST /api/ocr/extract` returns `401`, Multer accepts valid PNGs and rejects invalid PDFs (`400`) and oversized files (`413`), and `ocrService.extractInvoiceText` forwards `multipart/form-data` properly to `OCR_API_URL`.
- **Next Suggested Action:** Run the FastAPI OCR service (`server/ocr-engine/main.py`), upload a real synthetic invoice image from `UploadInvoicePage.jsx`, and plug in structured LLM extraction JSON when ready.
