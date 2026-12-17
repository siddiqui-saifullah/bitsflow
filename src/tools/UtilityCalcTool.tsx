import React, { useMemo, useState } from 'react';
import { ToolHeader } from '../components/ToolHeader';
import { calculateAttendancePlan } from '../utils/phase2Utils';

export const UtilityCalcTool: React.FC<{ onBack: () => void }> = ({
  onBack,
}) => {
  const [tab, setTab] = useState<'date' | 'student' | 'units'>('student');

  // Student Attendance & CGPA
  const [attended, setAttended] = useState(34);
  const [totalClasses, setTotalClasses] = useState(48);
  const [targetPct, setTargetPct] = useState(75);
  const [cgpa, setCgpa] = useState(8.4);

  // Date diff
  const [startDate, setStartDate] = useState('2000-01-01');
  const [endDate, setEndDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  // Unit converter
  const [unitCat, setUnitCat] = useState<'length' | 'weight' | 'temp' | 'data'>('length');
  const [unitVal, setUnitVal] = useState(1);

  const attendance = useMemo(
    () => calculateAttendancePlan(attended, totalClasses, targetPct),
    [attended, totalClasses, targetPct],
  );

  const dateDiff = useMemo(() => {
    const a = new Date(startDate);
    const b = new Date(endDate);
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    const diffMs = Math.abs(b.getTime() - a.getTime());
    const totalDays = Math.floor(diffMs / 86_400_000);
    const years = Math.floor(totalDays / 365.2425);
    const remDaysAfterYears = Math.floor(totalDays - years * 365.2425);
    const months = Math.floor(remDaysAfterYears / 30.4375);
    const days = Math.max(0, Math.round(remDaysAfterYears - months * 30.4375));
    return { totalDays, years, months, days, weeks: (totalDays / 7).toFixed(1) };
  }, [startDate, endDate]);

  return (
    <div>
      <ToolHeader
        toolId="utility-calc"
        categoryLabel="Calculators"
        breadcrumbLabel="Date, Units & Student"
        title="Attendance, CGPA, Date & Unit Calculator"
        description="Calculate required attendance and CGPA percentage, exact date/age differences, and everyday unit conversions."
        onBack={onBack}
      />

      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6 dark:border-[#253045] dark:bg-[#111827]">
        <div className="mb-5 flex flex-wrap gap-1.5">
          {(
            [
              { id: 'student', label: 'Attendance & CGPA' },
              { id: 'date', label: 'Age & Date Difference' },
              { id: 'units', label: 'Unit Converter' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-[12.5px] font-medium transition ${
                tab === t.id
                  ? 'bg-[#5146E5] text-white'
                  : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'student' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <div className="text-[13px] font-semibold text-[#172033] dark:text-white">
                Attendance Planner
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="text-[11px] font-semibold text-[#667085] dark:text-[#9CA3AF]">
                  Attended
                  <input
                    type="number"
                    min={0}
                    value={attended}
                    onChange={(e) => setAttended(Number(e.target.value))}
                    className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                  />
                </label>
                <label className="text-[11px] font-semibold text-[#667085] dark:text-[#9CA3AF]">
                  Total held
                  <input
                    type="number"
                    min={0}
                    value={totalClasses}
                    onChange={(e) => setTotalClasses(Number(e.target.value))}
                    className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                  />
                </label>
                <label className="text-[11px] font-semibold text-[#667085] dark:text-[#9CA3AF]">
                  Target %
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={targetPct}
                    onChange={(e) => setTargetPct(Number(e.target.value))}
                    className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                  />
                </label>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 dark:border-[#253045] dark:bg-[#111827]">
                <div className="tabular-meta text-[18px] font-bold text-[#5146E5] dark:text-[#818CF8]">
                  Current: {attendance.currentPct.toFixed(2)}%
                </div>
                <p className="mt-1 text-[13px] text-[#172033] dark:text-[#E5E7EB]">
                  {attendance.classesNeeded > 0
                    ? `Attend the next ${attendance.classesNeeded} consecutive class(es) to reach ${targetPct}%.`
                    : `On track! You can safely miss up to ${attendance.canSkip} upcoming class(es) and stay at or above ${targetPct}%.`}
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <div className="text-[13px] font-semibold text-[#172033] dark:text-white">
                CGPA to Percentage (10-Point Scale)
              </div>
              <label className="block text-[11px] font-semibold text-[#667085] dark:text-[#9CA3AF]">
                CGPA (0 – 10)
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.05}
                  value={cgpa}
                  onChange={(e) => setCgpa(Number(e.target.value))}
                  className="tabular-meta mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[14px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#253045] dark:bg-[#111827]">
                  <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">
                    CBSE / Standard (× 9.5)
                  </div>
                  <div className="tabular-meta mt-1 text-[17px] font-bold text-[#172033] dark:text-white">
                    {Math.min(100, Math.max(0, cgpa * 9.5)).toFixed(2)}%
                  </div>
                </div>
                <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#253045] dark:bg-[#111827]">
                  <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">
                    AICTE / Direct (× 10 − 7.5)
                  </div>
                  <div className="tabular-meta mt-1 text-[17px] font-bold text-[#172033] dark:text-white">
                    {Math.min(100, Math.max(0, cgpa * 10 - 7.5)).toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'date' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                Start / Birth Date
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
              </label>
              <label className="block text-[12px] font-semibold text-[#172033] dark:text-white">
                End / Target Date
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-[13px] text-[#172033] dark:border-[#253045] dark:bg-[#111827] dark:text-white"
                />
              </label>
            </div>
            {dateDiff && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-4 dark:border-[#253045] dark:bg-[#0B1120]">
                <div className="col-span-2 rounded-lg border border-[#E5E7EB] bg-white p-3.5 dark:border-[#253045] dark:bg-[#111827]">
                  <div className="text-[12px] text-[#667085] dark:text-[#9CA3AF]">
                    Exact span
                  </div>
                  <div className="tabular-meta mt-1 text-[18px] font-bold text-[#5146E5] dark:text-[#818CF8]">
                    {dateDiff.years} yrs · {dateDiff.months} mos · {dateDiff.days} days
                  </div>
                </div>
                <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#253045] dark:bg-[#111827]">
                  <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">
                    Total Days
                  </div>
                  <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">
                    {dateDiff.totalDays.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E5E7EB] bg-white p-3 dark:border-[#253045] dark:bg-[#111827]">
                  <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">
                    Total Weeks
                  </div>
                  <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">
                    {dateDiff.weeks}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'units' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'length', label: 'Length (km / mi / m / ft)' },
                  { id: 'weight', label: 'Weight (kg / lb / g)' },
                  { id: 'temp', label: 'Temperature (°C / °F / K)' },
                  { id: 'data', label: 'Data Size (MB / GB / KB)' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setUnitCat(c.id)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                    unitCat === c.id
                      ? 'bg-[#111827] text-white dark:bg-[#5146E5]'
                      : 'border border-[#E5E7EB] bg-[#F7F8FA] text-[#172033] hover:bg-[#F1F3F6] dark:border-[#253045] dark:bg-[#0B1120] dark:text-[#E5E7EB] dark:hover:bg-[#1A2234]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <input
                type="number"
                value={unitVal}
                onChange={(e) => setUnitVal(Number(e.target.value))}
                aria-label="Unit input value"
                className="tabular-meta w-32 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-[13px] text-[#172033] sm:ml-auto dark:border-[#253045] dark:bg-[#0B1120] dark:text-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {unitCat === 'length' &&
                [
                  { label: 'Meters (from km)', val: `${(unitVal * 1000).toFixed(2)} m` },
                  { label: 'Miles (from km)', val: `${(unitVal * 0.621371).toFixed(4)} mi` },
                  { label: 'Feet (from m)', val: `${(unitVal * 3.28084).toFixed(3)} ft` },
                  { label: 'Inches (from cm)', val: `${(unitVal / 2.54).toFixed(3)} in` },
                ].map((x) => (
                  <div key={x.label} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]">
                    <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">{x.label}</div>
                    <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">{x.val}</div>
                  </div>
                ))}
              {unitCat === 'weight' &&
                [
                  { label: 'Grams (from kg)', val: `${(unitVal * 1000).toFixed(2)} g` },
                  { label: 'Pounds (from kg)', val: `${(unitVal * 2.20462).toFixed(4)} lb` },
                  { label: 'Kilograms (from lb)', val: `${(unitVal * 0.453592).toFixed(4)} kg` },
                  { label: 'Ounces (from kg)', val: `${(unitVal * 35.274).toFixed(3)} oz` },
                ].map((x) => (
                  <div key={x.label} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]">
                    <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">{x.label}</div>
                    <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">{x.val}</div>
                  </div>
                ))}
              {unitCat === 'temp' &&
                [
                  { label: '°C → °F', val: `${((unitVal * 9) / 5 + 32).toFixed(2)} °F` },
                  { label: '°F → °C', val: `${(((unitVal - 32) * 5) / 9).toFixed(2)} °C` },
                  { label: '°C → Kelvin', val: `${(unitVal + 273.15).toFixed(2)} K` },
                  { label: 'Kelvin → °C', val: `${(unitVal - 273.15).toFixed(2)} °C` },
                ].map((x) => (
                  <div key={x.label} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]">
                    <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">{x.label}</div>
                    <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">{x.val}</div>
                  </div>
                ))}
              {unitCat === 'data' &&
                [
                  { label: 'MB → KB (binary 1024)', val: `${(unitVal * 1024).toFixed(0)} KB` },
                  { label: 'GB → MB (binary 1024)', val: `${(unitVal * 1024).toFixed(0)} MB` },
                  { label: 'MB → Bytes', val: `${(unitVal * 1024 * 1024).toLocaleString()} B` },
                  { label: 'GB → TB', val: `${(unitVal / 1024).toFixed(5)} TB` },
                ].map((x) => (
                  <div key={x.label} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] p-3 dark:border-[#253045] dark:bg-[#0B1120]">
                    <div className="text-[11px] text-[#667085] dark:text-[#9CA3AF]">{x.label}</div>
                    <div className="tabular-meta mt-1 text-[16px] font-bold text-[#172033] dark:text-white">{x.val}</div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
