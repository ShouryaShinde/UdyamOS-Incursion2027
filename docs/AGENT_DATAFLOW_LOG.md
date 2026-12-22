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
- **Entry & Config:** `server/server.js`, `server/app.js`, `server/config/db.js`, `server/.env-example`
- **Utils:** `server/utils/currency.js` (`rupeesToPaise`, `paiseToRupees`)
- **Models (`server/models/`):** All 8 specification models present:
  - `User.js`
  - `Supplier.js`
  - `PurchaseOrder.js`
  - `Invoice.js`
  - `Payment.js`
  - `PaymentAttempt.js`
  - `WeeklyBudget.js`
  - `AuditLog.js`
- **OCR Module (Untouched per user instruction):** `server/routes/ocrRoutes.js` (mounted at `/api/ocr`), `server/controllers/ocrController.js`, `server/services/ocrService.js`, `server/ocr-engine/main.py`
- **Empty Placeholders:** `server/middleware/.gitkeep`, `server/controllers/.gitkeep`, `server/routes/.gitkeep`, `server/services/.gitkeep`

### Schema & Code Audit Findings
- **Resolved in Phase 1 (2026-12-22):**
  1. Created `server/models/WeeklyBudget.js` with `shopOwnerId`, `weekStart`, `weekEnd` (`> weekStart`), paise fields, `availableAmountPaise` virtual, and unique `{ shopOwnerId: 1, weekStart: 1 }` index.
  2. Fixed `server/models/User.js`: switched `"bcrypt"` import to `"bcryptjs"`, added missing `await` on `bcrypt.hash`, added `businessName` alias on `shopname`, added `phone`, `businessAddress`, `isActive`, and `toJSON` transform stripping `password`.
  3. Fixed `server/models/Invoice.js`: renamed `matchSatus` to `matchStatus`, added `fileHash` + non-unique lookup index, added `"failed"` to `paymentStatus` enum, added `dueDate >= invoiceDate` validation, trimmed `invoiceNumber`, and added `{ shopOwnerId: 1, createdAt: -1 }` index.
  4. Added minor schema polish & query indexes to `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js`.
- **Remaining Open Integration Item:**
  - `server/routes/ocrRoutes.js` has Multer middleware (`uploadMiddleware.js`) commented out; untouched for now per user instruction.

---

## 3. Planned Implementation Roadmap (Data Flow)

- [x] **Phase 1 — Finalize Models & Fixes:** Created `WeeklyBudget.js`; fixed `User.js` and `Invoice.js`; refined `Supplier.js`, `PurchaseOrder.js`, `Payment.js`, `PaymentAttempt.js`, and `AuditLog.js`. Verified all 8 models load and validate in Node.js.
- [ ] **Phase 2 — Core Middleware & Helpers:** Auth middleware (JWT + `req.user`), Multer upload middleware, Zod request validation middleware, centralized error handler, audit-log service helper, account-number masking helper.
- [ ] **Phase 3 — Auth, Supplier & PurchaseOrder Flows:**
  - `authRoutes` / `authController` (register, login, me, logout)
  - `supplierRoutes` / `supplierController` (CRUD, bank-detail change proposal & owner verification/rejection)
  - `purchaseOrderRoutes` / `purchaseOrderController` (CRUD with server-recomputed `totalAmountPaise` and status transition checks)
- [ ] **Phase 4 — Invoice Upload, Extraction & Matching Flows:**
  - `invoiceRoutes` / `invoiceController` / `invoiceMatching` service (file upload + hash, OCR/structured extraction validation, duplicate check, PO line-item matching, status classification)
- [ ] **Phase 5 — Weekly Budget & Mock Payment Flows:**
  - `budgetRoutes` / `budgetController` / `budget` service (`Asia/Kolkata` week bounds, atomic conditional reservation, release/commit)
  - `paymentRoutes` / `paymentController` / `payment` service (create `Payment` with verified `payeeDetails` snapshot, approval/rejection, mock `PaymentAttempt` execution, idempotency, `unknown` reconciliation)
- [ ] **Phase 6 — Audit & Activity Feed:** `auditRoutes` / `auditController` (plain-language owner-scoped history with filtering).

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
