import React, { useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Trash2,
  Wallet,
  RotateCcw,
  Car,
  Receipt,
  ArrowRightLeft,
  AlertTriangle,
} from "lucide-react";
import {
  recalculateBudget,
  listExpenses,
  addExpense,
  deleteExpense,
  getSettlement,
} from "../api";
import { usePreferences } from "../context/PreferencesContext";

const EXPENSE_CATEGORIES = ["Transport", "Stay", "Food", "Tickets", "Medical / Buffer", "Other"];

function getExpenseCategoryBadgeClass(cat) {
  const key = String(cat || "").toLowerCase();
  if (key.includes("transport")) return "border-amber-200 bg-amber-50 text-[#9A5B0E]";
  if (key.includes("stay")) return "border-emerald-200 bg-emerald-50 text-[#2E6F40]";
  if (key.includes("food")) return "border-sky-200 bg-sky-50 text-sky-800";
  if (key.includes("ticket")) return "border-purple-200 bg-purple-50 text-purple-800";
  if (key.includes("medical") || key.includes("buffer")) return "border-rose-200 bg-rose-50 text-[#C0392B]";
  return "border-[#2A4356]/15 bg-[#F4EFE4] text-[#2A4356]";
}

const CATEGORY_META = [
  {
    key: "transport",
    label: "1. Transport (Cabs & Sightseeing)",
    desc: "Pickup, drop, and local hill sightseeing cab or shared Sumo",
    min: 1500,
    max: 45000,
    step: 500,
    barColor: "bg-amber-400",
    dotColor: "bg-amber-400",
    shortLabel: "Transport",
  },
  {
    key: "accommodation",
    label: "2. Stays (Rooms & Homestays)",
    desc: "Shared hotel rooms, homestays, or forest lodges per night",
    min: 0,
    max: 60000,
    step: 500,
    barColor: "bg-emerald-400",
    dotColor: "bg-emerald-400",
    shortLabel: "Stay",
  },
  {
    key: "food",
    label: "3. Food & Tea Halts",
    desc: "Daily meals, hot momos, thukpa, and roadside tea breaks",
    min: 1000,
    max: 50000,
    step: 500,
    barColor: "bg-sky-400",
    dotColor: "bg-sky-400",
    shortLabel: "Food",
  },
  {
    key: "activities",
    label: "4. Tickets & Entry Fees",
    desc: "Viewpoints, ropeway, tea gardens, and forest safari passes",
    min: 500,
    max: 20000,
    step: 250,
    barColor: "bg-purple-400",
    dotColor: "bg-purple-400",
    shortLabel: "Tickets",
  },
  {
    key: "buffer",
    label: "5. Cash Buffer & Extras",
    desc: "Souvenirs, tea packs, pharmacy basics, and cash for weak-signal zones",
    min: 500,
    max: 25000,
    step: 500,
    barColor: "bg-rose-400",
    dotColor: "bg-rose-400",
    shortLabel: "Buffer",
  },
];

function buildTierModels(pax, days) {
  const safePax = Math.max(1, Number(pax) || 1);
  const safeDays = Math.max(1, Number(days) || 1);
  const nights = Math.max(0, safeDays - 1);
  const rooms = Math.max(1, Math.ceil(safePax / 2));

  const transportBudget = Math.round((2400 * safeDays * (safePax > 4 ? 1.35 : 1.0)) / 500) * 500;
  const stayBudget = Math.round((1600 * rooms * nights) / 500) * 500;
  const foodBudget = Math.round((650 * safePax * safeDays) / 500) * 500;
  const actBudget = Math.round((250 * safePax * safeDays) / 250) * 250;
  const bufBudget = Math.round((350 * safePax * Math.min(safeDays, 4)) / 500) * 500;

  const budgetDefaults = {
    transport: Math.max(2000, transportBudget),
    accommodation: stayBudget,
    food: Math.max(1000, foodBudget),
    activities: Math.max(500, actBudget),
    buffer: Math.max(1000, bufBudget),
  };

  const midDefaults = {
    transport: Math.round((budgetDefaults.transport * 1.45) / 500) * 500,
    accommodation: Math.round((budgetDefaults.accommodation * 1.8) / 500) * 500,
    food: Math.round((budgetDefaults.food * 1.65) / 500) * 500,
    activities: Math.round((budgetDefaults.activities * 1.6) / 250) * 250,
    buffer: Math.round((budgetDefaults.buffer * 1.8) / 500) * 500,
  };

  function makeRange(mid) {
    const lo = Math.max(0, Math.round((mid * 0.85) / 500) * 500);
    const hi = Math.max(lo + 500, Math.round((mid * 1.15) / 500) * 500);
    return { lo, hi, mid };
  }

  return {
    budget: {
      label: "Budget Tier",
      description: `Homestays, shared rides or compact cabs, and everyday local food (${safePax} pax, ${safeDays} days).`,
      defaults: budgetDefaults,
      ranges: Object.fromEntries(Object.entries(budgetDefaults).map(([k, v]) => [k, makeRange(v)])),
    },
    midrange: {
      label: "Mid-Range Tier",
      description: `Comfort hotels, private SUV, cafe meals, and extra cash buffer (${safePax} pax, ${safeDays} days).`,
      defaults: midDefaults,
      ranges: Object.fromEntries(Object.entries(midDefaults).map(([k, v]) => [k, makeRange(v)])),
    },
  };
}

