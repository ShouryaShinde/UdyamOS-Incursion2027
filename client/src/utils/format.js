const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const NUMBER_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return INR_FORMATTER.format(num);
}

export function formatIndianNumber(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return NUMBER_FORMATTER.format(num);
}

export function maskAccount(accountNumber = '') {
  const clean = String(accountNumber || '').replace(/\s+/g, '');
  if (!clean) return '—';
  if (clean.length <= 4) return `****${clean}`;
  return `****${clean.slice(-4)}`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatShortDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function exportLogsToCSV(invoices) {
  if (!Array.isArray(invoices) || invoices.length === 0) return;

  const headers = [
    'Date/Time',
    'Supplier',
    'Invoice Number',
    'PO Number',
    'Amount (INR)',
    'Decision',
    'Plain-Language Reason',
    'Razorpay Test Ref',
  ];

  const escapeCsv = (value) => {
    const str = String(value ?? '').replaceAll('"', '""');
    return `"${str}"`;
  };

  const rows = invoices.map((inv) => [
    formatDateTime(inv.timestamp || inv.createdAt),
    inv.supplierName || '',
    inv.invoiceNumber || '',
    inv.poNumber || 'N/A',
    inv.amount ?? 0,
    inv.decision || '',
    inv.reason?.en || inv.plainReason || '',
    inv.razorpayPayoutId || 'N/A',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `udyamos-payment-log-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadSummaryReport(invoices, budget, reserved) {
  if (!Array.isArray(invoices) || invoices.length === 0) return;

  const paidTotal = invoices
    .filter((inv) => inv.decision === 'PAID')
    .reduce((acc, inv) => acc + (Number(inv.amount) || 0), 0);
  const heldCount = invoices.filter((inv) => inv.decision === 'HELD').length;
  const blockedCount = invoices.filter((inv) => inv.decision === 'BLOCKED').length;
  const remaining = budget ? Math.max(0, budget.limit - budget.spent) : null;

  const lines = [
    'UdyamOS Payment Agent — Weekly Audit Summary (TEST MODE)',
    `Generated: ${new Date().toLocaleString('en-IN')}`,
    '----------------------------------------------------------------',
    `Weekly Spend Cap      : ${budget ? formatINR(budget.limit) : 'Not configured'}`,
    `Paid This Week        : ${budget ? formatINR(budget.spent) : '—'}`,
    `Reserved / Held       : ${formatINR(reserved)}`,
    `Remaining vs Cap      : ${remaining !== null ? formatINR(remaining) : '—'}`,
    `Total Records Logged  : ${invoices.length}`,
    `Held for Owner Review : ${heldCount}`,
    `Blocked Automatically : ${blockedCount}`,
    `Paid Volume (All Log) : ${formatINR(paidTotal)}`,
    '----------------------------------------------------------------',
    '',
    'DETAILED TRANSACTIONS:',
    ...invoices.map(
      (inv, idx) =>
        `${idx + 1}. [${inv.decision}] ${inv.invoiceNumber || 'N/A'} | ${inv.supplierName || 'Unknown'} | ${formatINR(inv.amount)} | ${inv.reason?.en || inv.plainReason || ''}`
    ),
    '',
    'Note: Simulated payouts run strictly in Razorpay Test Mode.',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `udyamos-audit-summary-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadReceiptSummary(invoice) {
  if (!invoice) return;
  const safeName = String(invoice.invoiceNumber || invoice.id || 'payout')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '');

  const lines = [
    'UdyamOS — Razorpay Test Payout Voucher',
    '================================================',
    `Status            : ${invoice.decision} (TEST MODE)`,
    `Receipt / Test ID : ${invoice.razorpayPayoutId || 'N/A'}`,
    `Date & Time       : ${formatDateTime(invoice.timestamp || invoice.createdAt)}`,
    `Supplier          : ${invoice.supplierName || 'N/A'}`,
    `GSTIN             : ${invoice.gstin || 'N/A'}`,
    `Invoice Number    : ${invoice.invoiceNumber || 'N/A'}`,
    `PO Reference      : ${invoice.poNumber || 'N/A'}`,
    `Amount            : ${formatINR(invoice.amount)}`,
    `Beneficiary Bank  : ${invoice.bankName || 'N/A'}`,
    `Account Number    : ${maskAccount(invoice.bankAccount)}`,
    `IFSC Code         : ${invoice.ifsc || 'N/A'}`,
    `Decision Reason   : ${invoice.reason?.en || invoice.plainReason || ''}`,
    '================================================',
    'This is a Razorpay Test Mode record. No real funds were moved.',
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `receipt-${safeName}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function getLocalizedReason(invoice, lang) {
  if (invoice?.reason && typeof invoice.reason === 'object') {
    return invoice.reason[lang] || invoice.reason.en || '';
  }
  return invoice?.plainReason || '';
}
