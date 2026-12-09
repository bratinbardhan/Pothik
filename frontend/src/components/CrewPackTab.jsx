import React, { useEffect, useState } from "react";
import {
  Users,
  KeyRound,
  Copy,
  Check,
  CheckSquare,
  Square,
  ShieldAlert,
  Backpack,
  Printer,
  Download,
  Plus,
  RefreshCw,
  AlertTriangle,
  FileText,
  CloudSun,
  Sun,
  Wind,
  Droplets,
  Banknote,
  FileDown,
  MapPin,
  Navigation,
  Clock,
} from "lucide-react";
import {
  generateSmartChecklist,
  createTripRoom,
  getTripRoom,
  joinTripRoom,
  updateRoomChecklist,
  getSettlement,
  getWeatherPack,
  downloadPdfTripPass,
  recalculateBudget,
  planCorridorRoutes,
  getItineraryDetails,
} from "../api";
import WellnessCareSection from "./WellnessCareSection";
import { usePreferences } from "../context/PreferencesContext";

const SEASONS = ["Winter / Cool", "Spring / Clear", "Monsoon / Rain", "Autumn / Peak"];
const AGE_GROUPS = ["Youth", "Family", "Seniors", "Mixed"];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function CrewPackTab({
  selectedOption = null,
  routePlan = null,
  activeRouteId = "",
  days = 3,
  members = [],
  roomCode = "LOCAL-DRAFT",
  itineraryDetails = null,
  budgetResult = null,
  roomSyncTick = 0,
  connectedPeers = 1,
  meetupResult = null,
  onOpenMeetup,
  onChecklistSynced,
  onRoomSynced,
}) {
  const { formatMoney } = usePreferences();
  const destination = selectedOption?.destination_name || routePlan?.destination || "Darjeeling";
  const defaultOrigin = routePlan?.origin || members[0]?.origin || "Siliguri";

  const [season, setSeason] = useState(SEASONS[0]);
  const [ageGroup, setAgeGroup] = useState(AGE_GROUPS[0]);
  const [roomInfo, setRoomInfo] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [permits, setPermits] = useState([]);
  const [customItem, setCustomItem] = useState("");
  const [weatherData, setWeatherData] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinOrigin, setJoinOrigin] = useState(defaultOrigin);

  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const isPersistedRoom = Boolean(roomInfo?.room_code && roomInfo.room_code !== "LOCAL-DRAFT");

  useEffect(() => {
    let active = true;
    async function initChecklistOrRoom() {
      setLoading(true);
      setError("");
      try {
        const cleanRoom = (roomCode || "").trim().toUpperCase();
        if (cleanRoom && cleanRoom !== "LOCAL-DRAFT") {
          try {
            const existing = await getTripRoom(cleanRoom);
            if (active && existing) {
              setRoomInfo(existing);
              setChecklist(existing.checklist || []);
              setPermits(existing.permits || []);
              if (SEASONS.includes(existing.season)) setSeason(existing.season);
              if (AGE_GROUPS.includes(existing.age_group)) setAgeGroup(existing.age_group);
              setLoading(false);
              return;
            }
          } catch {
            if (active) setRoomInfo(null);
          }
        } else if (active) {
          setRoomInfo(null);
        }
        const generated = await generateSmartChecklist({
          destination,
          days: Math.max(1, Number(days) || 1),
          age_group: ageGroup,
          season,
        });
        if (active) {
          setChecklist(generated?.items || []);
          setPermits(generated?.permits || []);
        }
      } catch (err) {
        if (active) setError(err.message || "Could not load packing and permit checklist.");
      } finally {
        if (active) setLoading(false);
      }
    }
    initChecklistOrRoom();
    return () => {
      active = false;
    };
  }, [destination, days, roomCode, roomSyncTick]);

  async function regenerateForProfile(nextSeason, nextAgeGroup) {
    setSeason(nextSeason);
    setAgeGroup(nextAgeGroup);
    try {
      const generated = await generateSmartChecklist({
        destination,
        days: Math.max(1, Number(days) || 1),
        age_group: nextAgeGroup,
        season: nextSeason,
      });
      const checkedMap = new Map(checklist.map((it) => [it.id, Boolean(it.checked)]));
      const customItems = checklist.filter((it) => String(it.id || "").startsWith("custom-"));
      const merged = [
        ...(generated?.items || []).map((it) => ({
          ...it,
          checked: checkedMap.get(it.id) || false,
        })),
        ...customItems,
      ];
      setPermits(generated?.permits || []);
      await persistChecklist(merged);
    } catch (err) {
      setError(err.message || "Could not refresh smart checklist.");
    }
  }

  useEffect(() => {
    let active = true;
    async function loadWeatherPack() {
      setWeatherLoading(true);
      try {
        const res = await getWeatherPack(destination, Math.max(1, Number(days) || 1), ageGroup);
        if (active) setWeatherData(res);
      } catch {
        if (active) setWeatherData(null);
      } finally {
        if (active) setWeatherLoading(false);
      }
    }
    loadWeatherPack();
    return () => {
      active = false;
    };
  }, [destination, days, ageGroup]);

  async function handleCreateRoom() {
    setLoading(true);
    setError("");
    setStatusMessage("");
    try {
      const created = await createTripRoom({
        destination,
        origin: defaultOrigin,
        days: Math.max(1, Number(days) || 1),
        age_group: ageGroup,
        season,
        members: members.length > 0 ? members : [{ name: "You", origin: defaultOrigin }],
      });
      setRoomInfo(created);
      setChecklist(created.checklist || []);
      setPermits(created.permits || []);
      setStatusMessage(`Shared room ${created.room_code} created and synced with Budget & Split.`);
      onRoomSynced?.(created);
    } catch (err) {
      setError(err.message || "Failed to create shared trip room.");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinRoom(e) {
    e.preventDefault();
    const cleanCode = joinCode.trim().toUpperCase();
    const cleanName = joinName.trim();
    if (!cleanCode) {
      setError("Enter a room code to join or load.");
      return;
    }
    setLoading(true);
    setError("");
    setStatusMessage("");
    try {
      const room = cleanName
        ? await joinTripRoom(cleanCode, { member_name: cleanName, origin: joinOrigin.trim() || "Siliguri" })
        : await getTripRoom(cleanCode);
      setRoomInfo(room);
      setChecklist(room.checklist || []);
      setPermits(room.permits || []);
      setJoinCode("");
      setJoinName("");
      setStatusMessage(
        cleanName
          ? `${cleanName} joined room ${room.room_code}. Roster synced across tabs.`
          : `Loaded room ${room.room_code}.`
      );
      onRoomSynced?.(room);
    } catch (err) {
      setError(err.message || "Could not join trip room. Check the room code.");
    } finally {
      setLoading(false);
    }
  }

  async function persistChecklist(nextList) {
    setChecklist(nextList);
    if (!isPersistedRoom) return;
    try {
      await updateRoomChecklist(roomInfo.room_code, nextList);
      onChecklistSynced?.();
    } catch (err) {
      setError(err.message || "Checklist updated locally, but server sync failed.");
    }
  }

  function handleToggleItem(id) {
    const next = checklist.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );
    persistChecklist(next);
  }

  function handleAddCustomItem(e) {
    e.preventDefault();
    const label = customItem.trim();
    if (!label) return;
    const next = [
      ...checklist,
      {
        id: `custom-${Date.now()}`,
        category: "Custom Crew Gear",
        label,
        priority: "Custom",
        checked: false,
      },
    ];
    setCustomItem("");
    persistChecklist(next);
  }

  function handleCopyCode() {
    const codeToCopy = roomInfo?.room_code || roomCode;
    if (!codeToCopy) return;
    navigator.clipboard?.writeText(codeToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  async function handleCopyTripSummary() {
    const { activeCode, activeRoute, settlement } = await buildBriefData();
    const packedDone = checklist.filter((c) => c.checked).length;
    const lines = [
      `Pothik Trip Summary: ${destination} (${days} ${Number(days) === 1 ? "day" : "days"})`,
      `Origin: ${defaultOrigin} | Room: ${activeCode} | Season: ${season}`,
      `Crew (${members.length}): ${members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", ")}`,
      activeRoute
        ? `Active Corridor: ${activeRoute.name} (${activeRoute.distance_km} km, ~${activeRoute.duration_min} min)`
        : "Active Corridor: Open Routes & Map to select a corridor.",
      weatherData
        ? `Weather: ${weatherData.condition} (${weatherData.min_temp_c} C to ${weatherData.max_temp_c} C, ${weatherData.rain_probability_pct}% rain) | Cash Buffer: ${formatMoney(weatherData.recommended_cash_buffer_inr)}/pax`
        : "",
      `Before You Leave Checklist: ${packedDone}/${checklist.length} ready`,
      settlement
        ? `Expenses Logged: ${formatMoney(settlement.total_spent_inr)} (Equal Share: ${formatMoney(settlement.equal_share_inr)}/pax)`
        : "Expenses Logged: None recorded yet.",
    ].filter(Boolean);

    const summaryText = lines.join("\n");
    let didCopy = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(summaryText);
        didCopy = true;
      } catch {
        didCopy = false;
      }
    }
    if (!didCopy && typeof document !== "undefined") {
      try {
        const ta = document.createElement("textarea");
        ta.value = summaryText;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        didCopy = document.execCommand("copy");
        ta.remove();
      } catch {
        didCopy = false;
      }
    }
    if (didCopy) {
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 2400);
    } else {
      setError("Clipboard access was blocked by the browser. Use Download Offline (.txt) instead.");
    }
  }

  async function buildBriefData() {
    const activeCode = roomInfo?.room_code || roomCode || "LOCAL-DRAFT";
    const activeRoute =
      (routePlan?.routes || []).find((r) => r.id === activeRouteId) ||
      (routePlan?.routes || [])[0] ||
      null;
    let settlement = null;
    try {
      settlement = await getSettlement(activeCode, members);
    } catch {
      settlement = null;
    }
    return { activeCode, activeRoute, settlement };
  }

  async function handleDownloadOfflineText() {
    const { activeCode, activeRoute, settlement } = await buildBriefData();
    const lines = [
      "POTHIK — OFFLINE TRIP BRIEF (NORTH BENGAL, DOOARS & SIKKIM)",
      "==========================================================",
      `Room Code: ${activeCode}`,
      `Destination: ${destination}`,
      `Origin: ${defaultOrigin} | Duration: ${days} days | Season: ${season}`,
      `Crew (${members.length}): ${members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", ")}`,
      "",
      "ACTIVE CORRIDOR ROUTE",
      activeRoute
        ? `- ${activeRoute.name} (${activeRoute.distance_km} km, ~${activeRoute.duration_min} min, Risk: ${activeRoute.landslide_risk})`
        : "- Not configured yet (open 02 Routes & Map to lock a corridor).",
      activeRoute?.vehicle_note ? `- Vehicle Note: ${activeRoute.vehicle_note}` : "",
      "",
      "PERMITS & CHECKPOST REMINDERS",
      ...(permits.length
        ? permits.map((p) => `- ${p.title}: ${p.requirement} (${p.where})`)
        : ["- Standard Government Photo ID required."]),
      "",
      "PACKING CHECKLIST",
      ...checklist.map((it) => `[${it.checked ? "X" : " "}] (${it.category}) ${it.label}`),
      "",
      "EXPENSE SETTLEMENT SUMMARY",
      settlement
        ? `- Total Logged: ${formatMoney(settlement.total_spent_inr)} | Equal Share: ${formatMoney(settlement.equal_share_inr)}`
        : "- No synced settlement data available.",
      ...(settlement?.settlements?.length
        ? settlement.settlements.map((s) => `  * ${s.from} pays ${s.to}: ${formatMoney(s.amount_inr)}`)
        : []),
    ].filter((line) => line !== "");

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pothik-brief-${destination.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadPdf() {
    setExportingPdf(true);
    setError("");
    try {
      const safeDays = Math.max(1, Number(days) || 1);
      const safeMembers = members.length > 0 ? members : [{ name: "You", origin: defaultOrigin }];

      let resolvedRoutes = routePlan?.routes || [];
      let resolvedDayPlans = itineraryDetails?.day_plans || [];
      let resolvedStays = itineraryDetails?.stays_and_dining || [];
      let resolvedBudget = budgetResult;

      const fetchPromises = [];
      if (resolvedRoutes.length === 0) {
        fetchPromises.push(
          planCorridorRoutes({ origin: defaultOrigin, destination })
            .then((res) => {
              resolvedRoutes = res?.routes || [];
            })
            .catch(() => {})
        );
      }
      if (resolvedDayPlans.length === 0 || resolvedStays.length === 0) {
        fetchPromises.push(
          getItineraryDetails({
            origin: defaultOrigin,
            destination,
            days: safeDays,
            budget_inr: Number(selectedOption?.estimated_total_inr || 12000),
            food_pref: "All",
            stay_and_dine_only: false,
          })
            .then((res) => {
              if (resolvedDayPlans.length === 0) resolvedDayPlans = res?.day_plans || [];
              if (resolvedStays.length === 0) resolvedStays = res?.stays_and_dining || [];
            })
            .catch(() => {})
        );
      }
      if (!resolvedBudget) {
        fetchPromises.push(
          recalculateBudget({
            members: safeMembers,
            days: safeDays,
            base_daily_stay_inr: Number(selectedOption?.base_daily_stay_inr || 1800),
            base_daily_food_per_person_inr: Number(selectedOption?.base_daily_food_per_person_inr || 600),
            base_daily_transport_inr: Number(selectedOption?.base_daily_transport_inr || 2400),
            base_activities_per_person_inr: Number(selectedOption?.base_activities_per_person_inr || 350),
          })
            .then((res) => {
              resolvedBudget = res;
            })
            .catch(() => {})
        );
      }
      if (fetchPromises.length > 0) {
        await Promise.all(fetchPromises);
      }

      await downloadPdfTripPass({
        destination,
        origin: defaultOrigin,
        days: safeDays,
        room_code: roomInfo?.room_code || roomCode || "LOCAL-DRAFT",
        members: safeMembers,
        routes: resolvedRoutes,
        day_plans: resolvedDayPlans,
        stays_and_dining: resolvedStays,
        permits,
        checklist,
        weather: weatherData || {},
        budget: resolvedBudget || {},
      });
    } catch (err) {
      setError(err.message || "Could not export PDF trip pass. Use Print / Save PDF instead.");
    } finally {
      setExportingPdf(false);
    }
  }

  async function handlePrintBrief() {
    const { activeCode, activeRoute, settlement } = await buildBriefData();
    const printWin = window.open("", "_blank", "width=900,height=700");
    if (!printWin) {
      setError("Popup blocked by browser. Use Download Offline Brief (.txt) instead.");
      return;
    }

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Pothik Trip Brief - ${escapeHtml(destination)}</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #2A4356; background: #FDFBF7; margin: 28px; line-height: 1.5; }
    h1 { margin: 0 0 4px; font-size: 22px; color: #2A4356; }
    h2 { margin: 20px 0 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #d9d4c7; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #4f6475; }
    .box { background: #ffffff; border: 1px solid #e0dbd0; border-radius: 8px; padding: 12px 14px; margin-top: 8px; font-size: 13px; }
    .warn { border-left: 4px solid #C0392B; background: #fdf3f2; }
    ul { margin: 6px 0; padding-left: 18px; }
    li { margin: 4px 0; }
    @media print { body { background: #ffffff; margin: 14px; } }
  </style>
</head>
<body>
  <h1>Pothik Trip Brief: ${escapeHtml(destination)}</h1>
  <div class="meta">Room: ${escapeHtml(activeCode)} | Origin: ${escapeHtml(defaultOrigin)} | Duration: ${escapeHtml(days)} Days | Season: ${escapeHtml(season)}</div>

  <h2>Crew Roster (${members.length})</h2>
  <div class="box">${escapeHtml(members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", "))}</div>

  <h2>Active Hill Corridor</h2>
  <div class="box">
    ${
      activeRoute
        ? `<strong>${escapeHtml(activeRoute.name)}</strong> (${escapeHtml(activeRoute.distance_km)} km, ~${escapeHtml(activeRoute.duration_min)} min, Landslide Risk: ${escapeHtml(activeRoute.landslide_risk)})<br/>${escapeHtml(activeRoute.vehicle_note)}`
        : "Open 02 Routes &amp; Map to lock a primary corridor before departure."
    }
  </div>

  <h2>Permits &amp; Checkpost Reminders</h2>
  ${permits
    .map(
      (p) =>
        `<div class="box warn"><strong>${escapeHtml(p.title)}</strong><br/>${escapeHtml(p.requirement)}<br/><em>${escapeHtml(p.where)}</em></div>`
    )
    .join("")}

  <h2>Smart Packing Checklist</h2>
  <div class="box">
    <ul>
      ${checklist
        .map(
          (it) =>
            `<li>[${it.checked ? "Done" : "Todo"}] <strong>${escapeHtml(it.category)}:</strong> ${escapeHtml(it.label)}</li>`
        )
        .join("")}
    </ul>
  </div>

  <h2>Expense Settlement Summary</h2>
  <div class="box">
    ${
      settlement
        ? `Total Logged: ${escapeHtml(formatMoney(settlement.total_spent_inr))} | Equal Share: ${escapeHtml(formatMoney(settlement.equal_share_inr))}`
        : "No expenses recorded yet."
    }
    ${
      settlement?.settlements?.length
        ? `<ul>${settlement.settlements
            .map(
              (s) =>
                `<li>${escapeHtml(s.from)} pays ${escapeHtml(s.to)}: ${escapeHtml(formatMoney(s.amount_inr))}</li>`
            )
            .join("")}</ul>`
        : ""
    }
  </div>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  }

  const completedCount = checklist.filter((c) => c.checked).length;
  const progressPct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  return (
    <div className="space-y-6 text-[#2A4356]">
      {/* Shared Trip Room Card */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#D48822]" />
              <h2 className="font-display text-xl font-bold tracking-tight text-[#2A4356]">
                Shared Trip Room &amp; Crew Sync
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Start a room code for <span className="font-semibold text-[#2A4356]">{destination}</span> so friends can sync packing and expenses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2E6F40]/12 px-2.5 py-0.5 text-xs font-bold text-[#2E6F40]">
              <span className="h-2 w-2 rounded-full bg-[#2E6F40]" />
              Room ({connectedPeers} live)
            </span>
            <span className="rounded-full bg-[#2A4356]/10 px-3 py-1 text-xs font-bold text-[#2A4356]">
              {roomInfo?.room_code || roomCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="pothik-btn-soft inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold text-[#2A4356] cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3 text-[#2E6F40]" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={handleCreateRoom}
            className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#2A4356] px-3.5 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342] disabled:opacity-60 cursor-pointer"
          >
            {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5 text-[#D48822]" />}
            {isPersistedRoom ? "Create New Room Code" : "Create Shared Room"}
          </button>

          <span className="text-xs text-[#2A4356]/70">
            Active Crew: {members.map((m) => m.name).join(", ")}
          </span>
        </div>

        <form onSubmit={handleJoinRoom} className="mt-3 grid grid-cols-1 gap-2 border-t border-[#2A4356]/10 pt-3 sm:grid-cols-4">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Room code (e.g. DAR-4821)"
            className="rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs uppercase transition focus:border-[#D48822] focus:outline-none"
          />
          <input
            type="text"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your name (optional to view)"
            className="rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs transition focus:border-[#D48822] focus:outline-none"
          />
          <input
            type="text"
            value={joinOrigin}
            onChange={(e) => setJoinOrigin(e.target.value)}
            placeholder="Origin city"
            className="rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs transition focus:border-[#D48822] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="pothik-btn-primary rounded-xl bg-[#D48822] px-3 py-1.5 text-xs font-semibold text-[#FDFBF7] hover:bg-[#b97319] disabled:opacity-60 cursor-pointer"
          >
            Join / Load Room
          </button>
        </form>

        {statusMessage && (
          <div className="mt-3 rounded-lg border border-[#2E6F40]/25 bg-[#2E6F40]/10 px-3 py-2 text-xs font-medium text-[#2E6F40]">
            {statusMessage}
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/10 px-3 py-2 text-xs text-[#C0392B]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Fair Meet-Up & Group Rally Hub */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 shrink-0 text-[#D48822]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                Fair Meet-Up &amp; Rally Point
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Starting from different towns? Find the fairest pickup hub by drive time.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenMeetup}
            className="pothik-btn-primary inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#D48822] px-4 py-2.5 text-xs font-bold text-[#FDFBF7] hover:bg-[#b97319]"
          >
            <Navigation className="h-3.5 w-3.5" />
            {meetupResult?.recommended ? "Recalculate Fair Meet-Up" : "Open Fair Meet-Up Solver"}
          </button>
        </div>

        {meetupResult?.recommended && (
          <div className="mt-4 rounded-xl border border-[#2E6F40]/20 bg-[#2E6F40]/8 p-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-[#2E6F40]">
                  Recommended Rally Hub
                </div>
                <div className="font-display mt-0.5 text-base font-bold text-[#2A4356]">
                  {meetupResult.recommended.name}
                </div>
                {meetupResult.recommended.area && (
                  <div className="text-[11px] text-[#2A4356]/75">
                    {meetupResult.recommended.area}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-right">
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#2A4356] shadow-sm">
                  Avg {meetupResult.recommended.avg_eta_min} min
                </span>
                <span className="rounded-full bg-[#2E6F40] px-2.5 py-1 text-[11px] font-bold text-[#FDFBF7]">
                  Spread: {meetupResult.recommended.eta_spread_min} min
                </span>
              </div>
            </div>

            {Array.isArray(meetupResult.recommended.per_friend) &&
              meetupResult.recommended.per_friend.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {meetupResult.recommended.per_friend.map((pf, idx) => (
                    <span
                      key={`${pf.name || "friend"}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#2A4356]/15 bg-white px-2.5 py-1 text-[11px] text-[#2A4356] transition-all duration-200 hover:border-[#D48822]/45"
                    >
                      <Clock className="h-3 w-3 shrink-0 text-[#D48822]" />
                      <span className="font-semibold">{pf.name}</span>
                      {pf.location ? ` (${pf.location})` : ""}: {pf.eta_min} min
                      {pf.approx_km != null ? ` (${pf.approx_km} km)` : ""}
                    </span>
                  ))}
                </div>
              )}
          </div>
        )}
      </div>

      {/* Live Weather, Elevation & Kanchenjunga Golden Window */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div>
          <div className="flex items-center gap-2">
            <CloudSun className="h-5 w-5 text-[#D48822]" />
            <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
              Live Weather, Elevation &amp; Golden Window
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#2A4356]/70">
            Local temps, rain chances, cash to carry, and morning view clarity.
          </p>
        </div>

        {weatherLoading && !weatherData ? (
          <p className="mt-2 text-xs text-[#2A4356]/70">Checking mountain weather...</p>
        ) : weatherData ? (
          <div className="mt-3 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white">
                <div className="text-[11px] text-[#2A4356]/65">Condition</div>
                <div className="font-display text-sm font-bold text-[#2A4356]">{weatherData.condition}</div>
                <div className="text-[11px] text-[#2A4356]/80">
                  {weatherData.min_temp_c}°C - {weatherData.max_temp_c}°C
                </div>
              </div>

              <div className="rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white">
                <div className="flex items-center gap-1 text-[11px] text-[#2A4356]/65">
                  <Droplets className="h-3 w-3 text-[#2A4356]" />
                  Rain &amp; Wind
                </div>
                <div className="font-display text-sm font-bold text-[#2A4356]">
                  {weatherData.rain_probability_pct}% rain
                </div>
                <div className="flex items-center gap-1 text-[11px] text-[#2A4356]/80">
                  <Wind className="h-3 w-3" />
                  {weatherData.wind_kmh} km/h
                </div>
              </div>

              <div className="rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white">
                <div className="text-[11px] text-[#2A4356]/65">Elevation</div>
                <div className="font-display text-sm font-bold text-[#2A4356]">{weatherData.elevation_m} m</div>
                <div className="text-[11px] text-[#2E6F40] font-medium">{weatherData.destination}</div>
              </div>

              <div className="rounded-xl border border-[#2A4356]/10 bg-[#FAF6EE] p-3 transition-all duration-200 hover:border-[#D48822]/40 hover:bg-white">
                <div className="flex items-center gap-1 text-[11px] text-[#2A4356]/65">
                  <Banknote className="h-3 w-3 text-[#2E6F40]" />
                  Cash Buffer
                </div>
                <div className="font-display text-sm font-bold text-[#2E6F40]">
                  {formatMoney(weatherData.recommended_cash_buffer_inr)}
                </div>
                <div className="text-[11px] text-[#2A4356]/75">per traveler</div>
              </div>
            </div>

            {weatherData.golden_window && (
              <div className="rounded-lg border border-[#D48822]/40 bg-[#D48822]/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#2A4356]">
                    <Sun className="h-4 w-4 text-[#D48822]" />
                    {weatherData.golden_window.has_kanchenjunga_view
                      ? "Kanchenjunga Golden Window"
                      : "Morning Scenic Window"}
                    : {weatherData.golden_window.best_hours}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      String(weatherData.golden_window.visibility_outlook || "")
                        .toLowerCase()
                        .includes("high")
                        ? "border-emerald-200 bg-emerald-50 text-[#2E6F40]"
                        : String(weatherData.golden_window.visibility_outlook || "")
                            .toLowerCase()
                            .includes("cloud")
                        ? "border-rose-200 bg-rose-50 text-[#C0392B]"
                        : "border-amber-200 bg-amber-50 text-[#9A5B0E]"
                    }`}
                  >
                    {weatherData.golden_window.visibility_outlook}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#2A4356]/85">{weatherData.golden_window.tip}</p>
              </div>
            )}

            {Array.isArray(weatherData.packing_tips) && weatherData.packing_tips.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-[#2A4356]/85">
                {weatherData.packing_tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#2A4356]/70">
            Weather summary unavailable right now; checklist remains ready offline.
          </p>
        )}
      </div>

      {/* Permits & Checkpost Advisories */}
      <div className="rounded-2xl border border-[#C0392B]/20 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="mb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-[#C0392B]" />
            <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
              Regional Permits &amp; Checkpost Advisories
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#2A4356]/70">
            Checkpost papers, valid ID rules, and state cab handoffs.
          </p>
        </div>
        <div className="space-y-2">
          {permits.map((p, idx) => (
            <div key={idx} className="rounded-xl border border-[#C0392B]/20 bg-[#C0392B]/5 p-3.5 text-xs transition-all duration-200 hover:border-[#C0392B]/40">
              <div className="font-bold text-[#C0392B]">{p.title}</div>
              <p className="mt-1 text-[#2A4356]">{p.requirement}</p>
              <p className="mt-0.5 text-[11px] text-[#2A4356]/75">Where: {p.where}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Smart Hill Packing Checklist */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Backpack className="h-5 w-5 text-[#D48822]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                Before You Leave: Packing Checklist ({completedCount}/{checklist.length})
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Layers and gear matched to season, elevation, and your group.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={season}
              onChange={(e) => regenerateForProfile(e.target.value, ageGroup)}
              className="rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-medium transition focus:border-[#D48822] focus:outline-none"
            >
              {SEASONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={ageGroup}
              onChange={(e) => regenerateForProfile(season, e.target.value)}
              className="rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-2.5 py-1.5 text-xs font-medium transition focus:border-[#D48822] focus:outline-none"
            >
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Readiness Progress Bar */}
        <div className="mt-3.5">
          <div className="mb-1.5 flex justify-between text-xs text-[#2A4356]/75">
            <span className="font-medium">Crew Readiness</span>
            <span className="font-display font-bold text-[#2E6F40]">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#2A4356]/10">
            <div
              className="h-full rounded-full bg-[#2E6F40] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {checklist.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleToggleItem(item.id)}
              className={`flex w-full items-start justify-between gap-2.5 rounded-xl border p-3.5 text-left text-xs transition-all duration-200 cursor-pointer ${
                item.checked
                  ? "border-[#2E6F40]/35 bg-[#2E6F40]/6"
                  : "border-[#2A4356]/12 bg-[#FAF6EE] hover:border-[#D48822] hover:bg-white"
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {item.checked ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#2E6F40]" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#2A4356]/45" />
                )}
                <div className="min-w-0">
                  <div className={item.checked ? "line-through text-[#2A4356]/50" : "font-semibold text-[#2A4356]"}>
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#2A4356]/60">{item.category}</div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  item.priority === "Mandatory"
                    ? "border-rose-200 bg-rose-50 text-[#C0392B]"
                    : item.priority === "Custom"
                    ? "border-emerald-200 bg-emerald-50 text-[#2E6F40]"
                    : "border-amber-200 bg-amber-50 text-[#9A5B0E]"
                }`}
              >
                {item.priority}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={handleAddCustomItem} className="mt-3 flex gap-2">
          <input
            type="text"
            value={customItem}
            onChange={(e) => setCustomItem(e.target.value)}
            placeholder="Add custom gear item (e.g. Tripod, Trekking pole)"
            className="flex-1 rounded-xl border border-[#2A4356]/20 bg-[#FDFBF7] px-3 py-2 text-xs transition focus:border-[#D48822] focus:outline-none"
          />
          <button
            type="submit"
            className="pothik-btn-primary inline-flex items-center gap-1 rounded-xl bg-[#2A4356] px-3.5 py-2 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#D48822]" />
            Add Item
          </button>
        </form>
      </div>

      {/* Wellness, First Aid & Local Care */}
      <WellnessCareSection
        destination={destination}
        lat={selectedOption?.lat ?? undefined}
        lng={selectedOption?.lng ?? undefined}
      />

      {/* Offline & Printable Trip Brief */}
      <div className="rounded-2xl border border-[#2A4356]/14 bg-gradient-to-b from-white to-[#FCF9F2] p-6 shadow-[0_4px_16px_rgba(42,67,86,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#D48822]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#2A4356]">
                Trip Pass &amp; Offline Brief
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#2A4356]/70">
              Save your route, permits, checklist, and crew splits before heading into weak-signal hills.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTripSummary}
              className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] cursor-pointer"
            >
              {summaryCopied ? (
                <Check className="h-3.5 w-3.5 text-[#2E6F40]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#D48822]" />
              )}
              {summaryCopied ? "Copied summary" : "Copy trip summary"}
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-xs font-bold text-[#FDFBF7] hover:bg-[#235631] disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              {exportingPdf ? "Building PDF..." : "Download Trip Pass (PDF)"}
            </button>
            <button
              type="button"
              onClick={handlePrintBrief}
              className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#2A4356] px-4 py-2.5 text-xs font-semibold text-[#FDFBF7] hover:bg-[#1f3342] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#D48822]" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadOfflineText}
              className="pothik-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#2A4356] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#2E6F40]" />
              Download Offline (.txt)
            </button>
          </div>
        </div>

        {summaryCopied && (
          <div
            role="status"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#2E6F40]/25 bg-[#2E6F40]/10 px-3 py-1.5 text-xs font-medium text-[#2E6F40]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Trip summary copied to clipboard.</span>
          </div>
        )}
      </div>
    </div>
  );
}