export default function BudgetSplitTab({
  selectedOption = null,
  days = 3,
  members = [],
  onMembersChange,
  roomCode = "LOCAL-DRAFT",
  roomSyncTick = 0,
  onBudgetResultChange,
  onExpenseSynced,
}) {
  const { currency, formatMoney, convertFromDisplayToInr } = usePreferences();

  const safeMembers = useMemo(
    () => (members.length > 0 ? members : [{ name: "You", origin: "Siliguri" }]),
    [members]
  );
  const pax = safeMembers.length;
  const safeDays = Math.max(1, Number(days) || 1);
  const destination = selectedOption?.destination_name || "Darjeeling";

  const tierModels = useMemo(() => buildTierModels(pax, safeDays), [pax, safeDays]);

  const [tierKey, setTierKey] = useState("budget");
  const [amounts, setAmounts] = useState(() => tierModels.budget.defaults);
  const [vehicleInfo, setVehicleInfo] = useState(null);

  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberOrigin, setNewMemberOrigin] = useState("Siliguri");

  const [expenses, setExpenses] = useState([]);
  const [settlement, setSettlement] = useState(null);
  const [paidBy, setPaidBy] = useState(safeMembers[0]?.name || "You");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setAmounts(tierModels[tierKey].defaults);
  }, [tierModels, tierKey]);

  useEffect(() => {
    if (!safeMembers.some((m) => m.name === paidBy)) {
      setPaidBy(safeMembers[0]?.name || "You");
    }
  }, [safeMembers, paidBy]);

  useEffect(() => {
    let active = true;
    recalculateBudget({
      members: safeMembers,
      days: safeDays,
      base_daily_stay_inr: selectedOption?.base_daily_stay_inr || 1800,
      base_daily_food_per_person_inr: selectedOption?.base_daily_food_per_person_inr || 600,
      base_daily_transport_inr: selectedOption?.base_daily_transport_inr || 2400,
      base_activities_per_person_inr: selectedOption?.base_activities_per_person_inr || 300,
    })
      .then((res) => {
        if (active) {
          setVehicleInfo(res);
          onBudgetResultChange?.(res);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [safeMembers, safeDays, selectedOption]);

  async function refreshLedger() {
    try {
      const [expRes, setRes] = await Promise.all([
        listExpenses(roomCode),
        getSettlement(roomCode, safeMembers),
      ]);
      setExpenses(Array.isArray(expRes) ? expRes : expRes?.expenses || []);
      setSettlement(setRes);
    } catch {
      // keep silent if no expenses exist yet
    }
  }

  useEffect(() => {
    refreshLedger();
  }, [roomCode, safeMembers, roomSyncTick]);

  const totalCost = CATEGORY_META.reduce((sum, cat) => sum + (Number(amounts[cat.key]) || 0), 0);
  const perPersonCost = totalCost / Math.max(1, pax);
  const activeTier = tierModels[tierKey];

  const budgetTotalRange = useMemo(() => {
    const vals = Object.values(tierModels.budget.ranges);
    return {
      lo: vals.reduce((s, r) => s + r.lo, 0),
      hi: vals.reduce((s, r) => s + r.hi, 0),
    };
  }, [tierModels]);

  const midTotalRange = useMemo(() => {
    const vals = Object.values(tierModels.midrange.ranges);
    return {
      lo: vals.reduce((s, r) => s + r.lo, 0),
      hi: vals.reduce((s, r) => s + r.hi, 0),
    };
  }, [tierModels]);

  function handleSliderChange(key, value) {
    setAmounts((prev) => ({ ...prev, [key]: Number(value) || 0 }));
  }

  function applyRowMidpoint(key) {
    const mid = activeTier.ranges[key]?.mid;
    if (mid !== undefined) {
      setAmounts((prev) => ({ ...prev, [key]: mid }));
    }
  }

  function handleAddMember(e) {
    e.preventDefault();
    const clean = newMemberName.trim();
    if (!clean) return;
    if (safeMembers.some((m) => m.name.toLowerCase() === clean.toLowerCase())) return;
    onMembersChange?.([...safeMembers, { name: clean, origin: newMemberOrigin.trim() || "Siliguri" }]);
    setNewMemberName("");
  }

  function handleRemoveMember(nameToRemove) {
    if (safeMembers.length <= 1) return;
    onMembersChange?.(safeMembers.filter((m) => m.name !== nameToRemove));
  }

  async function handleLogExpense(e) {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!amt || amt <= 0) {
      setError(`Enter a valid positive amount in ${currency}.`);
      return;
    }
    setError("");
    try {
      const inrAmount = currency === "INR" ? Math.round(amt) : Math.max(1, convertFromDisplayToInr(amt));
      await addExpense({
        room_code: roomCode,
        paid_by: paidBy,
        category: expCategory,
        amount: inrAmount,
        note: expNote.trim() || `${expCategory} expense`,
      });
      setExpAmount("");
      setExpNote("");
      await refreshLedger();
      onExpenseSynced?.();
    } catch (err) {
      setError(err.message || "Could not save expense right now.");
    }
  }

  async function handleDeleteExpense(id) {
    try {
      await deleteExpense(id);
      await refreshLedger();
      onExpenseSynced?.();
    } catch (err) {
      setError(err.message || "Could not remove expense.");
    }
  }

  return (
    <div className="space-y-10 text-[#2A4356]">
      {/* Section Header & Tier Switcher */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-block rounded-full bg-[#D48822]/15 px-3 py-1 text-xs font-semibold text-[#2A4356]">
            {pax} {pax === 1 ? "Traveler" : "Travelers"} · {safeDays} {safeDays === 1 ? "Day" : "Days"} · {destination}
          </span>
          <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-[#2A4356] sm:text-3xl">
            Trip Budget &amp; Split
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-[#2A4356]/75">
            Switch between Budget and Mid-Range, slide any cost, or tap a table row to match.
          </p>
        </div>

        <div className="inline-flex self-start gap-1 rounded-2xl border border-[#2A4356]/12 bg-[#FAF6EE] p-1">
          <button
            type="button"
            onClick={() => setTierKey("budget")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 sm:text-sm cursor-pointer ${
              tierKey === "budget"
                ? "pothik-btn-primary bg-[#2E6F40] text-white"
                : "pothik-btn-soft text-[#2A4356]/80"
            }`}
          >
            Budget Tier
          </button>
          <button
            type="button"
            onClick={() => setTierKey("midrange")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-all duration-200 sm:text-sm cursor-pointer ${
              tierKey === "midrange"
                ? "pothik-btn-primary bg-[#2E6F40] text-white"
                : "pothik-btn-soft text-[#2A4356]/80"
            }`}
          >
            Mid-Range Tier
          </button>
        </div>
      </div>

      {/* Main 12-Col Calculator Grid (Matching 5-Day Group Guide) */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* Left: 5 Interactive Expense Sliders (7 cols) */}
        <div className="space-y-5 rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A4356]/10 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#2A4356]">
                Adjust Spend Breakdown ({pax} Pax)
              </h3>
              <p className="mt-0.5 text-xs text-[#2A4356]/65">{activeTier.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setAmounts(activeTier.defaults)}
              className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#2E6F40] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Tier
            </button>
          </div>

          <div className="space-y-4">
            {CATEGORY_META.map((cat) => {
              const val = Number(amounts[cat.key]) || 0;
              const range = activeTier.ranges[cat.key];
              const sliderMax = Math.max(cat.max, val + 5000);
              return (
                <div
                  key={cat.key}
                  className="rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-4 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white"
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`slider-${cat.key}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#2A4356]"
                    >
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cat.dotColor}`} />
                      {cat.label}
                    </label>
                    <span className="font-display rounded-md bg-[#2E6F40]/12 px-2.5 py-0.5 text-sm font-bold text-[#2E6F40]">
                      {formatMoney(val)}
                    </span>
                  </div>
                  <p className="mb-3 text-xs text-[#2A4356]/65">{cat.desc}</p>
                  <input
                    id={`slider-${cat.key}`}
                    type="range"
                    min={cat.min}
                    max={sliderMax}
                    step={cat.step}
                    value={val}
                    onChange={(e) => handleSliderChange(cat.key, e.target.value)}
                    className="w-full cursor-pointer accent-[#2E6F40]"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-[#2A4356]/55">
                    <span>{formatMoney(cat.min)}</span>
                    <span>
                      Baseline: {formatMoney(range.lo)} - {formatMoney(range.hi)}
                    </span>
                    <span>{formatMoney(sliderMax)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Dark Summary Card + Colorful 5-Segment Share Bar + Reference Table (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl bg-gradient-to-br from-[#2E6F40] via-[#2A4356] to-[#172836] p-6 text-white shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/80">
                Custom Total ({pax} {pax === 1 ? "Person" : "People"})
              </span>
              <span className="rounded-full bg-[#D48822] px-2.5 py-0.5 text-xs font-bold text-[#FDFBF7]">
                {activeTier.label}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {formatMoney(totalCost)}
              </span>
              <span className="text-xs text-white/75">
                for {pax} pax / {safeDays}d
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4">
              <span className="text-sm text-white/85">Estimated Per Person (/ {pax})</span>
              <span className="font-display text-xl font-bold text-amber-300">
                {formatMoney(perPersonCost)}
              </span>
            </div>

            {vehicleInfo?.vehicle_recommendation && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs text-white/90">
                <Car className="h-4 w-4 shrink-0 text-amber-300" />
                <span>Recommended Vehicle: {vehicleInfo.vehicle_recommendation}</span>
              </div>
            )}

            {/* Colorful 5-Segment Cost Breakdown Share Bar */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-white/80">Cost Breakdown Share</p>
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/15">
                {CATEGORY_META.map((cat) => {
                  const pct =
                    totalCost > 0
                      ? Math.max(2, ((Number(amounts[cat.key]) || 0) / totalCost) * 100)
                      : 20;
                  return (
                    <div
                      key={cat.key}
                      className={`${cat.barColor} transition-all duration-300`}
                      style={{ width: `${pct.toFixed(1)}%` }}
                      title={`${cat.shortLabel}: ${pct.toFixed(0)}%`}
                    />
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-white/85">
                {CATEGORY_META.map((cat) => {
                  const pct =
                    totalCost > 0
                      ? Math.round(((Number(amounts[cat.key]) || 0) / totalCost) * 100)
                      : 20;
                  return (
                    <span key={cat.key} className="inline-flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${cat.dotColor}`} />
                      {cat.shortLabel} ({pct}%)
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Clickable Reference Tier Ranges Table */}
          <div className="overflow-hidden rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
            <div className="border-b border-[#2A4356]/10 bg-[#FAF6EE] px-5 py-4">
              <h3 className="font-display text-base font-bold text-[#2A4356]">
                Reference Tier Ranges ({pax} Pax, {safeDays} Days)
              </h3>
              <p className="text-xs text-[#2A4356]/65">
                Tap a row to set its mid-point on the slider
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#2A4356]/12 bg-[#FAF6EE]/70 text-[#2A4356]/70">
                    <th className="px-3.5 py-2.5 font-semibold">Category</th>
                    <th className="px-3.5 py-2.5 font-semibold">Budget</th>
                    <th className="px-3.5 py-2.5 font-semibold">Mid-Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A4356]/10">
                  {CATEGORY_META.map((cat) => {
                    const br = tierModels.budget.ranges[cat.key];
                    const mr = tierModels.midrange.ranges[cat.key];
                    return (
                      <tr
                        key={cat.key}
                        onClick={() => applyRowMidpoint(cat.key)}
                        className="cursor-pointer transition-all duration-200 hover:bg-[#2E6F40]/8"
                      >
                        <td className="px-3.5 py-2.5 font-medium text-[#2A4356]">
                          {cat.shortLabel}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#2A4356]/80">
                          {formatMoney(br.lo)} - {formatMoney(br.hi)}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#2A4356]/80">
                          {formatMoney(mr.lo)} - {formatMoney(mr.hi)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#2E6F40]/10 font-bold text-[#2A4356]">
                    <td className="px-3.5 py-3">Total ({pax} Pax)</td>
                    <td className="px-3.5 py-3 text-[#2E6F40]">
                      {formatMoney(budgetTotalRange.lo)} - {formatMoney(budgetTotalRange.hi)}
                      <div className="text-[11px] font-normal text-[#2A4356]/70">
                        (~{formatMoney(budgetTotalRange.lo / pax)} - {formatMoney(budgetTotalRange.hi / pax)}/pax)
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-[#2E6F40]">
                      {formatMoney(midTotalRange.lo)} - {formatMoney(midTotalRange.hi)}
                      <div className="text-[11px] font-normal text-[#2A4356]/70">
                        (~{formatMoney(midTotalRange.lo / pax)} - {formatMoney(midTotalRange.hi / pax)}/pax)
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Group Roster + Expense Split & Settle Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Crew Roster (5 cols) */}
        <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)] lg:col-span-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#D48822]" />
            <h3 className="font-display text-lg font-bold text-[#2A4356]">
              Group Roster ({pax} {pax === 1 ? "Traveler" : "Travelers"})
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#2A4356]/65">
            Add or remove friends to update rooms, cab size, and everyone&apos;s share.
          </p>

          <div className="mt-4 space-y-2">
            {safeMembers.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] px-3 py-2 text-xs transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white"
              >
                <div>
                  <span className="font-semibold text-[#2A4356]">{m.name}</span>
                  <span className="ml-2 text-[#2A4356]/60">({m.origin || "Siliguri"})</span>
                </div>
                <button
                  type="button"
                  disabled={safeMembers.length <= 1}
                  onClick={() => handleRemoveMember(m.name)}
                  aria-label={`Remove ${m.name}`}
                  className="rounded-md p-1 text-[#C0392B] transition-all duration-200 hover:bg-[#C0392B]/10 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMember} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Friend name (e.g. Kabir)"
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-5"
            />
            <input
              type="text"
              value={newMemberOrigin}
              onChange={(e) => setNewMemberOrigin(e.target.value)}
              placeholder="Starting city"
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-3 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-4"
            />
            <button
              type="submit"
              className="pothik-btn-primary inline-flex items-center justify-center gap-1 rounded-xl bg-[#2A4356] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1f3342] sm:col-span-3 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#D48822]" />
              Add
            </button>
          </form>
        </div>

        {/* Expense Split & Settle Ledger (7 cols) */}
        <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-5 shadow-[0_4px_16px_rgba(42,67,86,0.05)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#D48822]" />
              <h3 className="font-display text-lg font-bold text-[#2A4356]">
                Shared Expenses &amp; Settle Up
              </h3>
            </div>
            <span className="rounded-full bg-[#2A4356]/8 px-2.5 py-0.5 text-xs font-semibold text-[#2A4356]">
              Room: {roomCode}
            </span>
          </div>

          <form onSubmit={handleLogExpense} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <select
              value={paidBy}
              onChange={(e) => setPaidBy(e.target.value)}
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-2.5 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-3"
            >
              {safeMembers.map((m) => (
                <option key={m.name} value={m.name}>
                  Paid by {m.name}
                </option>
              ))}
            </select>
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-2.5 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-3"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={currency === "INR" || currency === "JPY" ? 1 : 0.1}
              step="any"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder={`Amount (${currency})`}
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-2.5 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-2"
            />
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Note (e.g. Rohini tea)"
              className="rounded-xl border border-[#2A4356]/18 bg-[#FDFBF7] px-2.5 py-2 text-xs transition focus:border-[#D48822] focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              className="pothik-btn-primary rounded-xl bg-[#D48822] px-3 py-2 text-xs font-bold text-white hover:bg-[#b97319] sm:col-span-2 cursor-pointer"
            >
              Log
            </button>
          </form>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#C0392B]/25 bg-[#C0392B]/10 px-3 py-2 text-xs text-[#C0392B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {settlement && (
            <div className="mt-4 rounded-xl border border-[#2E6F40]/20 bg-[#2E6F40]/8 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#2E6F40]">
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-4 w-4" />
                  Total Logged: {formatMoney(settlement.total_spent_inr)}
                </span>
                <span>Equal Share: {formatMoney(settlement.equal_share_inr)} / pax</span>
              </div>
              {settlement.settlements?.length > 0 ? (
                <div className="mt-2 space-y-1">
                  {settlement.settlements.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[#2A4356]">
                      <ArrowRightLeft className="h-3.5 w-3.5 text-[#D48822]" />
                      <strong>{s.from}</strong> pays <strong>{s.to}</strong>{" "}
                      <span className="font-bold text-[#2E6F40]">{formatMoney(s.amount_inr)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-[#2A4356]/70">Everyone is squared up.</p>
              )}
            </div>
          )}

          {expenses.length > 0 && (
            <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
              {expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] px-3 py-2 text-xs transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#2A4356]">{ex.paid_by}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getExpenseCategoryBadgeClass(
                        ex.category
                      )}`}
                    >
                      {ex.category}
                    </span>
                    {ex.note ? <span className="text-[#2A4356]/60">— {ex.note}</span> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-[#2A4356]">{formatMoney(ex.amount)}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(ex.id)}
                      aria-label="Delete expense"
                      className="rounded-md p-1 text-[#C0392B] transition-all duration-200 hover:bg-[#C0392B]/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
