# UdyamOS --- AI Project Context

## 1. Project Overview

**UdyamOS** is an AI-assisted supplier invoice processing and
mock-payment platform designed for small businesses.

Its purpose is to reduce manual work and payment errors by helping a
shop owner process supplier invoices, compare them with purchase orders,
verify supplier payment details, enforce a weekly payment budget, and
execute approved payments in a controlled test environment.

The system uses synthetic suppliers, synthetic invoices, dummy payer and
payee details, and mock payment execution with test data only. It must
not initiate real bank transfers or handle real banking credentials.

## 2. Core Problem

Small businesses often manage supplier invoices and payments manually.
This can lead to: - Duplicate invoice payments. - Incorrect invoice
totals or quantities. - Payments made to changed or unverified bank
accounts. - Payments that exceed the shop's weekly budget. - Poor
visibility into payment decisions and history.

UdyamOS provides a traceable workflow with deterministic backend
controls and owner approval for unusual cases.

## 3. Main Workflow

1.  The shop owner signs in.
2.  The owner uploads a supplier invoice.
3.  The backend stores the uploaded file reference and creates an
    invoice record.
4.  An OCR service extracts text from the invoice.
5.  An LLM converts the extracted text into structured invoice data,
    such as supplier details, invoice number, dates, line items,
    quantities, unit prices, and total.
6.  The backend validates the extracted data. LLM output is treated as
    untrusted input.
7.  The backend identifies the supplier using the authenticated owner's
    supplier records.
8.  The system checks for duplicate invoices.
9.  If a purchase order is available, the system compares invoice items,
    quantities, and amounts against that order.
10. The system verifies the supplier's current bank details against
    previously verified details.
11. The system checks the weekly budget and determines whether the
    payment can be reserved.
12. The system automatically classifies the case:
    -   Routine and valid: eligible for the configured approval policy.
    -   Unusual, mismatched, changed bank details, or over-budget: owner
        review required or payment blocked.
13. The owner approves or rejects flagged cases.
14. An approved payment is sent to a mock payment executor.
15. Each execution is recorded as a separate payment attempt.
16. The system updates payment and budget state and writes an audit log
    entry.
17. The owner can inspect a plain-language history of what happened and
    why.

## 4. Functional Requirements

### Invoice processing

-   Accept invoice uploads.
-   Extract text through OCR.
-   Convert extracted content into structured JSON using an LLM.
-   Validate required fields and data types on the backend.
-   Preserve the original extracted payload for traceability where
    appropriate.
-   Support invoices with and without a purchase order.

### Supplier verification

-   Maintain supplier records scoped to a shop owner.
-   Maintain the currently approved bank details.
-   Keep a history of bank-detail changes and their verification status.
-   Never silently replace verified bank details with values extracted
    from an invoice.
-   Require explicit owner review/approval for changed bank details.
-   Store a snapshot of the payee details used for each payment.

### Duplicate detection

-   Enforce a database uniqueness constraint for the combination of shop
    owner, supplier, and invoice number.
-   Optionally calculate a file hash to detect repeated uploads with
    different invoice metadata.
-   Treat duplicate detection as a backend responsibility, not an LLM
    decision.

### Purchase-order matching

-   Compare supplier identity, item descriptions, quantities, unit
    prices, and totals.
-   Support partial matches and mismatches.
-   Do not trust totals supplied by the frontend or LLM; recompute
    totals on the backend.
-   Support invoices that do not reference a purchase order.

### Weekly budget

-   Maintain a weekly budget for each shop owner.
-   Track the budget limit, reserved amount, and successfully spent
    amount.
-   Available budget = budget limit − reserved amount − spent amount.
-   Reserve funds for approved or processing payments.
-   Move reserved funds to spent only after confirmed mock-payment
    success.
-   Release reservations after a definitive failure or cancellation.
-   Use atomic conditional updates to prevent concurrent payments from
    exceeding the budget.

### Payment execution

-   Use mock payment mode only (with dummy shop-owner payer and supplier
    payee bank details).
-   Separate the overall payment record from individual execution
    attempts.
-   Use a unique idempotency key for each attempt.
-   Do not blindly retry an attempt whose result is unknown; reconcile
    its status first.
-   Keep approval status separate from payment execution status.
-   Generate a downloadable payment slip with Shop Owner and Supplier
    details and email it to the supplier on confirmed payment success.

