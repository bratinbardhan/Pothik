import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  recalculateGroupBudget,
  listExpenses,
  addExpense,
  deleteExpense,
  getSettlement,
} from "../api";
import { usePreferences } from "../context/PreferencesContext";
import PothikSelect from "./PothikSelect";
import { TopoContourCorner, BotanicalDivider } from "./NatureAccents";

const EXPENSE_CATEGORIES = ["Transport", "Stay", "Food", "Tickets", "Medical / Buffer", "Other"];

function getCategoryAccent(cat) {
  const key = String(cat || "").toLowerCase();
  if (key.includes("transport")) return { dot: "bg-[#C87D1E]", text: "text-[#9A5D12]" };
  if (key.includes("stay")) return { dot: "bg-[#1F5E3B]", text: "text-[#1F5E3B]" };
  if (key.includes("food")) return { dot: "bg-sky-600", text: "text-sky-800" };
  if (key.includes("ticket")) return { dot: "bg-purple-600", text: "text-purple-800" };
  if (key.includes("medical") || key.includes("buffer")) {
    return { dot: "bg-[#B83227]", text: "text-[#B83227]" };
  }
  return { dot: "bg-[#162A2C]/50", text: "text-[#162A2C]/75" };
}

const CATEGORY_META = [
  {
    key: "transport",
    label: "1. Transport (Cabs & Sightseeing)",
    desc: "Pickup, drop, and local hill sightseeing cab or shared Sumo",
    min: 1000,
    max: 50000,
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
    min: 500,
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
    min: 250,
    max: 25000,
    step: 250,
    barColor: "bg-purple-400",
    dotColor: "bg-purple-400",
    shortLabel: "Tickets",
  },
  {
    key: "buffer",
    label: "5. Cash Buffer & Extras",
    desc: "Tea packs, pharmacy basics, and cash for weak-signal zones",
    min: 500,
    max: 25000,
    step: 500,
    barColor: "bg-rose-400",
    dotColor: "bg-rose-400",
    shortLabel: "Buffer",
  },
];

function roundTo500(val) {
  return Math.round(Number(val || 0) / 500) * 500;
}

function getDestinationRoomRate(destination = "") {
  const d = String(destination || "").trim().toLowerCase();
  const tier1 = ["darjeeling", "gangtok", "pelling", "lachung", "lachen"];
  const tier2 = ["kalimpong", "kurseong", "mirik", "lava", "rishop", "rishyap", "zuluk"];
  if (tier1.some((tok) => d.includes(tok))) return 2800;
  if (tier2.some((tok) => d.includes(tok))) return 2200;
  return 1900;
}

function isSikkimDestination(destination = "") {
  const d = String(destination || "").trim().toLowerCase();
  return ["gangtok", "pelling", "lachung", "lachen", "zuluk", "tsomgo", "nathula", "sikkim"].some(
    (tok) => d.includes(tok)
  );
}

