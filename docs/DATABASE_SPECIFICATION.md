# UdyamOS --- Database Specification

## 1. Database Overview

UdyamOS uses MongoDB with Mongoose. The initial design contains eight
collections:

  Collection          Purpose
  ------------------- -------------------------------------------------
  `users`             Shop-owner accounts and authentication identity
  `suppliers`         Supplier profile and verified payment details
  `purchaseorders`    Orders placed with suppliers
  `invoices`          Uploaded and processed supplier invoices
  `payments`          Overall payment lifecycle for an invoice
  `paymentattempts`   Individual mock-payment execution attempts
  `weeklybudgets`     Weekly spending limits and reservations
  `auditlogs`         Append-oriented record of important actions

All records that belong to a shop owner must be scoped to that owner.
The backend must derive the owner ID from authentication, not trust a
client-supplied ID.

## 2. Conventions

### Object references

Use `mongoose.Schema.Types.ObjectId` with explicit `ref` values for
relationships.

### Timestamps

Use `{ timestamps: true }` on operational schemas unless there is a
specific reason not to. Mongoose then manages `createdAt` and
`updatedAt`.

### Money

Persist all monetary values as integer paise in JavaScript `Number`
fields with safe-integer validation. Do not store rupee amounts as
floating-point values.

Examples: - ₹25.00 = `2500` - ₹249.99 = `24999`

Use names ending in `Paise`, for example `amountPaise` and
`totalAmountPaise`.

### Quantities

Quantities may be fractional where the business requires it (for
example, 1.5 kg). Do not apply integer-only validation to quantity
fields unless the product unit requires whole numbers.

### Ownership

Every owner-scoped collection should include `shopOwnerId` or `userId`.
Every query must include the authenticated owner's ID.

------------------------------------------------------------------------

## 3. Collection Specifications

## 3.1 User

**Purpose:** Represents a shop owner who uses UdyamOS.

Suggested fields:

  -----------------------------------------------------------------------
  Field                   Type                    Rules
  ----------------------- ----------------------- -----------------------
  `name`                  String                  Required, trimmed

  `email`                 String                  Required, normalized to
                                                  lowercase

  `password`              String                  Required hash; never
                                                  store plaintext

  `businessName`          String                  Optional or required
                                                  according to onboarding

  `phone`                 String                  Optional string

  `businessAddress`       Object                  Optional structured
                                                  address

  `isActive`              Boolean                 Default `true`
  -----------------------------------------------------------------------

Recommended index:

``` js
userSchema.index({ email: 1 }, { unique: true });
```

Security: - Hash passwords with a suitable password-hashing library
before saving. - Never return the password hash in API responses. -
Consider account recovery and email-verification fields when
implementing authentication.

## 3.2 Supplier

**Purpose:** Stores supplier identity, current approved bank details,
and bank-detail history.

Suggested fields:

  -------------------------------------------------------------------------
  Field                     Type                    Rules
  ------------------------- ----------------------- -----------------------
  `name`                    String                  Required, trimmed

  `email`                   String                  Optional or required by
                                                    product policy

  `phone`                   String                  Optional; store as
                                                    string

  `gstin`                   String                  Optional

  `address`                 Embedded object         Optional

  `bankDetails`             Embedded object         Current approved
                                                    details

  `bankDetailsHistory`      Array of embedded       History of changes and
                            documents               verification

  `bankDetailsVerifiedAt`   Date                    Nullable

  `isVerified`              Boolean                 Default `false`; define
                                                    precisely what this
                                                    verifies

  `isActive`                Boolean                 Default `true`

  `userId`                  ObjectId → User         Required owner
  -------------------------------------------------------------------------

Current `bankDetails` fields: - `accountHolderName` - `accountNumber` -
`ifscCode` - `bankName` - `upiId` (optional)

Suggested bank-history entry: - `accountHolderName` - `accountNumber` -
`ifscCode` - `bankName` - `upiId` - `verificationStatus`: `pending`,
`verified`, or `rejected` - `changedAt` - `verifiedAt` - `changedBy`
(User reference) - `reason`

Recommended index:

``` js
supplierSchema.index({ userId: 1, email: 1 }, { unique: true });
```

If supplier email is optional, account for missing/null values when
designing the unique index (for example, use a partial index). Do not
accidentally prevent multiple suppliers from having no email.

Rules: - Bank details extracted from an invoice must never silently
overwrite current approved details. - A bank-detail change creates a
history entry and requires explicit review. - A payment stores a
snapshot of the payee details and the bank-history version used. - Mask
account numbers in ordinary API responses and logs. - `isVerified`
should have a documented meaning; supplier identity verification and
bank-account verification are distinct concepts.

