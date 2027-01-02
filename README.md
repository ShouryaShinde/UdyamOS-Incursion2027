# UdyamOS

**UdyamOS** is a financial verification, invoice processing, inventory management, and supplier payment control system built for small shop owners and MSMEs. It automates invoice reading using OCR and structured LLM extraction, enforces deterministic backend verification checks (duplicate detection, tax-aware PO matching, supplier bank verification, and weekly spend caps) before approving payments, and keeps inventory and sales records in sync.

---

## Key Features

### 1. AI Invoice Extraction & Cloud Storage
- **Multilingual OCR Engine (`server/ocr-engine`)**: FastAPI microservice powered by PaddleOCR (`en`, `mr`/`hi` Devanagari, `ta`, `te`) with CPU/GPU auto-resolution and memory-safe single-model switching.
- **Structured LLM Extraction**: Uses **Groq Cloud (`openai/gpt-oss-20b`)** with strict JSON Schema output and Zod validation to convert noisy or multilingual invoice transcripts (including localized Devanagari numerals `०–९`) into structured invoice metadata, line items, subtotal, tax rate, grand total, and printed bank details.
- **AWS S3 Bill Storage**: Accepts uploads in memory via Multer (`JPG`, `PNG`, `WEBP`, `PDF` up to 10 MB), stores the object key in MongoDB (`invoiceImageUrl`), computes SHA-256 `fileHash` for duplicate file detection, and issues time-limited presigned GET URLs for viewing.

### 2. Deterministic Verification Engine
Every invoice passes through deterministic server-side checks before any money is approved:
- **Integer Paise Arithmetic**: Recomputes line-item subtotals, tax amounts (`taxRatePercent`), and grand totals in integer paise (`computeTotalWithTaxPaise`) and flags mismatches against printed/LLM totals.
- **Duplicate Protection**: Detects duplicate `(shopOwnerId, supplierId, invoiceNumber)` pairs and duplicate `fileHash` uploads (`409 Conflict`).
- **Tax-Aware Purchase Order Matching**: Compares invoice items, quantities, unit prices, and tax against a linked PO—or auto-discovers an exact matching open PO when left blank.
- **Accept Purchase on the Go**: Optional toggle allowing the shop owner to confirm an uploaded or manual bill as an accepted purchase order on the go (atomically creating a confirmed `PO-YYYY-NNN` record without separate manual PO entry).
- **Bank Detail Mismatch Detection & Owner Permission Gate**: Compares extracted bank account number, IFSC, bank name, account holder, and UPI ID against verified supplier bank records without overwriting verified details. Mismatches raise critical `BANK_MISMATCH` flags with side-by-side **On file vs On bill** comparison cards and require explicit shop owner permission (`confirmOverride`) before approval.

### 3. Supplier Management, Weekly Budgets & Mock Payments
- **Supplier CRUD & Quick-Add on the Go**: Add verified suppliers directly inside the invoice upload/creation flow (pre-filled from extracted invoice data), edit profile or bank details, propose/review bank changes, and safely delete unreferenced suppliers.
- **Atomic Weekly Budget Caps (`Asia/Kolkata`)**: Reserving funds on invoice approval, committing (`reserved -> spent`) on payment success, and releasing on rejection or failure.
- **Mock Payment Execution & Reconciliation**: Supports `Idempotency-Key` protection, `PaymentAttempt` tracking (`success` / `failed` / `unknown` reconciliation), styled **PDF Payment Slips** (`pdfkit`) displaying both Shop Owner payer and Supplier payee details, and email dispatch via **Nodemailer** (SMTP or Ethereal preview).

### 4. Dashboard, Inventory, Sales & Multilingual UI
- **Dashboard & Ledger**: 7-day sales bar chart, low-stock alerts, pending approvals queue, recent completed payments, and CSV / summary report exports.
- **Stock & Sales Tracking**: Track opening stock, purchases, sales, and adjustments through an append-only `StockMovement` ledger.
- **Rule-Based Ask AI (`/ask-ai`)**: Queries live MongoDB sales, low stock, pending invoices, and budget numbers via text or Web Speech voice input.
- **Multi-Language & Theme Support**: Supports **English, हिंदी, मराठी, বাংলা, தமிழ், and తెలుగు** (`EN`, `हिं`, `मरा`, `বাং`, `தமி`, `తెలు`) along with Light / Dark theme switching.
- **Append-Only Audit Trail**: Logs invoice uploads, PO auto-creation, supplier updates/deletions, bank changes, and payment attempts with masked account numbers.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Recharts, Lucide Icons |
| **Backend API** | Node.js 22 (ESM), Express 5, Mongoose 9, Zod 4, JWT (`jsonwebtoken`), `bcryptjs`, Multer 2, PDFKit, Nodemailer |
| **Database** | MongoDB (Atlas or self-hosted; `User`, `Supplier`, `PurchaseOrder`, `Invoice`, `Payment`, `PaymentAttempt`, `WeeklyBudget`, `Product`, `StockMovement`, `Sale`, `AuditLog`) |
| **OCR Service** | Python FastAPI, Uvicorn, PaddleOCR `3.8.0`, PaddlePaddle `3.3.0`, Pillow |
| **LLM Extraction** | Groq Cloud OpenAI-compatible Chat Completions (`openai/gpt-oss-20b`, strict JSON Schema) |
| **Cloud File Storage** | AWS S3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) |
| **Containerization** | Docker & Docker Compose (`server`, `client`) |

