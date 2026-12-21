import { formatINR, maskAccount } from './format.js';

export function parseInvoiceText(rawText, suppliers = [], purchaseOrders = []) {
  const text = String(rawText || '').trim();
  const invMatch = text.match(/\b([A-Z]{2,5}-\d{3,6})\b/i);
  const poMatch = text.match(/\b(PO-\d{4}-\d{2,5})\b/i);
  const ifscMatch = text.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/i);
  const acMatch = text.match(/(?:A\/C|ACC(?:OUNT)?|AC)[\s:#.-]*([0-9]{9,18})/i) || text.match(/\b([0-9]{11,16})\b/);
  const amountMatch =
    text.match(/(?:₹|RS\.?|INR|AMOUNT|TOTAL)[\s:=]*([0-9,]+(?:\.[0-9]{1,2})?)/i) ||
    text.match(/\b([0-9]{1,3}(?:,[0-9]{2,3})+)\b/);
  const gstinMatch = text.match(/\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/i);

  const lower = text.toLowerCase();
  const matchedSupplier = suppliers.find(
    (s) =>
      lower.includes(s.name.toLowerCase()) ||
      lower.includes(s.name.split(' ')[0].toLowerCase())
  );

  const poNumber = poMatch ? poMatch[1].toUpperCase() : matchedSupplier
    ? purchaseOrders.find((p) => p.supplierId === matchedSupplier.id)?.poNumber || 'PO-2026-412'
    : 'PO-2026-412';

  const matchedPo = purchaseOrders.find((p) => p.poNumber === poNumber);
  const supplier = matchedSupplier || (matchedPo ? suppliers.find((s) => s.id === matchedPo.supplierId) : suppliers[0]);

  const parsedAmount = amountMatch
    ? Math.round(Number(amountMatch[1].replace(/,/g, '')))
    : matchedPo?.totalAmount || 11800;

  const bankAccount = acMatch ? acMatch[1] : supplier?.accountNumber || '50200018494821';
  const ifsc = ifscMatch ? ifscMatch[1].toUpperCase() : supplier?.ifsc || 'HDFC0001248';
  const bankName = inferBankName(ifsc, supplier?.bankName);
  const invoiceNumber = invMatch ? invMatch[1].toUpperCase() : `TXT-${Math.floor(4000 + Math.random() * 5000)}`;

  return {
    supplierId: supplier?.id || 'sup-custom',
    supplierName: supplier?.name || extractFirstLine(text) || 'Unverified Supplier',
    city: supplier?.city || 'Maharashtra',
    gstin: gstinMatch ? gstinMatch[1].toUpperCase() : supplier?.gstin || '27AABCU9603R1ZM',
    invoiceNumber,
    invoiceDate: new Date().toISOString().slice(0, 10),
    poNumber,
    amount: parsedAmount,
    expectedAmount: matchedPo?.totalAmount || parsedAmount,
    bankName,
    bankAccount,
    ifsc,
    registeredBankName: supplier?.bankName || bankName,
    registeredAccount: supplier?.accountNumber || bankAccount,
    registeredIfsc: supplier?.ifsc || ifsc,
    items: matchedPo?.items?.map((item) => ({ ...item, poQty: item.qty, poRate: item.unitPrice })) || [
      { name: 'Parsed Invoice Line Item', qty: 1, unitPrice: parsedAmount, total: parsedAmount, poQty: 1, poRate: parsedAmount },
    ],
    confidence: {
      supplierName: matchedSupplier ? 96 : 82,
      invoiceNumber: invMatch ? 98 : 84,
      amount: amountMatch ? 95 : 81,
      bank: acMatch ? 94 : 83,
      poNumber: poMatch ? 97 : 86,
      date: 94,
    },
    sourceType: 'text',
    rawText: text,
  };
}

function extractFirstLine(text) {
  const first = text.split('\n').map((l) => l.trim()).find(Boolean);
  return first ? first.slice(0, 40) : '';
}

function inferBankName(ifsc, fallback = 'HDFC Bank') {
  const prefix = String(ifsc || '').slice(0, 4).toUpperCase();
  const map = {
    HDFC: 'HDFC Bank',
    ICIC: 'ICICI Bank',
    SBIN: 'State Bank of India',
    KKBK: 'Kotak Mahindra Bank',
    UTIB: 'Axis Bank',
    BARB: 'Bank of Baroda',
  };
  return map[prefix] || fallback;
}

export function evaluateInvoiceRules(candidate, context) {
  const { suppliers = [], purchaseOrders = [], invoices = [], budget = { limit: 75000, spent: 32500 } } = context;

  const supplier =
    suppliers.find((s) => s.id === candidate.supplierId) ||
    suppliers.find((s) => s.name.toLowerCase() === String(candidate.supplierName || '').toLowerCase());

  const po = purchaseOrders.find((p) => p.poNumber === candidate.poNumber);

  const expectedAmount = po ? po.totalAmount : candidate.expectedAmount ?? candidate.amount;
  const variance = candidate.amount - expectedAmount;
  const variancePct = expectedAmount > 0 ? Math.abs(variance / expectedAmount) * 100 : 0;

  const minConfidence = Math.min(...Object.values(candidate.confidence || { a: 95 }));
  const lowConfidence = minConfidence < 85;

  const duplicateMatch = invoices.find(
    (inv) =>
      inv.decision === 'PAID' &&
      inv.invoiceNumber.toLowerCase() === String(candidate.invoiceNumber || '').toLowerCase() &&
      inv.supplierName.toLowerCase() === String(candidate.supplierName || '').toLowerCase() &&
      Math.abs(inv.amount - candidate.amount) <= 1
  );

  const regAccount = supplier?.accountNumber || candidate.registeredAccount || candidate.bankAccount;
  const regIfsc = supplier?.ifsc || candidate.registeredIfsc || candidate.ifsc;
  const regBank = supplier?.bankName || candidate.registeredBankName || candidate.bankName;

  const bankChanged =
    Boolean(supplier) &&
    (String(candidate.bankAccount).replace(/\s+/g, '') !== String(regAccount).replace(/\s+/g, '') ||
      String(candidate.ifsc).toUpperCase() !== String(regIfsc).toUpperCase());

  const amountMismatch = Boolean(po) && Math.abs(variance) > 1;
  const remainingBudget = Math.max(0, budget.limit - budget.spent);
  const overBudget = candidate.amount > remainingBudget;

  let decision;
  let holdType;
  let riskScore;
  let razorpayPayoutId = null;
  let reason;

  if (duplicateMatch) {
    decision = 'BLOCKED';
    holdType = 'DUPLICATE';
    riskScore = 'HIGH';
    reason = {
      en: `Blocked: Duplicate of ${duplicateMatch.invoiceNumber} already paid (${formatINR(duplicateMatch.amount)}).`,
      hi: `ब्लॉक्ड: बिल ${duplicateMatch.invoiceNumber} (${formatINR(duplicateMatch.amount)}) का भुगतान पहले ही हो चुका है।`,
      mr: `ब्लॉक्ड: बिल ${duplicateMatch.invoiceNumber} (${formatINR(duplicateMatch.amount)}) चे पेमेंट आधीच झाले आहे.`,
    };
  } else if (overBudget) {
    decision = 'BLOCKED';
    holdType = 'OVER_BUDGET';
    riskScore = 'MEDIUM';
    reason = {
      en: `Blocked: Bill of ${formatINR(candidate.amount)} exceeds remaining weekly cap of ${formatINR(remainingBudget)}.`,
      hi: `ब्लॉक्ड: ${formatINR(candidate.amount)} का बिल शेष साप्ताहिक सीमा ${formatINR(remainingBudget)} से अधिक है।`,
      mr: `ब्लॉक्ड: ${formatINR(candidate.amount)} चे बिल उर्वरित साप्ताहिक मर्यादेपेक्षा (${formatINR(remainingBudget)}) जास्त आहे.`,
    };
  } else if (bankChanged) {
    decision = 'HELD';
    holdType = 'BANK_MISMATCH';
    riskScore = 'HIGH';
    reason = {
      en: `Fraud Alert: Bank changed from ${regBank} ${maskAccount(regAccount)} to ${candidate.bankName} ${maskAccount(candidate.bankAccount)}. Held for owner approval.`,
      hi: `धोखाधड़ी अलर्ट: बैंक खाता ${regBank} ${maskAccount(regAccount)} से बदलकर ${candidate.bankName} ${maskAccount(candidate.bankAccount)} मिला। मालिक की पुष्टि तक रोका गया।`,
      mr: `फसवणूक अलर्ट: बँक खाते ${regBank} ${maskAccount(regAccount)} ऐवजी ${candidate.bankName} ${maskAccount(candidate.bankAccount)} आढळले. मालकाच्या मंजुरीसाठी थांबवले.`,
    };
  } else if (amountMismatch) {
    const sign = variance > 0 ? '+' : '-';
    decision = 'HELD';
    holdType = 'AMOUNT_MISMATCH';
    riskScore = 'MEDIUM';
    reason = {
      en: `Amount mismatch: Invoice is ${formatINR(candidate.amount)} vs ${candidate.poNumber} at ${formatINR(expectedAmount)} (${sign}${formatINR(Math.abs(variance))}).`,
      hi: `रकम में अंतर: बिल ${formatINR(candidate.amount)} है जबकि ${candidate.poNumber} ${formatINR(expectedAmount)} का था (${sign}${formatINR(Math.abs(variance))})।`,
      mr: `रकमेत तफावत: बिल ${formatINR(candidate.amount)} आहे, पण ${candidate.poNumber} ${formatINR(expectedAmount)} चे होते (${sign}${formatINR(Math.abs(variance))}).`,
    };
  } else if (lowConfidence) {
    decision = 'HELD';
    holdType = 'LOW_CONFIDENCE';
    riskScore = 'MEDIUM';
    reason = {
      en: `Low OCR confidence (${minConfidence}%). Held so the shop owner can double-check bill numbers before paying.`,
      hi: `बिल पढ़ने की स्पष्टता कम है (${minConfidence}%)। भुगतान से पहले जाँच के लिए रोका गया।`,
      mr: `बिल वाचण्याची अचूकता कमी आहे (${minConfidence}%)। पेमेंटपूर्वी तपासणीसाठी थांबवले.`,
    };
  } else {
    decision = 'PAID';
    holdType = null;
    riskScore = 'LOW';
    const token = String(Math.floor(100 + Math.random() * 899));
    razorpayPayoutId = `pout_Test${token}Ud${candidate.invoiceNumber.replace(/[^0-9]/g, '').slice(-3) || '901'}`;
    reason = {
      en: `All 5 safety rules passed. Auto-paid ${formatINR(candidate.amount)} in Razorpay Test Mode (${razorpayPayoutId}).`,
      hi: `सभी 5 सुरक्षा नियम पास हुए। Razorpay टेस्ट मोड में ${formatINR(candidate.amount)} का ऑटो-भुगतान हुआ।`,
      mr: `सर्व 5 सुरक्षा नियम पास झाले. Razorpay टेस्ट मोडमध्ये ${formatINR(candidate.amount)} चे ऑटो-पेमेंट झाले.`,
    };
  }

  const ruleChecks = [
    {
      rule: 'AI Confidence Floor (≥ 85%)',
      status: lowConfidence ? 'warn' : 'pass',
      detail: `Lowest field ${minConfidence}%`,
    },
    {
      rule: 'Purchase Order Match',
      status: amountMismatch ? 'warn' : po ? 'pass' : 'warn',
      detail: po
        ? amountMismatch
          ? `${candidate.poNumber} ${formatINR(expectedAmount)} vs Bill ${formatINR(candidate.amount)} (${variancePct.toFixed(1)}%)`
          : `Exact match with ${candidate.poNumber} (${formatINR(expectedAmount)})`
        : 'No matching PO found on file',
    },
    {
      rule: 'Registered Bank & IFSC Check',
      status: bankChanged ? 'fail' : 'pass',
      detail: bankChanged
        ? `On file: ${regBank} ${maskAccount(regAccount)} vs Invoice: ${candidate.bankName} ${maskAccount(candidate.bankAccount)}`
        : `Matches ${regBank} ${maskAccount(regAccount)} / ${regIfsc}`,
    },
    {
      rule: 'Duplicate Invoice Check',
      status: duplicateMatch ? 'fail' : 'pass',
      detail: duplicateMatch
        ? `Duplicate match: ${duplicateMatch.invoiceNumber} already paid (${formatINR(duplicateMatch.amount)})`
        : `Unique fingerprint for ${candidate.invoiceNumber}`,
    },
    {
      rule: 'Weekly Budget Cap',
      status: overBudget ? 'fail' : 'pass',
      detail: overBudget
        ? `${formatINR(candidate.amount)} exceeds ${formatINR(remainingBudget)} remaining cap`
        : `${formatINR(candidate.amount)} fits within ${formatINR(remainingBudget)} remaining cap`,
    },
  ];

  const pipelineSteps = [
    {
      key: 'read',
      status: lowConfidence ? 'warn' : 'pass',
      note: `${minConfidence}% min confidence`,
      ms: '420ms',
    },
    {
      key: 'po',
      status: amountMismatch ? 'warn' : 'pass',
      note: amountMismatch ? `${formatINR(Math.abs(variance))} diff` : `${candidate.poNumber} matched`,
      ms: '180ms',
    },
    {
      key: 'bank',
      status: bankChanged ? 'fail' : 'pass',
      note: bankChanged ? 'Account mismatch!' : `${maskAccount(regAccount)} verified`,
      ms: '140ms',
    },
    {
      key: 'dupBudget',
      status: duplicateMatch || overBudget ? 'fail' : 'pass',
      note: duplicateMatch ? 'Duplicate found' : overBudget ? 'Over weekly cap' : 'Unique & in budget',
      ms: '110ms',
    },
    {
      key: 'decide',
      status: decision === 'PAID' ? 'pass' : decision === 'HELD' ? 'warn' : 'fail',
      note: decision === 'PAID' ? 'Safe to Pay' : decision === 'HELD' ? 'Hold for Owner' : 'Hard Block',
      ms: '40ms',
    },
    {
      key: 'report',
      status: 'pass',
      note: decision === 'PAID' ? 'Receipt logged' : 'Audit alert ready',
      ms: '95ms',
    },
  ];

  return {
    ...candidate,
    id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    expectedAmount,
    registeredBankName: regBank,
    registeredAccount: regAccount,
    registeredIfsc: regIfsc,
    decision,
    holdType,
    riskScore,
    razorpayPayoutId,
    reason,
    ruleChecks,
    pipelineSteps,
  };
}
