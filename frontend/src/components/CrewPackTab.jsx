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
  recalculateGroupBudget,
  planCorridorRoutes,
  getItineraryDetails,
} from "../api";
import WellnessCareSection from "./WellnessCareSection";
import PothikSelect from "./PothikSelect";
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

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === "" || typeof lat === "boolean") return false;
  if (lng === null || lng === undefined || lng === "" || typeof lng === "boolean") return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

export default function CrewPackTab({
  selectedOption = null,
  liveLocation = null,
  origin = "",
  routePlan = null,
  activeRouteId = "",
  days = 3,
  members = [],
  activeRoomCode = "",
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
  const resolvedRoomCode = activeRoomCode || roomCode || "LOCAL-DRAFT";
  const destination = selectedOption?.destination_name || routePlan?.destination || "Darjeeling";
  const defaultOrigin =
    origin || routePlan?.origin || liveLocation?.city || members[0]?.origin || "Siliguri";
  const safeDays = Math.max(1, Number(days) || 1);

  const resolvedLat = isCoord(selectedOption?.lat, selectedOption?.lng)
    ? Number(selectedOption.lat)
    : isCoord(routePlan?.destination_resolved?.lat, routePlan?.destination_resolved?.lng)
    ? Number(routePlan.destination_resolved.lat)
    : isCoord(liveLocation?.lat, liveLocation?.lng)
    ? Number(liveLocation.lat)
    : null;
  const resolvedLng = isCoord(selectedOption?.lat, selectedOption?.lng)
    ? Number(selectedOption.lng)
    : isCoord(routePlan?.destination_resolved?.lat, routePlan?.destination_resolved?.lng)
    ? Number(routePlan.destination_resolved.lng)
    : isCoord(liveLocation?.lat, liveLocation?.lng)
    ? Number(liveLocation.lng)
    : null;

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
    let cancelled = false;
    async function initChecklistOrRoom() {
      setLoading(true);
      setError("");
      try {
        const cleanRoom = (resolvedRoomCode || "").trim().toUpperCase();
        if (cleanRoom && cleanRoom !== "LOCAL-DRAFT") {
          try {
            const existing = await getTripRoom(cleanRoom);
            if (!cancelled && existing) {
              setRoomInfo(existing);
              setChecklist(existing.checklist || []);
              setPermits(existing.permits || []);
              if (SEASONS.includes(existing.season)) setSeason(existing.season);
              if (AGE_GROUPS.includes(existing.age_group)) setAgeGroup(existing.age_group);
              setLoading(false);
              return;
            }
          } catch {
            if (!cancelled) setRoomInfo(null);
          }
        } else if (!cancelled) {
          setRoomInfo(null);
        }
        const generated = await generateSmartChecklist({
          destination,
          days: safeDays,
          age_group: ageGroup,
          season,
        });
        if (!cancelled) {
          setChecklist(generated?.items || []);
          setPermits(generated?.permits || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load packing and permit checklist.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    initChecklistOrRoom();
    return () => {
      cancelled = true;
    };
  }, [destination, safeDays, resolvedRoomCode, roomSyncTick]);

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
      setError(err.message || "Could not refresh checklist.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function loadWeatherPack() {
      setWeatherLoading(true);
      try {
        const res = await getWeatherPack(
          destination,
          safeDays,
          ageGroup,
          resolvedLat,
          resolvedLng
        );
        if (!cancelled) setWeatherData(res);
      } catch {
        if (!cancelled) setWeatherData(null);
      } finally {
        if (!cancelled) setWeatherLoading(false);
      }
    }
    loadWeatherPack();
    return () => {
      cancelled = true;
    };
  }, [destination, safeDays, ageGroup, resolvedLat, resolvedLng]);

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
    const codeToCopy = roomInfo?.room_code || resolvedRoomCode;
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
    const activeCode = roomInfo?.room_code || resolvedRoomCode || "LOCAL-DRAFT";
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
      const origLat = isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lat) : null;
      const origLng = isCoord(liveLocation?.lat, liveLocation?.lng) ? Number(liveLocation.lng) : null;

      const fetchPromises = [];
      if (resolvedRoutes.length === 0) {
        fetchPromises.push(
          planCorridorRoutes({
            origin: defaultOrigin,
            origin_lat: origLat,
            origin_lng: origLng,
            destination,
            dest_lat: resolvedLat,
            dest_lng: resolvedLng,
          })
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
            origin_lat: origLat,
            origin_lng: origLng,
            destination,
            dest_lat: resolvedLat,
            dest_lng: resolvedLng,
            days: safeDays,
            travelers: safeMembers.length,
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
          recalculateGroupBudget({
            members: safeMembers,
            days: safeDays,
            destination,
            ...(Number.isFinite(Number(selectedOption?.distance_km)) && Number(selectedOption?.distance_km) > 0
              ? { distance_km: Number(selectedOption.distance_km) }
              : {}),
            ...(selectedOption?.base_daily_stay_inr
              ? { base_daily_stay_inr: Number(selectedOption.base_daily_stay_inr) }
              : {}),
            ...(selectedOption?.base_daily_food_per_person_inr
              ? { base_daily_food_per_person_inr: Number(selectedOption.base_daily_food_per_person_inr) }
              : {}),
            ...(selectedOption?.base_daily_transport_inr
              ? { base_daily_transport_inr: Number(selectedOption.base_daily_transport_inr) }
              : {}),
            ...(selectedOption?.base_activities_per_person_inr !== undefined &&
            selectedOption?.base_activities_per_person_inr !== null
              ? { base_activities_per_person_inr: Number(selectedOption.base_activities_per_person_inr) }
              : {}),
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
        room_code: roomInfo?.room_code || resolvedRoomCode || "LOCAL-DRAFT",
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
    body { font-family: system-ui, sans-serif; color: #162A2C; background: #FAF8F3; margin: 28px; line-height: 1.5; }
    h1 { margin: 0 0 4px; font-size: 22px; color: #162A2C; }
    h2 { margin: 20px 0 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #d9d4c7; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #4f6475; }
    .box { background: #ffffff; border: 1px solid #e0dbd0; border-radius: 8px; padding: 12px 14px; margin-top: 8px; font-size: 13px; }
    .warn { border: 1px solid #B83227; background: #fdf3f2; }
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

  <h2>Packing Checklist</h2>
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

  const outlookLower = String(weatherData?.golden_window?.visibility_outlook || "").toLowerCase();
  const outlookDotColor = outlookLower.includes("high")
    ? "bg-[#1F5E3B]"
    : outlookLower.includes("cloud")
    ? "bg-[#B83227]"
    : "bg-[#C87D1E]";

  return (
    <div className="space-y-6 text-[#162A2C]">
      {/* Shared Trip Room Card */}
      <div className="rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#C87D1E]" />
              <h2 className="font-display text-xl font-bold tracking-tight text-[#162A2C]">
                Shared Trip Room &amp; Crew Sync
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#162A2C]/70">
              Share one room code for <span className="font-semibold text-[#162A2C]">{destination}</span> so friends see the same checklist and expenses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E3B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1F5E3B]" aria-hidden="true" />
              {connectedPeers} live
            </span>
            <span className="font-mono-num rounded-md border border-[#162A2C]/15 bg-[#F2EDE3] px-2.5 py-1 text-xs font-bold text-[#162A2C]">
              {roomInfo?.room_code || resolvedRoomCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1 rounded-md border border-[#162A2C]/15 bg-white px-2.5 py-1 text-xs font-medium text-[#162A2C] transition-colors duration-200 hover:border-[#162A2C]/30 hover:bg-[#F2EDE3] cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3 text-[#1F5E3B]" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleCreateRoom}
            className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-lg bg-[#162A2C] px-3.5 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Users className="h-3.5 w-3.5 text-[#C87D1E]" />
            )}
            <span>{isPersistedRoom ? "Create New Room Code" : "Create Shared Room"}</span>
          </button>

          <span className="text-xs text-[#162A2C]/70">
            Active crew: {members.map((m) => m.name).join(", ")}
          </span>
        </div>

        <form onSubmit={handleJoinRoom} className="mt-4 grid grid-cols-1 gap-2 border-t border-[#162A2C]/10 pt-4 sm:grid-cols-4">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Room code (e.g. DAR-4821)"
            className="font-mono-num rounded-lg border border-[#162A2C]/15 bg-[#F2EDE3]/55 px-3 py-2 text-xs uppercase transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your name (optional to view)"
            className="rounded-lg border border-[#162A2C]/15 bg-[#F2EDE3]/55 px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={joinOrigin}
            onChange={(e) => setJoinOrigin(e.target.value)}
            placeholder="Starting town"
            className="rounded-lg border border-[#162A2C]/15 bg-[#F2EDE3]/55 px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="pothik-btn-primary rounded-lg bg-[#C87D1E] px-3 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#AE6B17] disabled:opacity-60 cursor-pointer"
          >
            Join / Load Room
          </button>
        </form>

        {statusMessage && (
          <div className="mt-3 rounded-lg border border-[#1F5E3B]/25 bg-[#F2EDE3] px-3.5 py-2 text-xs font-medium text-[#1F5E3B]">
            {statusMessage}
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#B83227]/25 bg-[#B83227]/5 px-3 py-2 text-xs text-[#B83227]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Fair Meet-Up & Group Rally Hub */}
      <div className="rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#C87D1E]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
                Fair Meet-Up &amp; Rally Point
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#162A2C]/70">
              Find a fair midpoint for friends coming from different towns.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenMeetup}
            className="pothik-btn-primary inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#C87D1E] px-4 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#AE6B17]"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>{meetupResult?.recommended ? "Recalculate Fair Meet-Up" : "Open Fair Meet-Up Solver"}</span>
          </button>
        </div>

        {meetupResult?.recommended && (
          <div className="pothik-topo-surface mt-4 rounded-lg border border-[#1F5E3B]/25 bg-[#F2EDE3] p-4 text-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-[11px] font-semibold text-[#1F5E3B]">
                  Recommended Rally Hub
                </div>
                <div className="font-display mt-0.5 text-base font-bold text-[#162A2C]">
                  {meetupResult.recommended.name}
                </div>
                {meetupResult.recommended.area && (
                  <div className="text-xs text-[#162A2C]/70">
                    {meetupResult.recommended.area}
                  </div>
                )}
              </div>

              <div className="font-mono-num text-right text-xs font-semibold text-[#162A2C]">
                <span>Avg {meetupResult.recommended.avg_eta_min} min</span>
                <span className="mx-1.5 text-[#162A2C]/35">·</span>
                <span className="text-[#1F5E3B]">
                  Spread {meetupResult.recommended.eta_spread_min} min
                </span>
              </div>
            </div>

            {Array.isArray(meetupResult.recommended.per_friend) &&
              meetupResult.recommended.per_friend.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#162A2C]/10 pt-3 text-xs text-[#162A2C]/85">
                  {meetupResult.recommended.per_friend.map((pf, idx) => (
                    <span key={`${pf.name || "friend"}-${idx}`} className="inline-flex items-center gap-1.5">
                      <Clock className="h-3 w-3 shrink-0 text-[#C87D1E]" />
                      <span className="font-semibold text-[#162A2C]">{pf.name}</span>
                      {pf.location ? ` (${pf.location})` : ""}:{" "}
                      <span className="font-mono-num font-semibold">{pf.eta_min} min</span>
                      {pf.approx_km != null ? (
                        <span className="font-mono-num text-[#162A2C]/70">({pf.approx_km} km)</span>
                      ) : null}
                    </span>
                  ))}
                </div>
              )}
          </div>
        )}
      </div>

      {/* Live Weather, Elevation & Golden Window */}
      <div className="rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <CloudSun className="h-4 w-4 text-[#C87D1E]" />
            <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
              Live Weather, Elevation &amp; Golden Window
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#162A2C]/70">
            Local temperatures, rain odds, cash to carry, and morning mountain visibility.
          </p>
        </div>

        {weatherLoading && !weatherData ? (
          <p className="mt-3 text-xs text-[#162A2C]/70">Checking mountain weather...</p>
        ) : weatherData ? (
          <div className="mt-4 space-y-4 text-xs">
            {/* Hairline-Divided 4-Cell Weather Strip */}
            <div className="grid grid-cols-2 divide-y divide-[#162A2C]/10 rounded-lg border border-[#162A2C]/10 bg-[#F2EDE3]/65 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-3.5">
                <div className="text-[11px] font-medium text-[#162A2C]/60">Condition</div>
                <div className="font-display mt-0.5 text-sm font-bold text-[#162A2C]">
                  {weatherData.condition}
                </div>
                <div className="font-mono-num mt-0.5 text-xs text-[#162A2C]/75">
                  {weatherData.min_temp_c}°C – {weatherData.max_temp_c}°C
                </div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#162A2C]/60">
                  <Droplets className="h-3 w-3 text-[#162A2C]" />
                  <span>Rain &amp; Wind</span>
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-bold text-[#162A2C]">
                  {weatherData.rain_probability_pct}% rain
                </div>
                <div className="font-mono-num mt-0.5 flex items-center gap-1 text-xs text-[#162A2C]/75">
                  <Wind className="h-3 w-3" />
                  <span>{weatherData.wind_kmh} km/h</span>
                </div>
              </div>

              <div className="p-3.5">
                <div className="text-[11px] font-medium text-[#162A2C]/60">Elevation</div>
                <div className="font-mono-num mt-0.5 text-sm font-bold text-[#162A2C]">
                  {Number(weatherData.elevation_m || 0).toLocaleString("en-IN")} m
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#1F5E3B]">
                  {weatherData.destination}
                </div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#162A2C]/60">
                  <Banknote className="h-3 w-3 text-[#1F5E3B]" />
                  <span>Cash Buffer</span>
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-bold text-[#1F5E3B]">
                  {formatMoney(weatherData.recommended_cash_buffer_inr)}
                </div>
                <div className="mt-0.5 text-xs text-[#162A2C]/70">per traveler</div>
              </div>
            </div>

            {weatherData.golden_window && (
              <div className="pothik-topo-surface rounded-lg border border-[#C87D1E]/25 bg-[#F2EDE3] px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#162A2C]">
                    <Sun className="h-4 w-4 text-[#C87D1E]" />
                    <span>
                      {weatherData.golden_window.has_kanchenjunga_view
                        ? "Kanchenjunga Golden Window"
                        : "Morning Scenic Window"}
                      :{" "}
                      <span className="font-mono-num">{weatherData.golden_window.best_hours}</span>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162A2C]">
                    <span className={`h-1.5 w-1.5 rounded-full ${outlookDotColor}`} aria-hidden="true" />
                    {weatherData.golden_window.visibility_outlook}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#162A2C]/80">{weatherData.golden_window.tip}</p>
              </div>
            )}

            {Array.isArray(weatherData.packing_tips) && weatherData.packing_tips.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-[#162A2C]/80">
                {weatherData.packing_tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#162A2C]/70">
            Weather summary unavailable right now; packing list remains ready offline.
          </p>
        )}
      </div>

      {/* Permits & Checkpost Advisories */}
      <div className="rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="mb-3.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#B83227]" />
            <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
              Regional Permits &amp; Checkpost Advisories
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#162A2C]/70">
            Checkpost papers, ID rules, and West Bengal–Sikkim cab handoffs.
          </p>
        </div>
        <div className="space-y-2.5">
          {permits.map((p, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[#B83227]/25 bg-[#F2EDE3]/70 px-4 py-2.5 text-xs"
            >
              <div className="font-semibold text-[#B83227]">{p.title}</div>
              <p className="mt-1 text-[#162A2C]">{p.requirement}</p>
              <p className="mt-0.5 text-[11px] text-[#162A2C]/70">Where: {p.where}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Hill Packing Checklist */}
      <div className="overflow-visible rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Backpack className="h-4 w-4 text-[#C87D1E]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
                Before You Leave: Packing Checklist (
                <span className="font-mono-num">
                  {completedCount}/{checklist.length}
                </span>
                )
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#162A2C]/70">
              Layers and gear matched to season, elevation, and your group.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PothikSelect
              variant="pill"
              size="sm"
              align="left"
              icon={CloudSun}
              ariaLabel="Travel season"
              value={season}
              onChange={(val) => regenerateForProfile(val, ageGroup)}
              options={[
                { value: "Winter / Cool", label: "Winter / Cool", sublabel: "Heavy woollens & thermal layer" },
                { value: "Spring / Clear", label: "Spring / Clear", sublabel: "Light fleece & sun protection" },
                { value: "Monsoon / Rain", label: "Monsoon / Rain", sublabel: "Waterproof shell & leech socks" },
                { value: "Autumn / Peak", label: "Autumn / Peak", sublabel: "Crisp view mornings, warm layers" },
              ]}
              menuClassName="min-w-[215px]"
            />
            <PothikSelect
              variant="pill"
              size="sm"
              align="right"
              icon={Users}
              ariaLabel="Group profile"
              value={ageGroup}
              onChange={(val) => regenerateForProfile(season, val)}
              options={[
                { value: "Youth", label: "Youth", sublabel: "Trail & backpack gear" },
                { value: "Family", label: "Family", sublabel: "Kids & comfort essentials" },
                { value: "Seniors", label: "Seniors", sublabel: "Thermal & mobility care" },
                { value: "Mixed", label: "Mixed", sublabel: "Balanced group essentials" },
              ]}
              menuClassName="min-w-[195px]"
            />
          </div>
        </div>

        {/* Readiness Progress Bar */}
        <div className="mt-4">
          <div className="mb-1.5 flex justify-between text-xs text-[#162A2C]/75">
            <span className="font-medium">Crew Readiness</span>
            <span className="font-mono-num font-bold text-[#1F5E3B]">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#162A2C]/10">
            <div
              className="h-full rounded-full bg-[#1F5E3B] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {checklist.map((item) => {
            const priorityColor =
              item.priority === "Mandatory"
                ? "text-[#B83227]"
                : item.priority === "Custom"
                ? "text-[#1F5E3B]"
                : "text-[#9A5D12]";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleToggleItem(item.id)}
                className={`flex w-full items-start justify-between gap-2.5 rounded-lg border p-3 text-left text-xs transition-colors duration-200 cursor-pointer ${
                  item.checked
                    ? "border-[#1F5E3B]/35 bg-[#1F5E3B]/[0.04]"
                    : "border-[#162A2C]/12 bg-white hover:border-[#162A2C]/30 hover:bg-[#F2EDE3]/50"
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {item.checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1F5E3B]" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#162A2C]/45" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={
                        item.checked
                          ? "line-through text-[#162A2C]/50"
                          : "font-semibold text-[#162A2C]"
                      }
                    >
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#162A2C]/60">{item.category}</div>
                  </div>
                </div>
                <span className={`shrink-0 text-[11px] font-semibold ${priorityColor}`}>
                  {item.priority}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddCustomItem} className="mt-3.5 flex gap-2">
          <input
            type="text"
            value={customItem}
            onChange={(e) => setCustomItem(e.target.value)}
            placeholder="Add custom item (e.g. Tripod, Trekking pole)"
            className="flex-1 rounded-lg border border-[#162A2C]/15 bg-[#F2EDE3]/55 px-3 py-2 text-xs transition-colors duration-200 focus:border-[#C87D1E] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="pothik-btn-primary inline-flex items-center gap-1 rounded-lg bg-[#162A2C] px-3.5 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#C87D1E]" />
            <span>Add Item</span>
          </button>
        </form>
      </div>

      {/* Wellness, First Aid & Local Care */}
      <WellnessCareSection
        destination={destination}
        lat={resolvedLat ?? undefined}
        lng={resolvedLng ?? undefined}
      />

      {/* Offline & Printable Trip Brief */}
      <div className="rounded-xl border border-[#162A2C]/12 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#C87D1E]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#162A2C]">
                Trip Pass &amp; Offline Brief
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#162A2C]/70">
              Save routes, permits, checklist, and crew splits before heading into weak-signal hills.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTripSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#162A2C]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#162A2C] transition-colors duration-200 hover:border-[#162A2C]/30 hover:bg-[#F2EDE3] cursor-pointer"
            >
              {summaryCopied ? (
                <Check className="h-3.5 w-3.5 text-[#1F5E3B]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#C87D1E]" />
              )}
              <span>{summaryCopied ? "Copied summary" : "Copy trip summary"}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-lg bg-[#1F5E3B] px-4 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#17482D] disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              <span>{exportingPdf ? "Building PDF..." : "Download Trip Pass (PDF)"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintBrief}
              className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-lg bg-[#162A2C] px-4 py-2 text-xs font-semibold text-[#FAF8F3] hover:bg-[#0F1F21] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#C87D1E]" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadOfflineText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#162A2C]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#162A2C] transition-colors duration-200 hover:border-[#162A2C]/30 hover:bg-[#F2EDE3] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#1F5E3B]" />
              <span>Download Offline (.txt)</span>
            </button>
          </div>
        </div>

        {summaryCopied && (
          <div
            role="status"
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#1F5E3B]/25 bg-[#F2EDE3] px-3 py-1.5 text-xs font-medium text-[#1F5E3B]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Trip summary copied to clipboard.</span>
          </div>
        )}
      </div>
    </div>
  );
}
