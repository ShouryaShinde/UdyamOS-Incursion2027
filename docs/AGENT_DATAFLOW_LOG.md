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
- **Services:** `server/services/verificationEngine.js`, `server/services/budgetService.js`, `server/services/auditService.js`, `server/services/mockPaymentService.js`, `server/services/paymentSlipService.js`, `server/services/emailService.js`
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
  - All core backend/frontend integrations (including AWS S3 invoice image storage with presigned GET URLs and Groq Cloud `openai/gpt-oss-20b` extraction) are wired and ready for runtime verification.

---

## 3. Planned Implementation Roadmap (Data Flow)

- [x] **Phase 1 — Finalize Models & Fixes:** Created `WeeklyBudget.js`; fixed `User.js` and `Invoice.js`; refined `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js`. Verified all 8 models load and validate in Node.js.
- [x] **Phase 2 — Core Middleware & Helpers:** Built `authMiddleware.js` (JWT + owner scoping), `validateMiddleware.js` (Zod v4 + ObjectId checks), `errorMiddleware.js`, `masking.js`, `weekBounds.js` (`Asia/Kolkata`), `auditService.js`, `validators.js`, and `transaction.js`.
- [x] **Phase 3 — Auth, Supplier & PurchaseOrder Flows:** Built `authController`/`authRoutes`, `supplierController`/`supplierRoutes` (including bank-detail change proposal & owner review), and `purchaseOrderController`/`purchaseOrderRoutes` (server-recomputed totals + state transitions).
- [x] **Phase 4 — Invoice Verification Engine & Decision Flows:** Built `verificationEngine.js` (duplicate detection, server arithmetic recomputation, PO line-item matching, supplier/bank verification, extracted-bank-detail diffing, budget availability check) and `invoiceController`/`invoiceRoutes`.
- [x] **Phase 5 — Weekly Budget & Mock Payment System:** Built `budgetService.js` (atomic conditional reservation/release/commit), `budgetController`/`budgetRoutes`, `mockPaymentService.js` (`PaymentAttempt` execution, idempotency, `unknown` reconciliation, retry), `paymentSlipService.js`, `emailService.js` (`nodemailer`), and updated `paymentController`/`paymentRoutes` (`/execute`, `/attempts/:attemptId/reconcile`, `/slip`, `/send-slip`).
- [x] **Phase 6 — Audit & Activity Feed:** Built `auditController`/`auditRoutes` (`/api/audit-logs`).
- [x] **Phase 7 — Teammate LLM Integration:** Initially wired local Ollama (`qwen2.5:7b-instruct`), later migrated to Groq Cloud (`openai/gpt-oss-20b`) structured extraction into `POST /api/ocr/extract` and pre-filled `UploadInvoicePage.jsx` with validated paise-normalized JSON. (Mock payment E2E tests verified against MongoDB Atlas.)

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

### Entry #9 — 2026-12-23
- **Prompt Summary:** Follow the teammate OCR setup guide (Option B — CPU / no NVIDIA GPU) in `server/ocr-engine/`, install dependencies, verify `server/.env`, and test `/health`.
- **Operations Performed:**
  - Verified `server/.gitignore` contains `ocr-engine/venv/` and `ocr-engine/__pycache__/`, and `server/.env` contains `OCR_API_URL=http://127.0.0.1:8000/ocr`.
  - Verified `server/ocr-engine/venv` (Python 3.11.9, `pip` 26.3.1, `paddlepaddle` 3.3.1 CPU) and installed `"paddleocr[doc-parser]"`, `fastapi`, `uvicorn`, `python-multipart`, and `pillow`.
  - Started `uvicorn main:app --host 127.0.0.1 --port 8000` with `FLAGS_use_mkldnn="0"`, `FLAGS_enable_pir_api="0"`, and `PADDLE_PDX_ENABLE_MKLDNN_BYDEFAULT="False"`, downloaded initial PaddleOCR CPU fallback weights (`UVDoc`, `PP-LCNet_x1_0_textline_ori`, `PP-OCRv6_medium_det`, `PP-OCRv6_medium_rec`), and verified `GET http://127.0.0.1:8000/health` returned `{"status":"ok","model_mode":"standard"}`.
