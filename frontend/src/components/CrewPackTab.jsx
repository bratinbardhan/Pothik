import React, { useEffect, useRef, useState } from "react";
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
  Share2,
} from "lucide-react";
import {
  generateSmartChecklist,
  createTripRoom,
  getTripRoom,
  joinTripRoom,
  updateRoomChecklist,
  getSettlement,
  getWeatherPack,
  downloadTripPassPdf,
  recalculateGroupBudget,
  planCorridorRoutes,
  getItineraryDetails,
} from "../api";
import {
  cacheRoomState,
  listPendingOps,
  loadCachedRoomState,
} from "../utils/offlineStore";
import WellnessCareSection from "./WellnessCareSection";
import PothikSelect from "./PothikSelect";
import SharePreviewModal from "./SharePreviewModal";
import { usePreferences } from "../context/PreferencesContext";
import { TopoContourCorner, TeaLeafCorner, BotanicalDivider } from "./NatureAccents";
import { LivePulseBeacon } from "./MotionPrimitives";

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

function applyPendingRoomOps(room, pendingOps = []) {
  if (!room || typeof room !== "object") return room;
  const nextMembers = Array.isArray(room.members) ? room.members.map((m) => ({ ...m })) : [];
  const nextChecklist = Array.isArray(room.checklist)
    ? room.checklist.map((item) => ({ ...item }))
    : [];

  pendingOps.forEach((op) => {
    const p = op?.payload || {};
    if (op.op_type === "MEMBER_JOIN") {
      const mName = String(p.member_name || p.name || "").trim();
      const mOrigin = String(p.origin || p.origin_label || "Siliguri").trim() || "Siliguri";
      if (!mName) return;
      const existing = nextMembers.find(
        (m) => String(m?.name || "").trim().toLowerCase() === mName.toLowerCase()
      );
      if (existing) {
        existing.origin = mOrigin;
      } else {
        nextMembers.push({ name: mName, origin: mOrigin });
      }
    } else if (op.op_type === "CHECKLIST_TOGGLE") {
      const itemId = String(p.item_id || p.item || "").trim();
      if (!itemId) return;
      const idx = nextChecklist.findIndex(
        (it) => String(it?.id || "").trim() === itemId
      );
      if (idx >= 0) {
        const nextChecked =
          typeof p.checked === "boolean" ? p.checked : !Boolean(nextChecklist[idx].checked);
        nextChecklist[idx] = { ...nextChecklist[idx], checked: nextChecked };
      } else {
        nextChecklist.push({
          id: itemId,
          category: p.category || "Crew Checklist",
          label: p.label || itemId.replace(/[_-]+/g, " "),
          priority: p.priority || "Recommended",
          checked: typeof p.checked === "boolean" ? p.checked : true,
        });
      }
    }
  });

  return {
    ...room,
    members: nextMembers,
    checklist: nextChecklist,
  };
}

