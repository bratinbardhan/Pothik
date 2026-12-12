import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import { AnimatedNumber } from "./MotionPrimitives";

const EXPENSE_CATEGORIES = ["Transport", "Stay", "Food", "Tickets", "Medical / Buffer", "Other"];

function getCategoryAccent(cat) {
  const key = String(cat || "").toLowerCase();
  if (key.includes("transport")) return { dot: "bg-[#C97A1B]", text: "text-[#8F5310]" };
  if (key.includes("stay")) return { dot: "bg-[#1B5E3F]", text: "text-[#1B5E3F]" };
  if (key.includes("food")) return { dot: "bg-[#3B5250]", text: "text-[#3B5250]" };
  if (key.includes("ticket")) return { dot: "bg-[#8F5310]", text: "text-[#8F5310]" };
  if (key.includes("medical") || key.includes("buffer")) {
    return { dot: "bg-[#B83227]", text: "text-[#B83227]" };
  }
  return { dot: "bg-[#3B5250]", text: "text-[#3B5250]" };
}

const CATEGORY_META = [
  {
    key: "transport",
    label: "1. Transport (Cabs & Sightseeing)",
    desc: "Pickup, drop, and local hill sightseeing cab or shared Sumo",
    min: 1000,
    max: 50000,
    step: 500,
    barColor: "bg-[#C97A1B]",
    dotColor: "bg-[#C97A1B]",
    shortLabel: "Transport",
  },
  {
    key: "accommodation",
    label: "2. Stays (Rooms & Homestays)",
    desc: "Shared hotel rooms, homestays, or forest lodges per night",
    min: 0,
    max: 60000,
    step: 500,
    barColor: "bg-[#1B5E3F]",
    dotColor: "bg-[#1B5E3F]",
    shortLabel: "Stay",
  },
  {
    key: "food",
    label: "3. Food & Tea Halts",
    desc: "Daily meals, hot momos, thukpa, and roadside tea breaks",
    min: 500,
    max: 50000,
    step: 500,
    barColor: "bg-[#568987]",
    dotColor: "bg-[#568987]",
    shortLabel: "Food",
  },
  {
    key: "activities",
    label: "4. Tickets & Entry Fees",
    desc: "Viewpoints, ropeway, tea gardens, and forest safari passes",
    min: 250,
    max: 25000,
    step: 250,
    barColor: "bg-[#A3844E]",
    dotColor: "bg-[#A3844E]",
    shortLabel: "Tickets",
  },
  {
    key: "buffer",
    label: "5. Cash Buffer & Extras",
    desc: "Tea packs, pharmacy basics, and cash for weak-signal zones",
    min: 500,
    max: 25000,
    step: 500,
    barColor: "bg-[#B83227]",
    dotColor: "bg-[#B83227]",
    shortLabel: "Buffer",
  },
];

const TIER_KEYS = ["backpacker", "comfort", "boutique"];

const TIER_META = {
  backpacker: {
    key: "backpacker",
    shortLabel: "Backpacker",
    fullLabel: "Backpacker & Shared Transit",
    fieldKey: "backpacker",
  },
  comfort: {
    key: "comfort",
    shortLabel: "Smart Comfort",
    fullLabel: "Smart Comfort",
    fieldKey: "comfort",
  },
  boutique: {
    key: "boutique",
    shortLabel: "Boutique",
    fullLabel: "Boutique & Heritage",
    fieldKey: "boutique",
  },
};

const TIER_BAND_RATES = {
  high: { backpacker: 1100, comfort: 2600, boutique: 5200 },
  mid: { backpacker: 950, comfort: 2100, boutique: 4200 },
  foothill: { backpacker: 850, comfort: 1850, boutique: 3800 },
};

const HIGH_BAND_DESTS = ["darjeeling", "gangtok", "pelling", "lachung", "lachen", "tsomgo", "shillong"];
const MID_BAND_DESTS = [
  "kalimpong",
  "kurseong",
  "mirik",
  "lava",
  "rishop",
  "rishyap",
  "pedong",
  "zuluk",
  "namchi",
  "ravangla",
];
const SIKKIM_PERMIT_DESTS = [
  "gangtok",
  "pelling",
  "lachung",
  "lachen",
  "zuluk",
  "tsomgo",
  "nathula",
  "namchi",
  "ravangla",
  "sikkim",
];

function getDestinationRateBand(destination = "") {
  const d = String(destination || "").trim().toLowerCase();
  const isSikkim = SIKKIM_PERMIT_DESTS.some((tok) => d.includes(tok));
  let band = "foothill";
  if (HIGH_BAND_DESTS.some((tok) => d.includes(tok))) band = "high";
  else if (MID_BAND_DESTS.some((tok) => d.includes(tok))) band = "mid";
  return { isSikkim, rates: TIER_BAND_RATES[band] };
}