## 3.3 PurchaseOrder

**Purpose:** Represents an order placed by a shop owner with a supplier.

Suggested fields:

  ------------------------------------------------------------------------
  Field                    Type                    Rules
  ------------------------ ----------------------- -----------------------
  `orderNumber`            String                  Required

  `supplierId`             ObjectId → Supplier     Required

  `productList`            Array of embedded order At least one item
                           items                   

  `totalAmountPaise`       Number                  Required, safe integer,
                                                   server-calculated

  `orderDate`              Date                    Default current date

  `expectedDeliveryDate`   Date                    Optional

  `orderStatus`            String                  Enum below

  `shopOwnerId`            ObjectId → User         Required
  ------------------------------------------------------------------------

Order-item fields: - `productName`: required trimmed string -
`quantity`: required positive number - `unitPricePaise`: required
non-negative safe integer

`orderStatus` values: - `pending` - `confirmed` - `partially_received` -
`completed` - `cancelled`

Recommended index:

``` js
purchaseOrderSchema.index(
  { shopOwnerId: 1, orderNumber: 1 },
  { unique: true }
);
```

Rules: - Recompute `totalAmountPaise` from the line items on the
backend. - Verify that the referenced supplier belongs to the same shop
owner. - Validate expected dates and allowed status transitions in
business logic.

## 3.4 Invoice

**Purpose:** Stores the uploaded invoice, extracted information,
matching result, and payment-related state.

Suggested fields:

  -----------------------------------------------------------------------
  Field                   Type                    Rules
  ----------------------- ----------------------- -----------------------
  `invoiceNumber`         String                  Required after
                                                  validation

  `supplierId`            ObjectId → Supplier     Required after supplier
                                                  resolution

  `purchaseOrderId`       ObjectId →              Optional; default
                          PurchaseOrder           `null`

  `invoiceImageUrl`       String                  File-storage reference,
                                                  not arbitrary trusted
                                                  URL

  `fileHash`              String                  Optional
                                                  duplicate-detection
                                                  hash

  `invoiceDate`           Date                    Required after
                                                  extraction validation

  `dueDate`               Date                    Optional/required
                                                  according to invoice
                                                  policy

  `items`                 Array of embedded       At least one item
                          invoice items           

  `totalAmountPaise`      Number                  Required,
                                                  server-validated

  `extractedData`         Mixed/Object            Optional raw structured
                                                  extraction

  `matchStatus`           String                  Enum below

  `paymentStatus`         String                  Workflow summary;
                                                  payment record remains
                                                  authoritative

  `shopOwnerId`           ObjectId → User         Required
  -----------------------------------------------------------------------

Invoice-item fields: - `productName` - `quantity` - `unitPricePaise`

`matchStatus` values: - `pending` - `matched` - `partially_matched` -
`mismatched` - `unmatched`

Suggested `paymentStatus` values: - `unpaid` - `pending_approval` -
`approved` - `processing` - `paid` - `rejected` - `failed`

Recommended index:

``` js
invoiceSchema.index(
  { shopOwnerId: 1, supplierId: 1, invoiceNumber: 1 },
  { unique: true }
);
```

If the invoice number may be absent during initial upload, create the
invoice in an appropriate processing state and add the unique constraint
only when the required values are present, or use a partial unique
index. Confirm the exact behavior for missing/null values before
deployment.

Rules: - A purchase order is optional. - Do not trust LLM- or
frontend-provided totals; recompute and validate them. - Validate that
due date is not earlier than invoice date where applicable. - Duplicate
detection must be enforced by backend logic and database indexes. - If
`extractedData` uses Mongoose `Mixed`, call
`markModified("extractedData")` after in-place nested changes.

## 3.5 Payment

**Purpose:** Represents the overall payment obligation and its lifecycle
for one invoice.

Suggested fields:

  -----------------------------------------------------------------------
  Field                   Type                    Rules
  ----------------------- ----------------------- -----------------------
  `invoiceId`             ObjectId → Invoice      Required

  `supplierId`            ObjectId → Supplier     Required

  `shopOwnerId`           ObjectId → User         Required

  `amountPaise`           Number                  Required, non-negative
                                                  safe integer

  `currency`              String                  Enum: `INR`

  `payeeDetails`          Embedded snapshot       Required; snapshot used
                                                  for this payment

  `bankDetailsVersion`    ObjectId                Reference to the
                                                  relevant supplier
                                                  bank-history
                                                  subdocument

  `approvalStatus`        String                  Enum below

  `paymentStatus`         String                  Enum below

  `paymentMode`           String                  Enum: `mock`

  `approvedAt`            Date                    Nullable

  `paidAt`                Date                    Nullable
  -----------------------------------------------------------------------

