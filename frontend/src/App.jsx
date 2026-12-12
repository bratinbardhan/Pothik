import { useEffect, useMemo, useRef, useState } from 'react';
import ExploreTab from './components/ExploreTab';
import RouteLiveTab from './components/RouteLiveTab';
import BudgetSplitTab from './components/BudgetSplitTab';
import CrewPackTab from './components/CrewPackTab';
import PothikMap from './components/PothikMap';
import ErrorBoundary from './components/ErrorBoundary';
import ExplainableDrawer from './components/ExplainableDrawer';
import AccessibilityDrawer from './components/AccessibilityDrawer';
import AuthModal from './components/AuthModal';
import HeroLanding from './components/HeroLanding';
import CherryBlossomBg from './components/CherryBlossomBg';
import MountainFooter from './components/MountainFooter';
import NerWaveDivider from './components/NerWaveDivider';
import { DesktopSidebarNav, MobileBottomNav } from './components/WorkspaceNav';
import { FairMeetupModal, SosEmergencyModal } from './components/DockedUtilities';
import { RushBadge } from './components/SemanticBadges';
import { usePreferences } from './context/PreferencesContext';
import {
  checkBackendHealth,
  getCurrentUser,
  getDestinations,
  getItineraryDetails,
  getRoomWebSocketUrl,
  logoutUser,
  planByBudget,
  planByVibe,
  planCorridorRoutes,
  recalculateBudget,
  recordTrendingPick,
} from './api';
import {
  AlertTriangle,
  Backpack,
  ChevronDown,
  ChevronUp,
  Compass,
  Map as MapIcon,
  MapPin,
  Navigation,
  Radio,
  Wallet,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'pothik_offline_pass_v1';
const AUTH_STORAGE_KEY = 'pothik_auth_v1';
const LIVE_LOC_STORAGE_KEY = 'pothik_live_loc_v1';

const DEFAULT_LIVE_LOCATION = {
  label: 'Siliguri, West Bengal',
  locality: 'Siliguri',
  city: 'Siliguri',
  state: 'West Bengal',
  lat: 26.7271,
  lng: 88.3953,
  isGps: false,
};

function hasFiniteCoord(lat, lng) {
  return (
    lat !== null &&
    lat !== undefined &&
    lat !== '' &&
    lng !== null &&
    lng !== undefined &&
    lng !== '' &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  );
}

function readLiveLocationCache() {
  try {
    const raw = localStorage.getItem(LIVE_LOC_STORAGE_KEY);
    if (!raw) return DEFAULT_LIVE_LOCATION;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !hasFiniteCoord(parsed.lat, parsed.lng)) {
      return DEFAULT_LIVE_LOCATION;
    }
    return {
      label: String(parsed.label || parsed.city || DEFAULT_LIVE_LOCATION.label),
      locality: String(parsed.locality || parsed.city || DEFAULT_LIVE_LOCATION.locality),
      city: String(parsed.city || parsed.locality || DEFAULT_LIVE_LOCATION.city),
      state: String(parsed.state || DEFAULT_LIVE_LOCATION.state),
      lat: Number(parsed.lat),
      lng: Number(parsed.lng),
      isGps: Boolean(parsed.isGps),
    };
  } catch {
    return DEFAULT_LIVE_LOCATION;
  }
}

function readAuthCache() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return { token: '', user: null };
    const parsed = JSON.parse(raw);
    return {
      token: typeof parsed?.token === 'string' ? parsed.token : '',
      user: parsed?.user && typeof parsed.user === 'object' ? parsed.user : null,
    };
  } catch {
    return { token: '', user: null };
  }
}

function readOfflineCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

const FALLBACK_DESTINATIONS = [
  {
    id: 'siliguri',
    name: 'Siliguri',
    region: 'North Bengal Foothills',
    lat: 26.7271,
    lng: 88.3953,
    elevation_m: 122,
    best_months: 'Oct-May',
    weekday_rush: 'Moderate',
    weekend_rush: 'High',
    min_budget_per_day_inr: 1100,
    permit_required: false,
    permit_notes: 'No permit required. Primary rail/road gateway.',
    wb_sk_border_note: 'WB plates operate freely; switch at Rangpo/Melli for Sikkim.',
    summary: 'Primary gateway to Darjeeling, Kalimpong, Dooars, and Sikkim.',
  },
  {
    id: 'darjeeling',
    name: 'Darjeeling',
    region: 'Darjeeling Hills',
    lat: 27.041,
    lng: 88.2663,
    elevation_m: 2042,
    best_months: 'Mar-May, Oct-Dec',
    weekday_rush: 'Moderate',
    weekend_rush: 'Peak',
    min_budget_per_day_inr: 1800,
    permit_required: false,
    permit_notes: 'No permit for town sightseeing.',
    wb_sk_border_note: 'Within WB; handoff at Melli/Singla for West Sikkim.',
    summary: 'Himalayan ridge town with Tiger Hill, Chowrasta, and tea estates.',
  },
  {
    id: 'gangtok',
    name: 'Gangtok',
    region: 'East Sikkim',
    lat: 27.3314,
    lng: 88.6138,
    elevation_m: 1650,
    best_months: 'Mar-Jun, Oct-Dec',
    weekday_rush: 'Moderate',
    weekend_rush: 'Peak',
    min_budget_per_day_inr: 2000,
    permit_required: true,
    permit_notes: 'Nathula/Tsomgo permits require non-Aadhaar ID (Voter ID/Passport/DL).',
    wb_sk_border_note: 'Strict WB/SK taxi union boundary at Rangpo.',
    summary: 'Sikkim capital with MG Marg, Rumtek Monastery, and alpine excursions.',
  },
];

const CORE_TABS = [
  {
    id: 'explore',
    label: '01 Discover',
    icon: Compass,
    title: 'Discover Hill Hubs & Vibe Matches',
    description:
      'Handpicked hill towns and forest stays around Siliguri, sized to your budget.',
  },
  {
    id: 'route',
    label: '02 Routes & Map',
    icon: MapIcon,
    title: 'Journey Routes, Live Map & Day Plan',
    description:
      'Compare main hill highways with landslide bypasses, roadside halts, stays, and daily plans.',
  },
  {
    id: 'budget',
    label: '03 Budget & Split',
    icon: Wallet,
    title: 'Group Budget Planner & Fair Expense Split',
    description:
      'Balance shared cabs and rooms against meals, then split group bills evenly.',
  },
  {
    id: 'crew',
    label: '04 Crew & Care',
    icon: Backpack,
    title: 'Shared Trip Room, Weather & Offline Brief',
    description:
      'Sync one room code across phones, check Bengal and Sikkim permits, and save your Trip Pass.',
  },
];