- **Next Suggested Action:** Start all three dev terminals (`ocr-engine` with Option B flags, `server`, and `client`) and test uploading a synthetic invoice image from `UploadInvoicePage.jsx`.

### Entry #10 — 2026-12-24
- **Prompt Summary:** Implement the Mock Payment System (replacing Razorpay), keeping LLM extraction out of scope: after verification matches PO/supplier details, let the owner confirm payment (or require approval with flagged details), generate a downloadable payment slip with Shop Owner and Supplier details, and email the slip to the supplier.
- **Operations Performed:**
  - Installed `nodemailer` in `server/` and added SMTP / Ethereal env vars to `server/.env-example`.
  - Extended `server/models/Payment.js` with `slipEmail` tracking (`status`, `recipient`, `sentAt`, `messageId`, `previewUrl`, `transportMode`, `error`).
  - Created `server/services/paymentSlipService.js` (structured masked slip + `.txt` and HTML formatters), `server/services/emailService.js` (SMTP / Ethereal / `mock_preview` JSON transport with `.txt` attachment), and `server/services/mockPaymentService.js` (idempotent execution, `unknown` attempt blocking & reconciliation, atomic budget commit/release, retry re-reservation, and automatic slip email dispatch).
  - Updated `server/controllers/paymentController.js` and `server/routes/paymentRoutes.js` with `latestAttempt` enrichment and new routes: `POST /api/payments/:id/execute`, `POST /api/payments/:id/attempts/:attemptId/reconcile`, `GET /api/payments/:id/slip` (supports `?format=txt`), and `POST /api/payments/:id/send-slip`.
  - Updated `docs/AI_CONTEXT.md` and removed all Razorpay references from `client/src/` and `server/`.
  - Updated `client/src/services/api.js`, `client/src/context/AppDataContext.jsx`, `client/src/utils/format.js`, `client/src/pages/SignupPage.jsx`, `client/src/components/OwnerProfileModal.jsx`, `client/src/components/MasterDataDrawer.jsx`, `client/src/components/ReceiptModal.jsx`, and `client/src/pages/InvoicesPage.jsx` with verification result cards, **Confirm & Pay Now (Mock)** / **Approve & Pay Now (Mock)** flows, `unknown` reconciliation buttons, auto-opened payment slip modal, **Download Slip**, and **Email Supplier** actions.
  - Verified `client` `vite build` + `eslint` (exit code `0`) and ran an end-to-end backend test against MongoDB Atlas covering execution, idempotency replay, masked `.txt` slip download, `unknown` attempt blocking retry (`409`), reconciliation as `failed`, retry success (`attemptNumber: 2`), atomic budget accounting (`spentAmountPaise: 150000`, `reservedAmountPaise: 0`), and mock email dispatch (`supplier_mock@udyamos.test`).
- **Next Suggested Action:** Configure `SMTP_*` (or `EMAIL_USE_ETHEREAL=true`) in `server/.env` if real email delivery/preview URLs are desired during demos, and connect teammate's LLM extraction JSON output to `POST /api/invoices`.

### Entry #11 — 2026-12-24
- **Prompt Summary:** Upgrade payment slip downloads from `.txt` to a nicely designed PDF format.
- **Operations Performed:**
  - Installed `pdfkit` in `server/` and added `generatePaymentSlipPdfBuffer(slip)` in `server/services/paymentSlipService.js` matching the UdyamOS design system (`#FFC914` header banner, status pill, hero summary card, rounded Paid From / Paid To cards with clipped top accent bars, invoice reference strip, line-item table with page-break safety, total box, deterministic-controls callout, and footer; `Rs.` formatting for crisp WinAnsi Helvetica rendering).
  - Updated `server/services/emailService.js` to attach the generated `.pdf` (`application/pdf`) instead of `.txt`, and updated `server/controllers/paymentController.js` (`GET /api/payments/:id/slip?format=pdf`, keeping `?format=txt` available).
  - Added `downloadPaymentSlipPdf` in `client/src/services/api.js`, wired **Download PDF** in `client/src/components/ReceiptModal.jsx`, fixed `maskAccount` double-masking (`"****"` -> `"********"`) in `client/src/utils/format.js`, and replaced `.txt` fallback with a styled printable HTML/PDF view.
  - Visually inspected rendered PDF page (`sample_slip.pdf`), verified `emailService` PDF dispatch, and verified `client` `vite build` + `eslint` passed with exit code `0`.
