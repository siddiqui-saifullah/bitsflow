import React, { useMemo, useState } from 'react';
import { Check, Copy, Plus, Trash2, Users } from 'lucide-react';
import { ToolHeader } from '../components/ToolHeader';
import {
  computeExpenseSettlements,
  GroupExpense,
} from '../utils/phase3Utils';

export const ExpenseSplitterTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [participants, setParticipants] = useState<string[]>([
    'Asha',
    'Ravi',
    'Kabir',
  ]);
  const [newPerson, setNewPerson] = useState('');
  const [expenses, setExpenses] = useState<GroupExpense[]>([
    {
      id: 'e1',
      description: 'Cab & Snacks',
      paidBy: 'Asha',
      amount: 1200,
      splitAmong: ['Asha', 'Ravi', 'Kabir'],
    },
    {
      id: 'e2',
      description: 'Dinner',
      paidBy: 'Ravi',
      amount: 900,
      splitAmong: ['Asha', 'Ravi', 'Kabir'],
    },
  ]);

  const [desc, setDesc] = useState('');
  const [paidBy, setPaidBy] = useState('Asha');
  const [amount, setAmount] = useState('');
  const [copied, setCopied] = useState(false);

  const summary = useMemo(
    () => computeExpenseSettlements(participants, expenses),
    [participants, expenses],
  );

  const addPerson = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPerson.trim();
    if (!name || participants.includes(name)) return;
    setParticipants((prev) => [...prev, name]);
    setNewPerson('');
  };

  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!desc.trim() || !Number.isFinite(amt) || amt <= 0) return;
    setExpenses((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        description: desc.trim(),
        paidBy: participants.includes(paidBy) ? paidBy : participants[0],
        amount: amt,
        splitAmong: [...participants],
      },
    ]);
    setDesc('');
    setAmount('');
  };

  const copySummary = async () => {
    const lines = [
      `Expense Summary (Total: ₹${summary.totalSpent.toFixed(2)})`,
      ...summary.transfers.map(
        (t) => `• ${t.from} pays ${t.to} ₹${t.amount.toFixed(2)}`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div>
      <ToolHeader
        toolId="expense-splitter"
        categoryLabel="Productivity"
        breadcrumbLabel="Expense Splitter"
        title="Group Expense Splitter"
        description="Split group bills locally and calculate minimum settlement transfers without accounts or servers."
        onBack={onBack}
        onReset={() => setExpenses([])}
        hasContent={expenses.length > 0}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-7 dark:border-[#23283B] dark:bg-[#131620]">
          <form onSubmit={addPerson} className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#172033] dark:text-white">
              <Users size={14} /> People:
            </span>
            {participants.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[12px] font-medium text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
              >
                {p}
              </span>
            ))}
            <input
              type="text"
              value={newPerson}
              onChange={(e) => setNewPerson(e.target.value)}
              placeholder="Add person..."
              className="w-32 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 py-1 text-[12px] text-[#172033] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white"
            />
            <button
              type="submit"
              className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#172033] transition hover:bg-[#F7F8FA] dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
            >
              Add
            </button>
          </form>

          <form
            onSubmit={addExpense}
            className="grid grid-cols-12 gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#23283B] dark:bg-[#090B10]"
          >
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Expense description..."
              className="col-span-12 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] sm:col-span-5 dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
            />
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              aria-label="Paid by"
              className="col-span-6 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-[13px] sm:col-span-3 dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
            >
              {participants.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount"
              className="tabular-meta col-span-6 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] sm:col-span-2 dark:border-[#23283B] dark:bg-[#131620] dark:text-white"
            />
            <button
              type="submit"
              className="col-span-12 inline-flex items-center justify-center gap-1 rounded-lg bg-[#5146E5] px-3 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-[#4338CA] sm:col-span-2"
            >
              <Plus size={14} /> Add
            </button>
          </form>

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-[13px] dark:border-[#23283B] dark:bg-[#090B10]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-[#172033] dark:text-white">
                    {exp.description}
                  </div>
                  <div className="text-[11.5px] text-[#667085] dark:text-[#A1AAC0]">
                    Paid by <strong>{exp.paidBy}</strong> · Split equally ({exp.splitAmong.length})
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-meta font-semibold text-[#172033] dark:text-white">
                    ₹{exp.amount.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpenses((prev) => prev.filter((x) => x.id !== exp.id))
                    }
                    aria-label="Remove expense"
                    className="rounded p-1 text-rose-600 transition hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-950/50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5 dark:border-[#23283B] dark:bg-[#131620]">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[12px] text-[#667085] dark:text-[#A1AAC0]">
                Total Group Spend
              </div>
              <div className="tabular-meta text-[22px] font-bold text-[#172033] dark:text-white">
                ₹{summary.totalSpent.toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              disabled={!summary.transfers.length}
              onClick={() => void copySummary()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#172033] transition hover:bg-[#F1F3F6] disabled:opacity-40 dark:border-[#23283B] dark:bg-[#090B10] dark:text-white dark:hover:bg-[#1B2030]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy summary'}
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-[12px] font-semibold text-[#172033] dark:text-white">
              Suggested Settlements
            </div>
            {summary.transfers.length === 0 ? (
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-[12.5px] text-[#667085] dark:border-[#23283B] dark:bg-[#090B10] dark:text-[#A1AAC0]">
                All settled! No transfers needed.
              </div>
            ) : (
              <div className="space-y-2">
                {summary.transfers.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-[13px] text-[#116E4F] dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                  >
                    <span>
                      <strong>{t.from}</strong> pays <strong>{t.to}</strong>
                    </span>
                    <span className="tabular-meta font-bold">
                      ₹{t.amount.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