function buildFallbackTierBreakdown(distanceKm, days, travelers, destination, tier) {
  const safeDays = Math.max(1, Math.min(14, Number(days) || 2));
  const safePax = Math.max(1, Math.min(24, Number(travelers) || 2));
  const safeKm = Math.max(5, Number(distanceKm) || 60);
  const nights = Math.max(0, safeDays - 1);
  const rooms = Math.max(1, Math.ceil(safePax / 2));
  const roundKm = Math.max(14, safeKm * 2);
  const localKm = nights * 30;
  const { isSikkim, rates } = getDestinationRateBand(destination);

  let transport = 0;
  let stay = 0;
  let food = 0;
  let activities = 0;
  let buffer = 0;
  let vehicleRec = "Shared Sumo / Reserved Hatchback";
  let stayStyle = "Mid-Range Homestay / Hill Hotel";

  if (tier === "backpacker") {
    const seatOneWay = Math.max(160, Math.min(950, Math.round(safeKm * 5.5)));
    const localShared = safePax * (safeDays === 1 ? 140 : safeDays * 180);
    transport = Math.round(seatOneWay * 2 * safePax + localShared);
    vehicleRec = safeKm < 25 ? "Shared Auto / Local Bus" : "Shared Sumo / Local Hill Cab";
    stay = rooms * nights * rates.backpacker;
    stayStyle = "Verified Local Homestay / Hostel";
    food = safePax * safeDays * 450;
    activities = safePax * safeDays * 150 + (isSikkim ? safePax * 350 : 0);
    buffer = Math.max(200, Math.round(safePax * 150));
  } else if (tier === "boutique") {
    if (safePax <= 4) {
      vehicleRec = "Private Innova Crysta / Hill SUV";
      transport = Math.max(3200, Math.round(roundKm * 28 + Math.max(1, nights) * 2600));
    } else {
      const vehicles = Math.ceil(safePax / 5);
      vehicleRec = `${vehicles} Private Innova Crysta SUVs`;
      transport = vehicles * Math.max(3200, Math.round(roundKm * 28 + Math.max(1, nights) * 2600));
    }
    stay = rooms * nights * rates.boutique;
    stayStyle = "Heritage Bungalow / Boutique Tea Estate";
    food = safePax * safeDays * 1250;
    activities = safePax * safeDays * 550 + (isSikkim ? safePax * 600 : 0);
    const sub = transport + stay + food + activities;
    buffer = Math.max(1000, Math.round(sub * 0.1));
  } else {
    if (safePax <= 2) {
      vehicleRec = "Shared Sumo / Reserved Hatchback";
      transport = Math.max(1100, Math.round(roundKm * 15 + localKm * 13));
    } else if (safePax <= 4) {
      vehicleRec = "Reserved Hill Sedan / WagonR";
      transport = Math.max(2200, Math.round(roundKm * 21 + nights * 1650));
    } else if (safePax <= 7) {
      vehicleRec = "Reserved Hill SUV (Innova / Bolero / Xylo)";
      transport = Math.max(3400, Math.round(roundKm * 27 + nights * 2400));
    } else {
      const vehicles = Math.ceil(safePax / 6);
      vehicleRec = `${vehicles} Hill SUVs / Tempo Traveller`;
      transport = vehicles * Math.max(3400, Math.round(roundKm * 27 + nights * 2400));
    }
    stay = rooms * nights * rates.comfort;
    stayStyle = "Mid-Range Homestay / Hill Hotel";
    food = safePax * safeDays * 750;
    activities = safePax * safeDays * 300 + (isSikkim ? safePax * 450 : 0);
    const sub = transport + stay + food + activities;
    buffer = Math.max(500, Math.round(sub * 0.08));
  }

  const total = transport + stay + food + activities + buffer;
  return {
    tier,
    tier_label: TIER_META[tier].fullLabel,
    transport_inr: transport,
    stay_inr: stay,
    food_inr: food,
    activities_inr: activities,
    buffer_inr: buffer,
    total_inr: total,
    per_person_inr: Math.ceil(total / safePax),
    vehicle_recommendation: vehicleRec,
    stay_style: stayStyle,
  };
}

function buildFallbackAllTiers(pax, days, distanceKm, destination) {
  return {
    backpacker: buildFallbackTierBreakdown(distanceKm, days, pax, destination, "backpacker"),
    comfort: buildFallbackTierBreakdown(distanceKm, days, pax, destination, "comfort"),
    boutique: buildFallbackTierBreakdown(distanceKm, days, pax, destination, "boutique"),
  };
}