- **Next Suggested Action:** Restart `node server.js` and test **Download PDF** / **Email Supplier** from the Payment Slip modal in the browser.

### Entry #12 — 2026-12-24
- **Prompt Summary:** Fix 5 workflow bugs: (1) auto-match open PO when invoice omits PO selection, (2) move completed payments out of Payment Queue, (3) auto-generate PO order numbers, (4) show rich PO details in invoice form & exclude completed/cancelled POs (and mark POs completed on payment), (5) fix mailer truthfulness/SMTP reporting.
- **Operations Performed:**
  - Added `findAutoMatchingPurchaseOrder` in `server/services/verificationEngine.js` and wired auto-PO discovery into `createInvoice` and `verifyInvoice` in `server/controllers/invoiceController.js` (attaching `AUTO_MATCHED_PO` flag and populating `purchaseOrderId`).
  - Made `orderNumber` optional in `server/routes/purchaseOrderRoutes.js` and added `generateNextOrderNumber` (`PO-YYYY-NNN` sequential IST-year generator, default status `confirmed`) in `server/controllers/purchaseOrderController.js`.
  - Updated `server/services/mockPaymentService.js` (`syncPurchaseOrderOnPaymentSuccess`) to transition linked POs to `completed` (or `partially_received` for partial matches) upon payment success.
  - Updated `server/services/emailService.js` so unconfigured SMTP returns `sent: false` (`transportMode: "unconfigured"`) instead of falsely reporting `sent: true`, and validated `info.accepted`/`info.rejected` on SMTP sends.
  - Updated `client/src/components/MasterDataDrawer.jsx` (auto-generated PO order number badge, multi-item PO form, accurate `orderStatus` pill), `client/src/pages/InvoicesPage.jsx` & `UploadInvoicePage.jsx` (open-PO-only dropdown with item/total/date summary + Selected PO Details card + "Fill items from PO", split **Payment Queue (Awaiting Execution)** vs **Completed Payments**, and auto-matched PO badge), and `client/src/context/AppDataContext.jsx` (refresh `purchaseOrders` after payment and surface email failures accurately).
  - Verified `client` `vite build` + `eslint` (`0` errors) and ran an E2E test against MongoDB Atlas + real Gmail SMTP confirming auto-generated POs, auto-PO matching, PO completion on payment, real SMTP send (`transportMode: "smtp"`), and honest `sent: false` when SMTP is unconfigured.
- **Next Suggested Action:** Restart `node server.js` so all updated backend controllers/services and `.env` SMTP credentials are active, then test end-to-end in the browser.

### Entry #13 — 2026-12-24
- **Prompt Summary:** Limit the Completed Payments section in `InvoicesPage.jsx` to display at most the 2 most recent completed payments.
- **Operations Performed:**
  - Updated `completedPayments` memo in `client/src/pages/InvoicesPage.jsx` to sort settled payments by `paidAt || updatedAt || createdAt` descending and `.slice(0, 2)`, and renamed the section heading to `Recent Completed Payments (Slips & Email Status)`.
- **Next Suggested Action:** Verify in browser UI; older paid invoices remain accessible with **Slip** buttons in the **All invoices** table.

### Entry #14 — 2026-12-24
- **Prompt Summary:** Add a section on the Invoices page to view pending Purchase Orders.
- **Operations Performed:**
  - Added `pendingPurchaseOrders` (`!['completed', 'cancelled'].includes(po.orderStatus)`) and `handleCreateInvoiceFromPo` in `client/src/pages/InvoicesPage.jsx`.
  - Added a **Pending Purchase Orders** section displaying PO number, status, supplier, dates, total amount, line items, **Manage Orders**, and **Create Invoice from PO** (pre-fills the New Invoice form with supplier, PO, and items).
- **Next Suggested Action:** Review in the browser UI.