function normalizeHeroOption(raw, idx = 0, ctx = {}) {
  const safeDays = Math.max(1, Number(ctx?.days) || 3);
  const safePax = Math.max(1, Number(ctx?.travelers) || 2);
  const lat = Number(raw?.lat ?? raw?.latitude ?? raw?.coordinates?.lat ?? raw?.coords?.[0]);
  const lng = Number(raw?.lng ?? raw?.lon ?? raw?.longitude ?? raw?.coordinates?.lng ?? raw?.coords?.[1]);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const costInputs = raw?.cost_inputs || {};
  const destName = raw?.destination_name || raw?.name || raw?.destination || `Option ${idx + 1}`;
  const ppDay = Number(raw?.approx_per_person_day_inr || 0);

  const estimatedTotalRaw =
    raw?.estimated_total_inr ??
    raw?.total_cost_inr ??
    raw?.total_trip_inr ??
    (ppDay > 0 ? Math.round(ppDay * safeDays * safePax) : 0);
  const perPersonRaw =
    raw?.per_person_inr ??
    raw?.estimated_per_person_inr ??
    raw?.cost_per_person_inr ??
    (ppDay > 0 ? Math.round(ppDay * safeDays) : 0);

  const whyRaw = raw?.why_chosen ?? raw?.why_trending ?? raw?.reason ?? raw?.rationale ?? raw?.summary ?? '';
  const whyText = Array.isArray(whyRaw) ? whyRaw.join(' ') : String(whyRaw);

  return {
    ...raw,
    _key: raw?.option_id || raw?.id || raw?.destination_id || `${destName}-${idx}`,
    destination_id:
      raw?.destination_id ||
      raw?.id ||
      String(destName)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_'),
    destination_name: destName,
    region: raw?.region || raw?.corridor || 'North Bengal / Sikkim',
    elevation_m: raw?.elevation_m ?? raw?.elevation ?? null,
    rush_level: raw?.rush_level || raw?.rush_summary || raw?.crowd_level || 'Moderate',
    fit_badge:
      raw?.fit_label ||
      raw?.budget_status ||
      raw?.budget_fit ||
      raw?.badge ||
      raw?.pulse_tag ||
      (raw?.within_budget === false ? 'Stretch Fit' : 'Budget Fit'),
    within_budget: raw?.within_budget !== false,
    estimated_total_inr: Number.isFinite(Number(estimatedTotalRaw)) ? Number(estimatedTotalRaw) : 0,
    per_person_inr: Number.isFinite(Number(perPersonRaw)) ? Number(perPersonRaw) : 0,
    why_chosen: whyText || 'Sized well for your budget, trip length, and hill drive.',
    permit_note:
      raw?.permit_note ||
      raw?.border_note ||
      (raw?.permit_required ? raw?.permit_notes || 'Inner Line / regional permit required.' : ''),
    lat: hasCoords ? lat : null,
    lng: hasCoords ? lng : null,
    base_daily_stay_inr: Number(costInputs?.base_daily_stay_inr ?? raw?.base_daily_stay_inr ?? 1800),
    base_daily_food_per_person_inr: Number(
      costInputs?.base_daily_food_per_person_inr ?? raw?.base_daily_food_per_person_inr ?? 600
    ),
    base_daily_transport_inr: Number(
      costInputs?.base_daily_transport_inr ?? raw?.base_daily_transport_inr ?? 2400
    ),
    base_activities_per_person_inr: Number(
      costInputs?.base_activities_per_person_inr ?? raw?.base_activities_per_person_inr ?? 350
    ),
  };
}