### Auditability

-   Record important user, system, and agent actions.
-   Record the entity affected, actor, timestamp, severity, and a
    concise explanation.
-   Avoid storing passwords, secrets, full account numbers, or
    unnecessary sensitive data in logs.
-   Present payment decisions and failures in plain language.

## 5. AI Responsibilities and Boundaries

AI may: - Extract or interpret invoice content. - Suggest supplier and
purchase-order matches. - Explain discrepancies in natural language. -
Summarize why a payment was flagged. - Generate a readable payment
activity summary.

AI must not be the authority for: - User authentication or
authorization. - Duplicate prevention. - Bank-account verification. -
Budget enforcement. - Approval decisions that require the owner's
consent. - Payment idempotency or retry safety. - Final payment status.

All critical decisions must be enforced by deterministic backend code
and database constraints. Validate and sanitize every AI-generated field
before using it.

## 6. Suggested Backend Architecture

The backend uses Node.js, Express, MongoDB, and Mongoose with ES
modules.

Suggested organization:

``` text
server/
├── config/
├── controllers/
├── middleware/
├── models/
│   ├── User.js
│   ├── Supplier.js
│   ├── PurchaseOrder.js
│   ├── Invoice.js
│   ├── Payment.js
│   ├── PaymentAttempt.js
│   ├── WeeklyBudget.js
│   └── AuditLog.js
├── routes/
├── services/
│   ├── invoiceExtraction/
│   ├── invoiceMatching/
│   ├── payment/
│   └── budget/
├── utils/
│   └── currency.js
├── app.js
└── server.js
```

Keep controllers focused on HTTP request/response handling. Put reusable
business logic in services. Keep schema definitions and indexes in
models. Put shared conversion and validation helpers in utils.

## 7. Security and Data Integrity

-   Every protected route must authenticate the user.
-   Derive `shopOwnerId` from the authenticated session/token, never
    from a trusted frontend field.
-   Scope all database reads and writes by the authenticated shop owner.
-   Verify that referenced suppliers, purchase orders, invoices, and
    payments belong to that same owner.
-   Validate ObjectIds, enums, strings, numeric ranges, and dates.
-   Use database indexes for uniqueness and query performance.
-   Use MongoDB transactions for multi-document state changes where
    supported.
-   Use atomic conditional updates for budget reservations.
-   Do not expose full bank account numbers in API responses or logs.
-   Store money as integer paise, not floating-point rupees.
-   Keep credentials in environment variables; never commit `.env`.

## 8. Monetary Convention

All persisted and calculated monetary values use integer paise.

Examples: - ₹125.50 → `12550` - ₹1,000.00 → `100000`

Use field names ending in `Paise`, such as: - `unitPricePaise` -
`totalAmountPaise` - `amountPaise` - `budgetLimitPaise` -
`reservedAmountPaise` - `spentAmountPaise`

Convert rupees to paise at input boundaries and paise to rupees when
formatting API/UI output. Avoid floating-point arithmetic for financial
comparisons. If accepting decimal strings, parse and validate them
carefully so values with more than two decimal places are not silently
rounded.

## 9. Current Implementation Stage

The eight-collection Mongoose schema layer, deterministic verification
engine, atomic weekly-budget service, audit-log service, and core REST
controllers/routes (`/api/auth`, `/api/suppliers`, `/api/purchase-orders`,
`/api/invoices`, `/api/budgets`, `/api/payments`, `/api/audit-logs`) are
implemented, alongside frontend auth and supplier/PO/invoice/budget forms.

The eight collections are:

1.  User
2.  Supplier
3.  PurchaseOrder
4.  Invoice
5.  Payment
6.  PaymentAttempt
7.  WeeklyBudget
8.  AuditLog

Remaining integration work covers plugging in structured LLM invoice
extraction JSON into the verification and payment pipeline.

## 10. Development Principles

-   Build incrementally and keep the data model consistent with this
    document.
-   Use ES module imports and exports.
-   Prefer explicit enums and validation.
-   Recompute all financial totals on the server.
-   Treat OCR/LLM output as suggestions requiring validation.
-   Make payment operations idempotent and auditable.
-   Keep mock-payment behavior clearly separated from any future real
    payment integration.