`payeeDetails` snapshot: - `accountHolderName` - `accountNumber` -
`ifscCode` - `bankName` - `upiId` (optional)

`approvalStatus` values: - `not_required` - `pending` - `approved` -
`rejected`

`paymentStatus` values: - `pending` - `processing` - `success` -
`failed` - `cancelled` - `unknown`

Recommended index:

``` js
paymentSchema.index(
  { shopOwnerId: 1, invoiceId: 1 },
  { unique: true }
);
```

Rules: - One Payment document represents the overall payment for an
invoice. - Keep approval state separate from execution state. - Snapshot
the exact verified payee details used; later supplier edits must not
change historical payment data. - Only mock payment mode is allowed in
this project. - Do not store attempt-specific failure reasons or
transaction references on this document; those belong to
`PaymentAttempt`.

## 3.6 PaymentAttempt

**Purpose:** Records each individual execution attempt for an overall
Payment.

Suggested fields:

  Field                    Type                 Rules
  ------------------------ -------------------- -------------------------------------
  `paymentId`              ObjectId → Payment   Required
  `attemptNumber`          Number               Required, minimum 1
  `amountPaise`            Number               Required, non-negative safe integer
  `status`                 String               Enum below
  `transactionReference`   String               Nullable
  `idempotencyKey`         String               Required, unique
  `failureReason`          String               Nullable
  `initiatedAt`            Date                 Default current date
  `completedAt`            Date                 Nullable

`status` values: - `initiated` - `processing` - `success` - `failed` -
`unknown`

Recommended indexes:

``` js
paymentAttemptSchema.index(
  { paymentId: 1, attemptNumber: 1 },
  { unique: true }
);

paymentAttemptSchema.index({ idempotencyKey: 1 }, { unique: true });
```

Rules: - Increment `attemptNumber` for each new attempt. - Use a unique
idempotency key for every attempt. - A definitive failed attempt may be
retried according to policy. - An `unknown` attempt must be reconciled
before retrying. Do not assume it failed. - Update the overall Payment
status based on the authoritative attempt outcome.

## 3.7 WeeklyBudget

**Purpose:** Tracks the spending limit and payment reservations for one
shop owner and one week.

Suggested fields:

  -----------------------------------------------------------------------
  Field                   Type                    Rules
  ----------------------- ----------------------- -----------------------
  `shopOwnerId`           ObjectId → User         Required

  `weekStart`             Date                    Required

  `weekEnd`               Date                    Required

  `budgetLimitPaise`      Number                  Required, non-negative
                                                  safe integer

  `reservedAmountPaise`   Number                  Default 0, non-negative
                                                  safe integer

  `spentAmountPaise`      Number                  Default 0, non-negative
                                                  safe integer
  -----------------------------------------------------------------------

Recommended index:

``` js
weeklyBudgetSchema.index(
  { shopOwnerId: 1, weekStart: 1 },
  { unique: true }
);
```

Formula:

``` text
availableAmountPaise =
  budgetLimitPaise
  - reservedAmountPaise
  - spentAmountPaise
```

Rules: - Define the business timezone and week boundary explicitly. For
this project, use a consistent configured timezone such as
`Asia/Kolkata`; do not rely on the server machine's local timezone. -
Reserve the amount when a payment is approved/queued for execution. - On
confirmed success, decrement reserved and increment spent atomically. -
On definitive failure or cancellation, release the reservation. - Do not
release a reservation merely because an attempt is `unknown`. - Use
atomic conditional updates so concurrent requests cannot reserve more
than the available budget. - Use MongoDB transactions for coordinated
changes across Payment, PaymentAttempt, WeeklyBudget, and AuditLog where
supported.

## 3.8 AuditLog

**Purpose:** Provides a traceable record of important actions and
decisions.

Suggested fields:

  -----------------------------------------------------------------------
  Field                   Type                    Rules
  ----------------------- ----------------------- -----------------------
  `shopOwnerId`           ObjectId → User         Required

  `actorType`             String                  `user`, `system`, or
                                                  `agent`

  `actorId`               ObjectId                Optional; interpret
                                                  according to actor type

  `action`                String                  Controlled enum

  `entityType`            String                  `Invoice`, `Payment`,
                                                  `Supplier`, or
                                                  `PurchaseOrder`

  `entityId`              ObjectId                Required

  `description`           String                  Required plain-language
                                                  explanation

  `metadata`              Mixed/Object            Optional structured
                                                  context; no secrets

  `severity`              String                  `info`, `warning`, or
                                                  `critical`
  -----------------------------------------------------------------------