function buildTierModels(pax, days, distanceKm = 65, destination = "Darjeeling") {
  const safePax = Math.max(1, Number(pax) || 1);
  const safeDays = Math.max(1, Number(days) || 1);
  const safeDist = Math.max(8, Number(distanceKm) || 65);
  const nights = Math.max(0, safeDays - 1);
  const rooms = Math.max(1, Math.ceil(safePax / 2));
  const roundKm = Math.max(16, safeDist * 2);
  const localKm = nights * 35;

  let transportBudget = 2400;
  if (safePax <= 2) {
    transportBudget = Math.max(1200, roundTo500(roundKm * 16 + localKm * 14));
  } else if (safePax <= 4) {
    transportBudget = Math.max(2400, roundTo500(roundKm * 22 + Math.max(1, nights) * 1800));
  } else if (safePax <= 7) {
    transportBudget = Math.max(3600, roundTo500(roundKm * 28 + Math.max(1, nights) * 2600));
  } else {
    const vehicles = Math.ceil(safePax / 6);
    transportBudget = vehicles * Math.max(3600, roundTo500(roundKm * 28 + Math.max(1, nights) * 2600));
  }

  const roomRate = getDestinationRoomRate(destination);
  const stayBudget = rooms * nights * roomRate;
  const foodBudget = safePax * safeDays * 750;
  const isSikkim = isSikkimDestination(destination);
  const actBudget = safePax * safeDays * 300 + (isSikkim ? safePax * 400 : 0);
  const subtotal = transportBudget + stayBudget + foodBudget + actBudget;
  const bufBudget = Math.max(1000, roundTo500(subtotal * 0.1));

  const budgetDefaults = {
    transport: transportBudget,
    accommodation: stayBudget,
    food: foodBudget,
    activities: actBudget,
    buffer: bufBudget,
  };

  const midDefaults = {
    transport: Math.max(1500, roundTo500(budgetDefaults.transport * 1.35)),
    accommodation: roundTo500(budgetDefaults.accommodation * 1.65),
    food: Math.max(1000, roundTo500(budgetDefaults.food * 1.5)),
    activities: Math.max(500, Math.round((budgetDefaults.activities * 1.4) / 250) * 250),
    buffer: Math.max(1000, roundTo500(budgetDefaults.buffer * 1.5)),
  };

  function makeRange(mid) {
    const lo = Math.max(0, roundTo500(mid * 0.85));
    const hi = Math.max(lo + 500, roundTo500(mid * 1.15));
    return { lo, hi, mid };
  }

  return {
    budget: {
      label: "Budget Tier",
      description: `Homestays, shared rides or compact cabs, and local food (${safePax} pax, ${safeDays} days).`,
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
  routeDistanceKm = null,
  activeRoute = null,
  onMembersChange,
  roomCode = "LOCAL-DRAFT",
  roomSyncTick = 0,
  replanState = null,
  onBudgetResultChange,
  onBudgetSnapshotChange,
  onExpenseSynced,
}) {
  const { currency, formatMoney, convertFromDisplayToInr } = usePreferences();

  const safeMembers = useMemo(
    () => (members.length > 0 ? members : [{ name: "You", origin: "Siliguri" }]),
    [members]
  );
  const membersKey = safeMembers
    .map((m) => `${String(m?.name || "").trim()}:${String(m?.origin || "Siliguri").trim()}`)
    .join("|");
  const pax = safeMembers.length;
  const safeDays = Math.max(1, Number(days) || 1);
  const nights = Math.max(0, safeDays - 1);
  const rooms = Math.max(1, Math.ceil(pax / 2));
  const destination = selectedOption?.destination_name || "Darjeeling";
  const effectiveDistanceKm = Math.max(
    8,
    Number(routeDistanceKm) || Number(activeRoute?.distance_km) || Number(selectedOption?.distance_km) || 65
  );
  const roundedDistKm = Math.round(effectiveDistanceKm);

  const tierModels = useMemo(
    () => buildTierModels(pax, safeDays, effectiveDistanceKm, destination),
    [pax, safeDays, roundedDistKm, destination]
  );

  const [tierKey, setTierKey] = useState("budget");
  const [amounts, setAmounts] = useState(() => tierModels.budget.defaults);
  const [vehicleInfo, setVehicleInfo] = useState(null);

  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberOrigin, setNewMemberOrigin] = useState(
    () => safeMembers[0]?.origin || "Siliguri"
  );

  const [expenses, setExpenses] = useState([]);
  const [settlement, setSettlement] = useState(null);
  const [paidBy, setPaidBy] = useState(safeMembers[0]?.name || "You");
  const [expCategory, setExpCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [error, setError] = useState("");

  const latestMembersRef = useRef(safeMembers);
  latestMembersRef.current = safeMembers;
  const onBudgetResultChangeRef = useRef(onBudgetResultChange);
  onBudgetResultChangeRef.current = onBudgetResultChange;
  const onBudgetSnapshotChangeRef = useRef(onBudgetSnapshotChange);
  onBudgetSnapshotChangeRef.current = onBudgetSnapshotChange;
  const lastSnapshotJsonRef = useRef("");
  const appliedReplanKeyRef = useRef("");
  const tierDefaultsRef = useRef(tierModels);
  tierDefaultsRef.current = tierModels;

  useEffect(() => {
    setAmounts(tierDefaultsRef.current[tierKey].defaults);
  }, [tierKey, pax, safeDays, destination, roundedDistKm]);

  useEffect(() => {
    if (!replanState) {
      appliedReplanKeyRef.current = "";
      return;
    }
    const key = `${replanState.updated_at_ist || ""}|${replanState.disruption || replanState.disruption_type || ""}|${replanState.budget_adjustment?.suggested_tier || ""}`;
    if (key === appliedReplanKeyRef.current) return;
    appliedReplanKeyRef.current = key;
    if (replanState.budget_adjustment?.suggested_tier === "budget") {
      setTierKey("budget");
    }
  }, [replanState]);

  useEffect(() => {
    if (!safeMembers.some((m) => m.name === paidBy)) {
      setPaidBy(safeMembers[0]?.name || "You");
    }
  }, [membersKey, paidBy]);

  useEffect(() => {
    let cancelled = false;
    const payload = {
      members: latestMembersRef.current,
      days: safeDays,
      distance_km: effectiveDistanceKm,
      destination,
    };
    if (
      selectedOption?.cost_inputs?.base_daily_stay_inr ||
      selectedOption?.base_daily_stay_inr
    ) {
      payload.base_daily_stay_inr = Number(
        selectedOption?.cost_inputs?.base_daily_stay_inr ?? selectedOption?.base_daily_stay_inr
      );
    }
    if (
      selectedOption?.cost_inputs?.base_daily_food_per_person_inr ||
      selectedOption?.base_daily_food_per_person_inr
    ) {
      payload.base_daily_food_per_person_inr = Number(
        selectedOption?.cost_inputs?.base_daily_food_per_person_inr ??
          selectedOption?.base_daily_food_per_person_inr
      );
    }
    if (
      selectedOption?.cost_inputs?.base_daily_transport_inr ||
      selectedOption?.base_daily_transport_inr
    ) {
      payload.base_daily_transport_inr = Number(
        selectedOption?.cost_inputs?.base_daily_transport_inr ??
          selectedOption?.base_daily_transport_inr
      );
    }
    if (
      selectedOption?.cost_inputs?.base_activities_per_person_inr !== undefined ||
      selectedOption?.base_activities_per_person_inr !== undefined
    ) {
      const actVal = Number(
        selectedOption?.cost_inputs?.base_activities_per_person_inr ??
          selectedOption?.base_activities_per_person_inr
      );
      if (Number.isFinite(actVal)) {
        payload.base_activities_per_person_inr = actVal;
      }
    }

    recalculateGroupBudget(payload)
      .then((res) => {
        if (!cancelled && res) {
          setVehicleInfo(res);
          onBudgetResultChangeRef.current?.(res);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    pax,
    safeDays,
    roundedDistKm,
    destination,
    membersKey,
    selectedOption?.base_daily_stay_inr,
    selectedOption?.base_daily_food_per_person_inr,
    selectedOption?.base_daily_transport_inr,
    selectedOption?.base_activities_per_person_inr,
  ]);

  const refreshLedger = useCallback(async () => {
    try {
      const [expRes, setRes] = await Promise.all([
        listExpenses(roomCode),
        getSettlement(roomCode, latestMembersRef.current),
      ]);
      setExpenses(Array.isArray(expRes) ? expRes : expRes?.expenses || []);
      setSettlement(setRes);
    } catch {
      // keep silent if no expenses exist yet
    }
  }, [roomCode]);

  useEffect(() => {
    let cancelled = false;
    async function loadLedger() {
      try {
        const [expRes, setRes] = await Promise.all([
          listExpenses(roomCode),
          getSettlement(roomCode, latestMembersRef.current),
        ]);
        if (cancelled) return;
        setExpenses(Array.isArray(expRes) ? expRes : expRes?.expenses || []);
        setSettlement(setRes);
      } catch {
        // keep silent if no expenses exist yet
      }
    }
    loadLedger();
    return () => {
      cancelled = true;
    };
  }, [roomCode, membersKey, roomSyncTick]);

  const totalCost = CATEGORY_META.reduce((sum, cat) => sum + (Number(amounts[cat.key]) || 0), 0);
  const perPersonCost = totalCost / Math.max(1, pax);
  const activeTier = tierModels[tierKey];

  const snapshotObj = useMemo(() => {
    const formattedSettlements = (settlement?.settlements || []).map(
      (s) =>
        `${s.from} pays ${s.to}: INR ${Math.round(Number(s.amount_inr || 0)).toLocaleString("en-IN")}`
    );
    const defaultVehicle =
      pax <= 2
        ? "Shared Sumo / Hatchback Taxi"
        : pax <= 4
        ? "Reserved Hill Sedan / WagonR"
        : pax <= 7
        ? "Reserved Hill SUV (Innova / Bolero / Xylo)"
        : "Hill SUVs / Tempo Traveller";
    return {
      totalInr: Math.round(Number(totalCost) || 0),
      perPersonInr: Math.round(Number(perPersonCost) || 0),
      tierLabel: activeTier.label,
      vehicleRecommendation: vehicleInfo?.vehicle_recommendation || defaultVehicle,
      roomsNeeded: rooms,
      breakdown: {
        transport: Number(amounts.transport) || 0,
        stay: Number(amounts.accommodation) || 0,
        food: Number(amounts.food) || 0,
        activities: Number(amounts.activities) || 0,
        buffer: Number(amounts.buffer) || 0,
      },
      expensesTotalInr:
        settlement?.total_spent_inr !== undefined && settlement?.total_spent_inr !== null
          ? Math.round(Number(settlement.total_spent_inr))
          : null,
      settlements: formattedSettlements,
    };
  }, [
    totalCost,
    perPersonCost,
    activeTier.label,
    vehicleInfo?.vehicle_recommendation,
    pax,
    rooms,
    amounts.transport,
    amounts.accommodation,
    amounts.food,
    amounts.activities,
    amounts.buffer,
    settlement,
  ]);

  useEffect(() => {
    const serialized = JSON.stringify(snapshotObj);
    if (serialized === lastSnapshotJsonRef.current) return;
    lastSnapshotJsonRef.current = serialized;
    onBudgetSnapshotChangeRef.current?.(snapshotObj);
  }, [snapshotObj]);

  function handleApplyReplanSavings() {
    setAmounts((prev) => {
      const next = {};
      CATEGORY_META.forEach((cat) => {
        const curVal = Number(prev[cat.key]) || 0;
        const reduced = Math.round((curVal * 0.8) / cat.step) * cat.step;
        next[cat.key] = Math.max(cat.min, reduced);
      });
      return next;
    });
  }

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
      const amountInr = currency === "INR" ? amt : Math.max(1, convertFromDisplayToInr(amt));
      await addExpense({
        room_code: roomCode,
        paid_by: paidBy,
        category: expCategory,
        amount: amountInr,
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
    <div className="space-y-8 text-[#162A2C]">
      {/* Section Header & Tier Switcher */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#162A2C] sm:text-3xl">
            Trip Budget &amp; Split
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#162A2C]/70">
            <span className="font-mono-num font-semibold text-[#9A5D12]">
              {pax} {pax === 1 ? "Traveler" : "Travelers"} · {safeDays} {safeDays === 1 ? "Day" : "Days"}
            </span>{" "}
            · {destination} — Drag sliders or click any tier row to adjust.
          </p>
        </div>

        <div className="inline-flex self-start rounded-lg border border-[#162A2C]/15 bg-[#F2EDE3] p-0.5">
          <button
            type="button"
            onClick={() => setTierKey("budget")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
              tierKey === "budget"
                ? "bg-[#162A2C] text-white"
                : "text-[#162A2C]/75 hover:text-[#162A2C]"
            }`}
          >
            Budget Tier
          </button>
          <button
            type="button"
            onClick={() => setTierKey("midrange")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
              tierKey === "midrange"
                ? "bg-[#162A2C] text-white"
                : "text-[#162A2C]/75 hover:text-[#162A2C]"
            }`}
          >
            Mid-Range Tier
          </button>
        </div>
      </div>

      {/* Main 12-Col Calculator Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: 5 Interactive Expense Sliders with Hairline Dividers */}
        <div className="pothik-plate rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#162A2C]/10 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#162A2C]">
                Adjust Spend Breakdown (<span className="font-mono-num">{pax}</span> Pax)
              </h3>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">{activeTier.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setAmounts(activeTier.defaults)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#162A2C]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1F5E3B] transition-colors duration-200 hover:border-[#162A2C]/30 hover:bg-[#F2EDE3] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Tier</span>
            </button>
          </div>

          <div className="divide-y divide-[#162A2C]/10">
            {CATEGORY_META.map((cat) => {
              const val = Number(amounts[cat.key]) || 0;
              const range = activeTier.ranges[cat.key];
              const sliderMax = Math.max(cat.max, val + 5000);
              return (
                <div key={cat.key} className="py-4 first:pt-4 last:pb-1">
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
                    <label
                      htmlFor={`slider-${cat.key}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#162A2C]"
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${cat.dotColor}`} />
                      {cat.label}
                    </label>
                    <span className="font-mono-num text-base font-bold text-[#1F5E3B]">
                      {formatMoney(val)}
                    </span>
                  </div>
                  <p className="mb-2.5 text-xs text-[#162A2C]/65">{cat.desc}</p>
                  <input
                    id={`slider-${cat.key}`}
                    type="range"
                    min={cat.min}
                    max={sliderMax}
                    step={cat.step}
                    value={val}
                    onChange={(e) => handleSliderChange(cat.key, e.target.value)}
                    className="w-full cursor-pointer accent-[#1F5E3B]"
                  />
                  <div className="font-mono-num mt-1 flex justify-between text-[11px] text-[#162A2C]/55">
                    <span>{formatMoney(cat.min)}</span>
                    <span>
                      Typical: {formatMoney(range.lo)} – {formatMoney(range.hi)}
                    </span>
                    <span>{formatMoney(sliderMax)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Summary Card + Colorful 5-Segment Share Bar + Clickable Reference Table */}
        <div className="space-y-6 lg:col-span-5">
          <div className="pothik-pine-ledger group rounded-2xl p-6 text-[#FAF8F3]">
            <TopoContourCorner tone="light" />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FAF8F3]/75">
                  Estimated Total (<span className="font-mono-num">{pax}</span> {pax === 1 ? "Person" : "People"})
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E5B36A]">
                  {activeTier.label}
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono-num text-3xl font-bold tracking-tight text-[#C87D1E] sm:text-4xl">
                  {formatMoney(totalCost)}
                </span>
                <span className="font-mono-num text-xs text-[#FAF8F3]/70">
                  for {pax} pax · {safeDays}d
                </span>
              </div>

              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-4">
                <span className="text-sm text-[#FAF8F3]/80">
                  Per traveler (<span className="font-mono-num">/ {pax}</span>)
                </span>
                <span className="font-mono-num text-xl font-bold text-[#C87D1E]">
                  {formatMoney(perPersonCost)}
                </span>
              </div>

              <div className="font-mono-num mt-3 border-t border-white/15 pt-3 text-xs text-[#FAF8F3]/80">
                {rooms} {rooms === 1 ? "room" : "rooms"} · {nights}{" "}
                {nights === 1 ? "night" : "nights"} · {effectiveDistanceKm} km road route
              </div>

              {vehicleInfo?.vehicle_recommendation && (
                <div className="mt-2.5 flex items-center gap-2 text-xs text-[#FAF8F3]/85">
                  <Car className="h-4 w-4 shrink-0 text-[#E5B36A]" />
                  <span>Vehicle fit: {vehicleInfo.vehicle_recommendation}</span>
                </div>
              )}

              <p className="mt-2 text-[11px] text-[#FAF8F3]/60">
                Regional market estimate · drag sliders to adjust
              </p>

              {replanState?.budget_adjustment?.note && (
                <div className="mt-3.5 rounded-lg border border-[#E5B36A]/35 bg-white/8 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#E5B36A]">
                      Mid-Trip Re-Plan Adjustment
                    </span>
                    {Number(replanState.budget_adjustment.delta_inr || 0) !== 0 && (
                      <span className="font-mono-num text-[11px] font-semibold text-[#FAF8F3]">
                        {Number(replanState.budget_adjustment.delta_inr) >= 0 ? "+" : "-"}
                        {formatMoney(Math.abs(Number(replanState.budget_adjustment.delta_inr)))}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#FAF8F3]/85">
                    {replanState.budget_adjustment.note}
                  </p>
                  {Number(replanState.budget_adjustment.delta_inr || 0) < 0 && (
                    <button
                      type="button"
                      onClick={handleApplyReplanSavings}
                      className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#E5B36A]/50 bg-[#C87D1E]/25 px-2.5 py-1 text-[11px] font-semibold text-[#FAF8F3] transition-colors hover:bg-[#C87D1E]/40 cursor-pointer"
                    >
                      Apply Re-Plan Budget Savings (~20%)
                    </button>
                  )}
                </div>
              )}

              {/* 5-Segment Cost Breakdown Share Bar */}
              <div className="mt-5 border-t border-white/15 pt-4">
                <p className="mb-2 text-xs font-medium text-[#FAF8F3]/80">Cost Breakdown Share</p>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/15">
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
                <div className="font-mono-num mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#FAF8F3]/85">
                  {CATEGORY_META.map((cat) => {
                    const pct =
                      totalCost > 0
                        ? Math.round(((Number(amounts[cat.key]) || 0) / totalCost) * 100)
                        : 20;
                    return (
                      <span key={cat.key} className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${cat.dotColor}`} />
                        {cat.shortLabel} ({pct}%)
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Clickable Reference Tier Ranges Table */}
          <div className="pothik-plate overflow-hidden rounded-2xl">
            <div className="border-b border-[#162A2C]/10 bg-[#F2EDE3] px-5 py-3.5">
              <h3 className="font-display text-base font-bold text-[#162A2C]">
                Reference Tier Ranges (<span className="font-mono-num">{pax} Pax, {safeDays} Days</span>)
              </h3>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
                Click any row to apply its midpoint to the slider.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#162A2C]/10 bg-[#F2EDE3]/60 text-[#162A2C]/70">
                    <th className="px-4 py-2.5 font-semibold">Category</th>
                    <th className="px-4 py-2.5 font-semibold">Budget</th>
                    <th className="px-4 py-2.5 font-semibold">Mid-Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162A2C]/10">
                  {CATEGORY_META.map((cat) => {
                    const br = tierModels.budget.ranges[cat.key];
                    const mr = tierModels.midrange.ranges[cat.key];
                    return (
                      <tr
                        key={cat.key}
                        onClick={() => applyRowMidpoint(cat.key)}
                        className="cursor-pointer transition-colors duration-200 hover:bg-[#F2EDE3]"
                      >
                        <td className="px-4 py-2.5 font-medium text-[#162A2C]">
                          {cat.shortLabel}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-[#162A2C]/80">
                          {formatMoney(br.lo)} – {formatMoney(br.hi)}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-[#162A2C]/80">
                          {formatMoney(mr.lo)} – {formatMoney(mr.hi)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-[#F2EDE3]/80 font-bold text-[#162A2C]">
                    <td className="px-4 py-3">
                      Total (<span className="font-mono-num">{pax}</span> Pax)
                    </td>
                    <td className="font-mono-num px-4 py-3 text-[#1F5E3B]">
                      {formatMoney(budgetTotalRange.lo)} – {formatMoney(budgetTotalRange.hi)}
                      <div className="text-[11px] font-normal text-[#162A2C]/70">
                        (~{formatMoney(budgetTotalRange.lo / pax)} – {formatMoney(budgetTotalRange.hi / pax)}/pax)
                      </div>
                    </td>
                    <td className="font-mono-num px-4 py-3 text-[#1F5E3B]">
                      {formatMoney(midTotalRange.lo)} – {formatMoney(midTotalRange.hi)}
                      <div className="text-[11px] font-normal text-[#162A2C]/70">
                        (~{formatMoney(midTotalRange.lo / pax)} – {formatMoney(midTotalRange.hi / pax)}/pax)
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <BotanicalDivider label="Group Roster & Shared Ledger" />

      {/* Group Roster + Expense Split & Settle Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Crew Roster (5 cols) */}
        <div className="pothik-plate rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#C87D1E]" />
            <h3 className="font-display text-lg font-bold text-[#162A2C]">
              Group Roster (<span className="font-mono-num">{pax}</span> {pax === 1 ? "Traveler" : "Travelers"})
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#162A2C]/65">
            Update travelers and starting towns to recalculate vehicle and room splits.
          </p>

          <div className="mt-4 divide-y divide-[#162A2C]/10 border-t border-[#162A2C]/10">
            {safeMembers.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#162A2C]">{m.name}</span>
                  <span className="ml-2 text-[#162A2C]/60">· {m.origin || "Siliguri"}</span>
                </div>
                <button
                  type="button"
                  disabled={safeMembers.length <= 1}
                  onClick={() => handleRemoveMember(m.name)}
                  aria-label={`Remove ${m.name}`}
                  className="rounded-md p-1 text-[#B83227] transition-colors duration-200 hover:bg-[#B83227]/10 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddMember}
            className="mt-3 grid grid-cols-1 gap-2 border-t border-[#162A2C]/10 pt-4 sm:grid-cols-12"
          >
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Name (e.g. Kabir)"
              className="rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none sm:col-span-5"
            />
            <input
              type="text"
              value={newMemberOrigin}
              onChange={(e) => setNewMemberOrigin(e.target.value)}
              placeholder="Starting town"
              className="rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none sm:col-span-4"
            />
            <button
              type="submit"
              className="pothik-btn-primary pothik-tactile-btn inline-flex items-center justify-center gap-1 rounded-xl bg-[#162A2C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0F1F21] sm:col-span-3 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#C87D1E]" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Expense Split & Settle Ledger (7 cols, overflow-visible for PothikSelect) */}
        <div className="pothik-paper-panel overflow-visible rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#C87D1E]" />
                <h3 className="font-display text-lg font-bold text-[#162A2C]">
                  Shared Expenses &amp; Settle Up
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#162A2C]/65">
                Split shared expenses across your group.
              </p>
            </div>
            <span className="font-mono-num text-xs font-medium text-[#162A2C]/65">
              Room: {roomCode}
            </span>
          </div>

          <form onSubmit={handleLogExpense} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-stretch">
            <PothikSelect
              ariaLabel="Paid by traveler"
              value={paidBy}
              onChange={(val) => setPaidBy(val)}
              options={safeMembers.map((m) => ({
                value: m.name,
                label: `Paid by ${m.name}`,
                sublabel: m.origin || "Siliguri",
              }))}
              className="sm:col-span-3"
              menuClassName="min-w-[185px]"
            />
            <PothikSelect
              ariaLabel="Expense category"
              value={expCategory}
              onChange={(val) => setExpCategory(val)}
              options={EXPENSE_CATEGORIES.map((c) => ({
                value: c,
                label: c,
              }))}
              className="sm:col-span-3"
              menuClassName="min-w-[175px]"
            />
            <input
              type="number"
              min={currency === "INR" || currency === "JPY" ? 1 : 0.1}
              step="any"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder={`Amount (${currency})`}
              className="font-mono-num h-[42px] rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none sm:col-span-2"
            />
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Note (e.g. Rohini tea)"
              className="h-[42px] rounded-xl border border-[#162A2C]/15 bg-[#FAF8F3] px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              className="pothik-btn-primary pothik-tactile-btn h-[42px] rounded-xl bg-[#C87D1E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#AE6B17] sm:col-span-2 cursor-pointer"
            >
              Log
            </button>
          </form>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/5 px-3 py-2 text-xs text-[#B83227]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {(settlement || expenses.length > 0) && (
            <div className="mt-4 divide-y divide-[#162A2C]/10 border-t border-[#162A2C]/10">
              {settlement && (
                <div className="py-3.5 text-xs">
                  <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1F5E3B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="h-4 w-4" />
                      Total Logged: {formatMoney(settlement.total_spent_inr)}
                    </span>
                    <span>Equal Share: {formatMoney(settlement.equal_share_inr)} / pax</span>
                  </div>
                  {settlement.settlements?.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {settlement.settlements.map((s, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-[#162A2C]">
                          <ArrowRightLeft className="h-3.5 w-3.5 text-[#C87D1E]" />
                          <strong>{s.from}</strong> pays <strong>{s.to}</strong>{" "}
                          <span className="font-mono-num font-bold text-[#1F5E3B]">
                            {formatMoney(s.amount_inr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[#162A2C]/70">Everyone is squared up.</p>
                  )}
                </div>
              )}

              {expenses.length > 0 && (
                <div className="max-h-52 divide-y divide-[#162A2C]/10 overflow-y-auto pt-1">
                  {expenses.map((ex) => {
                    const accent = getCategoryAccent(ex.category);
                    return (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-semibold text-[#162A2C]">{ex.paid_by}</span>
                          <span className={`inline-flex items-center gap-1.5 font-medium ${accent.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} aria-hidden="true" />
                            {ex.category}
                          </span>
                          {ex.note ? (
                            <span className="truncate text-[#162A2C]/60">— {ex.note}</span>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono-num font-bold text-[#162A2C]">
                            {formatMoney(ex.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(ex.id)}
                            aria-label="Delete expense"
                            className="rounded-md p-1 text-[#B83227] transition-colors duration-200 hover:bg-[#B83227]/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