function tierToSliderAmounts(tierData) {
  if (!tierData) {
    return { transport: 2000, accommodation: 2600, food: 1500, activities: 600, buffer: 500 };
  }
  return {
    transport: Number(tierData.transport_inr ?? tierData.transport_total_inr ?? 0) || 0,
    accommodation: Number(tierData.stay_inr ?? tierData.stay_total_inr ?? 0) || 0,
    food: Number(tierData.food_inr ?? tierData.food_total_inr ?? 0) || 0,
    activities: Number(tierData.activities_inr ?? tierData.activities_total_inr ?? 0) || 0,
    buffer: Number(tierData.buffer_inr ?? 0) || 0,
  };
}

function getTierCategoryValue(tierData, categoryKey) {
  if (!tierData) return 0;
  if (categoryKey === "transport") return Number(tierData.transport_inr ?? 0) || 0;
  if (categoryKey === "accommodation") return Number(tierData.stay_inr ?? 0) || 0;
  if (categoryKey === "food") return Number(tierData.food_inr ?? 0) || 0;
  if (categoryKey === "activities") return Number(tierData.activities_inr ?? 0) || 0;
  if (categoryKey === "buffer") return Number(tierData.buffer_inr ?? 0) || 0;
  return 0;
}

export default function BudgetSplitTab({
  selectedOption = null,
  budgetCapPerPersonInr = null,
  onBudgetCapChange,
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
  const { currency, formatMoney, convertFromDisplayToInr, reduceMotion } = usePreferences();
  const formatRoundMoney = useCallback(
    (n) => formatMoney(Math.round(n)),
    [formatMoney]
  );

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
  const cleanCapPpInr =
    Number.isFinite(Number(budgetCapPerPersonInr)) && Number(budgetCapPerPersonInr) > 0
      ? Math.round(Number(budgetCapPerPersonInr))
      : null;

  const fallbackAllTiers = useMemo(
    () => buildFallbackAllTiers(pax, safeDays, effectiveDistanceKm, destination),
    [pax, safeDays, roundedDistKm, destination]
  );

  const [manualTier, setManualTier] = useState(null);
  const [activeTierKey, setActiveTierKey] = useState(() => {
    const pre = selectedOption?.matched_tier;
    return pre && TIER_META[pre] ? pre : "comfort";
  });
  const [backendTiers, setBackendTiers] = useState(() => selectedOption?.all_tiers || null);
  const [amounts, setAmounts] = useState(() => {
    const preTier = selectedOption?.matched_tier;
    const preData =
      (preTier && selectedOption?.all_tiers?.[pre]) ||
      selectedOption?.pricing_breakdown ||
      fallbackAllTiers[preTier && TIER_META[preTier] ? preTier : "comfort"];
    return tierToSliderAmounts(preData);
  });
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
  const userDraggedSlidersRef = useRef(false);
  const lastEmittedCapRef = useRef(null);

  const externalContextKey = `${pax}|${safeDays}|${destination}|${cleanCapPpInr ?? ""}`;
  const prevExternalContextKeyRef = useRef(externalContextKey);

  useEffect(() => {
    if (!replanState) {
      appliedReplanKeyRef.current = "";
      return;
    }
    const key = `${replanState.updated_at_ist || ""}|${replanState.disruption || replanState.disruption_type || ""}|${replanState.budget_adjustment?.suggested_tier || ""}`;
    if (key === appliedReplanKeyRef.current) return;
    appliedReplanKeyRef.current = key;
    if (replanState.budget_adjustment?.suggested_tier === "budget") {
      userDraggedSlidersRef.current = false;
      setManualTier("backpacker");
    }
  }, [replanState]);

  useEffect(() => {
    if (!safeMembers.some((m) => m.name === paidBy)) {
      setPaidBy(safeMembers[0]?.name || "You");
    }
  }, [membersKey, paidBy]);

  useEffect(() => {
    let cancelled = false;
    let effectiveTier = manualTier;

    if (prevExternalContextKeyRef.current !== externalContextKey) {
      prevExternalContextKeyRef.current = externalContextKey;
      const syncedOwnCap =
        cleanCapPpInr !== null && lastEmittedCapRef.current === cleanCapPpInr;
      if (syncedOwnCap) {
        lastEmittedCapRef.current = null;
      } else {
        userDraggedSlidersRef.current = false;
        if (manualTier !== null) {
          setManualTier(null);
          effectiveTier = null;
        }
      }
    }

    const payload = {
      members: latestMembersRef.current,
      days: safeDays,
      distance_km: effectiveDistanceKm,
      destination,
      tier: effectiveTier || "auto",
      ...(cleanCapPpInr !== null ? { budget_per_person_inr: cleanCapPpInr } : {}),
    };

    recalculateGroupBudget(payload)
      .then((res) => {
        if (cancelled || !res) return;
        setVehicleInfo(res);
        if (res.all_tiers) {
          setBackendTiers(res.all_tiers);
        }
        const matched =
          res.matched_tier && TIER_META[res.matched_tier] ? res.matched_tier : "comfort";
        setActiveTierKey(matched);
        if (!userDraggedSlidersRef.current) {
          setAmounts(tierToSliderAmounts(res));
        }
        onBudgetResultChangeRef.current?.(res);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pax, safeDays, roundedDistKm, destination, cleanCapPpInr, manualTier]);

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

  const effectiveAllTiers = useMemo(() => {
    return {
      backpacker: backendTiers?.backpacker || fallbackAllTiers.backpacker,
      comfort: backendTiers?.comfort || fallbackAllTiers.comfort,
      boutique: backendTiers?.boutique || fallbackAllTiers.boutique,
    };
  }, [backendTiers, fallbackAllTiers]);

  const totalCost = CATEGORY_META.reduce((sum, cat) => sum + (Number(amounts[cat.key]) || 0), 0);
  const livePerPersonInr = Math.ceil(totalCost / Math.max(1, pax));
  const activeTierMeta = TIER_META[activeTierKey] || TIER_META.comfort;
  const activeTierData = effectiveAllTiers[activeTierMeta.key];
  const activeTierDescription = `${activeTierData.stay_style || "Regional stays"} · ${
    activeTierData.vehicle_recommendation || "Regional hill transit"
  } (${pax} pax, ${safeDays} ${safeDays === 1 ? "day" : "days"}).`;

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
      perPersonInr: livePerPersonInr,
      tierLabel: activeTierMeta.fullLabel,
      vehicleRecommendation:
        activeTierData?.vehicle_recommendation ||
        vehicleInfo?.vehicle_recommendation ||
        defaultVehicle,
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
    livePerPersonInr,
    activeTierMeta.fullLabel,
    activeTierData?.vehicle_recommendation,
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

  function handleSelectTier(nextTier) {
    if (!TIER_META[nextTier]) return;
    userDraggedSlidersRef.current = false;
    setActiveTierKey(nextTier);
    setAmounts(tierToSliderAmounts(effectiveAllTiers[nextTier]));
    setManualTier(nextTier);
  }

  function handleResetTier() {
    userDraggedSlidersRef.current = false;
    setAmounts(tierToSliderAmounts(activeTierData));
  }

  function handleApplyReplanSavings() {
    userDraggedSlidersRef.current = true;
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

  function handleSliderChange(key, value) {
    userDraggedSlidersRef.current = true;
    setAmounts((prev) => ({ ...prev, [key]: Number(value) || 0 }));
  }

  function applyRowBaseline(key) {
    const val = getTierCategoryValue(activeTierData, key);
    userDraggedSlidersRef.current = true;
    setAmounts((prev) => ({ ...prev, [key]: val }));
  }

  function handleSyncCapToLive() {
    const nextCap = Math.max(500, livePerPersonInr);
    lastEmittedCapRef.current = nextCap;
    onBudgetCapChange?.(nextCap);
  }

  function handleFitToCap() {
    userDraggedSlidersRef.current = false;
    if (manualTier !== null) {
      setManualTier(null);
      return;
    }
    const fitKey =
      ["boutique", "comfort", "backpacker"].find(
        (k) =>
          cleanCapPpInr !== null &&
          Number(effectiveAllTiers[k]?.per_person_inr || 0) <= cleanCapPpInr
      ) || "backpacker";
    setActiveTierKey(fitKey);
    setAmounts(tierToSliderAmounts(effectiveAllTiers[fitKey]));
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
    <div className="space-y-8 text-[#132625]">
      {/* Section Header & Tier Switcher */}
      <div className="flex flex-col gap-4 border-b border-[#132625]/10 pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="pothik-eyebrow">EXPEDITION LEDGER · LIVE SPLIT</p>
          <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#132625] sm:text-3xl">
            Trip Budget &amp; Split
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#3B5250]">
            <span className="font-mono-num font-semibold text-[#8F5310]">
              {pax} {pax === 1 ? "Traveler" : "Travelers"} · {safeDays} {safeDays === 1 ? "Day" : "Days"}
            </span>{" "}
            · {destination} — Drag sliders or click any tier row to adjust.
          </p>
        </div>

        <div className="grid w-full grid-cols-3 rounded-lg border border-[#132625]/15 bg-[#F1ECE1] p-0.5 sm:inline-flex sm:w-auto sm:self-start">
          {TIER_KEYS.map((tKey) => {
            const meta = TIER_META[tKey];
            const isSelected = activeTierKey === tKey;
            return (
              <button
                key={tKey}
                type="button"
                onClick={() => handleSelectTier(tKey)}
                className={`min-h-[40px] sm:min-h-0 rounded-md px-2.5 sm:px-3.5 py-2 sm:py-1.5 text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                  isSelected
                    ? "bg-[#132625] text-[#FBF9F4]"
                    : "text-[#3B5250] hover:text-[#132625]"
                }`}
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 12-Col Calculator Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: 5 Interactive Expense Sliders with Hairline Dividers */}
        <div className="pothik-plate rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#132625]/10 pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#132625]">
                Adjust Spend Breakdown (<span className="font-mono-num">{pax}</span> Pax)
              </h3>
              <p className="mt-0.5 text-xs text-[#3B5250]">{activeTierDescription}</p>
            </div>
            <button
              type="button"
              onClick={handleResetTier}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-[#132625]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1B5E3F] transition-colors duration-200 hover:border-[#132625]/30 hover:bg-[#F1ECE1] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Tier</span>
            </button>
          </div>

          <div className="divide-y divide-[#132625]/10">
            {CATEGORY_META.map((cat) => {
              const val = Number(amounts[cat.key]) || 0;
              const bpVal = getTierCategoryValue(effectiveAllTiers.backpacker, cat.key);
              const btVal = getTierCategoryValue(effectiveAllTiers.boutique, cat.key);
              const tierMin = Math.min(bpVal, btVal);
              const tierMax = Math.max(bpVal, btVal);
              const sliderMin = Math.min(cat.min, val, tierMin);
              const sliderMax = Math.max(cat.max, val + 5000, tierMax + 2500);
              return (
                <div key={cat.key} className="py-4 sm:py-4 first:pt-4 last:pb-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={`slider-${cat.key}`}
                      className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[#132625]"
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${cat.dotColor}`} />
                      <span className="truncate">{cat.label}</span>
                    </label>
                    <span className="font-mono-num shrink-0 text-base font-bold text-[#1B5E3F]">
                      {formatMoney(val)}
                    </span>
                  </div>
                  <p className="mb-3 text-xs text-[#3B5250]">{cat.desc}</p>
                  <input
                    id={`slider-${cat.key}`}
                    type="range"
                    min={sliderMin}
                    max={sliderMax}
                    step={cat.step}
                    value={val}
                    onChange={(e) => handleSliderChange(cat.key, e.target.value)}
                    className="pothik-budget-slider w-full cursor-pointer accent-[#1B5E3F]"
                  />
                  <div className="font-mono-num mt-1 flex justify-between text-[11px] text-[#3B5250]">
                    <span>{formatMoney(sliderMin)}</span>
                    <span>
                      Typical: {formatMoney(tierMin)} – {formatMoney(tierMax)}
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
          <div className="pothik-pine-ledger group rounded-2xl p-6 text-[#FBF9F4]">
            <TopoContourCorner tone="light" />
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#FBF9F4]/80">
                  Estimated Total (<span className="font-mono-num">{pax}</span> {pax === 1 ? "Person" : "People"})
                </span>
                <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#C97A1B]">
                  {activeTierMeta.fullLabel}
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono-num text-3xl font-bold tracking-tight text-[#C97A1B] sm:text-4xl">
                  <AnimatedNumber
                    value={totalCost}
                    format={formatRoundMoney}
                    durationMs={260}
                  />
                </span>
                <span className="font-mono-num text-xs text-[#FBF9F4]/75">
                  for {pax} pax · {safeDays}d
                </span>
              </div>

              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-4">
                <span className="text-sm text-[#FBF9F4]/85">
                  Per traveler (<span className="font-mono-num">/ {pax}</span>)
                </span>
                <span className="font-mono-num text-xl font-bold text-[#C97A1B]">
                  <AnimatedNumber
                    value={livePerPersonInr}
                    format={formatRoundMoney}
                    durationMs={260}
                  />
                </span>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {cleanCapPpInr !== null && (
                  livePerPersonInr <= cleanCapPpInr ? (
                    <motion.div
                      key="within-cap"
                      initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.15,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="mt-3 rounded-lg border border-[#1B5E3F] bg-[#1B5E3F]/55 px-3 py-2 text-xs text-[#FBF9F4]"
                    >
                      <span className="font-semibold">
                        Within {formatMoney(cleanCapPpInr)}/pax cap
                      </span>{" "}
                      <span className="font-mono-num text-[#F1ECE1]">
                        ({formatMoney(cleanCapPpInr - livePerPersonInr)} buffer/pax)
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="over-cap"
                      initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.15,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="mt-3 rounded-lg border border-[#B83227]/75 bg-[#B83227]/30 px-3 py-2.5 text-xs text-[#FBF9F4]"
                    >
                      <div className="font-semibold text-[#FBF9F4]">
                        <span className="font-mono-num">
                          {formatMoney(livePerPersonInr - cleanCapPpInr)}
                        </span>
                        /pax over your{" "}
                        <span className="font-mono-num">{formatMoney(cleanCapPpInr)}</span> cap
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {onBudgetCapChange && (
                          <button
                            type="button"
                            onClick={handleSyncCapToLive}
                            className="rounded-md border border-white/25 bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/22 cursor-pointer"
                          >
                            Sync cap
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleFitToCap}
                          className="rounded-md border border-[#C97A1B]/60 bg-[#C97A1B]/30 px-2.5 py-1 text-[11px] font-semibold text-[#FBF9F4] transition-colors hover:bg-[#C97A1B]/50 cursor-pointer"
                        >
                          Fit to cap
                        </button>
                      </div>
                    </motion.div>
                  )
                )}
              </AnimatePresence>

              <div className="font-mono-num mt-3 border-t border-white/15 pt-3 text-xs text-[#FBF9F4]/80">
                {rooms} {rooms === 1 ? "room" : "rooms"} · {nights}{" "}
                {nights === 1 ? "night" : "nights"} · {effectiveDistanceKm} km road route
              </div>

              {(activeTierData?.vehicle_recommendation || vehicleInfo?.vehicle_recommendation) && (
                <div className="mt-2.5 flex items-center gap-2 text-xs text-[#FBF9F4]/85">
                  <Car className="h-4 w-4 shrink-0 text-[#C97A1B]" />
                  <span>
                    Vehicle fit:{" "}
                    {activeTierData?.vehicle_recommendation || vehicleInfo.vehicle_recommendation}
                  </span>
                </div>
              )}

              <p className="mt-2 text-[11px] text-[#FBF9F4]/65">
                Regional market estimate · drag sliders to adjust
              </p>

              {replanState?.budget_adjustment?.note && (
                <div className="mt-3.5 rounded-lg border border-[#C97A1B]/45 bg-white/8 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#C97A1B]">
                      Mid-Trip Re-Plan Adjustment
                    </span>
                    {Number(replanState.budget_adjustment.delta_inr || 0) !== 0 && (
                      <span className="font-mono-num text-[11px] font-semibold text-[#FBF9F4]">
                        {Number(replanState.budget_adjustment.delta_inr) >= 0 ? "+" : "-"}
                        {formatMoney(Math.abs(Number(replanState.budget_adjustment.delta_inr)))}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#FBF9F4]/85">
                    {replanState.budget_adjustment.note}
                  </p>
                  {Number(replanState.budget_adjustment.delta_inr || 0) < 0 && (
                    <button
                      type="button"
                      onClick={handleApplyReplanSavings}
                      className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#C97A1B]/50 bg-[#C97A1B]/25 px-2.5 py-1 text-[11px] font-semibold text-[#FBF9F4] transition-colors hover:bg-[#C97A1B]/40 cursor-pointer"
                    >
                      Apply Re-Plan Budget Savings (~20%)
                    </button>
                  )}
                </div>
              )}

              {/* 5-Segment Cost Breakdown Share Bar */}
              <div className="mt-5 border-t border-white/15 pt-4">
                <p className="mb-2 text-xs font-medium text-[#FBF9F4]/80">Cost Breakdown Share</p>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/15">
                  {CATEGORY_META.map((cat) => {
                    const pct =
                      totalCost > 0
                        ? Math.max(2, ((Number(amounts[cat.key]) || 0) / totalCost) * 100)
                        : 20;
                    return (
                      <div
                        key={cat.key}
                        className={`${cat.barColor} transition-all duration-300 ease-out`}
                        style={{ width: `${pct.toFixed(1)}%` }}
                        title={`${cat.shortLabel}: ${pct.toFixed(0)}%`}
                      />
                    );
                  })}
                </div>
                <div className="font-mono-num mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#FBF9F4]/85">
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

          {/* Clickable Reference Tier Matrix (Stacked Mobile Cards + Desktop Table) */}
          <div className="pothik-plate overflow-hidden rounded-2xl">
            <div className="border-b border-[#132625]/10 bg-[#F1ECE1] px-4 py-3.5 sm:px-5">
              <h3 className="font-display text-base font-bold text-[#132625]">
                Reference Tier Matrix (<span className="font-mono-num">{pax} Pax, {safeDays} Days</span>)
              </h3>
              <p className="mt-0.5 text-xs text-[#3B5250] sm:hidden">
                Tap any tier card to switch your active split.
              </p>
              <p className="mt-0.5 hidden text-xs text-[#3B5250] sm:block">
                Click any tier header to switch, or click a row to reset that slider.
              </p>
            </div>

            {/* Mobile Stacked Tier Cards (< 640px) */}
            <div className="space-y-3 p-3.5 sm:hidden">
              {TIER_KEYS.map((tKey) => {
                const meta = TIER_META[tKey];
                const tObj = effectiveAllTiers[tKey];
                const isSelected = activeTierKey === tKey;
                const transportVal = getTierCategoryValue(tObj, "transport");
                const stayVal = getTierCategoryValue(tObj, "accommodation");
                const foodVal = getTierCategoryValue(tObj, "food");
                const extrasVal =
                  getTierCategoryValue(tObj, "activities") + getTierCategoryValue(tObj, "buffer");

                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => handleSelectTier(tKey)}
                    aria-pressed={isSelected}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#1B5E3F] bg-[#FBF9F4] ring-1 ring-[#1B5E3F]/30"
                        : "border-[#132625]/12 bg-white hover:border-[#C97A1B]/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[#132625]/10 pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-[#132625]">
                          {meta.shortLabel}
                        </span>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#1B5E3F]/12 px-2 py-0.5 text-[10px] font-semibold text-[#1B5E3F]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#1B5E3F]" aria-hidden="true" />
                            Active
                          </span>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="font-mono-num text-base font-bold text-[#132625]">
                          {formatMoney(tObj?.per_person_inr || 0)}
                        </span>
                        <span className="block text-[10px] font-medium text-[#3B5250]">/ pax</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 divide-x divide-y divide-[#132625]/10 border-b border-[#132625]/10 text-xs">
                      <div className="py-2 pr-2.5">
                        <span className="block text-[10px] font-medium text-[#3B5250]">Transport</span>
                        <span className="font-mono-num font-semibold text-[#132625]">
                          {formatMoney(transportVal)}
                        </span>
                      </div>
                      <div className="py-2 pl-2.5">
                        <span className="block text-[10px] font-medium text-[#3B5250]">Stay</span>
                        <span className="font-mono-num font-semibold text-[#132625]">
                          {formatMoney(stayVal)}
                        </span>
                      </div>
                      <div className="py-2 pr-2.5">
                        <span className="block text-[10px] font-medium text-[#3B5250]">Food</span>
                        <span className="font-mono-num font-semibold text-[#132625]">
                          {formatMoney(foodVal)}
                        </span>
                      </div>
                      <div className="py-2 pl-2.5">
                        <span className="block text-[10px] font-medium text-[#3B5250]">
                          Activities + Buffer
                        </span>
                        <span className="font-mono-num font-semibold text-[#132625]">
                          {formatMoney(extrasVal)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num font-semibold text-[#132625]">
                        Group total: {formatMoney(tObj?.total_inr || 0)}
                      </span>
                      <span
                        className={`inline-flex min-h-[30px] items-center rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          isSelected
                            ? "bg-[#1B5E3F] text-[#FBF9F4]"
                            : "border border-[#132625]/15 bg-[#F1ECE1] text-[#132625]"
                        }`}
                      >
                        {isSelected ? "Active tier" : "Select this tier"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Desktop Tabular Tier Matrix (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#132625]/10 bg-[#F1ECE1]/60 text-[#3B5250]">
                    <th className="px-3 py-2.5 font-semibold">Category</th>
                    {TIER_KEYS.map((tKey) => (
                      <th key={tKey} className="px-2.5 py-2.5 font-semibold">
                        <button
                          type="button"
                          onClick={() => handleSelectTier(tKey)}
                          className={`text-left transition-colors cursor-pointer ${
                            activeTierKey === tKey
                              ? "font-bold text-[#1B5E3F] underline decoration-[#C97A1B] underline-offset-4"
                              : "hover:text-[#132625]"
                          }`}
                        >
                          {TIER_META[tKey].shortLabel}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#132625]/10">
                  {CATEGORY_META.map((cat) => (
                    <tr
                      key={cat.key}
                      onClick={() => applyRowBaseline(cat.key)}
                      className="cursor-pointer transition-colors duration-200 hover:bg-[#F1ECE1]"
                    >
                      <td className="px-3 py-2.5 font-medium text-[#132625]">
                        {cat.shortLabel}
                      </td>
                      {TIER_KEYS.map((tKey) => (
                        <td
                          key={tKey}
                          className={`font-mono-num px-2.5 py-2.5 ${
                            activeTierKey === tKey
                              ? "bg-[#1B5E3F]/[0.05] font-semibold text-[#132625]"
                              : "text-[#132625]/80"
                          }`}
                        >
                          {formatMoney(getTierCategoryValue(effectiveAllTiers[tKey], cat.key))}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-[#F1ECE1]/80 font-bold text-[#132625]">
                    <td className="px-3 py-3">
                      Total (<span className="font-mono-num">{pax}</span> Pax)
                    </td>
                    {TIER_KEYS.map((tKey) => {
                      const tObj = effectiveAllTiers[tKey];
                      return (
                        <td
                          key={tKey}
                          onClick={() => handleSelectTier(tKey)}
                          className={`font-mono-num px-2.5 py-3 cursor-pointer ${
                            activeTierKey === tKey ? "text-[#1B5E3F]" : "text-[#132625]"
                          }`}
                        >
                          <div>{formatMoney(tObj?.total_inr || 0)}</div>
                          <div className="text-[10px] font-normal text-[#3B5250]">
                            {formatMoney(tObj?.per_person_inr || 0)}/pax
                          </div>
                        </td>
                      );
                    })}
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
          <p className="pothik-eyebrow">CREW ROSTER</p>
          <div className="mt-1 flex items-center gap-2">
            <Users className="h-4 w-4 text-[#C97A1B]" />
            <h3 className="font-display text-lg font-bold text-[#132625]">
              Group Roster (<span className="font-mono-num">{pax}</span> {pax === 1 ? "Traveler" : "Travelers"})
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#3B5250]">
            Update travelers and starting towns to recalculate vehicle and room splits.
          </p>

          <div className="mt-4 divide-y divide-[#132625]/10 border-t border-[#132625]/10">
            {safeMembers.map((m) => (
              <div
                key={m.name}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#132625]">{m.name}</span>
                  <span className="ml-2 text-[#3B5250]">· {m.origin || "Siliguri"}</span>
                </div>
                <button
                  type="button"
                  disabled={safeMembers.length <= 1}
                  onClick={() => handleRemoveMember(m.name)}
                  aria-label={`Remove ${m.name}`}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md p-1 text-[#B83227] transition-colors duration-200 hover:bg-[#B83227]/10 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddMember}
            className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#132625]/10 pt-4 sm:grid-cols-12"
          >
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              placeholder="Name (e.g. Kabir)"
              className="min-h-[44px] rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-xs text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none sm:col-span-5"
            />
            <input
              type="text"
              value={newMemberOrigin}
              onChange={(e) => setNewMemberOrigin(e.target.value)}
              placeholder="Starting town"
              className="min-h-[44px] rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-xs text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none sm:col-span-4"
            />
            <button
              type="submit"
              className="pothik-btn-primary pothik-tactile-btn inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#132625] px-3 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] sm:col-span-3 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#C97A1B]" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Expense Split & Settle Ledger (7 cols, overflow-visible for PothikSelect) */}
        <div className="pothik-paper-panel overflow-visible rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="pothik-eyebrow">EXPENSE LEDGER</p>
              <div className="mt-1 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[#C97A1B]" />
                <h3 className="font-display text-lg font-bold text-[#132625]">
                  Shared Expenses &amp; Settle Up
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#3B5250]">
                Split shared expenses across your group.
              </p>
            </div>
            <span className="font-mono-num text-xs font-medium text-[#3B5250]">
              Room: {roomCode}
            </span>
          </div>

          <form onSubmit={handleLogExpense} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:gap-2 sm:items-stretch">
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
              className="font-mono-num min-h-[44px] rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-xs text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none sm:col-span-2"
            />
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Note (e.g. Rohini tea)"
              className="min-h-[44px] rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-xs text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none sm:col-span-2"
            />
            <button
              type="submit"
              className="pothik-btn-primary pothik-tactile-btn min-h-[44px] w-full rounded-xl bg-[#C97A1B] px-3 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#A86515] sm:col-span-2 cursor-pointer"
            >
              <span className="sm:hidden">Add Expense</span>
              <span className="hidden sm:inline">Log</span>
            </button>
          </form>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/5 px-3 py-2 text-xs text-[#B83227]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {(settlement || expenses.length > 0) && (
            <div className="mt-4 divide-y divide-[#132625]/10 border-t border-[#132625]/10">
              {settlement && (
                <div className="py-3.5 text-xs">
                  <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1B5E3F]">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="h-4 w-4" />
                      Total Logged: {formatMoney(settlement.total_spent_inr)}
                    </span>
                    <span>Equal Share: {formatMoney(settlement.equal_share_inr)} / pax</span>
                  </div>
                  {settlement.settlements?.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {settlement.settlements.map((s, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 text-[#132625]">
                          <ArrowRightLeft className="h-3.5 w-3.5 text-[#C97A1B]" />
                          <strong>{s.from}</strong> pays <strong>{s.to}</strong>{" "}
                          <span className="font-mono-num font-bold text-[#1B5E3F]">
                            {formatMoney(s.amount_inr)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[#3B5250]">Everyone is squared up.</p>
                  )}
                </div>
              )}

              {expenses.length > 0 && (
                <div className="max-h-52 divide-y divide-[#132625]/10 overflow-y-auto pt-1">
                  {expenses.map((ex) => {
                    const accent = getCategoryAccent(ex.category);
                    return (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="font-semibold text-[#132625]">{ex.paid_by}</span>
                          <span className={`inline-flex items-center gap-1.5 font-medium ${accent.text}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} aria-hidden="true" />
                            {ex.category}
                          </span>
                          {ex.note ? (
                            <span className="truncate text-[#3B5250]">— {ex.note}</span>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono-num font-bold text-[#132625]">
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
