import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Cpu,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';

export default function FeaturesBento({ t }) {
  return (
    <section
      id="features"
      className="scroll-mt-20 border-b border-[#E5E7EB]/80 bg-[#FAF9F6] py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#64748B]">
            <span className="text-[#0F172A]">{t.features.sectionTag}</span>
            <span className="h-px w-6 bg-[#CBD5E1]" />
            <span>Protection Architecture</span>
          </div>
          <h2 className="mt-2 font-display text-[28px] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px]">
            {t.features.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            {t.features.subtitle}
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-7">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.po.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.po.desc}
              </p>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#FAF9F6]">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-white px-3.5 py-2 font-mono text-[10.5px] font-semibold text-[#64748B]">
                <span>PO-2026-431 vs VSO-332</span>
                <span className="text-[#B45309]">LINE-ITEM CHECK</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[400px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <th className="px-3.5 py-2">Item</th>
                      <th className="px-2 py-2 text-right">PO Qty/Rate</th>
                      <th className="px-2 py-2 text-right">Bill Rate</th>
                      <th className="px-3.5 py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] bg-white">
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-[#0F172A]">
                        Kolam Rice (25 kg)
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-[#64748B] tabular-nums">
                        5 × ₹1,420
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-[#0F172A] tabular-nums">
                        ₹1,420
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#059669]">
                          <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                          MATCH
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-[#0F172A]">
                        Groundnut Oil 15L Tin
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-[#64748B] tabular-nums">
                        4 × ₹2,350
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono font-semibold text-[#B45309] tabular-nums">
                        ₹2,800
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B45309]">
                          <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                          +₹450
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.fraud.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.fraud.desc}
              </p>
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 px-3.5 py-2.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#065F46]">
                    Registered
                  </p>
                  <p className="font-mono text-xs font-semibold text-[#0F172A]">
                    HDFC ****7319
                  </p>
                </div>
                <span className="font-mono text-[10px] font-semibold text-[#059669]">
                  HDFC0000492
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#991B1B]">
                    New on Invoice
                  </p>
                  <p className="font-mono text-xs font-semibold text-[#DC2626]">
                    ICICI ****9034
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  <XCircle className="h-3 w-3" strokeWidth={2} />
                  AUTO-HOLD
                </span>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.whatsapp.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.whatsapp.desc}
              </p>
            </div>

            <div className="mt-5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F2F5F2]">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#111827] px-3.5 py-2 text-white">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  <span className="text-[11px] font-semibold">UdyamOS Bot</span>
                </div>
                <span className="font-mono text-[9.5px] text-white/70">WhatsApp Cloud</span>
              </div>
              <div className="space-y-2 p-3 text-[11px]">
                <div className="ml-auto max-w-[82%] rounded-xl rounded-tr-sm bg-[#DCFCE7] px-3 py-2 text-[#14532D] shadow-xs">
                  <p className="font-semibold">📷 MP-9104_bill.jpg</p>
                  <p className="mt-0.5 text-[10px] opacity-80">Please verify Mahalaxmi bill</p>
                </div>
                <div className="max-w-[90%] rounded-xl rounded-tl-sm border border-[#E5E7EB] bg-white px-3 py-2 text-[#0F172A] shadow-xs">
                  <p className="font-bold text-[#DC2626]">Bank changed! Held ₹14,200</p>
                  <p className="mt-0.5 text-[10.5px] text-[#475569]">
                    HDFC ****7319 → ICICI ****9034. Reply APPROVE or REJECT.
                  </p>
                </div>
                <div className="ml-auto flex w-fit items-center gap-1 rounded-xl rounded-tr-sm bg-[#DCFCE7] px-3 py-1.5 font-mono text-[10.5px] font-bold text-[#14532D] shadow-xs">
                  REJECT
                  <CheckCheck className="h-3.5 w-3.5 text-[#059669]" strokeWidth={2} />
                </div>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-7">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.rules.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.rules.desc}
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] p-4">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#475569]" strokeWidth={1.75} />
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#475569]">
                    AI Extraction Layer
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-[#0F172A]">
                  OCR + LLM + Confidence Scores
                </p>
                <div className="mt-2.5 space-y-1.5 font-mono text-[10.5px] text-[#64748B]">
                  <div className="flex justify-between">
                    <span>Supplier Name</span>
                    <span className="text-[#059669]">98%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Invoice # / Amount</span>
                    <span className="text-[#059669]">99%</span>
                  </div>
                </div>
                <p className="mt-2.5 text-[10.5px] font-medium text-[#64748B]">
                  Never allowed to trigger money transfer.
                </p>
              </div>

              <div className="hidden justify-center sm:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white">
                  <ArrowRight className="h-4 w-4 text-[#0F172A]" strokeWidth={2} />
                </div>
              </div>

              <div className="rounded-xl border border-[#111827] bg-[#111827] p-4 text-white">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" strokeWidth={1.75} />
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#10B981]">
                    Fixed Rules Engine
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-white">
                  100% Deterministic Verdict
                </p>
                <div className="mt-2.5 space-y-1 font-mono text-[10.5px] text-white/80">
                  <p>✓ PO Variance ≤ ₹1</p>
                  <p>✓ Bank A/C & IFSC exact</p>
                  <p>✓ Duplicate hash clear</p>
                  <p>✓ Weekly cap sufficient</p>
                </div>
              </div>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-6">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.dup.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.dup.desc}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] px-4 py-3">
              <div className="space-y-0.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                  Composite Hash Key
                </p>
                <p className="font-mono text-xs font-semibold text-[#0F172A]">
                  SHREE-GANESH · INV-2041 · ₹18,500
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 font-mono text-[10px] font-bold text-[#DC2626]">
                100% MATCH · BLOCKED
              </span>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D1D5DB] lg:col-span-6">
            <div>
              <h3 className="font-display text-lg font-bold text-[#0F172A]">
                {t.features.cards.smallShops.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {t.features.cards.smallShops.desc}
              </p>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2">
                <span className="font-mono text-[10px] font-bold text-[#64748B]">EN</span>
                <p className="mt-0.5 text-[11px] font-medium text-[#0F172A]">
                  Already paid on 18 Dec.
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2">
                <span className="font-mono text-[10px] font-bold text-[#64748B]">हिं</span>
                <p className="mt-0.5 text-[11px] font-medium text-[#0F172A]">
                  18 दिसम्बर को भुगतान हो चुका।
                </p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FAF9F6] px-3 py-2">
                <span className="font-mono text-[10px] font-bold text-[#64748B]">मरा</span>
                <p className="mt-0.5 text-[11px] font-medium text-[#0F172A]">
                  18 डिसेंबरला पेमेंट झाले.
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
