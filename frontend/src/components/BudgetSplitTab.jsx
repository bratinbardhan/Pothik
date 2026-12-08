import React, { useEffect, useState } from "react";
import {
  Users,
  Plus,
  Trash2,
  Wallet,
  Car,
  BedDouble,
  Receipt,
  ArrowRight,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  recalculateBudget,
  listExpenses,
  addExpense,
  deleteExpense,
  getSettlement,
} from "../api";

const EXPENSE_CATEGORIES = ["Transport", "Stay", "Food", "Permits", "Activities", "General"];

export default function BudgetSplitTab({
  selectedOption = null,
  members = [],
  onMembersChange,
  days = 3,
  onDaysChange,
  roomCode = "LOCAL-DRAFT",
  onRoomCodeChange,
  roomSyncTick = 0,
  onBudgetResultChange,
  onExpenseSynced,
}) {
  const [newName, setNewName] = useState("");
  const [newOrigin, setNewOrigin] = useState("Siliguri");

  const [stayBase, setStayBase] = useState(selectedOption?.base_daily_stay_inr || 1800);
  const [foodBase, setFoodBase] = useState(selectedOption?.base_daily_food_per_person_inr || 600);
  const [transportBase, setTransportBase] = useState(selectedOption?.base_daily_transport_inr || 2400);
  const [activityBase, setActivityBase] = useState(selectedOption?.base_activities_per_person_inr || 350);

  const [budgetResult, setBudgetResult] = useState(null);
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [budgetError, setBudgetError] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [settlement, setSettlement] = useState(null);
  const [expenseError, setExpenseError] = useState("");
  const [expenseLoading, setExpenseLoading] = useState(false);

  const [paidBy, setPaidBy] = useState(members[0]?.name || "You");
  const [category, setCategory] = useState("Transport");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!selectedOption) return;
    if (selectedOption.base_daily_stay_inr) setStayBase(Number(selectedOption.base_daily_stay_inr));
    if (selectedOption.base_daily_food_per_person_inr) setFoodBase(Number(selectedOption.base_daily_food_per_person_inr));
    if (selectedOption.base_daily_transport_inr) setTransportBase(Number(selectedOption.base_daily_transport_inr));
    if (selectedOption.base_activities_per_person_inr) setActivityBase(Number(selectedOption.base_activities_per_person_inr));
  }, [selectedOption]);

  useEffect(() => {
    if (members.length > 0 && !members.some((m) => m.name === paidBy)) {
      setPaidBy(members[0].name);
    }
  }, [members, paidBy]);

  useEffect(() => {
    let active = true;
    async function runCalc() {
      setBudgetLoading(true);
      setBudgetError("");
      try {
        const res = await recalculateBudget({
          members: members.length > 0 ? members : [{ name: "Solo Traveler", origin: "Siliguri" }],
          days: Math.max(1, Number(days) || 1),
          base_daily_stay_inr: Math.max(0, Number(stayBase) || 0),
          base_daily_food_per_person_inr: Math.max(0, Number(foodBase) || 0),
          base_daily_transport_inr: Math.max(0, Number(transportBase) || 0),
          base_activities_per_person_inr: Math.max(0, Number(activityBase) || 0),
        });
        if (active) {
          setBudgetResult(res);
          onBudgetResultChange?.(res);
        }
      } catch (err) {
        if (active) setBudgetError(err.message || "Budget calculation failed.");
      } finally {
        if (active) setBudgetLoading(false);
      }
    }
    runCalc();
    return () => {
      active = false;
    };
  }, [members, days, stayBase, foodBase, transportBase, activityBase]);

  async function refreshExpensesAndSettlement(targetRoom = roomCode) {
    const cleanRoom = (targetRoom || "LOCAL-DRAFT").trim().toUpperCase() || "LOCAL-DRAFT";
    setExpenseLoading(true);
    setExpenseError("");
    try {
      const [expRes, setRes] = await Promise.all([
        listExpenses(cleanRoom),
        getSettlement(cleanRoom, members),
      ]);
      setExpenses(expRes?.expenses || []);
      setSettlement(setRes || null);
    } catch (err) {
      setExpenseError(err.message || "Failed to load expenses.");
    } finally {
      setExpenseLoading(false);
    }
  }

  useEffect(() => {
    refreshExpensesAndSettlement(roomCode);
  }, [roomCode, members, roomSyncTick]);

  function handleAddMember(e) {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    const next = [...members, { name: cleaned, origin: newOrigin.trim() || "Siliguri" }];
    onMembersChange?.(next);
    setNewName("");
  }

  function handleRemoveMember(index) {
    if (members.length <= 1) return;
    onMembersChange?.(members.filter((_, i) => i !== index));
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setExpenseError("Enter an amount greater than 0.");
      return;
    }
    setExpenseError("");
    try {
      await addExpense({
        room_code: (roomCode || "LOCAL-DRAFT").trim().toUpperCase() || "LOCAL-DRAFT",
        paid_by: paidBy.trim() || members[0]?.name || "Traveler",
        category,
        amount: numAmt,
        note: note.trim(),
      });
      setAmount("");
      setNote("");
      await refreshExpensesAndSettlement(roomCode);
      onExpenseSynced?.();
    } catch (err) {
      setExpenseError(err.message || "Could not save expense.");
    }
  }

  async function handleDeleteExpense(expenseId) {
    setExpenseError("");
    try {
      await deleteExpense(expenseId);
      await refreshExpensesAndSettlement(roomCode);
      onExpenseSynced?.();
    } catch (err) {
      setExpenseError(err.message || "Could not delete expense.");
    }
  }

  const stayTotal = Number(budgetResult?.stay_total_inr || 0);
  const transportTotal = Number(budgetResult?.transport_total_inr || 0);
  const foodTotal = Number(budgetResult?.food_total_inr || 0);
  const activitiesTotal = Number(budgetResult?.activities_total_inr || 0);
  const shareSum = Math.max(1, stayTotal + transportTotal + foodTotal + activitiesTotal);
  const staySharePct = Math.round((stayTotal / shareSum) * 100);
  const transportSharePct = Math.round((transportTotal / shareSum) * 100);
  const foodSharePct = Math.round((foodTotal / shareSum) * 100);
  const activitiesSharePct = Math.max(0, 100 - staySharePct - transportSharePct - foodSharePct);

  return (
    <div className="space-y-5 text-[#2A4356]">
      {/* Active Context Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2A4356]/15 bg-white px-5 py-4 shadow-xs">
        <div>
          <div className="text-xs font-medium text-[#2A4356]/60">Active Trip Plan</div>
          <div className="text-base font-bold tracking-tight text-[#2A4356]">
            {selectedOption?.destination_name || "Custom North Bengal / Sikkim Plan"} ({days} days)
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-[#2A4356]/75">Days</label>
          <input
            type="number"
            min={1}
            max={14}
            value={days}
            onChange={(e) => onDaysChange?.(Math.max(1, Number(e.target.value) || 1))}
            className="w-16 rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-center text-sm font-semibold"
          />
        </div>
      </div>

      {/* Friend Roster */}
      <div className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-xs">
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#D48822]" />
              <h3 className="text-lg font-bold tracking-tight text-[#2A4356]">
                Group Crew &amp; Daily Rates ({members.length})
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Add or remove friends to see how shared vehicle and stay costs adjust per traveler.
            </p>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {members.map((m, idx) => (
            <div
              key={`${m.name}-${idx}`}
              className="inline-flex items-center gap-2 rounded-full border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-1 text-xs font-medium"
            >
              <span>{m.name}</span>
              <span className="text-[#2A4356]/55">({m.origin || "Siliguri"})</span>
              {members.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveMember(idx)}
                  aria-label={`Remove ${m.name}`}
                  className="text-[#C0392B] hover:opacity-75"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddMember} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Friend name"
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            value={newOrigin}
            onChange={(e) => setNewOrigin(e.target.value)}
            placeholder="Origin (e.g. Siliguri)"
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2A4356] px-3 py-1.5 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342]"
          >
            <Plus className="h-3.5 w-3.5 text-[#D48822]" />
            Add Friend
          </button>
        </form>

        {/* Editable Cost Baselines */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#2A4356]/10 pt-3 sm:grid-cols-4">
          <label className="text-[11px] text-[#2A4356]/75">
            Room / Night (INR)
            <input
              type="number"
              min={0}
              value={stayBase}
              onChange={(e) => setStayBase(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#2A4356]/20 bg-[#FDFBF7] px-2 py-1 text-xs"
            />
          </label>
          <label className="text-[11px] text-[#2A4356]/75">
            Transport / Day (INR)
            <input
              type="number"
              min={0}
              value={transportBase}
              onChange={(e) => setTransportBase(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#2A4356]/20 bg-[#FDFBF7] px-2 py-1 text-xs"
            />
          </label>
          <label className="text-[11px] text-[#2A4356]/75">
            Food / Pax / Day
            <input
              type="number"
              min={0}
              value={foodBase}
              onChange={(e) => setFoodBase(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#2A4356]/20 bg-[#FDFBF7] px-2 py-1 text-xs"
            />
          </label>
          <label className="text-[11px] text-[#2A4356]/75">
            Entries / Pax / Day
            <input
              type="number"
              min={0}
              value={activityBase}
              onChange={(e) => setActivityBase(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#2A4356]/20 bg-[#FDFBF7] px-2 py-1 text-xs"
            />
          </label>
        </div>
      </div>

      {/* Live Group Budget Output */}
      {budgetError && (
        <div className="flex items-center gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 p-3 text-xs text-[#C0392B]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{budgetError}</span>
        </div>
      )}

      {budgetResult && (
        <div className="space-y-4 rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-xs">
          {/* Dark Slate Summary Card & Proportional Cost Share Bar */}
          <div className="rounded-2xl bg-gradient-to-br from-[#2A4356] to-[#1D303F] p-5 text-[#FDFBF7] shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#FDFBF7]/75">
                  <Wallet className="h-4 w-4 text-[#D48822]" />
                  <span>Estimated Group Trip Total ({members.length} travelers · {budgetResult.days} days)</span>
                  {budgetLoading && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />}
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    INR {Number(budgetResult.total_trip_inr || 0).toLocaleString("en-IN")}
                  </span>
                  <span className="text-base font-bold text-[#D48822]">
                    INR {Number(budgetResult.per_person_inr || 0).toLocaleString("en-IN")} / person
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1 text-[10px] text-[#FDFBF7]/70">
                    <BedDouble className="h-3 w-3 text-[#D48822]" />
                    <span>Rooms</span>
                  </div>
                  <div className="mt-0.5 font-bold text-white">
                    {budgetResult.rooms_needed} ({budgetResult.nights}N)
                  </div>
                </div>
                <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs">
                  <div className="flex items-center gap-1 text-[10px] text-[#FDFBF7]/70">
                    <Car className="h-3 w-3 text-[#D48822]" />
                    <span>Fixed / Pax</span>
                  </div>
                  <div className="mt-0.5 font-bold text-white">
                    INR {Number(budgetResult.shared_fixed_per_person_inr || 0).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-white/15 pt-4">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#FDFBF7]/90">
                <span>Cost Breakdown Share</span>
                <span className="text-[11px] font-normal text-[#FDFBF7]/70">
                  Shared rooms &amp; cab vs. per-head meals
                </span>
              </div>

              <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#2E6F40] transition-all"
                  style={{ width: `${staySharePct}%` }}
                  title={`Stay: ${staySharePct}%`}
                />
                <div
                  className="h-full bg-[#D48822] transition-all"
                  style={{ width: `${transportSharePct}%` }}
                  title={`Transport: ${transportSharePct}%`}
                />
                <div
                  className="h-full bg-[#4F86A8] transition-all"
                  style={{ width: `${foodSharePct}%` }}
                  title={`Food: ${foodSharePct}%`}
                />
                <div
                  className="h-full bg-[#8C6D46] transition-all"
                  style={{ width: `${activitiesSharePct}%` }}
                  title={`Activities: ${activitiesSharePct}%`}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {[
                  { label: "Stay", amount: stayTotal, pct: staySharePct, color: "#2E6F40" },
                  { label: "Transport", amount: transportTotal, pct: transportSharePct, color: "#D48822" },
                  { label: "Food", amount: foodTotal, pct: foodSharePct, color: "#4F86A8" },
                  { label: "Activities", amount: activitiesTotal, pct: activitiesSharePct, color: "#8C6D46" },
                ].map((seg) => (
                  <div key={seg.label} className="flex items-center gap-2 rounded-lg bg-white/8 px-2.5 py-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#FDFBF7]/75">
                        {seg.label} · {seg.pct}%
                      </div>
                      <div className="truncate font-bold text-white">
                        INR {Number(seg.amount).toLocaleString("en-IN")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#D48822]/30 bg-[#D48822]/5 p-3.5 text-xs">
            <div className="font-semibold text-[#2A4356]">
              Vehicle Tier: {budgetResult.vehicle_recommendation}
            </div>
            <p className="mt-0.5 text-[#2A4356]/75">{budgetResult.vehicle_note}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#2A4356]/10 bg-[#FDFBF7] p-3.5">
              <div className="font-semibold text-[#2A4356]">Shared Fixed Costs</div>
              <div className="mt-1.5 flex justify-between">
                <span>Stay ({budgetResult.rooms_needed} rooms x {budgetResult.nights} nights)</span>
                <span>INR {Number(budgetResult.stay_total_inr || 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Vehicle ({budgetResult.days} days)</span>
                <span>INR {Number(budgetResult.transport_total_inr || 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#2A4356]/10 pt-1.5 font-semibold">
                <span>Per-Person Shared Portion</span>
                <span>INR {Number(budgetResult.shared_fixed_per_person_inr || 0).toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className="rounded-xl border border-[#2A4356]/10 bg-[#FDFBF7] p-3.5">
              <div className="font-semibold text-[#2A4356]">Variable Per-Person Costs</div>
              <div className="mt-1.5 flex justify-between">
                <span>Group Food Total</span>
                <span>INR {Number(budgetResult.food_total_inr || 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Group Activities / Entries</span>
                <span>INR {Number(budgetResult.activities_total_inr || 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#2A4356]/10 pt-1.5 font-semibold">
                <span>Per-Person Variable Portion</span>
                <span>INR {Number(budgetResult.per_person_variable_total_inr || 0).toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>

          {/* Per-Member Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#2A4356]/15 text-[#2A4356]/70">
                  <th className="py-2 pr-2">Member</th>
                  <th className="py-2 pr-2">Origin</th>
                  <th className="py-2 pr-2 text-right">Shared</th>
                  <th className="py-2 pr-2 text-right">Variable</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {(budgetResult.per_member_breakdown || []).map((row, idx) => (
                  <tr key={`${row.name}-${idx}`} className="border-b border-[#2A4356]/10 last:border-0">
                    <td className="py-2.5 pr-2 font-medium">{row.name}</td>
                    <td className="py-2.5 pr-2 text-[#2A4356]/70">{row.origin}</td>
                    <td className="py-2.5 pr-2 text-right">INR {Number(row.shared_portion_inr || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 pr-2 text-right">INR {Number(row.variable_portion_inr || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 text-right font-semibold text-[#2E6F40]">
                      INR {Number(row.total_per_person_inr || 0).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Expense Tracker & Settlement (F07) */}
      <div className="space-y-4 rounded-2xl border border-[#2A4356]/15 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-[#D48822]" />
              <h3 className="text-lg font-bold tracking-tight text-[#2A4356]">
                Expense Split &amp; Settlement
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Log shared trip payments and view simplified balances across your room.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#2A4356]/70">Room Code:</span>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => onRoomCodeChange?.(e.target.value.toUpperCase())}
              className="w-32 rounded-md border border-[#2A4356]/20 bg-[#FDFBF7] px-2 py-1 text-xs font-semibold uppercase"
            />
          </div>
        </div>

        <form onSubmit={handleAddExpense} className="grid grid-cols-1 gap-2 sm:grid-cols-5">
          <select
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
          >
            {members.map((m, idx) => (
              <option key={`${m.name}-${idx}`} value={m.name}>{m.name}</option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount INR"
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
          />

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (e.g. Bolero advance)"
            className="rounded-lg border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs"
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#D48822] px-3 py-1.5 text-xs font-semibold text-[#FDFBF7] hover:bg-[#b97319]"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Expense
          </button>
        </form>

        {expenseError && (
          <div className="flex items-center gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 p-2.5 text-xs text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{expenseError}</span>
          </div>
        )}

        {/* Settlement Summary */}
        {settlement && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#2A4356]/10 bg-[#FDFBF7] p-3 text-xs">
              <div className="mb-2 flex justify-between font-semibold">
                <span>Total Logged: INR {Number(settlement.total_spent_inr || 0).toLocaleString("en-IN")}</span>
                <span className="text-[#2E6F40]">
                  Equal Share: INR {Number(settlement.equal_share_inr || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div className="space-y-1">
                {(settlement.balances || []).map((b) => (
                  <div key={b.name} className="flex justify-between">
                    <span>{b.name} (paid INR {b.paid_inr})</span>
                    <span
                      className={
                        b.net_balance_inr > 0
                          ? "font-semibold text-[#2E6F40]"
                          : b.net_balance_inr < 0
                          ? "font-semibold text-[#C0392B]"
                          : "text-[#2A4356]/60"
                      }
                    >
                      {b.net_balance_inr > 0 ? "+" : ""}INR {b.net_balance_inr}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[#2A4356]/10 bg-[#FDFBF7] p-3 text-xs">
              <div className="mb-2 font-semibold text-[#2A4356]">Simplified Transfers</div>
              {(settlement.settlements || []).length === 0 ? (
                <p className="text-[#2A4356]/65">All balances are settled.</p>
              ) : (
                <div className="space-y-1.5">
                  {settlement.settlements.map((s, idx) => (
                    <div
                      key={`${s.from}-${s.to}-${idx}`}
                      className="flex items-center justify-between rounded-md bg-white px-2.5 py-1.5 border border-[#2A4356]/10"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="text-[#C0392B]">{s.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#D48822]" />
                        <span className="text-[#2E6F40]">{s.to}</span>
                      </span>
                      <span className="font-bold text-[#2A4356]">INR {s.amount_inr}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Persisted Expense Ledger */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#2A4356]/75">
            <span>Recorded Expenses ({expenses.length})</span>
            {expenseLoading && <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#D48822]" />}
          </div>

          {expenses.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2A4356]/15 p-3 text-center text-xs text-[#2A4356]/60">
              No expenses logged for {roomCode} yet.
            </div>
          ) : (
            <div className="divide-y divide-[#2A4356]/10 rounded-xl border border-[#2A4356]/10">
              {expenses.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between gap-2 px-3.5 py-3 text-xs">
                  <div>
                    <span className="font-semibold text-[#2A4356]">{exp.paid_by}</span>{" "}
                    <span className="rounded bg-[#2A4356]/10 px-1.5 py-0.5 text-[10px] font-medium">
                      {exp.category}
                    </span>
                    {exp.note && <span className="ml-2 text-[#2A4356]/70">{exp.note}</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#2A4356]">
                      INR {Number(exp.amount || 0).toLocaleString("en-IN")}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      aria-label="Delete expense"
                      className="text-[#C0392B] hover:opacity-75"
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