function resizeMemberList(prevMembers, targetCount, defaultOrigin = 'Siliguri', maxCap = 20) {
  const safeCount = Math.max(1, Math.min(maxCap, Number(targetCount) || 1));
  const baseList =
    Array.isArray(prevMembers) && prevMembers.length > 0
      ? prevMembers
      : [{ name: 'You', origin: defaultOrigin || 'Siliguri' }];
  if (baseList.length === safeCount) return baseList;
  if (baseList.length > safeCount) {
    return baseList.slice(0, safeCount);
  }
  const next = [...baseList];
  while (next.length < safeCount) {
    next.push({
      name: `Traveler ${next.length + 1}`,
      origin: defaultOrigin || 'Siliguri',
    });
  }
  return next;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('explore');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [liveLocation, setLiveLocation] = useState(() => readLiveLocationCache());
  const [activeOrigin, setActiveOrigin] = useState(
    () => readLiveLocationCache().city || 'Siliguri'
  );
  const [originCoords, setOriginCoords] = useState(() => {
    const loc = readLiveLocationCache();
    return hasFiniteCoord(loc.lat, loc.lng)
      ? { lat: Number(loc.lat), lng: Number(loc.lng) }
      : { lat: DEFAULT_LIVE_LOCATION.lat, lng: DEFAULT_LIVE_LOCATION.lng };
  });
  const [destCoords, setDestCoords] = useState(null);
  const [authToken, setAuthToken] = useState(() => readAuthCache().token);
  const [authUser, setAuthUser] = useState(() => readAuthCache().user);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [destinations, setDestinations] = useState([]);
  const [selectedDest, setSelectedDest] = useState(null);
  const [, setApiStatus] = useState('connecting');
  const [, setApiHealth] = useState({ status: 'checking', seedCount: 0 });
  const [meetupOpen, setMeetupOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [meetupResult, setMeetupResult] = useState(null);
  const [activeSos, setActiveSos] = useState(null);
  const [liveMapVisible, setLiveMapVisible] = useState(false);
  const [liveMapCollapsed, setLiveMapCollapsed] = useState(false);
  const [connectedPeers, setConnectedPeers] = useState(1);

  const [tripOptions, setTripOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(
    () =>
      readOfflineCache().selectedOption ?? {
        destination_id: 'darjeeling',
        destination_name: 'Darjeeling',
        region: 'Darjeeling Hills',
        elevation_m: 2042,
        rush_level: 'Moderate',
        lat: 27.041,
        lng: 88.2663,
        estimated_total_inr: 11400,
        per_person_inr: 3800,
        within_budget: true,
        fit_badge: 'Starter Plan',
        why_chosen:
          'Classic Siliguri weekend run with cozy stays, shared rides, and tea-estate stops.',
        permit_required: false,
        permit_note:
          'Standard government ID sufficient for Darjeeling town; carry voter ID or passport if crossing toward Sikkim.',
        base_daily_stay_inr: 1800,
        base_daily_food_per_person_inr: 600,
        base_daily_transport_inr: 2400,
        base_activities_per_person_inr: 300,
      }
  );
  const [tripDays, setTripDays] = useState(() => {
    const d = Number(readOfflineCache().tripDays);
    return Number.isFinite(d) && d >= 1 ? d : 3;
  });
  const [members, setMembers] = useState(() => {
    const m = readOfflineCache().members;
    const valid = Array.isArray(m)
      ? m.filter((item) => item && typeof item.name === 'string' && item.name.trim())
      : [];
    return valid.length > 0
      ? valid
      : [
          { name: 'You', origin: 'Siliguri' },
          { name: 'Friend 1', origin: 'Siliguri' },
        ];
  });
  const [activeRoomCode, setActiveRoomCode] = useState(() => {
    const c = readOfflineCache().activeRoomCode;
    return typeof c === 'string' && c.trim() ? c.trim().toUpperCase() : 'LOCAL-DRAFT';
  });
  const [, setOfflineCached] = useState(false);
  const [, setMapFocus] = useState(null);
  const [routePlan, setRoutePlan] = useState(() => readOfflineCache().routePlan ?? null);
  const [activeRouteId, setActiveRouteId] = useState(() => {
    const r = readOfflineCache().activeRouteId;
    return typeof r === 'string' ? r : '';
  });
  const [enroutePins, setEnroutePins] = useState(
    () => readOfflineCache().itineraryDetails?.enroute_pins ?? []
  );
  const [itineraryDetails, setItineraryDetails] = useState(() => readOfflineCache().itineraryDetails ?? null);
  const [budgetResult, setBudgetResult] = useState(null);
  const [roomSyncTick, setRoomSyncTick] = useState(0);
  const [explainOpen, setExplainOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);

  const {
    formatMoney,
    narrationEnabled,
    speakText,
  } = usePreferences();

  const wsRef = useRef(null);
  const lastRemoteSnapshotRef = useRef('');
  const latestSyncStateRef = useRef({ members, tripDays, selectedOption });
  latestSyncStateRef.current = { members, tripDays, selectedOption };
  const routePlanDestRef = useRef('');
  routePlanDestRef.current = String(routePlan?.destination || '').trim().toLowerCase();
  const routeFetchSeqRef = useRef(0);
  const latestRouteContextRef = useRef({
    originCoords,
    destCoords,
    selectedOption,
    travelers: members.length,
  });
  latestRouteContextRef.current = {
    originCoords,
    destCoords,
    selectedOption,
    travelers: members.length,
  };

  useEffect(() => {
    try {
      localStorage.setItem(LIVE_LOC_STORAGE_KEY, JSON.stringify(liveLocation));
    } catch {
      // ignore storage errors
    }
  }, [liveLocation]);

  useEffect(() => {
    let cancelled = false;

    async function loadDestinations() {
      try {
        const data = await getDestinations();
        const list =
          Array.isArray(data?.destinations) && data.destinations.length > 0
            ? data.destinations
            : FALLBACK_DESTINATIONS;
        if (!cancelled) {
          setDestinations(list);
          setSelectedDest((prev) => {
            if (prev) return prev;
            const targetName = String(
              selectedOption?.destination_name || 'Darjeeling'
            ).toLowerCase();
            return (
              list.find((d) => String(d.name || '').toLowerCase() === targetName) ||
              list[0] ||
              null
            );
          });
          setApiStatus('connected');
        }
      } catch {
        if (!cancelled) {
          setDestinations(FALLBACK_DESTINATIONS);
          setSelectedDest((prev) => prev || FALLBACK_DESTINATIONS[0]);
          setApiStatus('fallback');
        }
      }
    }

    loadDestinations();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function pollHealth() {
      try {
        const data = await checkBackendHealth();
        if (!cancelled) {
          const isOk = data?.status === 'ok';
          setApiHealth({
            status: isOk ? 'ready' : 'offline',
            seedCount: Number(data?.seed_destinations || 0),
          });
        }
      } catch {
        if (!cancelled) {
          setApiHealth({ status: 'offline', seedCount: 0 });
        }
      }
    }

    pollHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!authToken) return undefined;
    let cancelled = false;

    async function validateAuthSession() {
      try {
        const res = await getCurrentUser(authToken);
        if (cancelled) return;
        const user = res?.user || null;
        if (user) {
          setAuthUser(user);
          if (user.home_city) {
            let hasSavedLiveLoc = false;
            try {
              hasSavedLiveLoc = Boolean(localStorage.getItem(LIVE_LOC_STORAGE_KEY));
            } catch {
              hasSavedLiveLoc = false;
            }
            if (!hasSavedLiveLoc) {
              setActiveOrigin(user.home_city);
            }
          }
          try {
            localStorage.setItem(
              AUTH_STORAGE_KEY,
              JSON.stringify({ token: authToken, user })
            );
          } catch {
            // ignore storage errors
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('not authenticated') || msg.includes('401')) {
          setAuthToken('');
          setAuthUser(null);
          try {
            localStorage.removeItem(AUTH_STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
        }
      }
    }

    validateAuthSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function syncRoutesAndItinerary(
    originName,
    destName,
    daysCount,
    budgetTotalInr,
    coords = {}
  ) {
    const reqId = ++routeFetchSeqRef.current;
    const ctx = latestRouteContextRef.current;
    const safeOrigin = originName || 'Siliguri';
    const safeDest = destName || 'Darjeeling';
    const safeDays = Math.max(1, Number(daysCount) || 3);
    const safeBudget = Math.max(1000, Number(budgetTotalInr) || 12000);
    const safePax = Math.max(1, Number(coords?.travelers ?? ctx.travelers) || 2);

    const origLat = coords?.originLat !== undefined ? coords.originLat : ctx.originCoords?.lat;
    const origLng = coords?.originLng !== undefined ? coords.originLng : ctx.originCoords?.lng;
    const destLat =
      coords?.destLat !== undefined
        ? coords.destLat
        : ctx.selectedOption?.lat ?? ctx.destCoords?.lat;
    const destLng =
      coords?.destLng !== undefined
        ? coords.destLng
        : ctx.selectedOption?.lng ?? ctx.destCoords?.lng;

    const [routesRes, detailsRes] = await Promise.allSettled([
      planCorridorRoutes({
        origin: safeOrigin,
        destination: safeDest,
        blocked_corridor_id: null,
        ...(hasFiniteCoord(origLat, origLng)
          ? { origin_lat: Number(origLat), origin_lng: Number(origLng) }
          : {}),
        ...(hasFiniteCoord(destLat, destLng)
          ? { dest_lat: Number(destLat), dest_lng: Number(destLng) }
          : {}),
      }),
      getItineraryDetails({
        origin: safeOrigin,
        destination: safeDest,
        days: safeDays,
        budget_inr: safeBudget,
        food_pref: 'All',
        stay_and_dine_only: false,
        travelers: safePax,
        ...(hasFiniteCoord(origLat, origLng)
          ? { origin_lat: Number(origLat), origin_lng: Number(origLng) }
          : {}),
        ...(hasFiniteCoord(destLat, destLng)
          ? { dest_lat: Number(destLat), dest_lng: Number(destLng) }
          : {}),
      }),
    ]);

    if (reqId !== routeFetchSeqRef.current) return;

    if (routesRes.status === 'fulfilled' && routesRes.value) {
      setRoutePlan(routesRes.value);
      if (routesRes.value.active_route_id) {
        setActiveRouteId(routesRes.value.active_route_id);
      } else if (Array.isArray(routesRes.value.routes) && routesRes.value.routes[0]?.id) {
        setActiveRouteId(routesRes.value.routes[0].id);
      }
      const resolvedDest = routesRes.value.destination_resolved;
      if (resolvedDest && hasFiniteCoord(resolvedDest.lat, resolvedDest.lng)) {
        const rLat = Number(resolvedDest.lat);
        const rLng = Number(resolvedDest.lng);
        setSelectedOption((prev) => {
          if (!prev) return prev;
          const sameDest =
            String(prev.destination_name || '').trim().toLowerCase() ===
            safeDest.trim().toLowerCase();
          if (sameDest && !hasFiniteCoord(prev.lat, prev.lng)) {
            return { ...prev, lat: rLat, lng: rLng };
          }
          return prev;
        });
      }
    }

    if (detailsRes.status === 'fulfilled' && detailsRes.value) {
      setItineraryDetails(detailsRes.value);
      setEnroutePins(detailsRes.value.enroute_pins || []);
    }
  }

  useEffect(() => {
    const destinationName = selectedOption?.destination_name || 'Darjeeling';
    const originName = activeOrigin || 'Siliguri';
    const safeDays = Math.max(1, Number(tripDays) || 3);
    const safeBudget = Math.max(1000, Number(selectedOption?.estimated_total_inr) || 12000);

    syncRoutesAndItinerary(originName, destinationName, safeDays, safeBudget);
  }, [
    activeOrigin,
    originCoords?.lat,
    originCoords?.lng,
    selectedOption?.destination_name,
    destCoords?.lat,
    destCoords?.lng,
    tripDays,
    members.length,
  ]);

  useEffect(() => {
    if (activeSos) {
      setLiveMapVisible(true);
      setLiveMapCollapsed(false);
    }
  }, [activeSos]);

  useEffect(() => {
    const wsUrl = getRoomWebSocketUrl(activeRoomCode);
    let ws;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;
    } catch {
      return undefined;
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg?.type === 'ROOM_PRESENCE') {
          setConnectedPeers(Math.max(1, Number(msg.connected_peers || 1)));
          return;
        }
        if (msg?.type === 'ROOM_STATE_SYNC') {
          const current = latestSyncStateRef.current;
          const nextMembers =
            Array.isArray(msg.members) && msg.members.length > 0 ? msg.members : current.members;
          const nextDays = msg.tripDays
            ? Math.max(1, Number(msg.tripDays) || 1)
            : current.tripDays;
          const nextOption =
            msg.selectedOption !== undefined ? msg.selectedOption : current.selectedOption;

          lastRemoteSnapshotRef.current = JSON.stringify({
            members: nextMembers,
            tripDays: nextDays,
            selectedOption: nextOption,
          });

          if (Array.isArray(msg.members) && msg.members.length > 0) {
            setMembers(msg.members);
          }
          if (msg.tripDays) {
            setTripDays(nextDays);
          }
          if (msg.selectedOption !== undefined) {
            const nextDestLower = String(msg.selectedOption?.destination_name || '')
              .trim()
              .toLowerCase();
            if (
              nextDestLower &&
              routePlanDestRef.current &&
              nextDestLower !== routePlanDestRef.current
            ) {
              setRoutePlan(null);
              setActiveRouteId('');
              setEnroutePins([]);
              setItineraryDetails(null);
              setBudgetResult(null);
            }
            setSelectedOption(msg.selectedOption);
            const lat = Number(msg.selectedOption?.lat);
            const lng = Number(msg.selectedOption?.lng);
            if (Number.isFinite(lat) && Number.isFinite(lng)) {
              setMapFocus({ lat, lng });
            }
          }
          if (msg.syncEvent === 'expenses' || msg.syncEvent === 'checklist') {
            setRoomSyncTick((t) => t + 1);
          }
          return;
        }
        if (msg?.type === 'SOS_TRIGGERED') {
          setActiveSos(msg);
          try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              gain.gain.setValueAtTime(0.08, ctx.currentTime);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.18);
            }
          } catch {
            // ignore audio playback restrictions
          }
          return;
        }
        if (msg?.type === 'SOS_RESOLVED') {
          setActiveSos(null);
        }
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };

    return () => {
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
  }, [activeRoomCode]);

  useEffect(() => {
    const snapshot = JSON.stringify({ members, tripDays, selectedOption });
    if (snapshot === lastRemoteSnapshotRef.current) {
      return;
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'ROOM_STATE_SYNC',
            members,
            tripDays,
            selectedOption,
          })
        );
      } catch {
        // ignore send errors
      }
    }
  }, [members, tripDays, selectedOption]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          selectedOption,
          tripDays,
          members,
          activeRoomCode,
          routePlan,
          activeRouteId,
          itineraryDetails,
        })
      );
      setOfflineCached(true);
    } catch {
      setOfflineCached(false);
    }
  }, [selectedOption, tripDays, members, activeRoomCode, routePlan, activeRouteId, itineraryDetails]);

  function notifyPeerSync(syncEvent) {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'ROOM_STATE_SYNC',
            syncEvent,
            members,
            tripDays,
            selectedOption,
          })
        );
      } catch {
        // ignore send errors
      }
    }
  }

  const currentTabMeta = useMemo(
    () => CORE_TABS.find((tab) => tab.id === activeTab) || CORE_TABS[0],
    [activeTab]
  );

  const prevTabRef = useRef(activeTab);
  const narrationCtxRef = useRef(null);
  narrationCtxRef.current = {
    narrationEnabled,
    speakText,
    formatMoney,
    selectedOption,
    selectedDest,
    members,
    activeOrigin,
    tripDays,
    budgetResult,
    currentTabMeta,
  };

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    const ctx = narrationCtxRef.current;
    if (!ctx?.narrationEnabled) return;

    const dest = ctx.selectedOption?.destination_name || ctx.selectedDest?.name || 'Darjeeling';
    const paxCount = Math.max(1, ctx.members?.length || 1);
    const estTotal = Number(ctx.budgetResult?.total_trip_inr || ctx.selectedOption?.estimated_total_inr || 0);
    const estPerPax = Number(ctx.budgetResult?.per_person_inr || ctx.selectedOption?.per_person_inr || 0);
    const estPart =
      estTotal > 0
        ? ` Total estimate ${ctx.formatMoney(estTotal)}${estPerPax > 0 ? `, or ${ctx.formatMoney(estPerPax)} per person` : ''}.`
        : '';

    const tabLines = {
      explore: `Opened Discover Destinations for ${dest}. Compare hill hubs and trip vibes for ${paxCount} ${paxCount === 1 ? 'traveler' : 'travelers'}.`,
      route: `Opened Routes and Map for ${dest} from ${ctx.activeOrigin || 'Siliguri'}, spanning ${ctx.tripDays} ${ctx.tripDays === 1 ? 'day' : 'days'}.`,
      budget: `Opened Budget Calculator for ${dest} with ${paxCount} ${paxCount === 1 ? 'traveler' : 'travelers'}.${estPart}`,
      crew: `Opened Crew and Care for ${dest}. Review packing checklists, weather, permits, and nearby hospitals.`,
    };
    ctx.speakText(tabLines[activeTab] || `Opened ${ctx.currentTabMeta.title}.`);
  }, [activeTab]);

  function handleOptionsGenerated(options, meta) {
    setTripOptions(Array.isArray(options) ? options : []);
    if (meta?.days) {
      setTripDays(Math.max(1, Number(meta.days) || 1));
    }
    if (meta?.travelers) {
      setMembers((prev) => resizeMemberList(prev, meta.travelers, meta.origin || 'Siliguri'));
    }
  }

  function clearStaleRouteStateIfDestChanged(nextDestName) {
    const cleanNext = String(nextDestName || '').trim().toLowerCase();
    const cleanRouteDest = String(routePlan?.destination || '').trim().toLowerCase();
    if (cleanNext && cleanRouteDest && cleanNext !== cleanRouteDest) {
      setRoutePlan(null);
      setActiveRouteId('');
      setEnroutePins([]);
      setItineraryDetails(null);
      setBudgetResult(null);
    }
  }

  function handleSelectOption(opt, meta) {
    clearStaleRouteStateIfDestChanged(opt?.destination_name);
    setSelectedOption(opt);
    if (meta?.days) {
      setTripDays(Math.max(1, Number(meta.days) || 1));
    }
    if (meta?.travelers) {
      setMembers((prev) => resizeMemberList(prev, meta.travelers, meta.origin || 'Siliguri'));
    }
    if (hasFiniteCoord(meta?.originLat, meta?.originLng)) {
      setOriginCoords({ lat: Number(meta.originLat), lng: Number(meta.originLng) });
    }
    const lat = Number(opt?.lat);
    const lng = Number(opt?.lng);
    if (hasFiniteCoord(opt?.lat, opt?.lng)) {
      setDestCoords({ lat, lng });
      const matched = destinations.find(
        (d) =>
          d.id === opt.destination_id ||
          String(d.name || '').toLowerCase() === String(opt.destination_name || '').toLowerCase()
      );
      if (matched) {
        setSelectedDest(matched);
      } else {
        setSelectedDest({
          id: opt.destination_id || opt._key,
          name: opt.destination_name || 'Selected Destination',
          region: opt.region || 'North Bengal / Sikkim',
          lat,
          lng,
          elevation_m: opt.elevation_m || 0,
          best_months: opt.best_months || 'Oct-May',
          min_budget_per_day_inr: opt.per_person_inr || 1500,
          permit_required: Boolean(opt.permit_required),
          permit_notes: opt.permit_notes || opt.permit_note || '',
          summary: opt.why_chosen || '',
        });
      }
      setMapFocus({ lat, lng });
    } else if (hasFiniteCoord(meta?.destLat, meta?.destLng)) {
      setDestCoords({ lat: Number(meta.destLat), lng: Number(meta.destLng) });
      setMapFocus({ lat: Number(meta.destLat), lng: Number(meta.destLng) });
    } else {
      setDestCoords(null);
    }
  }

  function scrollToPlanner() {
    setTimeout(() => {
      document.getElementById('planner-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function handlePlanSpot(optionOrPick, meta = {}) {
    if (!optionOrPick) return;
    const safeDays = Math.max(1, Number(meta?.days) || tripDays || 3);
    const safeTravelers = Math.max(1, Number(meta?.travelers) || members.length || 2);
    const safeOrigin = meta?.origin || activeOrigin || 'Siliguri';

    const normalized = normalizeHeroOption(optionOrPick, 0, {
      days: safeDays,
      travelers: safeTravelers,
    });

    if (meta?.origin) {
      setActiveOrigin(safeOrigin);
    }
    if (hasFiniteCoord(meta?.originLat, meta?.originLng)) {
      setOriginCoords({ lat: Number(meta.originLat), lng: Number(meta.originLng) });
    }

    try {
      Promise.resolve(
        recordTrendingPick({
          destination_id: normalized.destination_id || '',
          destination_name: normalized.destination_name,
          origin: safeOrigin,
          room_code: activeRoomCode || 'LOCAL-DRAFT',
        })
      ).catch(() => {});
    } catch {
      // keep silent offline fallback
    }

    handleSelectOption(normalized, {
      days: safeDays,
      travelers: safeTravelers,
      origin: safeOrigin,
      originLat: meta?.originLat,
      originLng: meta?.originLng,
      destLat: normalized.lat ?? meta?.destLat,
      destLng: normalized.lng ?? meta?.destLng,
    });

    setActiveTab('route');
    syncRoutesAndItinerary(
      safeOrigin,
      normalized.destination_name,
      safeDays,
      normalized.estimated_total_inr || 12000,
      {
        originLat: meta?.originLat ?? originCoords?.lat,
        originLng: meta?.originLng ?? originCoords?.lng,
        destLat: normalized.lat ?? meta?.destLat,
        destLng: normalized.lng ?? meta?.destLng,
        travelers: safeTravelers,
      }
    );
    scrollToPlanner();
  }

  function handleFocusRegionalHub(dest) {
    if (!dest) return;
    const pax = Math.max(1, members.length || 2);
    const dailyBase = Math.max(1200, Number(dest.min_budget_per_day_inr || 1500));
    const hubOption = normalizeHeroOption(
      {
        destination_id: dest.id,
        destination_name: dest.name,
        region: dest.region,
        elevation_m: dest.elevation_m,
        lat: dest.lat,
        lng: dest.lng,
        best_months: dest.best_months,
        permit_required: dest.permit_required,
        permit_notes: dest.permit_notes,
        estimated_total_inr: dailyBase * tripDays * pax,
        per_person_inr: dailyBase * tripDays,
        within_budget: true,
        why_chosen: dest.summary || '',
        cost_inputs: {
          base_daily_stay_inr: Math.max(1200, Math.round(dailyBase * 0.9)),
          base_daily_food_per_person_inr: 600,
          base_daily_transport_inr: pax === 1 ? 900 : pax <= 4 ? 2400 : 3200,
          base_activities_per_person_inr: 300,
        },
      },
      0,
      { days: tripDays, travelers: pax }
    );
    handlePlanSpot(hubOption);
  }

  function handleLiveLocationChange(nextLoc) {
    if (!nextLoc) return;
    const prevOriginLower = String(activeOrigin || 'Siliguri').trim().toLowerCase();
    const nextOriginName = nextLoc.city || nextLoc.label || 'Siliguri';

    setLiveLocation(nextLoc);
    setActiveOrigin(nextOriginName);
    if (hasFiniteCoord(nextLoc.lat, nextLoc.lng)) {
      setOriginCoords({ lat: Number(nextLoc.lat), lng: Number(nextLoc.lng) });
    }

    setMembers((prev) => {
      if (!Array.isArray(prev) || prev.length === 0) return prev;
      const firstOriginLower = String(prev[0]?.origin || '').trim().toLowerCase();
      if (!firstOriginLower || firstOriginLower === 'siliguri' || firstOriginLower === prevOriginLower) {
        const updated = [...prev];
        updated[0] = { ...updated[0], origin: nextOriginName };
        return updated;
      }
      return prev;
    });
  }

  function handleTravelersChange(nextCount) {
    const count = Math.max(1, Math.min(12, Number(nextCount) || 1));
    setMembers((prev) => resizeMemberList(prev, count, activeOrigin || 'Siliguri', 12));
  }

  function handleAuthSuccess(data) {
    const nextToken = data?.token || '';
    const nextUser = data?.user || null;
    setAuthToken(nextToken);
    setAuthUser(nextUser);
    try {
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ token: nextToken, user: nextUser })
      );
    } catch {
      // ignore storage errors
    }
    if (nextUser) {
      if (nextUser.home_city && !liveLocation?.isGps) {
        setActiveOrigin(nextUser.home_city);
      }
      setMembers((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) {
          return [{ name: nextUser.name || 'You', origin: nextUser.home_city || 'Siliguri' }];
        }
        const firstName = String(prev[0]?.name || '').trim().toLowerCase();
        if (firstName === 'you') {
          const next = [...prev];
          next[0] = {
            ...next[0],
            name: nextUser.name || next[0].name,
            origin: activeOrigin || nextUser.home_city || next[0].origin || 'Siliguri',
          };
          return next;
        }
        return prev;
      });
    }
  }

  function handleLogout() {
    const token = authToken;
    setAuthToken('');
    setAuthUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (token) {
      logoutUser(token).catch(() => {});
    }
  }

  async function handleBuildTrip({
    origin,
    originLat,
    originLng,
    destination,
    destLat,
    destLng,
    days,
    travelers,
    budgetPerPerson,
  }) {
    const safeOrigin = (origin || activeOrigin || 'Siliguri').trim() || 'Siliguri';
    const safeDays = Math.max(1, Number(days) || 2);
    const pax = Math.max(1, Math.min(12, Number(travelers) || members.length || 2));
    const safeBudgetPerPerson = Math.max(500, Number(budgetPerPerson) || 5000);
    const totalBudgetInr = Math.round(safeBudgetPerPerson * pax);

    const resolvedOrigLat = hasFiniteCoord(originLat, originLng)
      ? Number(originLat)
      : hasFiniteCoord(originCoords?.lat, originCoords?.lng)
      ? Number(originCoords.lat)
      : null;
    const resolvedOrigLng = hasFiniteCoord(originLat, originLng)
      ? Number(originLng)
      : hasFiniteCoord(originCoords?.lat, originCoords?.lng)
      ? Number(originCoords.lng)
      : null;
    const hasCustomDestCoords = hasFiniteCoord(destLat, destLng);

    setActiveOrigin(safeOrigin);
    setTripDays(safeDays);
    handleTravelersChange(pax);
    if (hasFiniteCoord(resolvedOrigLat, resolvedOrigLng)) {
      setOriginCoords({ lat: resolvedOrigLat, lng: resolvedOrigLng });
    }
    if (hasCustomDestCoords) {
      setDestCoords({ lat: Number(destLat), lng: Number(destLng) });
    } else {
      setDestCoords(null);
    }

    const cleanDestInput = String(destination || '').trim();
    const targetLower = (cleanDestInput || 'Darjeeling').toLowerCase();
    const matchedSeed = destinations.find(
      (d) =>
        String(d.name || '').toLowerCase() === targetLower ||
        String(d.name || '').toLowerCase().includes(targetLower) ||
        targetLower.includes(String(d.name || '').toLowerCase()) ||
        String(d.id || '').toLowerCase() === targetLower
    );

    let chosenOption = null;

    try {
      const data = await planByBudget({
        budget_inr: totalBudgetInr,
        travelers: pax,
        days: safeDays,
        age_group: 'Youth',
        origin: safeOrigin,
        ...(hasFiniteCoord(resolvedOrigLat, resolvedOrigLng)
          ? { origin_lat: resolvedOrigLat, origin_lng: resolvedOrigLng }
          : {}),
        food_pref: 'All',
        vibe: 'Balanced',
      });
      const normalized = (data?.options || []).map((opt, idx) =>
        normalizeHeroOption(opt, idx, { days: safeDays, travelers: pax })
      );
      const matchedOpt = normalized.find(
        (opt) =>
          String(opt.destination_name || '').toLowerCase().includes(targetLower) ||
          targetLower.includes(String(opt.destination_name || '').toLowerCase())
      );

      if (matchedOpt) {
        chosenOption = hasCustomDestCoords
          ? {
              ...matchedOpt,
              destination_name: cleanDestInput || matchedOpt.destination_name,
              lat: Number(destLat),
              lng: Number(destLng),
            }
          : matchedOpt;
      } else if (matchedSeed && !hasCustomDestCoords) {
        chosenOption = normalizeHeroOption(
          {
            destination_id: matchedSeed.id,
            destination_name: matchedSeed.name,
            region: matchedSeed.region,
            elevation_m: matchedSeed.elevation_m,
            lat: matchedSeed.lat,
            lng: matchedSeed.lng,
            permit_required: matchedSeed.permit_required,
            permit_notes: matchedSeed.permit_notes,
            estimated_total_inr: totalBudgetInr,
            per_person_inr: safeBudgetPerPerson,
            within_budget: true,
            budget_status: 'Custom Match',
            why_chosen: matchedSeed.summary || `Matched ${matchedSeed.name} from ${safeOrigin} over ${safeDays} days.`,
            cost_inputs: {
              base_daily_stay_inr: Math.max(1200, Math.round((matchedSeed.min_budget_per_day_inr || 1600) * 0.9)),
              base_daily_food_per_person_inr: 600,
              base_daily_transport_inr: pax === 1 ? 900 : pax <= 4 ? 2400 : 3200,
              base_activities_per_person_inr: 300,
            },
          },
          0,
          { days: safeDays, travelers: pax }
        );
      } else if (cleanDestInput) {
        chosenOption = normalizeHeroOption(
          {
            destination_name: cleanDestInput,
            lat: hasCustomDestCoords ? Number(destLat) : matchedSeed?.lat ?? null,
            lng: hasCustomDestCoords ? Number(destLng) : matchedSeed?.lng ?? null,
            region: matchedSeed?.region || 'Custom Destination',
            elevation_m: matchedSeed?.elevation_m ?? null,
            permit_required: Boolean(matchedSeed?.permit_required),
            permit_notes: matchedSeed?.permit_notes || '',
            estimated_total_inr: totalBudgetInr,
            per_person_inr: safeBudgetPerPerson,
            within_budget: true,
            budget_status: 'Custom Match',
            why_chosen: `Custom trip to ${cleanDestInput} from ${safeOrigin} for ${pax} ${pax === 1 ? 'traveler' : 'travelers'} over ${safeDays} days.`,
          },
          0,
          { days: safeDays, travelers: pax }
        );
      } else if (normalized.length > 0) {
        chosenOption = normalized[0];
      }

      handleOptionsGenerated(normalized, { days: safeDays, travelers: pax, origin: safeOrigin });
    } catch {
      if (cleanDestInput || matchedSeed) {
        chosenOption = normalizeHeroOption(
          {
            destination_id: matchedSeed?.id,
            destination_name: cleanDestInput || matchedSeed?.name || 'Darjeeling',
            region: matchedSeed?.region || 'North Bengal / Sikkim',
            elevation_m: matchedSeed?.elevation_m ?? null,
            lat: hasCustomDestCoords ? Number(destLat) : matchedSeed?.lat ?? null,
            lng: hasCustomDestCoords ? Number(destLng) : matchedSeed?.lng ?? null,
            permit_required: Boolean(matchedSeed?.permit_required),
            permit_notes: matchedSeed?.permit_notes || '',
            estimated_total_inr: totalBudgetInr,
            per_person_inr: safeBudgetPerPerson,
            within_budget: true,
            why_chosen: matchedSeed?.summary || `Selected ${cleanDestInput || matchedSeed?.name} from ${safeOrigin}.`,
          },
          0,
          { days: safeDays, travelers: pax }
        );
      }
    }

    if (chosenOption) {
      try {
        const calcMembers = resizeMemberList(
          members.length > 0 ? members : [{ name: authUser?.name || 'You', origin: safeOrigin }],
          pax,
          safeOrigin,
          12
        );
        recalculateBudget({
          members: calcMembers,
          days: safeDays,
          base_daily_stay_inr: Number(chosenOption.base_daily_stay_inr || 1800),
          base_daily_food_per_person_inr: Number(chosenOption.base_daily_food_per_person_inr || 600),
          base_daily_transport_inr: Number(chosenOption.base_daily_transport_inr || 2400),
          base_activities_per_person_inr: Number(chosenOption.base_activities_per_person_inr || 350),
          ...(Number.isFinite(Number(chosenOption.distance_km)) && Number(chosenOption.distance_km) > 0
            ? { distance_km: Number(chosenOption.distance_km) }
            : {}),
          destination: chosenOption.destination_name,
        })
          .then((res) => {
            if (res) setBudgetResult(res);
          })
          .catch(() => {});
      } catch {
        // silent fallback
      }

      handlePlanSpot(chosenOption, {
        days: safeDays,
        travelers: pax,
        origin: safeOrigin,
        originLat: resolvedOrigLat,
        originLng: resolvedOrigLng,
        destLat: chosenOption.lat ?? (hasCustomDestCoords ? Number(destLat) : null),
        destLng: chosenOption.lng ?? (hasCustomDestCoords ? Number(destLng) : null),
      });
    } else {
      setActiveTab('route');
      scrollToPlanner();
    }
  }

  async function handleQuickVibe(promptOrPayload) {
    const isObj = promptOrPayload && typeof promptOrPayload === 'object';
    const cleaned = String(isObj ? promptOrPayload.prompt : promptOrPayload || '').trim();
    if (!cleaned) return;

    const passedOrigin = isObj && promptOrPayload.origin ? String(promptOrPayload.origin).trim() : '';
    const passedOrigLat = isObj ? promptOrPayload.originLat : originCoords?.lat;
    const passedOrigLng = isObj ? promptOrPayload.originLng : originCoords?.lng;
    const passedTravelers =
      isObj && promptOrPayload.travelers
        ? Math.max(1, Math.min(12, Number(promptOrPayload.travelers)))
        : null;

    const vibePayload = {
      prompt: cleaned,
      ...(passedOrigin ? { origin: passedOrigin } : {}),
      ...(hasFiniteCoord(passedOrigLat, passedOrigLng)
        ? { origin_lat: Number(passedOrigLat), origin_lng: Number(passedOrigLng) }
        : {}),
      ...(passedTravelers ? { travelers: passedTravelers } : {}),
    };

    try {
      const data = await planByVibe(vibePayload);
      const intent = data?.parsed_intent || {};
      const nextDays = Number(intent.days || tripDays || 3);
      const nextTravelers = Number(intent.travelers || passedTravelers || members.length || 2);
      const nextOrigin = intent.origin || passedOrigin || activeOrigin || 'Siliguri';
      const normalized = (data?.options || []).map((opt, idx) =>
        normalizeHeroOption(opt, idx, { days: nextDays, travelers: nextTravelers })
      );

      setActiveOrigin(nextOrigin);
      if (hasFiniteCoord(passedOrigLat, passedOrigLng)) {
        setOriginCoords({ lat: Number(passedOrigLat), lng: Number(passedOrigLng) });
      }
      handleOptionsGenerated(normalized, {
        days: nextDays,
        travelers: nextTravelers,
        origin: nextOrigin,
      });
      if (normalized.length > 0) {
        handleSelectOption(normalized[0], {
          days: nextDays,
          travelers: nextTravelers,
          origin: nextOrigin,
          originLat: passedOrigLat,
          originLng: passedOrigLng,
        });
      }
    } catch {
      // keep existing workspace state when offline
    }
    setActiveTab('explore');
    scrollToPlanner();
  }

  return (
    <>
      <CherryBlossomBg />
      <div className="relative z-10 min-h-screen flex flex-col bg-transparent text-[#2A4356] pb-20 lg:pb-0">
      <HeroLanding
        origin={activeOrigin}
        destination={selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'}
        days={tripDays}
        budgetPerPerson={selectedOption?.per_person_inr || 5000}
        travelers={members.length}
        liveLocation={liveLocation}
        onLiveLocationChange={handleLiveLocationChange}
        onTravelersChange={handleTravelersChange}
        activeRoomCode={activeRoomCode}
        onGoToCrew={() => {
          setActiveTab('crew');
          document.getElementById('planner-section')?.scrollIntoView({ behavior: 'smooth' });
        }}
        routePlan={routePlan}
        activeRouteId={activeRouteId}
        selectedOption={selectedOption}
        authUser={authUser}
        onOpenAuth={(mode) => {
          setAuthMode(mode || 'login');
          setAuthOpen(true);
        }}
        onLogout={handleLogout}
        onBuildTrip={handleBuildTrip}
        onQuickVibe={handleQuickVibe}
        onNavigateTab={(tabId) => setActiveTab(tabId)}
        onOpenAccessibility={() => setA11yOpen(true)}
        activeSos={activeSos}
        onOpenSos={() => setSosOpen(true)}
      />

      <NerWaveDivider />

      {/* Live SOS Broadcast Banner */}
      {activeSos && (
        <div className="bg-[#C0392B] text-[#FDFBF7] border-b border-[#922B21]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Radio className="w-4 h-4 animate-pulse shrink-0" />
              <span>
                LIVE SOS ALERT: {activeSos.member_name || 'Crew Member'} at {activeSos.lat}, {activeSos.lng}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLiveMapVisible(true);
                  setLiveMapCollapsed(false);
                }}
                className="px-2.5 py-1 rounded bg-[#FDFBF7]/15 hover:bg-[#FDFBF7]/25 font-semibold cursor-pointer"
              >
                Show on Map
              </button>
              <a
                href={`https://maps.google.com/?q=${activeSos.lat},${activeSos.lng}`}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded bg-[#FDFBF7]/15 hover:bg-[#FDFBF7]/25 font-semibold underline"
              >
                Open in Google Maps
              </a>
              <button
                type="button"
                onClick={() => setSosOpen(true)}
                className="px-3 py-1 rounded bg-[#FDFBF7] text-[#C0392B] font-bold hover:bg-[#FDFBF7]/90 cursor-pointer"
              >
                Open SOS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Sidebar + Editorial Planner Workspace */}
      <ErrorBoundary>
        <main
          id="planner-section"
          className="mx-auto -mt-2 flex w-full max-w-7xl flex-1 items-start gap-6 px-4 pt-4 pb-10 sm:px-6 lg:px-8 scroll-mt-6"
        >
          <DesktopSidebarNav
            activeTab={activeTab}
            collapsed={sidebarCollapsed}
            onSelectTab={setActiveTab}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          />

          <div className="min-w-0 flex-1 space-y-6">
          {/* Collapsible Live Map View when SOS or Fair Meet-Up is active on another tab */}
          {activeTab !== 'route' && (activeSos || meetupResult) && liveMapVisible && (
            <section className="rounded-2xl border border-[#2A4356]/15 bg-white p-4 sm:p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      activeSos ? 'bg-[#C0392B]/12 text-[#C0392B]' : 'bg-[#D48822]/15 text-[#D48822]'
                    }`}
                  >
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#2A4356]">
                      Live Map View{' '}
                      {activeSos ? '— Active SOS Location' : '— Fair Meet-Up Midpoint'}
                    </h2>
                    <p className="text-xs text-[#2A4356]/70">
                      {activeSos
                        ? `Live alert pin for ${activeSos.member_name || 'Crew Member'} (${activeSos.lat}, ${activeSos.lng})`
                        : `Recommended midpoint: ${meetupResult?.recommended?.name || 'Computed'}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLiveMapCollapsed((c) => !c)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#2A4356]/15 bg-[#FDFBF7] px-3 py-1.5 text-xs font-semibold text-[#2A4356] hover:border-[#2A4356]/35 cursor-pointer"
                  >
                    {liveMapCollapsed ? (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        Expand
                      </>
                    ) : (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        Collapse
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('route')}
                    className="rounded-xl bg-[#2E6F40] px-3 py-1.5 text-xs font-semibold text-[#FDFBF7] transition hover:bg-[#235631] cursor-pointer"
                  >
                    Routes &amp; Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveMapVisible(false)}
                    aria-label="Close live map view"
                    className="rounded-xl border border-[#2A4356]/15 bg-[#FDFBF7] p-1.5 text-[#2A4356]/75 hover:border-[#C0392B] hover:text-[#C0392B] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {!liveMapCollapsed && (
                <div className="mt-3.5 h-[360px] w-full">
                  <PothikMap
                    options={tripOptions}
                    selectedOption={selectedOption}
                    onSelectOption={handleSelectOption}
                    routes={routePlan?.routes || []}
                    activeRouteId={activeRouteId}
                    onSelectRouteId={setActiveRouteId}
                    enroutePins={enroutePins}
                    meetupResult={meetupResult}
                    activeSos={activeSos}
                  />
                </div>
              )}
            </section>
          )}

          {/* Active Section Header */}
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2A4356]/10 pb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#D48822]">
                {currentTabMeta.label}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#2A4356]">
                {currentTabMeta.title}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-[#2A4356]/75">
                {currentTabMeta.description}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2A4356]/12 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2A4356] shadow-sm">
              <MapPin className="h-3.5 w-3.5 text-[#2E6F40]" />
              <span>
                {selectedOption?.destination_name || 'Darjeeling'} · {tripDays}{' '}
                {tripDays === 1 ? 'day' : 'days'} · {members.length}{' '}
                {members.length === 1 ? 'traveler' : 'travelers'}
              </span>
            </div>
          </header>

          {/* Active Tab Content */}
          <div key={activeTab} className="pothik-tab-enter">
          {activeTab === 'explore' && (
            <div className="space-y-6">
              <ExploreTab
                tripOptions={tripOptions}
                selectedOption={selectedOption}
                onOptionsGenerated={handleOptionsGenerated}
                onSelectOption={handleSelectOption}
                onPlanSpot={handlePlanSpot}
                initialDays={tripDays}
                initialTravelers={members.length}
                initialOrigin={activeOrigin}
                roomCode={activeRoomCode}
                onOpenExplain={() => setExplainOpen(true)}
              />

              {selectedDest && (
                <section className="rounded-2xl bg-[#2A4356] p-5 sm:p-6 text-[#FDFBF7] shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#D48822]">
                        {selectedDest.region}
                      </div>
                      <h2 className="mt-0.5 text-xl font-bold">{selectedDest.name}</h2>
                    </div>
                    <span className="rounded-full bg-[#2E6F40] px-3 py-1 text-xs font-semibold text-[#FDFBF7]">
                      {selectedDest.elevation_m} m
                    </span>
                  </div>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#FDFBF7]/85">
                    {selectedDest.summary}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#FDFBF7]/15 pt-4 text-xs sm:grid-cols-4">
                    <div>
                      <span className="block text-[#FDFBF7]/65">Typical Daily Base</span>
                      <span className="font-semibold">
                        {formatMoney(selectedDest.min_budget_per_day_inr)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#FDFBF7]/65">Best Months</span>
                      <span className="font-semibold">{selectedDest.best_months}</span>
                    </div>
                    <div className="col-span-2 flex items-center sm:justify-end">
                      <button
                        type="button"
                        onClick={() => handleFocusRegionalHub(selectedDest)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#D48822] px-4 py-2 text-xs font-bold text-[#FDFBF7] transition hover:bg-[#b97319] cursor-pointer"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Plan {selectedDest.name} Routes
                      </button>
                    </div>
                  </div>
                  {selectedDest.permit_required && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#D48822]/40 bg-[#D48822]/20 p-3 text-xs">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D48822]" />
                      <span>{selectedDest.permit_notes}</span>
                    </div>
                  )}
                </section>
              )}

              <section className="rounded-2xl border border-[#2A4356]/15 bg-white p-5 sm:p-6 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold tracking-tight text-[#2A4356]">
                      Regional Hubs Directory ({destinations.length})
                    </h2>
                    <p className="text-xs text-[#2A4356]/70">
                      Tap any town to load its hill routes, stays, and daily plan.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {destinations.map((dest) => {
                    const isSelected = selectedDest?.id === dest.id;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => handleFocusRegionalHub(dest)}
                        className={`pothik-card-lift w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FDFBF7] border-[#D48822] ring-1 ring-[#D48822]'
                            : 'bg-[#FDFBF7]/60 border-[#2A4356]/12 hover:border-[#2E6F40]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <MapPin
                              className={`h-4 w-4 shrink-0 ${
                                isSelected ? 'text-[#D48822]' : 'text-[#2A4356]'
                              }`}
                            />
                            <span className="text-sm font-bold text-[#2A4356]">{dest.name}</span>
                          </div>
                          <span className="text-xs font-semibold text-[#2E6F40]">
                            {formatMoney(dest.min_budget_per_day_inr)}/day
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-6 text-xs text-[#2A4356]/70">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span>{dest.region}</span>
                            <span>·</span>
                            <span>{dest.elevation_m} m</span>
                          </div>
                          <RushBadge level={dest.weekend_rush} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'route' && (
            <RouteLiveTab
              origin={activeOrigin || members[0]?.origin || 'Siliguri'}
              defaultOrigin={activeOrigin || members[0]?.origin || 'Siliguri'}
              selectedDestination={
                selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'
              }
              days={tripDays}
              members={members}
              travelers={members.length}
              budgetInr={
                budgetResult?.total_trip_inr || selectedOption?.estimated_total_inr || 12000
              }
              routePlan={routePlan}
              activeRouteId={activeRouteId}
              setActiveRouteId={setActiveRouteId}
              onRoutePlanChange={setRoutePlan}
              onActiveRouteChange={setActiveRouteId}
              onSelectRouteId={setActiveRouteId}
              enroutePins={enroutePins}
              onEnroutePinsChange={setEnroutePins}
              itineraryDetails={itineraryDetails}
              onItineraryDetailsChange={setItineraryDetails}
              tripOptions={tripOptions}
              selectedOption={selectedOption}
              onSelectOption={handleSelectOption}
              meetupResult={meetupResult}
              activeSos={activeSos}
              onGoToTab={(tabId) => {
                setActiveTab(tabId);
                scrollToPlanner();
              }}
            />
          )}

          {activeTab === 'budget' && (
            <BudgetSplitTab
              selectedOption={selectedOption}
              members={members}
              onMembersChange={setMembers}
              days={tripDays}
              onDaysChange={setTripDays}
              roomCode={activeRoomCode}
              onRoomCodeChange={(code) => setActiveRoomCode(String(code || '').toUpperCase())}
              roomSyncTick={roomSyncTick}
              onBudgetResultChange={setBudgetResult}
              onExpenseSynced={() => notifyPeerSync('expenses')}
            />
          )}

          {activeTab === 'crew' && (
            <CrewPackTab
              selectedOption={selectedOption}
              routePlan={routePlan}
              activeRouteId={activeRouteId}
              days={tripDays}
              members={members}
              roomCode={activeRoomCode}
              itineraryDetails={itineraryDetails}
              budgetResult={budgetResult}
              roomSyncTick={roomSyncTick}
              connectedPeers={connectedPeers}
              meetupResult={meetupResult}
              onOpenMeetup={() => setMeetupOpen(true)}
              onChecklistSynced={() => notifyPeerSync('checklist')}
              onRoomSynced={(room) => {
                if (room?.room_code) setActiveRoomCode(room.room_code);
                if (Array.isArray(room?.members) && room.members.length > 0) setMembers(room.members);
                if (room?.days) setTripDays(Number(room.days));
                if (room?.destination) {
                  const matchedDest = destinations.find(
                    (d) =>
                      String(d.name || '').toLowerCase() ===
                      String(room.destination || '').toLowerCase()
                  );
                  if (matchedDest) {
                    handleSelectOption(
                      {
                        destination_id: matchedDest.id,
                        destination_name: matchedDest.name,
                        region: matchedDest.region,
                        elevation_m: matchedDest.elevation_m,
                        lat: matchedDest.lat,
                        lng: matchedDest.lng,
                        permit_required: matchedDest.permit_required,
                        permit_notes: matchedDest.permit_notes,
                      },
                      { days: room.days }
                    );
                  } else {
                    clearStaleRouteStateIfDestChanged(room.destination);
                    setSelectedOption((prev) => ({
                      ...(prev || {}),
                      destination_name: room.destination,
                    }));
                  }
                }
              }}
            />
          )}
          </div>
          </div>
        </main>
      </ErrorBoundary>

      <MountainFooter
        onSelectTab={(t) => {
          setActiveTab(t);
          document.getElementById('planner-section')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenMeetup={() => setMeetupOpen(true)}
        onOpenSos={() => setSosOpen(true)}
        onOpenAccessibility={() => setA11yOpen(true)}
      />

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          document.getElementById('planner-section')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <FairMeetupModal
        open={meetupOpen}
        onClose={() => setMeetupOpen(false)}
        members={members}
        onMeetupComputed={(res) => {
          setMeetupResult(res);
          setLiveMapVisible(true);
          setLiveMapCollapsed(false);
        }}
        onClearMeetup={() => setMeetupResult(null)}
      />

      <SosEmergencyModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        roomCode={activeRoomCode}
        memberName={members[0]?.name || 'You'}
        activeSos={activeSos}
        defaultCoords={{
          lat: Number(selectedOption?.lat || selectedDest?.lat || 26.7271),
          lng: Number(selectedOption?.lng || selectedDest?.lng || 88.3953),
        }}
        onBroadcastSos={(payload) => {
          const nextSos = { ...payload, room_code: activeRoomCode };
          setActiveSos(nextSos);
          setLiveMapVisible(true);
          setLiveMapCollapsed(false);
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'SOS_TRIGGERED', ...payload }));
          }
        }}
        onResolveSos={() => {
          setActiveSos(null);
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'SOS_RESOLVED' }));
          }
        }}
      />

      <ExplainableDrawer
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        selectedOption={selectedOption}
        members={members}
        days={tripDays}
        routePlan={routePlan}
        activeRouteId={activeRouteId}
        itineraryDetails={itineraryDetails}
        budgetResult={budgetResult}
      />

      <AccessibilityDrawer
        open={a11yOpen}
        onClose={() => setA11yOpen(false)}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      </div>
    </>
  );
}