### Entry #15 — 2026-12-24
- **Prompt Summary:** Fix pending Purchase Orders showing POs that had already been completed/paid previously.
- **Operations Performed:**
  - Backfilled stale MongoDB `PurchaseOrder` statuses for already-paid invoices (`ORD0001` from `INV-2026` and `ORD-0002` from `INV-00002` updated to `completed`).
  - Updated `findAutoMatchingPurchaseOrder` in `server/services/verificationEngine.js` to skip POs already linked to `approved`, `processing`, or `paid` invoices.
  - Updated `client/src/pages/InvoicesPage.jsx` (`completedOrBilledPoIds`) and `client/src/pages/UploadInvoicePage.jsx` to exclude POs that are `completed`/`cancelled` or already linked to an `approved`/`processing`/`paid` non-partial invoice.
  - Verified `vite build` and `eslint` passed with exit code `0`.
- **Next Suggested Action:** Refresh the browser to see only truly pending Purchase Orders.

### Entry #16 — 2026-12-24
- **Prompt Summary:** Auto-generate `INV-YYYY-NNN` invoice numbers when entered manually (if left blank), while requiring an explicit invoice number when extracted from an uploaded invoice.
- **Operations Performed:**
  - Made `invoiceNumber` optional in `createInvoiceSchema` in `server/routes/invoiceRoutes.js`.
  - Added `generateNextInvoiceNumber` (`INV-<IST_YEAR>-001`, `002`, ...) in `server/controllers/invoiceController.js`; `createInvoice` auto-generates an `INV` number only when `invoiceNumber` is blank **and** neither `extractedData` nor `invoiceImageUrl` is present (rejecting `400` if an uploaded/extracted invoice omits `invoiceNumber`).
  - Updated `createInvoice` in `client/src/services/api.js` (omits blank `invoiceNumber` from body) and `client/src/pages/InvoicesPage.jsx` (optional manual input labeled `"Invoice Number (auto-generated if blank)"`).
  - Updated `handleSubmitForPaymentVerification` in `client/src/pages/UploadInvoicePage.jsx` to require `draft.invoiceNumber` from extracted bills rather than falling back to a generated `INV-*` string.
  - Verified with E2E MongoDB Atlas test (manual auto-gen `001`/`002`, `400` on missing `invoiceNumber` with `extractedData`, preserving explicit `EXT-BILL-9988`) and `vite build` + `eslint` (`0` errors).
- **Next Suggested Action:** Restart `node server.js` so the updated backend invoice validation/auto-numbering is active.

### Entry #17 — 2026-12-24
- **Prompt Summary:** Add semantic badge colors (green for paid/accepted/verified/matched, yellow for approved/pending, red for rejected/failed/cancelled/unverified, blue for processing/partial).
- **Operations Performed:**
  - Added `green`, `red`, and `blue` variants (plus refined `yellow` border) in `client/src/components/ui/Pill.jsx`.
  - Updated `StatusBadge` and status pills in `DashboardPage.jsx`, `InvoicesPage.jsx`, `MasterDataDrawer.jsx`, `StockPage.jsx`, and `UploadInvoicePage.jsx`.
  - Verified `vite build` and `eslint` passed with exit code `0`.
- **Next Suggested Action:** Review the color-coded status badges in the browser UI.

