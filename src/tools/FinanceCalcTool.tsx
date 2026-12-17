import React, { useMemo, useState } from 'react';
import { ToolHeader } from '../components/ToolHeader';
import { calculateEmi, calculateGst, calculateSip } from '../utils/phase2Utils';

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n);

export const FinanceCalcTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [tab, setTab] = useState<'gst' | 'emi' | 'sip' | 'percent'>('gst');

  // GST
  const [gstAmount, setGstAmount] = useState(10000);
  const [gstRate, setGstRate] = useState(18);
  const [gstMode, setGstMode] = useState<'exclusive' | 'inclusive'>('exclusive');

  // EMI
  const [principal, setPrincipal] = useState(500000);
  const [emiRate, setEmiRate] = useState(9.2);
  const [emiMonths, setEmiMonths] = useState(36);

  // SIP
  const [sipMonthly, setSipMonthly] = useState(5000);
  const [sipRate, setSipRate] = useState(12);
  const [sipYears, setSipYears] = useState(10);

  // Percentage / Discount
  const [pctX, setPctX] = useState(15);
  const [pctY, setPctY] = useState(2400);

  const gst = useMemo(
    () => calculateGst(gstAmount, gstRate, gstMode),
    [gstAmount, gstRate, gstMode],
  );
  const emi = useMemo(
    () => calculateEmi(principal, emiRate, emiMonths),
    [principal, emiRate, emiMonths],
  );
  const sip = useMemo(
    () => calculateSip(sipMonthly, sipRate, sipYears),
    [sipMonthly, sipRate, sipYears],
  );

  return (
    <div>
      <ToolHeader
        toolId="finance-calc"
        categoryLabel="Calculators"
        breadcrumbLabel="GST, EMI & SIP"
        title="GST, EMI, SIP & Percentage Calculator"
        description="Compute CGST/SGST/IGST breakdowns, loan EMIs, SIP wealth projections, and percentage discounts locally."
        onBack={onBack}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#23283B] dark:bg-[#131620]">
        <div className="mb-5 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'gst', label: 'GST (CGST / SGST / IGST)' },
              { id: 'emi', label: 'Loan EMI' },
              { id: 'sip', label: 'SIP Projection' },
              { id: 'percent', label: 'Percentage & Discount' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-[12.5px] font-medium transition ${
                tab === t.id
                  ? 'bg-[#5146E5] text-white'
                  : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'gst' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Amount (₹)
                <input
                  type="number"
                  min={0}
                  value={gstAmount}
                  onChange={(e) => setGstAmount(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>

              <div>
                <span className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                  GST Slab (%)
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[5, 12, 18, 28].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setGstRate(r)}
                      className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                        gstRate === r
                          ? 'bg-[#5146E5] text-white'
                          : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                      }`}
                    >
                      {r}%
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value))}
                    aria-label="Custom GST rate"
                    className="tabular-meta w-20 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                {(
                  [
                    { id: 'exclusive', label: 'Add GST (Exclusive)' },
                    { id: 'inclusive', label: 'Remove GST (Inclusive)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGstMode(m.id)}
                    className={`flex-1 rounded-lg py-2 text-[12px] font-medium transition ${
                      gstMode === m.id
                        ? 'bg-[#111827] text-white dark:bg-[#5146E5]'
                        : 'border border-[#E5E7EB] bg-white text-[#172033] hover:bg-[#F1F3F6] dark:border-[#23283B] dark:bg-[#131620] dark:text-[#E5E7EB] dark:hover:bg-[#1B2030]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              {[
                { label: 'Net / Base Amount', val: `₹${fmt(gst.baseAmount)}` },
                { label: `Total GST (${gstRate}%)`, val: `₹${fmt(gst.gstAmount)}` },
                { label: `CGST (${gstRate / 2}%)`, val: `₹${fmt(gst.cgst)}` },
                { label: `SGST (${gstRate / 2}%)`, val: `₹${fmt(gst.sgst)}` },
                { label: `IGST (${gstRate}%)`, val: `₹${fmt(gst.igst)}` },
                { label: 'Gross Total', val: `₹${fmt(gst.totalAmount)}`, accent: true },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]"
                >
                  <div className="text-[11px] text-[#667085] dark:text-[#A1AAC0]">
                    {card.label}
                  </div>
                  <div
                    className={`tabular-meta mt-1 text-[16px] font-bold ${
                      card.accent
                        ? 'text-[#5146E5] dark:text-[#818CF8]'
                        : 'text-[#172033] dark:text-white'
                    }`}
                  >
                    {card.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'emi' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Loan Principal (₹)
                <input
                  type="number"
                  min={0}
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Annual Interest Rate (%)
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={emiRate}
                  onChange={(e) => setEmiRate(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Tenure (Months)
                <input
                  type="number"
                  min={1}
                  value={emiMonths}
                  onChange={(e) => setEmiMonths(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
            </div>

            <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              {[
                { label: 'Monthly EMI', val: `₹${fmt(emi.emi)}`, accent: true },
                { label: 'Total Interest Payable', val: `₹${fmt(emi.totalInterest)}` },
                { label: 'Total Repayment (Principal + Interest)', val: `₹${fmt(emi.totalPayable)}` },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 dark:border-[#23283B] dark:bg-[#131620]"
                >
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    {c.label}
                  </div>
                  <div
                    className={`tabular-meta mt-1 text-[20px] font-bold ${
                      c.accent
                        ? 'text-[#5146E5] dark:text-[#818CF8]'
                        : 'text-[#172033] dark:text-white'
                    }`}
                  >
                    {c.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'sip' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Monthly SIP Investment (₹)
                <input
                  type="number"
                  min={0}
                  value={sipMonthly}
                  onChange={(e) => setSipMonthly(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Expected Annual Return (%)
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={sipRate}
                  onChange={(e) => setSipRate(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Duration (Years)
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={sipYears}
                  onChange={(e) => setSipYears(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
            </div>

            <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              {[
                { label: 'Total Invested', val: `₹${fmt(sip.invested)}` },
                { label: 'Estimated Wealth Gains', val: `₹${fmt(sip.gains)}` },
                { label: 'Projected Value', val: `₹${fmt(sip.futureValue)}`, accent: true },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 dark:border-[#23283B] dark:bg-[#131620]"
                >
                  <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                    {c.label}
                  </div>
                  <div
                    className={`tabular-meta mt-1 text-[20px] font-bold ${
                      c.accent
                        ? 'text-[#15966A] dark:text-[#34D399]'
                        : 'text-[#172033] dark:text-white'
                    }`}
                  >
                    {c.val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'percent' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Percentage (%)
                <input
                  type="number"
                  value={pctX}
                  onChange={(e) => setPctX(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Base Value
                <input
                  type="number"
                  value={pctY}
                  onChange={(e) => setPctY(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
                />
              </label>
            </div>
            <div className="grid gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#23283B] dark:bg-[#090B10]">
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  {pctX}% of {pctY}
                </div>
                <div className="tabular-meta mt-1 text-[18px] font-bold text-[#172033] dark:text-white">
                  {fmt((pctX / 100) * pctY)}
                </div>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#23283B] dark:bg-[#131620]">
                <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                  After {pctX}% discount
                </div>
                <div className="tabular-meta mt-1 text-[18px] font-bold text-[#15966A] dark:text-[#34D399]">
                  {fmt(pctY - (pctX / 100) * pctY)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