Suggested actions: - `INVOICE_UPLOADED` - `INVOICE_PROCESSED` -
`INVOICE_MATCHED` - `INVOICE_MISMATCHED` -
`DUPLICATE_INVOICE_DETECTED` - `BANK_DETAILS_CHANGED` -
`PAYMENT_FLAGGED` - `PAYMENT_APPROVED` - `PAYMENT_REJECTED` -
`PAYMENT_INITIATED` - `PAYMENT_SUCCESS` - `PAYMENT_FAILED`

Recommended index:

``` js
auditLogSchema.index({ shopOwnerId: 1, createdAt: -1 });
```

Rules: - Treat audit logs as append-oriented records. - Avoid editing or
deleting historical audit entries through normal application flows. -
Never log passwords, tokens, secrets, or full bank account numbers. -
Keep descriptions understandable to a shop owner.

------------------------------------------------------------------------

## 4. Relationship Overview

``` text
User
 ├── Suppliers
 │    └── Bank-details history (embedded)
 ├── PurchaseOrders
 │    └── Supplier
 ├── Invoices
 │    ├── Supplier
 │    └── Optional PurchaseOrder
 ├── Payments
 │    ├── Invoice
 │    ├── Supplier
 │    └── PaymentAttempts
 ├── WeeklyBudgets
 └── AuditLogs
```

A Supplier embeds its bank-details history because the history is
naturally read and managed with that supplier. A Payment stores a payee
snapshot so that historical payment records remain stable even if
supplier details later change.

## 5. Critical Business Invariants

These rules must be enforced in backend services, with database
constraints where possible:

1.  A shop owner can access only their own records.
2.  A supplier referenced by an invoice or purchase order must belong to
    the same owner.
3.  An invoice must not create multiple overall Payment records for the
    same owner.
4.  Duplicate invoices must be rejected or routed for review before
    payment.
5.  Verified bank details cannot be silently replaced by extracted
    invoice data.
6.  A payment must use a snapshot of verified payee details.
7.  Payment approval does not mean payment success.
8.  Only mock payment execution is permitted.
9.  A weekly budget reservation must be atomic and cannot exceed the
    available budget.
10. A successful payment moves its reserved amount into spent amount
    exactly once.
11. A failed attempt can be retried only after its failure is
    definitive.
12. An unknown attempt must be reconciled before another attempt is
    created.
13. Every significant state transition should produce an audit entry.
14. Monetary arithmetic and persisted monetary values use integer paise.

## 6. Transaction and Concurrency Guidance

Use MongoDB transactions for workflows that must update multiple
documents consistently, such as: - Creating a Payment and reserving
budget. - Recording a successful PaymentAttempt and moving budget from
reserved to spent. - Recording a definitive failure and releasing
reserved budget. - Updating payment state and writing its corresponding
audit event.

Transactions require a MongoDB deployment that supports them, such as an
appropriately configured Atlas cluster.

For budget reservation, use an atomic conditional update that succeeds
only when:

``` text
spentAmountPaise + reservedAmountPaise + requestedAmountPaise
<= budgetLimitPaise
```

Do not implement this as a separate read followed by an unconditional
write; concurrent requests could overspend the budget.

## 7. Suggested Model Files

``` text
server/models/
├── User.js
├── Supplier.js
├── PurchaseOrder.js
├── Invoice.js
├── Payment.js
├── PaymentAttempt.js
├── WeeklyBudget.js
└── AuditLog.js
```

Shared money helpers belong in:

``` text
server/utils/currency.js
```

## 8. Implementation Order

A practical implementation sequence is:

1.  Finalize the eight Mongoose schemas and their indexes.
2.  Add authentication and owner-scoping middleware.
3.  Implement supplier and purchase-order CRUD.
4.  Implement invoice upload and extraction pipeline.
5.  Implement deterministic duplicate detection and PO matching.
6.  Implement bank-detail verification and owner review.
7.  Implement weekly budget reservation and release services.
8.  Implement mock payment execution, attempts, and idempotency.
9.  Implement audit logging and plain-language activity views.
10. Add tests for duplicate invoices, concurrent budget reservations,
    bank-detail changes, payment retries, and unknown payment outcomes.

## 9. Important Deployment Notes

-   Configure a unique-index migration/cleanup before enabling indexes
    on existing data.
-   If existing records store rupees, migrate their values to paise;
    renaming a field alone is not a conversion.
-   Review optional unique fields carefully. MongoDB unique indexes can
    treat missing/null values in ways that may block multiple documents
    unless a partial index is used.
-   Define retention, backup, and access policies for uploaded invoice
    files.
-   Keep `.env` out of version control.
-   Use synthetic data and mock payment integrations throughout
    development and demonstrations.