### Entry #18 — 2026-12-25
- **Prompt Summary:** Implement temporary local invoice image storage (`server/uploads/`, S3 out of scope) and structured LLM extraction using local Ollama (`qwen2.5:7b-instruct`), returning validated JSON to pre-fill `UploadInvoicePage.jsx`.
- **Operations Performed:**
  - Updated `server/middleware/uploadMiddleware.js` to store uploaded invoice images in `server/uploads/` with safe unique filenames (`Date.now()-random-sanitizedName.ext`), keeping strict MIME/extension validation (`jpg`/`jpeg`/`png`/`webp`, 10 MB limit).
  - Added `uploads/` to `server/.gitignore` and documented `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in `server/.env-example`. (Confirmed `server/app.js` already exposes `/uploads` via `express.static(UPLOAD_DIR, ...)`.)
  - Created `server/services/invoiceExtraction/llmExtractor.js` calling `${OLLAMA_BASE_URL}/api/chat` with `qwen2.5:7b-instruct`, `temperature: 0`, `stream: false`, and `format: z.toJSONSchema(extractedInvoiceSchema)`; validates output with Zod, converts rupees to integer paise (`rupeesToPaise`), recomputes `totalAmountPaise` (`computeLineItemsTotalPaise`), keeps `llmReportedTotalPaise` separately with `totalMismatch`, and throws clean `AppError`s on failures.
  - Updated `server/controllers/ocrController.js` to retain uploaded images in `server/uploads/`, call `extractStructuredInvoice(ocrText)`, and return `{ success, filename, modelMode, transcript, ocrText, structuredData, invoiceImageUrl }`.
  - Updated `client/src/services/api.js` (`resolveAssetUrl`, extended `extractInvoiceOCR`) and `client/src/pages/UploadInvoicePage.jsx` to preview uploaded images via `invoiceImageUrl`, pre-fill editable invoice/line-item fields in rupees, surface `totalMismatch` warnings, show extracted bank details as untrusted read-only info (optional diff check checkbox), and allow toggling raw OCR text.
  - Verified live Ollama extraction against `qwen2.5:7b-instruct` (correctly flagged `totalMismatch: true` for `131100` vs `140000` paise) and passed `client/` `vite build` (`dist/assets/index-BOqa11kY.js`, 950 ms).
- **Next Suggested Action:** Run `npm install` in `server/` to install `nodemailer` (if missing locally), start the FastAPI OCR service, backend, and frontend, and test uploading an invoice image end-to-end.

### Entry #19 — 2026-12-26
- **Prompt Summary:** Remove the local Ollama `qwen2.5:7b-instruct` LLM implementation and integrate Groq Cloud model `openai/gpt-oss-20b` in its place.
- **Operations Performed:**
  - Rewrote `server/services/invoiceExtraction/llmExtractor.js` to call Groq Cloud OpenAI-compatible chat completions (`${GROQ_BASE_URL}/chat/completions`, default `https://api.groq.com/openai/v1`) with `GROQ_API_KEY`, `GROQ_MODEL` (default `openai/gpt-oss-20b`), `temperature: 0`, and strict structured output (`response_format: { type: 'json_schema', json_schema: { name: 'extracted_invoice', strict: true, schema: GROQ_INVOICE_JSON_SCHEMA } }`), keeping `extractedInvoiceSchema` Zod validation, rupee-to-paise normalization, `computeLineItemsTotalPaise`, `totalMismatch` tracking, and `AppError` handling (`400`/`502`/`503`/`504`).
  - Updated JSDoc in `server/controllers/ocrController.js`.
  - Replaced `OLLAMA_BASE_URL` / `OLLAMA_MODEL` with `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-20b`, and `GROQ_BASE_URL=https://api.groq.com/openai/v1` in `server/.env-example` and `server/.env` (`GROQ_API_KEY=` placeholder).
  - Updated internal `draft.source` flag from `'ollama'` to `'llm'` in `client/src/pages/UploadInvoicePage.jsx`.
  - Verified `server/app.js` imports cleanly and ran mocked `fetch` unit assertions for `extractStructuredInvoice` (`400` empty input, `503` missing key, `200` strict JSON schema + paise conversion + `totalMismatch: true`, `502` schema error, `504` timeout) — `ALL_GROQ_EXTRACTOR_CHECKS_PASSED`. Verified zero remaining `ollama|qwen|11434` matches across `server/`, `client/src/`, and `docs/AI_CONTEXT.md`.
  - Noted pre-existing unresolved merge conflict markers from commit `5b4c255` in 6 client files (`Layout.jsx`, `MasterDataDrawer.jsx`, `ReceiptModal.jsx`, `Pill.jsx`, `InvoicesPage.jsx`, `UploadInvoicePage.jsx`) that currently block `vite build`.
- **Next Suggested Action:** Add a valid `GROQ_API_KEY` to `server/.env`, restart `node server.js`, and resolve the pre-existing PR #15 merge conflict markers in `client/src/` before running `vite build`.