---

## Project Structure

```text
Incursion 2027 UdyamOS/
├── client/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/         # UI components, ReceiptModal, MasterDataDrawer, QuickAddSupplierModal, etc.
│   │   ├── context/            # AuthContext & AppDataContext
│   │   ├── i18n/               # 6-language translation dictionaries (en, hi, mr, bn, ta, te)
│   │   ├── pages/              # Login, Signup, UploadInvoice, Dashboard, Stock, AskAi, Invoices
│   │   └── services/api.js     # Axios API client & response normalizers
│   └── .env.example
├── server/                     # Express + MongoDB backend
│   ├── config/                 # db.js (MongoDB) & s3config.js (AWS S3Client)
│   ├── controllers/            # Auth, Supplier, PO, Invoice, Payment, Budget, OCR, Stock, Sales, Dashboard, Audit, Assistant
│   ├── middleware/             # authMiddleware.js, validateMiddleware.js, upload.js (memoryStorage), errorMiddleware.js
│   ├── models/                 # Mongoose schemas (all amounts stored in integer paise)
│   ├── routes/                 # /api/* Express routers
│   ├── services/               # verificationEngine, llmExtractor, s3Service, mockPaymentService, paymentSlipService, emailService, ocrService, budgetService, auditService
│   ├── ocr-engine/             # Python FastAPI PaddleOCR microservice
│   │   ├── main.py
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   ├── seed/seedData.js        # Optional dummy seed data script
│   ├── .env-example
│   └── Dockerfile
├── docs/                       # AI context, DB specification, and prompt/operations log
└── docker-compose.yml          # Container setup for server + client
```

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v22.x`) and **npm**
- **Python** `3.10+` (for running `server/ocr-engine` locally)
- **MongoDB Atlas** connection string (or local MongoDB instance)
- **Groq Cloud API Key** (for `openai/gpt-oss-20b` invoice JSON extraction)
- **AWS S3 Bucket & IAM credentials** with `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` permissions on `invoices/*`
- *(Optional)* **Docker & Docker Compose** for containerized deployment
- *(Optional)* **SMTP credentials** (or `EMAIL_USE_ETHEREAL=true`) for emailing payment slips

---

## Environment Configuration

### 1. Backend (`server/.env`)
Copy [`server/.env-example`](server/.env-example) to `server/.env` and fill in your credentials:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://<db_username>:<db_password>@cluster0.sswrywc.mongodb.net/
OCR_API_URL=http://127.0.0.1:8000/ocr
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_BASE_URL=https://api.groq.com/openai/v1
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d

# Optional SMTP / Ethereal email for payment slips
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
EMAIL_USE_ETHEREAL=false

# AWS S3 private bucket for invoice images
AWS_REGION=ap-south-1
AWS_S3_BUCKET=your-s3-bucket-name
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
```

> **AWS S3 Tip:** Keep **Block all public access** enabled on your S3 bucket—the backend generates 15-minute presigned URLs for viewing. Add an S3 CORS rule allowing `GET`/`HEAD` from `http://localhost:5173` (or your deployed frontend domain) for browser image previews.

### 2. Frontend (`client/.env`)
Copy [`client/.env.example`](client/.env.example) to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Project Setup & Running Locally

Start the three services in separate terminals:

### 1. Start the OCR Engine (`server/ocr-engine`)
```powershell
cd server/ocr-engine
python -m venv venv
.\venv\Scripts\Activate.ps1        # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```
Wait until you see `Uvicorn running on http://127.0.0.1:8000` (health check: `GET http://127.0.0.1:8000/health`).

### 2. Start the Node Backend (`server`)
```powershell
cd server
npm install
npm start                           # or: node server.js
```
*(Optional)* Seed sample data:
```powershell
npm run seed
```

### 3. Start the React Frontend (`client`)
```powershell
cd client
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## Docker Setup (`server` + `client`)

The root [`docker-compose.yml`](docker-compose.yml) runs the Node backend on port `5000` and the built frontend on port `8080`:

```bash
# Ensure server/.env is configured first
docker compose up --build
```
Access the app at `http://localhost:8080`. *(If running the OCR engine on the host machine alongside Dockerized `server`, point `OCR_API_URL` in `server/.env` to `http://host.docker.internal:8000/ocr`.)*

---

## Useful Commands & Checks

```bash
# Frontend production build & lint (from client/)
npm run build
npm run lint
```

---

## Additional Documentation
- [`docs/AI_CONTEXT.md`](docs/AI_CONTEXT.md) — System domain context, roles, and engineering guidelines
- [`docs/DATABASE_SPECIFICATION.md`](docs/DATABASE_SPECIFICATION.md) — Collection schemas and data integrity rules
- [`docs/AGENT_DATAFLOW_LOG.md`](docs/AGENT_DATAFLOW_LOG.md) — Chronological log of backend & integration updates