export default function CrewPackTab({
  selectedOption = null,
  liveLocation = null,
  origin = "",
  routePlan = null,
  activeRouteId = "",
  activeRoute = null,
  enroutePins = [],
  days = 3,
  members = [],
  activeRoomCode = "",
  roomCode = "LOCAL-DRAFT",
  itineraryDetails = null,
  budgetResult = null,
  budgetSnapshot = null,
  replanState = null,
  syncedTripPassPayload = null,
  roomSyncTick = 0,
  connectedPeers = 1,
  meetupResult = null,
  onOpenMeetup,
  onChecklistChange,
  onChecklistSynced,
  onRoomSynced,
  onQueueRoomOp = null,
}) {
  const { currency, currencyMeta, convertInrToDisplay, formatMoney } = usePreferences();
  const currentRate =
    currency === "INR"
      ? 1
      : convertInrToDisplay(100000) / 100000 || currencyMeta?.fallbackRate || 1;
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
  const [pdfSuccess, setPdfSuccess] = useState("");
  const [shareOpen, setShareOpen] = useState(false);

  const onChecklistChangeRef = useRef(onChecklistChange);
  onChecklistChangeRef.current = onChecklistChange;
  const lastChecklistJsonRef = useRef("");

  const isPersistedRoom = Boolean(roomInfo?.room_code && roomInfo.room_code !== "LOCAL-DRAFT");
  const displayedRoomCode = roomInfo?.room_code || resolvedRoomCode;
  const hasLiveRoom = Boolean(displayedRoomCode && displayedRoomCode !== "LOCAL-DRAFT");

  function mergeReplanAdditions(baseList, activeReplan) {
    const additions = Array.isArray(activeReplan?.packing_additions)
      ? activeReplan.packing_additions
      : [];
    if (additions.length === 0) return baseList;
    const seenLabels = new Set(
      (baseList || []).map((it) => String(it?.label || "").trim().toLowerCase()).filter(Boolean)
    );
    const merged = [...(baseList || [])];
    const disrLabel = activeReplan?.disruption || activeReplan?.disruption_type || "Adapted Plan";
    additions.forEach((rawLabel, idx) => {
      const clean = String(rawLabel || "").trim();
      const key = clean.toLowerCase();
      if (!clean || seenLabels.has(key)) return;
      seenLabels.add(key);
      merged.push({
        id: `replan-${idx}-${key.replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`,
        category: `Added for ${disrLabel}`,
        label: clean,
        priority: "Adapted",
        checked: false,
        isReplanAddition: true,
      });
    });
    return merged;
  }

  useEffect(() => {
    let cancelled = false;
    async function initChecklistOrRoom() {
      setLoading(true);
      setError("");
      try {
        const cleanRoom = (resolvedRoomCode || "").trim().toUpperCase();
        const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;

        if (cleanRoom && cleanRoom !== "LOCAL-DRAFT") {
          const pendingOps = await listPendingOps(cleanRoom, { includeRejected: false });
          if (!isOfflineNow) {
            try {
              const existing = await getTripRoom(cleanRoom);
              if (!cancelled && existing) {
                const mergedRoom = applyPendingRoomOps(existing, pendingOps);
                await cacheRoomState(cleanRoom, mergedRoom);
                setRoomInfo(mergedRoom);
                setChecklist(mergeReplanAdditions(mergedRoom.checklist || [], replanState));
                setPermits(mergedRoom.permits || []);
                if (SEASONS.includes(mergedRoom.season)) setSeason(mergedRoom.season);
                if (AGE_GROUPS.includes(mergedRoom.age_group)) setAgeGroup(mergedRoom.age_group);
                setLoading(false);
                return;
              }
            } catch {
              // Fall back to locally cached room below when unreachable.
            }
          }

          const cached = await loadCachedRoomState(cleanRoom);
          if (!cancelled && cached) {
            const mergedCached = applyPendingRoomOps(cached, pendingOps);
            setRoomInfo(mergedCached);
            setChecklist(mergeReplanAdditions(mergedCached.checklist || [], replanState));
            setPermits(mergedCached.permits || []);
            if (SEASONS.includes(mergedCached.season)) setSeason(mergedCached.season);
            if (AGE_GROUPS.includes(mergedCached.age_group)) setAgeGroup(mergedCached.age_group);
            setLoading(false);
            return;
          }
          if (!cancelled && !isOfflineNow) setRoomInfo(null);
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
          setChecklist(mergeReplanAdditions(generated?.items || [], replanState));
          setPermits(generated?.permits || []);
        }
      } catch (err) {
        if (!cancelled) {
          const fallbackRoom =
            resolvedRoomCode && resolvedRoomCode !== "LOCAL-DRAFT"
              ? await loadCachedRoomState(resolvedRoomCode)
              : null;
          if (fallbackRoom && Array.isArray(fallbackRoom.checklist)) {
            setRoomInfo(fallbackRoom);
            setChecklist(mergeReplanAdditions(fallbackRoom.checklist, replanState));
            setPermits(fallbackRoom.permits || []);
          } else {
            setError(err.message || "Could not load packing and permit checklist.");
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    initChecklistOrRoom();
    return () => {
      cancelled = true;
    };
  }, [destination, safeDays, resolvedRoomCode, roomSyncTick]);

  useEffect(() => {
    if (!replanState?.packing_additions?.length) {
      setChecklist((prev) => {
        const filtered = prev.filter(
          (it) => !it.isReplanAddition && !String(it.id || "").startsWith("replan-")
        );
        return filtered.length !== prev.length ? filtered : prev;
      });
      return;
    }
    setChecklist((prev) => {
      const next = mergeReplanAdditions(prev, replanState);
      return next.length !== prev.length ? next : prev;
    });
  }, [replanState?.updated_at_ist, replanState?.packing_additions]);

  useEffect(() => {
    const serialized = JSON.stringify(
      checklist.map((it) => ({
        id: it.id,
        label: it.label,
        category: it.category,
        checked: Boolean(it.checked),
        priority: it.priority,
      }))
    );
    if (serialized === lastChecklistJsonRef.current) return;
    lastChecklistJsonRef.current = serialized;
    onChecklistChangeRef.current?.(checklist);
  }, [checklist]);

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
      const customItems = checklist.filter(
        (it) =>
          String(it.id || "").startsWith("custom-") ||
          String(it.id || "").startsWith("replan-")
      );
      const merged = mergeReplanAdditions(
        [
          ...(generated?.items || []).map((it) => ({
            ...it,
            checked: checkedMap.get(it.id) || false,
          })),
          ...customItems,
        ],
        replanState
      );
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
      await cacheRoomState(created.room_code, created);
      setRoomInfo(created);
      setChecklist(mergeReplanAdditions(created.checklist || [], replanState));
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
    const cleanOrigin = joinOrigin.trim() || "Siliguri";
    if (!cleanCode) {
      setError("Enter a room code to join or load.");
      return;
    }
    setLoading(true);
    setError("");
    setStatusMessage("");

    const applyOfflineJoinFallback = async () => {
      const cached = await loadCachedRoomState(cleanCode);
      const baseRoom =
        cached ||
        (roomInfo?.room_code === cleanCode
          ? roomInfo
          : {
              room_code: cleanCode,
              destination,
              origin: defaultOrigin,
              days: safeDays,
              age_group: ageGroup,
              season,
              members: members.length > 0 ? members : [{ name: "You", origin: defaultOrigin }],
              checklist,
              permits,
            });
      if (!cleanName && !cached && roomInfo?.room_code !== cleanCode) {
        setError("You are offline and this room is not saved on your device yet.");
        return;
      }

      const nextMembers = Array.isArray(baseRoom.members)
        ? baseRoom.members.map((m) => ({ ...m }))
        : [];
      if (cleanName) {
        const match = nextMembers.find(
          (m) => String(m?.name || "").trim().toLowerCase() === cleanName.toLowerCase()
        );
        if (match) {
          match.origin = cleanOrigin;
        } else {
          nextMembers.push({ name: cleanName, origin: cleanOrigin });
        }
        if (typeof onQueueRoomOp === "function") {
          await onQueueRoomOp({
            room_code: cleanCode,
            op_type: "MEMBER_JOIN",
            client_ts: Date.now(),
            autoFlush: false,
            payload: {
              member_name: cleanName,
              origin: cleanOrigin,
            },
          });
        }
      }

      const nextRoom = {
        ...baseRoom,
        room_code: cleanCode,
        members: nextMembers,
      };
      await cacheRoomState(cleanCode, nextRoom);
      setRoomInfo(nextRoom);
      setChecklist(mergeReplanAdditions(nextRoom.checklist || [], replanState));
      setPermits(nextRoom.permits || []);
      setJoinCode("");
      setJoinName("");
      setStatusMessage(
        cleanName
          ? `${cleanName} saved on device for room ${cleanCode}. Will sync when back online.`
          : `Loaded saved copy of room ${cleanCode}.`
      );
      onRoomSynced?.(nextRoom);
    };

    const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
    try {
      if (isOfflineNow) {
        await applyOfflineJoinFallback();
        return;
      }
      const room = cleanName
        ? await joinTripRoom(cleanCode, { member_name: cleanName, origin: cleanOrigin })
        : await getTripRoom(cleanCode);
      await cacheRoomState(room.room_code, room);
      setRoomInfo(room);
      setChecklist(mergeReplanAdditions(room.checklist || [], replanState));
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
      if (
        err?.isOffline ||
        err?.isNetworkError ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        await applyOfflineJoinFallback();
      } else {
        setError(err.message || "Could not join trip room. Check the room code.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function cacheLocalChecklist(nextList) {
    if (!hasLiveRoom) return;
    const existing = await loadCachedRoomState(displayedRoomCode);
    await cacheRoomState(displayedRoomCode, {
      ...(existing && typeof existing === "object"
        ? existing
        : roomInfo && typeof roomInfo === "object"
        ? roomInfo
        : { room_code: displayedRoomCode }),
      room_code: displayedRoomCode,
      checklist: nextList,
      permits,
    });
  }

  async function persistChecklist(nextList) {
    setChecklist(nextList);
    await cacheLocalChecklist(nextList);
    if (!isPersistedRoom) return;
    try {
      await updateRoomChecklist(roomInfo.room_code, nextList);
      onChecklistSynced?.();
    } catch (err) {
      if (
        err?.isOffline ||
        err?.isNetworkError ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        setStatusMessage("Checklist saved on device. Will sync when back online.");
      } else {
        setError(err.message || "Checklist updated locally, but server sync failed.");
      }
    }
  }

  async function handleToggleItem(id) {
    const targetItem = checklist.find((item) => item.id === id);
    if (!targetItem) return;
    const nextChecked = !targetItem.checked;
    const next = checklist.map((item) =>
      item.id === id ? { ...item, checked: nextChecked } : item
    );
    setChecklist(next);
    setError("");
    await cacheLocalChecklist(next);

    if (!hasLiveRoom) return;

    const queueToggleOp = async () => {
      if (typeof onQueueRoomOp === "function") {
        await onQueueRoomOp({
          room_code: displayedRoomCode,
          op_type: "CHECKLIST_TOGGLE",
          client_ts: Date.now(),
          autoFlush: false,
          payload: {
            item_id: targetItem.id,
            item: targetItem.label,
            checked: nextChecked,
            label: targetItem.label,
            category: targetItem.category,
            priority: targetItem.priority,
          },
        });
      }
      setStatusMessage("Checklist saved on device. Will sync when back online.");
    };

    const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
    if (isOfflineNow || !isPersistedRoom) {
      await queueToggleOp();
      return;
    }

    try {
      await updateRoomChecklist(displayedRoomCode, next);
      onChecklistSynced?.();
    } catch (err) {
      if (
        err?.isOffline ||
        err?.isNetworkError ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        await queueToggleOp();
      } else {
        setError(err.message || "Checklist updated locally, but server sync failed.");
      }
    }
  }

  async function handleAddCustomItem(e) {
    e.preventDefault();
    const label = customItem.trim();
    if (!label) return;
    const newItem = {
      id: `custom-${Date.now()}`,
      category: "Custom Crew Gear",
      label,
      priority: "Custom",
      checked: false,
    };
    const next = [...checklist, newItem];
    setCustomItem("");
    setChecklist(next);
    setError("");
    await cacheLocalChecklist(next);

    if (!hasLiveRoom) return;

    const queueNewItemOp = async () => {
      if (typeof onQueueRoomOp === "function") {
        await onQueueRoomOp({
          room_code: displayedRoomCode,
          op_type: "CHECKLIST_TOGGLE",
          client_ts: Date.now(),
          autoFlush: false,
          payload: {
            item_id: newItem.id,
            item: newItem.label,
            checked: false,
            label: newItem.label,
            category: newItem.category,
            priority: newItem.priority,
          },
        });
      }
      setStatusMessage("Item saved on device. Will sync when back online.");
    };

    const isOfflineNow = typeof navigator !== "undefined" && navigator.onLine === false;
    if (isOfflineNow || !isPersistedRoom) {
      await queueNewItemOp();
      return;
    }

    try {
      await updateRoomChecklist(displayedRoomCode, next);
      onChecklistSynced?.();
    } catch (err) {
      if (
        err?.isOffline ||
        err?.isNetworkError ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        await queueNewItemOp();
      } else {
        setError(err.message || "Checklist updated locally, but server sync failed.");
      }
    }
  }

  function handleCopyCode() {
    const codeToCopy = roomInfo?.room_code || resolvedRoomCode;
    if (!codeToCopy) return;
    navigator.clipboard?.writeText(codeToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  async function buildBriefData() {
    const activeCode = roomInfo?.room_code || resolvedRoomCode || "LOCAL-DRAFT";
    const resolvedRoute =
      activeRoute ||
      (routePlan?.routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
      (routePlan?.routes || []).find((r) => r.is_recommended) ||
      (routePlan?.routes || [])[0] ||
      null;
    let settlement = null;
    try {
      settlement = await getSettlement(activeCode, members);
    } catch {
      settlement = null;
    }
    const liveDays = itineraryDetails?.day_plans || itineraryDetails?.days_plan || [];
    const liveStays = itineraryDetails?.stays_and_dining || itineraryDetails?.stays || [];
    const safePax = Math.max(1, members.length || 1);
    const liveBudget = budgetSnapshot
      ? {
          totalInr: budgetSnapshot.totalInr,
          perPersonInr: budgetSnapshot.perPersonInr,
          tierLabel: budgetSnapshot.tierLabel,
          vehicleRecommendation: budgetSnapshot.vehicleRecommendation,
          roomsNeeded: budgetSnapshot.roomsNeeded,
          breakdown: budgetSnapshot.breakdown,
        }
      : {
          totalInr: Number(
            budgetResult?.total_trip_inr ?? selectedOption?.estimated_total_inr ?? 0
          ),
          perPersonInr: Number(
            budgetResult?.per_person_inr ??
              selectedOption?.per_person_inr ??
              Math.round(Number(selectedOption?.estimated_total_inr || 0) / safePax)
          ),
          tierLabel: "Estimated Plan",
          vehicleRecommendation:
            budgetResult?.vehicle_recommendation ||
            selectedOption?.recommended_vehicle ||
            "Hill-Appropriate Cab",
          roomsNeeded: budgetResult?.rooms_needed || Math.max(1, Math.ceil(safePax / 2)),
          breakdown: null,
        };
    return { activeCode, activeRoute: resolvedRoute, settlement, liveDays, liveStays, liveBudget };
  }

  async function handleCopyTripSummary() {
    setError("");
    const { activeCode, activeRoute: resolvedRoute, settlement, liveDays, liveBudget } =
      await buildBriefData();
    const packedDone = checklist.filter((c) => c.checked).length;
    const stopNames = (enroutePins?.length ? enroutePins : itineraryDetails?.enroute_pins || [])
      .map((p) => (typeof p === "string" ? p : p?.name))
      .filter(Boolean)
      .slice(0, 4);

    const resolvedBudgetSummary = {
      totalInr: liveBudget?.totalInr || 0,
      perPersonInr: liveBudget?.perPersonInr || 0,
      tierLabel:
        syncedTripPassPayload?.matched_tier_label ||
        liveBudget?.tierLabel ||
        "Smart Comfort",
      vehicleRecommendation:
        syncedTripPassPayload?.vehicle_recommendation ||
        liveBudget?.vehicleRecommendation ||
        "Hill-Appropriate Cab",
      roomsNeeded: liveBudget?.roomsNeeded || 1,
    };
    const passGeneratedBy =
      syncedTripPassPayload?.generated_by || members[0]?.name || "Pothik Traveler";
    const passBudgetCapPpInr =
      syncedTripPassPayload?.budget_cap_per_person_inr ?? null;

    const lines = [
      `Pothik Trip Brief: ${defaultOrigin} to ${destination} (${safeDays} ${safeDays === 1 ? "day" : "days"}, ${members.length || 1} travelers)`,
      `Generated by: ${passGeneratedBy} | Room: ${activeCode} | Season: ${season}`,
      `Crew: ${members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", ")}`,
      passBudgetCapPpInr
        ? `Budget Cap: ${formatMoney(passBudgetCapPpInr)}/person (${resolvedBudgetSummary.tierLabel})`
        : "",
      resolvedRoute
        ? `Active Corridor: ${resolvedRoute.name} (${resolvedRoute.distance_km} km, ~${resolvedRoute.duration_min} min, Risk: ${resolvedRoute.landslide_risk})`
        : "Active Corridor: Select a hill corridor in 02 Routes & Map.",
      stopNames.length > 0 ? `En-Route Halts: ${stopNames.join(" -> ")}` : "",
      replanState
        ? `Mid-Trip Adaptation (${replanState.disruption || replanState.disruption_type}): ${replanState.summary}`
        : "",
      replanState?.custom_note_applied
        ? `Custom Note Applied: ${replanState.custom_note_applied}`
        : "",
      resolvedBudgetSummary.totalInr > 0
        ? `Estimated Budget (${resolvedBudgetSummary.tierLabel}): ${formatMoney(resolvedBudgetSummary.totalInr)} total | ${formatMoney(resolvedBudgetSummary.perPersonInr)}/person (${resolvedBudgetSummary.vehicleRecommendation})`
        : "",
      liveDays.length > 0
        ? `Itinerary:\n${liveDays
            .map(
              (dp) =>
                `- Day ${dp.day}: ${dp.title} (${(dp.stops || dp.activities || []).slice(0, 2).join("; ")})`
            )
            .join("\n")}`
        : "",
      meetupResult?.recommended
        ? `Fair Meet-Up Hub: ${meetupResult.recommended.name}${meetupResult.recommended.area ? ` (${meetupResult.recommended.area})` : ""} - Avg ${meetupResult.recommended.avg_eta_min} min`
        : "",
      weatherData
        ? `Weather: ${weatherData.condition} (${weatherData.min_temp_c} C to ${weatherData.max_temp_c} C, ${weatherData.rain_probability_pct}% rain) | Cash Buffer: ${formatMoney(weatherData.recommended_cash_buffer_inr)}/pax`
        : "",
      `Packing Readiness: ${packedDone}/${checklist.length} ready`,
      settlement && settlement.total_spent_inr > 0
        ? `Logged Expenses: ${formatMoney(settlement.total_spent_inr)} (Equal Share: ${formatMoney(settlement.equal_share_inr)}/pax)`
        : "Logged Expenses: None recorded yet.",
      ...(settlement?.settlements?.length
        ? settlement.settlements.map(
            (s) => `- Settle: ${s.from} pays ${s.to} ${formatMoney(s.amount_inr)}`
          )
        : []),
      "Emergency Helplines: Emergency 112 | Tourist Helpline 1363 | Ambulance 108",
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
      setTimeout(() => setSummaryCopied(false), 2500);
    } else {
      setError("Clipboard access was blocked by the browser. Use Download Offline (.txt) instead.");
    }
  }

  async function handleDownloadOfflineText() {
    const { activeCode, activeRoute: resolvedRoute, settlement, liveDays, liveBudget } =
      await buildBriefData();
    const passGeneratedBy =
      syncedTripPassPayload?.generated_by || members[0]?.name || "Pothik Traveler";
    const passBudgetCapPpInr =
      syncedTripPassPayload?.budget_cap_per_person_inr ?? null;
    const passMatchedTier =
      syncedTripPassPayload?.matched_tier_label ||
      liveBudget?.tierLabel ||
      "Smart Comfort";
    const lines = [
      "POTHIK - OFFLINE TRIP BRIEF (NORTH BENGAL, DOOARS & SIKKIM)",
      "==========================================================",
      `Generated by: ${passGeneratedBy} | Room Code: ${activeCode}`,
      `Route: ${defaultOrigin} -> ${destination} | Duration: ${safeDays} days | Season: ${season}`,
      passBudgetCapPpInr
        ? `Budget Cap: ${formatMoney(passBudgetCapPpInr)}/person (${passMatchedTier})`
        : "",
      `Crew (${members.length}): ${members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", ")}`,
      "",
      "ACTIVE CORRIDOR ROUTE",
      resolvedRoute
        ? `- ${resolvedRoute.name} (${resolvedRoute.distance_km} km, ~${resolvedRoute.duration_min} min, Risk: ${resolvedRoute.landslide_risk})`
        : "- Not configured yet (open 02 Routes & Map to lock a corridor).",
      resolvedRoute?.vehicle_note ? `- Vehicle Note: ${resolvedRoute.vehicle_note}` : "",
      ...(replanState
        ? [
            "",
            `MID-TRIP ADAPTATION (${replanState.disruption || replanState.disruption_type})`,
            `- ${replanState.summary}`,
            ...(replanState.applied_changes || []).map((c) => `  * ${c}`),
            replanState.custom_note_applied ? `- Custom Note: ${replanState.custom_note_applied}` : "",
          ]
        : []),
      ...(liveDays.length
        ? [
            "",
            "DAY-BY-DAY ITINERARY",
            ...liveDays.flatMap((dp) => [
              `Day ${dp.day}: ${dp.title}${dp.adapted ? " [ADAPTED]" : ""} (${dp.best_hours || ""})`,
              ...(dp.stops || dp.activities || []).map((st) => `  - ${st}`),
            ]),
          ]
        : []),
      "",
      "BUDGET & SETTLEMENT SUMMARY",
      liveBudget?.totalInr > 0
        ? `- Estimated Total (${liveBudget.tierLabel}): ${formatMoney(liveBudget.totalInr)} | Per Person: ${formatMoney(liveBudget.perPersonInr)} | Vehicle: ${liveBudget.vehicleRecommendation}`
        : "- Budget estimate pending.",
      settlement
        ? `- Total Logged: ${formatMoney(settlement.total_spent_inr)} | Equal Share: ${formatMoney(settlement.equal_share_inr)}`
        : "- No synced expense ledger entries yet.",
      ...(settlement?.settlements?.length
        ? settlement.settlements.map((s) => `  * ${s.from} pays ${s.to}: ${formatMoney(s.amount_inr)}`)
        : []),
      ...(meetupResult?.recommended
        ? [
            "",
            "FAIR MEET-UP RALLY POINT",
            `- ${meetupResult.recommended.name}${meetupResult.recommended.area ? ` (${meetupResult.recommended.area})` : ""} | Avg ${meetupResult.recommended.avg_eta_min} min (Spread ${meetupResult.recommended.eta_spread_min} min)`,
          ]
        : []),
      "",
      "PERMITS & CHECKPOST REMINDERS",
      ...(permits.length
        ? permits.map((p) => `- ${p.title}: ${p.requirement} (${p.where})`)
        : ["- Standard Government Photo ID required."]),
      "",
      "PACKING CHECKLIST",
      ...checklist.map((it) => `[${it.checked ? "X" : " "}] (${it.category}) ${it.label}`),
      "",
      "EMERGENCY HELPLINES",
      "- National Emergency: 112 | Tourist Helpline: 1363 | Ambulance: 108 / 102 | Sikkim Control: 1070",
    ].filter((line) => line !== "");

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pothik-brief-${destination.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleDownloadPdf() {
    setExportingPdf(true);
    setError("");
    setPdfSuccess("");
    try {
      const safeMembers = members.length > 0 ? members : [{ name: "You", origin: defaultOrigin }];
      const activeCode = roomInfo?.room_code || resolvedRoomCode || "LOCAL-DRAFT";

      const basePayload = syncedTripPassPayload
        ? { ...syncedTripPassPayload }
        : {
            destination,
            origin: defaultOrigin,
            region: selectedOption?.region || "North Bengal & Eastern Himalayas",
            days: safeDays,
            travelers: safeMembers.length,
            members: safeMembers.map((m) => m.name),
            generated_by: safeMembers[0]?.name || "Pothik Traveler",
            budget_cap_per_person_inr: null,
            matched_tier_label:
              budgetSnapshot?.tierLabel || selectedOption?.matched_tier_label || "Smart Comfort",
            vehicle_recommendation:
              budgetSnapshot?.vehicleRecommendation || selectedOption?.vehicle_recommendation || null,
            stay_style: selectedOption?.stay_style || null,
            room_code: activeCode,
            routes: routePlan?.routes || [],
            days_plan: itineraryDetails?.day_plans || [],
            day_plans: itineraryDetails?.day_plans || [],
            stays: (itineraryDetails?.stays_and_dining || []).slice(0, 4),
            stays_and_dining: itineraryDetails?.stays_and_dining || [],
            budget_summary: budgetResult || {},
          };

      let resolvedRoutes = basePayload.routes || [];
      let resolvedDayPlans = basePayload.days_plan || basePayload.day_plans || [];
      let resolvedStays = basePayload.stays || basePayload.stays_and_dining || [];
      let resolvedBudgetSummary = basePayload.budget_summary;
      let resolvedSettlement = null;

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
              if (resolvedStays.length === 0) resolvedStays = (res?.stays_and_dining || []).slice(0, 4);
            })
            .catch(() => {})
        );
      }
      if (!resolvedBudgetSummary || (!resolvedBudgetSummary.total_inr && !resolvedBudgetSummary.total_trip_inr)) {
        fetchPromises.push(
          recalculateGroupBudget({
            members: safeMembers,
            days: safeDays,
            destination,
            ...(basePayload.budget_cap_per_person_inr
              ? { budget_per_person_inr: basePayload.budget_cap_per_person_inr }
              : {}),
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
              if (res) {
                resolvedBudgetSummary = {
                  total_inr: res.total_trip_inr,
                  per_person_inr: res.per_person_inr,
                  tier_label: res.matched_tier_label || basePayload.matched_tier_label || "Smart Comfort",
                  vehicle_recommendation: res.vehicle_recommendation,
                  rooms_needed: res.rooms_needed,
                  breakdown: {
                    transport: res.transport_total_inr,
                    stay: res.stay_total_inr,
                    food: res.food_total_inr,
                    activities: res.activities_total_inr,
                    buffer: Math.round((Number(res.total_trip_inr) || 0) * 0.1),
                  },
                };
              }
            })
            .catch(() => {})
        );
      }
      if (basePayload.expenses_total_inr === null || basePayload.expenses_total_inr === undefined) {
        fetchPromises.push(
          getSettlement(activeCode, safeMembers)
            .then((res) => {
              resolvedSettlement = res;
            })
            .catch(() => {})
        );
      }
      if (fetchPromises.length > 0) {
        await Promise.all(fetchPromises);
      }

      const finalPackStrings = [];
      const seenPack = new Set();
      [
        ...checklist.map((c) => c?.label).filter(Boolean),
        ...(replanState?.packing_additions || []),
      ].forEach((item) => {
        const clean = String(item || "").trim();
        const key = clean.toLowerCase();
        if (clean && !seenPack.has(key)) {
          seenPack.add(key);
          finalPackStrings.push(clean);
        }
      });

      const finalExpensesTotal =
        basePayload.expenses_total_inr ??
        (resolvedSettlement && resolvedSettlement.total_spent_inr > 0
          ? Math.round(Number(resolvedSettlement.total_spent_inr))
          : null);
      const finalSettlements =
        Array.isArray(basePayload.settlements) && basePayload.settlements.length > 0
          ? basePayload.settlements
          : (resolvedSettlement?.settlements || []).map(
              (s) =>
                `${s.from} pays ${s.to}: INR ${Math.round(Number(s.amount_inr || 0)).toLocaleString("en-IN")}`
            );

      await downloadTripPassPdf({
        ...basePayload,
        room_code: activeCode,
        routes: resolvedRoutes,
        days_plan: resolvedDayPlans,
        day_plans: resolvedDayPlans,
        stays: resolvedStays.slice(0, 4),
        stays_and_dining: resolvedStays,
        permits,
        checklist,
        packing_items: finalPackStrings,
        weather: weatherData || {},
        budget_summary: resolvedBudgetSummary || {},
        budget: resolvedBudgetSummary || {},
        display_currency: currency,
        display_rate: currentRate,
        expenses_total_inr: finalExpensesTotal,
        settlements: finalSettlements,
      });
      setPdfSuccess("Trip Pass PDF downloaded with your live synced details.");
      setTimeout(() => setPdfSuccess(""), 3200);
    } catch (err) {
      setError(err.message || "Could not export PDF trip pass. Use Print / Save PDF instead.");
    } finally {
      setExportingPdf(false);
    }
  }

  async function handlePrintBrief() {
    setError("");
    const {
      activeCode,
      activeRoute: resolvedRoute,
      settlement,
      liveDays,
      liveStays,
      liveBudget,
    } = await buildBriefData();
    const printWin = window.open("", "_blank", "width=920,height=740");
    if (!printWin) {
      setError("Popup blocked by browser. Use Download Offline Brief (.txt) instead.");
      return;
    }

    const stopList = (enroutePins?.length ? enroutePins : itineraryDetails?.enroute_pins || [])
      .map((p) => (typeof p === "string" ? p : p?.name))
      .filter(Boolean);
    const passGeneratedBy =
      syncedTripPassPayload?.generated_by || members[0]?.name || "Pothik Traveler";
    const passBudgetCapPpInr =
      syncedTripPassPayload?.budget_cap_per_person_inr ?? null;
    const passMatchedTier =
      syncedTripPassPayload?.matched_tier_label ||
      liveBudget?.tierLabel ||
      "Smart Comfort";

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Pothik Trip Pass - ${escapeHtml(destination)}</title>
  <style>
    body { font-family: 'Manrope', system-ui, sans-serif; color: #132625; background: #FBF9F4; margin: 28px; line-height: 1.5; }
    .banner { background: #132625; color: #FBF9F4; padding: 18px 20px; border-radius: 10px; border-bottom: 3px solid #C97A1B; }
    .kicker { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #C97A1B; font-weight: 700; }
    h1 { margin: 4px 0 4px; font-size: 22px; color: #FBF9F4; }
    h2 { margin: 18px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #1B5E3F; border-bottom: 1px solid #d9d4c7; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #F1ECE1; }
    .box { background: #ffffff; border: 1px solid #e0dbd0; border-radius: 8px; padding: 12px 14px; margin-top: 8px; font-size: 13px; }
    .replan { border: 1.5px solid #C97A1B; background: #F1ECE1; }
    .warn { border: 1px solid #B83227; background: #fdf3f2; }
    ul { margin: 6px 0; padding-left: 18px; }
    li { margin: 4px 0; }
    @media print { body { background: #ffffff; margin: 12px; } .banner { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="banner">
    <div class="kicker">Pothik - Regional Trip Pass</div>
    <h1>${escapeHtml(defaultOrigin)} to ${escapeHtml(destination)}</h1>
    <div class="meta">Generated by: ${escapeHtml(passGeneratedBy)} | Room: ${escapeHtml(activeCode)} | ${escapeHtml(safeDays)} Days | ${escapeHtml(members.length || 1)} Travelers | Season: ${escapeHtml(season)} | Currency: ${escapeHtml(currency)}</div>
  </div>

  <h2>Crew Roster (${members.length || 1})</h2>
  <div class="box">${escapeHtml(members.map((m) => `${m.name} (${m.origin || "Siliguri"})`).join(", "))}</div>

  <h2>Active Hill Corridor &amp; Halts</h2>
  <div class="box">
    ${
      resolvedRoute
        ? `<strong>${escapeHtml(resolvedRoute.name)}</strong> (${escapeHtml(resolvedRoute.distance_km)} km, ~${escapeHtml(resolvedRoute.duration_min)} min, Landslide Risk: ${escapeHtml(resolvedRoute.landslide_risk)})<br/>${escapeHtml(resolvedRoute.vehicle_note || "")}`
        : "Open 02 Routes &amp; Map to lock a primary corridor before departure."
    }
    ${stopList.length ? `<div style="margin-top:6px;"><strong>En-Route Halts:</strong> ${escapeHtml(stopList.join(" | "))}</div>` : ""}
  </div>

  ${
    replanState
      ? `<h2>Mid-Trip Adaptation (${escapeHtml(replanState.disruption || replanState.disruption_type || "Adapted")})</h2>
         <div class="box replan">
           <strong>${escapeHtml(replanState.action_title || "Adapted Plan")}</strong><br/>
           ${escapeHtml(replanState.summary || "")}
           ${
             Array.isArray(replanState.applied_changes) && replanState.applied_changes.length
               ? `<ul>${replanState.applied_changes.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>`
               : ""
           }
           ${replanState.custom_note_applied ? `<div><strong>Custom Request:</strong> ${escapeHtml(replanState.custom_note_applied)}</div>` : ""}
         </div>`
      : ""
  }

  ${
    liveDays.length
      ? `<h2>Day-by-Day Itinerary</h2>
         ${liveDays
           .map(
             (dp) => `<div class="box">
               <strong>Day ${escapeHtml(dp.day)}: ${escapeHtml(dp.title)}${dp.adapted ? " [Adapted]" : ""}</strong>
               <span style="color:#3B5250;"> (${escapeHtml(dp.best_hours || "")} | Rush: ${escapeHtml(dp.rush_level || "Moderate")})</span>
               <ul>${(dp.stops || dp.activities || []).map((st) => `<li>${escapeHtml(st)}</li>`).join("")}</ul>
               ${dp.advisory ? `<div style="color:#1B5E3F;font-size:12px;">${escapeHtml(dp.advisory)}</div>` : ""}
             </div>`
           )
           .join("")}`
      : ""
  }

  <h2>Budget &amp; Group Split (${escapeHtml(currency)})</h2>
  <div class="box">
    ${
      passBudgetCapPpInr
        ? `<div><strong>Budget Cap:</strong> ${escapeHtml(formatMoney(passBudgetCapPpInr))} / person (${escapeHtml(passMatchedTier)})</div>`
        : ""
    }
    ${
      liveBudget?.totalInr > 0
        ? `<strong>${escapeHtml(passMatchedTier)}:</strong> ${escapeHtml(formatMoney(liveBudget.totalInr))} total (${escapeHtml(formatMoney(liveBudget.perPersonInr))} / person) | ${escapeHtml(liveBudget.roomsNeeded)} room(s) | ${escapeHtml(liveBudget.vehicleRecommendation)}<br/>`
        : ""
    }
    ${
      settlement
        ? `Logged Expenses: ${escapeHtml(formatMoney(settlement.total_spent_inr))} | Equal Share: ${escapeHtml(formatMoney(settlement.equal_share_inr))}`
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

  ${
    liveStays.length || meetupResult?.recommended
      ? `<h2>Recommended Stays &amp; Rally Hub</h2>
         <div class="box">
           ${
             liveStays.length
               ? `<ul>${liveStays
                   .slice(0, 4)
                   .map((s) => {
                     const sAmt = Number(s.stay_inr || s.per_night_inr || 0);
                     return `<li><strong>${escapeHtml(s.name)}</strong> - ${sAmt > 0 ? `${escapeHtml(formatMoney(sAmt))} / night` : `${escapeHtml(formatMoney(s.meal_inr || 240))} / meal`}</li>`;
                   })
                   .join("")}</ul>`
               : ""
           }
           ${
             meetupResult?.recommended
               ? `<div><strong>Fair Meet-Up Hub:</strong> ${escapeHtml(meetupResult.recommended.name)}${meetupResult.recommended.area ? ` (${escapeHtml(meetupResult.recommended.area)})` : ""} - Avg ${escapeHtml(meetupResult.recommended.avg_eta_min)} min</div>`
               : ""
           }
         </div>`
      : ""
  }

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

  <h2>Regional Emergency Helplines</h2>
  <div class="box">
    Emergency All-in-One: <strong>112</strong> | Tourist Helpline: <strong>1363</strong> | Ambulance: <strong>108 / 102</strong> | Siliguri Police: <strong>0353-2662210</strong> | Sikkim Control: <strong>1070</strong>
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
    ? "bg-[#1B5E3F]"
    : outlookLower.includes("cloud")
    ? "bg-[#B83227]"
    : "bg-[#C97A1B]";

  return (
    <div className="space-y-6 text-[#132625]">
      {/* Shared Trip Room Card */}
      <div className="pothik-plate group rounded-2xl p-5 sm:p-6">
        <TeaLeafCorner position="top-right" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="pothik-eyebrow">TRIP ROOM &amp; CREW SYNC</p>
              <div className="mt-1 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#C97A1B]" />
                <h2 className="font-display text-xl font-bold tracking-tight text-[#132625]">
                  Shared Trip Room &amp; Crew Sync
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#3B5250]">
                Share one room code for <span className="font-semibold text-[#132625]">{destination}</span> so friends see the same checklist and expenses.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-num inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E3F]">
                <LivePulseBeacon
                  active={hasLiveRoom}
                  tone={hasLiveRoom ? "forest" : "gold"}
                  size="sm"
                />
                {connectedPeers} live
              </span>
              <span className="font-mono-num rounded-md border border-[#132625]/15 bg-[#F1ECE1] px-2.5 py-1 text-xs font-bold text-[#132625]">
                {displayedRoomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-[#132625]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#132625] transition-colors duration-200 hover:border-[#132625]/30 hover:bg-[#F1ECE1] cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-[#1B5E3F]" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleCreateRoom}
              className="pothik-btn-primary inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#132625] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Users className="h-3.5 w-3.5 text-[#C97A1B]" />
              )}
              <span>{isPersistedRoom ? "Create New Room Code" : "Create Shared Room"}</span>
            </button>

            <span className="text-xs text-[#3B5250]">
              Active crew: {members.map((m) => m.name).join(", ")}
            </span>
          </div>

          <form onSubmit={handleJoinRoom} className="mt-4 flex flex-col gap-2.5 border-t border-[#132625]/10 pt-4 sm:grid sm:grid-cols-4 sm:gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Room code (e.g. DAR-4821)"
              className="font-mono-num min-h-[44px] rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-sm uppercase text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Your name (optional to view)"
              className="min-h-[44px] rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-sm text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={joinOrigin}
              onChange={(e) => setJoinOrigin(e.target.value)}
              placeholder="Starting town"
              className="min-h-[44px] rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-sm text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="pothik-btn-primary min-h-[44px] rounded-lg bg-[#C97A1B] px-3 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#A86515] disabled:opacity-60 cursor-pointer"
            >
              Join / Load Room
            </button>
          </form>

          {statusMessage && (
            <div className="mt-3 rounded-lg border border-[#1B5E3F]/25 bg-[#F1ECE1] px-3.5 py-2 text-xs font-medium text-[#1B5E3F]">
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
      </div>

      {/* Fair Meet-Up & Group Rally Hub */}
      <div className="pothik-plate group rounded-2xl p-5 sm:p-6">
        <TeaLeafCorner position="top-right" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="pothik-eyebrow">FAIR MEET-UP &amp; RALLY</p>
              <div className="mt-1 flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[#C97A1B]" />
                <h3 className="font-display text-lg font-bold tracking-tight text-[#132625]">
                  Fair Meet-Up &amp; Rally Point
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#3B5250]">
                Find a fair midpoint for friends coming from different towns.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenMeetup}
              className="pothik-btn-primary inline-flex min-h-[44px] w-full sm:w-auto shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#C97A1B] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#A86515]"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>{meetupResult?.recommended ? "Recalculate Fair Meet-Up" : "Open Fair Meet-Up Solver"}</span>
            </button>
          </div>

          {meetupResult?.recommended && (
            <div className="pothik-topo-surface mt-4 rounded-lg border border-[#1B5E3F]/25 bg-[#F1ECE1] p-4 text-xs">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-[#1B5E3F]">
                    Recommended Rally Hub
                  </div>
                  <div className="font-display mt-0.5 text-base font-bold text-[#132625]">
                    {meetupResult.recommended.name}
                  </div>
                  {meetupResult.recommended.area && (
                    <div className="text-xs text-[#3B5250]">
                      {meetupResult.recommended.area}
                    </div>
                  )}
                </div>

                <div className="font-mono-num text-right text-xs font-semibold text-[#132625]">
                  <span>Avg {meetupResult.recommended.avg_eta_min} min</span>
                  <span className="mx-1.5 text-[#132625]/35">·</span>
                  <span className="text-[#1B5E3F]">
                    Spread {meetupResult.recommended.eta_spread_min} min
                  </span>
                </div>
              </div>

              {Array.isArray(meetupResult.recommended.per_friend) &&
                meetupResult.recommended.per_friend.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#132625]/10 pt-3 text-xs text-[#132625]/85">
                    {meetupResult.recommended.per_friend.map((pf, idx) => (
                      <span key={`${pf.name || "friend"}-${idx}`} className="inline-flex items-center gap-1.5">
                        <Clock className="h-3 w-3 shrink-0 text-[#C97A1B]" />
                        <span className="font-semibold text-[#132625]">{pf.name}</span>
                        {pf.location ? ` (${pf.location})` : ""}:{" "}
                        <span className="font-mono-num font-semibold">{pf.eta_min} min</span>
                        {pf.approx_km != null ? (
                          <span className="font-mono-num text-[#3B5250]">({pf.approx_km} km)</span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      <BotanicalDivider label="Mountain Forecast & Permits" />

      {/* Live Weather, Elevation & Golden Window (Deep Pine-Slate Ledger Card) */}
      <div className="pothik-pine-ledger group rounded-2xl p-5 sm:p-6">
        <TopoContourCorner tone="light" />
        <div className="relative z-10">
          <div>
            <p className="pothik-eyebrow">WEATHER &amp; GOLDEN WINDOW</p>
            <div className="mt-1 flex items-center gap-2">
              <CloudSun className="h-4 w-4 text-[#C97A1B]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#FBF9F4]">
                Live Weather, Elevation &amp; Golden Window
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#FBF9F4]/75">
              Local temperatures, rain odds, cash to carry, and morning mountain visibility.
            </p>
          </div>

          {weatherLoading && !weatherData ? (
            <p className="mt-3 text-xs text-[#FBF9F4]/75">Checking mountain weather...</p>
          ) : weatherData ? (
            <div className="mt-4 space-y-4 text-xs">
              {/* Hairline-Divided 4-Cell Weather Strip */}
              <div className="grid grid-cols-2 divide-y divide-[#FBF9F4]/15 rounded-xl border border-[#FBF9F4]/15 bg-white/[0.06] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-[#FBF9F4]/70">Condition</div>
                  <div className="font-display mt-0.5 text-sm font-bold text-[#FBF9F4]">
                    {weatherData.condition}
                  </div>
                  <div className="font-mono-num mt-0.5 text-xs text-[#FBF9F4]/80">
                    {weatherData.min_temp_c}°C – {weatherData.max_temp_c}°C
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#FBF9F4]/70">
                    <Droplets className="h-3 w-3 text-[#C97A1B]" />
                    <span>Rain &amp; Wind</span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-sm font-bold text-[#FBF9F4]">
                    {weatherData.rain_probability_pct}% rain
                  </div>
                  <div className="font-mono-num mt-0.5 flex items-center gap-1 text-xs text-[#FBF9F4]/80">
                    <Wind className="h-3 w-3" />
                    <span>{weatherData.wind_kmh} km/h</span>
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-[#FBF9F4]/70">Elevation</div>
                  <div className="font-mono-num mt-0.5 text-sm font-bold text-[#FBF9F4]">
                    {Number(weatherData.elevation_m || 0).toLocaleString("en-IN")} m
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-[#C97A1B]">
                    {weatherData.destination}
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#FBF9F4]/70">
                    <Banknote className="h-3 w-3 text-[#C97A1B]" />
                    <span>Cash Buffer</span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-sm font-bold text-[#C97A1B]">
                    {formatMoney(weatherData.recommended_cash_buffer_inr)}
                  </div>
                  <div className="mt-0.5 text-xs text-[#FBF9F4]/75">per traveler</div>
                </div>
              </div>

              {weatherData.golden_window && (
                <div className="rounded-xl border border-[#C97A1B]/45 bg-[#C97A1B]/14 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#FBF9F4]">
                      <Sun className="h-4 w-4 text-[#C97A1B]" />
                      <span>
                        {weatherData.golden_window.has_kanchenjunga_view
                          ? "Kanchenjunga Golden Window"
                          : "Morning Scenic Window"}
                        :{" "}
                        <span className="font-mono-num text-[#C97A1B]">
                          {weatherData.golden_window.best_hours}
                        </span>
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FBF9F4]/90">
                      <span className={`h-1.5 w-1.5 rounded-full ${outlookDotColor}`} aria-hidden="true" />
                      {weatherData.golden_window.visibility_outlook}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#FBF9F4]/85">{weatherData.golden_window.tip}</p>
                </div>
              )}

              {Array.isArray(weatherData.packing_tips) && weatherData.packing_tips.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 text-xs text-[#FBF9F4]/80">
                  {weatherData.packing_tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[#FBF9F4]/75">
              Weather summary unavailable right now; packing list remains ready offline.
            </p>
          )}
        </div>
      </div>

      {/* Permits & Checkpost Advisories */}
      <div className="pothik-plate rounded-2xl p-5 sm:p-6">
        <div className="mb-3.5">
          <p className="pothik-eyebrow">PERMITS &amp; CHECKPOSTS</p>
          <div className="mt-1 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#B83227]" />
            <h3 className="font-display text-lg font-bold tracking-tight text-[#132625]">
              Regional Permits &amp; Checkpost Advisories
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#3B5250]">
            Checkpost papers, ID rules, and West Bengal–Sikkim cab handoffs.
          </p>
        </div>
        <div className="space-y-2.5">
          {permits.map((p, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[#B83227]/25 bg-[#F1ECE1]/70 px-4 py-2.5 text-xs"
            >
              <div className="font-semibold text-[#B83227]">{p.title}</div>
              <p className="mt-1 text-[#132625]">{p.requirement}</p>
              <p className="mt-0.5 text-[11px] text-[#3B5250]">Where: {p.where}</p>
            </div>
          ))}
        </div>
      </div>

      <BotanicalDivider label="Gear & Offline Pass" />

      {/* Hill Packing Checklist (overflow-visible for PothikSelect) */}
      <div className="pothik-paper-panel overflow-visible rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="pothik-eyebrow">PACKING READINESS</p>
            <div className="mt-1 flex items-center gap-2">
              <Backpack className="h-4 w-4 text-[#C97A1B]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#132625]">
                Before You Leave: Packing Checklist (
                <span className="font-mono-num">
                  {completedCount}/{checklist.length}
                </span>
                )
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#3B5250]">
              Layers and gear matched to season, elevation, and your group.
            </p>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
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
          <div className="mb-1.5 flex justify-between text-xs text-[#3B5250]">
            <span className="font-medium">Crew Readiness</span>
            <span className="font-mono-num font-bold text-[#1B5E3F]">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#132625]/10">
            <div
              className="h-full rounded-full bg-[#1B5E3F] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {Array.isArray(replanState?.packing_additions) && replanState.packing_additions.length > 0 && (
          <div className="mt-3.5 rounded-lg border border-[#C97A1B]/35 bg-white/75 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-[#8F5310]">
              Added for {replanState.disruption || replanState.disruption_type || "Adapted Plan"}:
            </span>{" "}
            <span className="text-[#132625]/85">
              {replanState.packing_additions.length}{" "}
              {replanState.packing_additions.length === 1 ? "item synced" : "items synced"} into your checklist below.
            </span>
          </div>
        )}

        <BotanicalDivider className="my-4" />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {checklist.map((item) => {
            const isReplanItem = Boolean(item.isReplanAddition || item.priority === "Adapted");
            const priorityColor =
              item.priority === "Mandatory"
                ? "text-[#B83227]"
                : item.priority === "Custom"
                ? "text-[#1B5E3F]"
                : "text-[#8F5310]";
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleToggleItem(item.id)}
                className={`flex min-h-[44px] w-full items-start justify-between gap-2.5 rounded-lg border p-3 text-left text-xs transition-colors duration-200 cursor-pointer ${
                  item.checked
                    ? "border-[#1B5E3F]/35 bg-[#1B5E3F]/[0.07]"
                    : isReplanItem
                    ? "border-[#C97A1B]/40 bg-[#FBF9F4] hover:border-[#C97A1B]"
                    : "border-[#132625]/12 bg-white/90 hover:border-[#132625]/30 hover:bg-white"
                }`}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {item.checked ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#1B5E3F]" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5250]/60" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={
                        item.checked
                          ? "line-through text-[#3B5250]"
                          : "font-semibold text-[#132625]"
                      }
                    >
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#3B5250]">{item.category}</div>
                  </div>
                </div>
                <span className={`shrink-0 text-[11px] font-semibold ${priorityColor}`}>
                  {item.priority}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleAddCustomItem} className="mt-3.5 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customItem}
            onChange={(e) => setCustomItem(e.target.value)}
            placeholder="Add custom item (e.g. Tripod, Trekking pole)"
            className="min-h-[44px] flex-1 rounded-lg border border-[#132625]/15 bg-[#FBF9F4] px-3 py-2 text-base sm:text-xs text-[#132625] transition-colors duration-200 focus:border-[#C97A1B] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="pothik-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg bg-[#132625] px-3.5 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#C97A1B]" />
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
      <div className="pothik-paper-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="pothik-eyebrow">TRIP PASS &amp; OFFLINE BRIEF</p>
            <div className="mt-1 flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#C97A1B]" />
              <h3 className="font-display text-lg font-bold tracking-tight text-[#132625]">
                Trip Pass &amp; Offline Brief
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#3B5250]">
              Branded Trip Pass with Pothik watermark, traveler roster, budget-synced summary, adapted itinerary, and warm journey wishes.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-wrap lg:items-center">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="pothik-tactile-btn inline-flex min-h-[44px] w-full lg:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors duration-200 hover:border-[#C97A1B] hover:bg-[#F1ECE1] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5 text-[#C97A1B]" />
              <span>Preview &amp; Share Link</span>
            </button>
            <button
              type="button"
              onClick={handleCopyTripSummary}
              className="pothik-tactile-btn inline-flex min-h-[44px] w-full lg:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors duration-200 hover:border-[#132625]/30 hover:bg-[#F1ECE1] cursor-pointer"
            >
              {summaryCopied ? (
                <Check className="h-3.5 w-3.5 text-[#1B5E3F]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#C97A1B]" />
              )}
              <span>{summaryCopied ? "Copied!" : "Copy trip summary"}</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="pothik-btn-primary pothik-tactile-btn sm:col-span-2 inline-flex min-h-[44px] w-full lg:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#132625] disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="h-4 w-4" />
              <span>{exportingPdf ? "Preparing PDF..." : "Download Trip Pass (PDF)"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintBrief}
              className="pothik-btn-primary pothik-tactile-btn inline-flex min-h-[44px] w-full lg:w-auto items-center justify-center gap-1.5 rounded-lg bg-[#132625] px-4 py-2 text-xs font-semibold text-[#FBF9F4] hover:bg-[#0D1B1A] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-[#C97A1B]" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadOfflineText}
              className="pothik-tactile-btn inline-flex min-h-[44px] w-full lg:w-auto items-center justify-center gap-1.5 rounded-lg border border-[#132625]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#132625] transition-colors duration-200 hover:border-[#132625]/30 hover:bg-[#F1ECE1] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#1B5E3F]" />
              <span>Download Offline (.txt)</span>
            </button>
          </div>
        </div>

        <BotanicalDivider className="my-4" />

        {/* Live Sync Preview Strip */}
        {(() => {
          const previewRoute =
            activeRoute ||
            (routePlan?.routes || []).find((r) => r.id === activeRouteId && !r.blocked) ||
            (routePlan?.routes || []).find((r) => r.is_recommended) ||
            (routePlan?.routes || [])[0] ||
            null;
          const previewKm = previewRoute?.distance_km ?? selectedOption?.distance_km ?? null;
          const previewParts = [
            destination,
            `${safeDays} ${safeDays === 1 ? "day" : "days"}`,
            `${members.length || 1} ${(members.length || 1) === 1 ? "traveler" : "travelers"}`,
            previewKm ? `${previewKm} km route` : null,
            syncedTripPassPayload?.budget_cap_per_person_inr
              ? `${formatMoney(syncedTripPassPayload.budget_cap_per_person_inr)}/pax cap`
              : null,
            syncedTripPassPayload?.generated_by
              ? `By ${syncedTripPassPayload.generated_by}`
              : null,
            replanState ? "Adapted plan included" : null,
            currency !== "INR" ? `INR / ${currency}` : "INR",
          ].filter(Boolean);
          return (
            <div className="font-mono-num rounded-lg border border-[#132625]/10 bg-white/75 px-3.5 py-2 text-[11px] font-medium text-[#132625]/85">
              Synced: {previewParts.join(" · ")}
            </div>
          );
        })()}

        {(summaryCopied || pdfSuccess) && (
          <div
            role="status"
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#1B5E3F]/25 bg-white px-3 py-1.5 text-xs font-medium text-[#1B5E3F]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{pdfSuccess || "Trip summary copied to clipboard."}</span>
          </div>
        )}
      </div>

      <SharePreviewModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        tripData={
          syncedTripPassPayload || {
            origin: defaultOrigin,
            destination,
            region: selectedOption?.region,
            days: safeDays,
            travelers: Math.max(1, members.length || 1),
            room_code: displayedRoomCode,
            per_person_inr: budgetSnapshot?.perPersonInr ?? selectedOption?.per_person_inr,
            matched_tier_label: budgetSnapshot?.tierLabel || selectedOption?.matched_tier_label,
            route_name: activeRoute?.name,
          }
        }
      />
    </div>
  );
}