### Entry #20 — 2026-12-26
- **Prompt Summary:** Resolve all pre-existing git merge conflict markers in the frontend (`client/src/`) from PR #15 (`5b4c255`).
- **Operations Performed:**
  - Merged both sides cleanly (preserving dark-mode CSS theme tokens from `HEAD` alongside the payment/slip/PO/LLM features from `b0cfacd`) across all 6 conflicted files: `client/src/components/ui/Pill.jsx`, `client/src/components/Layout.jsx`, `client/src/components/ReceiptModal.jsx`, `client/src/pages/InvoicesPage.jsx`, `client/src/pages/UploadInvoicePage.jsx`, and `client/src/components/MasterDataDrawer.jsx`.
  - Confirmed zero remaining conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`) across `client/src/`, `server/`, and `docs/`.
  - Verified `client/` `vite build` (`dist/assets/index-gr2gJ2YO.js`, 4.11 s) and `eslint client/src` both exited with code `0`.
- **Next Suggested Action:** Add your `GROQ_API_KEY` to `server/.env` and start the app (`server` + `client` + `ocr-engine`).

### Entry #21 — 2026-12-26
- **Prompt Summary:** Fix invoice tax-rate extraction and PO matching when an invoice includes a tax percentage (e.g., `5.00%` causing `totalMismatch` and PO total comparison failures).
- **Operations Performed:**
  - Added `computeTotalWithTaxPaise` in `server/utils/currency.js` and added optional `subtotalPaise`, `taxRatePercent`, and `taxAmountPaise` fields to `server/models/Invoice.js`, `server/models/PurchaseOrder.js`, `server/routes/invoiceRoutes.js`, and `server/routes/purchaseOrderRoutes.js`.
  - Extended `server/services/invoiceExtraction/llmExtractor.js` to extract `subtotalRupees`, `taxRatePercent`, and `taxAmountRupees` from OCR text and recompute tax-inclusive totals (`subtotalPaise + taxAmountPaise`) before checking `totalMismatch`.
  - Updated `matchInvoiceAgainstPO` and `runVerificationEngine` in `server/services/verificationEngine.js` to compare line-item subtotals separately and handle both pre-tax POs (logging `PO_PRETAX_TAX_APPLIED` info note when items match) and taxed POs.
  - Updated `client/src/utils/format.js` (`formatINR` displays 2 decimals when paise != 0), `client/src/services/api.js`, `client/src/pages/UploadInvoicePage.jsx`, `client/src/pages/InvoicesPage.jsx`, and `client/src/components/MasterDataDrawer.jsx` with editable `Tax Rate (%)` inputs and subtotal/tax breakdowns.
  - Verified with Node assertions (`ALL_TAX_RATE_MATCHING_TESTS_PASSED`), `vite build`, and `eslint` (`0` errors).

### Entry #22 — 2026-12-26
- **Prompt Summary:** Add "Add new supplier on the go" and an option to verify purchases on the go (auto-creating a confirmed PO without manual PO entry when the owner accepts the purchase, while preserving the manual/existing PO flow).
- **Operations Performed:**
  - Exported `generateNextOrderNumber` from `server/controllers/purchaseOrderController.js` and added `acceptPurchaseOnTheGo` to `createInvoiceSchema` in `server/routes/invoiceRoutes.js`.
  - Updated `createInvoice` in `server/controllers/invoiceController.js` so when `acceptPurchaseOnTheGo: true` and no existing PO was linked or auto-matched, it atomically creates a confirmed `PurchaseOrder` (`PO-YYYY-NNN`), records a `PURCHASE_ORDER_ACCEPTED_ON_THE_GO` audit log, marks `matchStatus: "matched"`, and runs supplier/bank/budget checks cleanly.
  - Created `client/src/components/QuickAddSupplierModal.jsx` (pre-filling extracted supplier name & bank details when triggered from upload) and wired **Add new supplier** buttons + **Accept purchase on the go (no manual PO needed)** toggles into `client/src/pages/UploadInvoicePage.jsx` and `client/src/pages/InvoicesPage.jsx`, refreshing POs in `client/src/context/AppDataContext.jsx`.
  - Verified backend schema/verification assertions (`ALL_BACKEND_CHECKS_PASSED`), `vite build` (`dist/assets/index-DKgAPUkQ.js`), and `eslint client/src` (`0` errors).
- **Next Suggested Action:** Restart `node server.js` and test uploading a bill with a new supplier and on-the-go PO acceptance in the UI.

### Entry #23 — 2026-12-26
- **Prompt Summary:** Add options to edit supplier details and delete a supplier.
- **Operations Performed:**
  - Added `"SUPPLIER_UPDATED"` and `"SUPPLIER_DELETED"` to `server/models/AuditLog.js`.
  - Updated `server/routes/supplierRoutes.js` (`DELETE /:id`, plus allowing empty-string clearing of `phone`/`gstin` on `PATCH /:id`).
  - Updated `updateSupplier` (supports `$unset` for cleared optional fields + `SUPPLIER_UPDATED` audit log) and added `deleteSupplier` (checks `Invoice`, `PurchaseOrder`, and `Payment` references before deleting, returning `409` if linked records exist so payment/invoice history stays intact) in `server/controllers/supplierController.js`.
  - Added `updateSupplier` and `deleteSupplier` (and returned `historyEntryId` from `proposeSupplierBankChange`) in `client/src/services/api.js`, and exposed `editSupplier` / `removeSupplier` in `client/src/context/AppDataContext.jsx`.
  - Extended `client/src/components/QuickAddSupplierModal.jsx` to support editing existing suppliers (profile fields, active toggle, and opt-in bank detail replacement with optional immediate verification) and wired Edit/Delete controls (with inline confirmation and `Inactive` badge) into `client/src/components/MasterDataDrawer.jsx` and `client/src/pages/InvoicesPage.jsx`.
  - Verified backend routes & `AuditLog` validation (`SUPPLIER_CRUD_BACKEND_CHECKS_PASSED`), `vite build` (`dist/assets/index-DUvNmMqP.js`, 1.70s), and `eslint client/src` (`0` errors).
- **Next Suggested Action:** Restart `node server.js` and test editing or deleting a supplier in the **Suppliers & Payee Details** drawer.

### Entry #24 — 2026-12-27
- **Prompt Summary:** Configure AWS S3 bucket invoice image storage after Multer `memoryStorage` upload, storing the S3 image key in MongoDB (`invoiceImageUrl`) and returning presigned URLs for viewing.
- **Operations Performed:**
  - Created `server/services/s3Service.js` using `s3` (`server/config/s3config.js`) and `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (`uploadInvoiceToS3`, `buildInvoiceS3Key`, `getInvoicePresignedUrl`, `attachSignedUrlToInvoice`, `attachSignedUrlsToInvoices`, `deleteInvoiceFromS3`). Object keys follow `invoices/<shopOwnerId>/<timestamp>-<uuid>-<sanitizedFilename>`.
  - Fixed `server/app.js` where `import { UPLOAD_DIR } from "./middleware/upload.js"` broke after switching `upload.js` to `multer.memoryStorage()`, keeping optional static serving only if a legacy `server/uploads` folder exists.
  - Updated `server/services/ocrService.js` to send in-memory `req.file.buffer` directly to FastAPI OCR (`extractInvoiceText({ buffer, filename, mimetype })`), switched `server/routes/ocrRoutes.js` to `handleInvoiceUpload`, and updated `server/controllers/ocrController.js` to compute `fileHash`, upload to S3, return the S3 key as `invoiceImageUrl` (`invoiceImageKey`) and a temporary presigned URL as `invoicePreviewUrl`.
  - Updated `server/controllers/invoiceController.js` (`uploadInvoiceFile` buffer/S3 support, attached `invoiceImageSignedUrl` on `createInvoice`/`listInvoices`/`getInvoiceById` responses while storing the S3 key in MongoDB, plus added `getInvoiceImageUrl` at `GET /api/invoices/:id/image-url` in `server/routes/invoiceRoutes.js`).
  - Updated `client/src/services/api.js` and `client/src/pages/UploadInvoicePage.jsx` to pass `fileHash` + S3 key `invoiceImageUrl` on save while previewing via `invoicePreviewUrl` (or local blob URL).
  - Updated `server/.env-example` with `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`.
  - Verified with Node assertions (`ALL_S3_INTEGRATION_CHECKS_PASSED` mocking `s3.send` and `fetch`), `vite build` (`dist/assets/index-Jg2MRe8v.js`, 7.00s), and `eslint client/src` (`0` errors).
- **Next Suggested Action:** Ensure AWS credentials (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` or `~/.aws/credentials`) are available for `AWS_S3_BUCKET` and restart `node server.js` to test uploading an invoice image end-to-end.
