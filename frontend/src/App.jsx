import { useEffect, useMemo, useRef, useState } from 'react';
import { Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring } from 'framer-motion';
import usePageMeta from './hooks/usePageMeta';
import NetworkStatusBanner from './components/NetworkStatusBanner';
import StorageNoticeBanner from './components/StorageNoticeBanner';
import InstallAppPrompt from './components/InstallAppPrompt';
import { StatusRoutePage, NotFoundPage, OfflinePage } from './pages/StatusPages';
import { TermsPage, PrivacyPage, DisclaimerPage, CookiesPage } from './pages/LegalPages';
import { AboutPage, HelpPage } from './pages/AboutHelpPages';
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
import { OfflineSyncStrip, RushBadge } from './components/SemanticBadges';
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
  recalculateGroupBudget,
  recordTrendingPick,
  syncRoomOps,
  exportFieldDossierPdf,
  triggerPdfDownload,
} from './api';
import {
  cacheRoomState,
  getClientId,
  loadCachedRoomState,
  loadTripSnapshot,
  saveTripSnapshot,
} from './utils/offlineStore';
import { createSyncEngine } from './utils/syncEngine';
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

function isCoord(lat, lng) {
  if (lat === null || lat === undefined || lat === '' || typeof lat === 'boolean') return false;
  if (lng === null || lng === undefined || lng === '' || typeof lng === 'boolean') return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return (
    Number.isFinite(nLat) &&
    Number.isFinite(nLng) &&
    Math.abs(nLat) <= 90 &&
    Math.abs(nLng) <= 180
  );
}

function readLiveLocationCache() {
  try {
    const raw = localStorage.getItem(LIVE_LOC_STORAGE_KEY);
    if (!raw) return DEFAULT_LIVE_LOCATION;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !isCoord(parsed.lat, parsed.lng)) {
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
  const rawLat = raw?.lat ?? raw?.latitude ?? raw?.coordinates?.lat ?? raw?.coords?.[0];
  const rawLng = raw?.lng ?? raw?.lon ?? raw?.longitude ?? raw?.coordinates?.lng ?? raw?.coords?.[1];
  const hasCoords = isCoord(rawLat, rawLng);
  const costInputs = raw?.cost_inputs || {};
  const destName = raw?.destination_name || raw?.name || raw?.destination || `Option ${idx + 1}`;
  const ppDay = Number(raw?.approx_per_person_day_inr || 0);
  const distKmRaw = raw?.distance_km ?? raw?.road_km;
  const timeHrRaw = raw?.travel_time_hr ?? raw?.drive_hours;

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

  const stayRate = costInputs?.base_daily_stay_inr ?? raw?.base_daily_stay_inr;
  const foodRate = costInputs?.base_daily_food_per_person_inr ?? raw?.base_daily_food_per_person_inr;
  const transportRate = costInputs?.base_daily_transport_inr ?? raw?.base_daily_transport_inr;
  const actRate = costInputs?.base_activities_per_person_inr ?? raw?.base_activities_per_person_inr;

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
      raw?.matched_tier_label ||
      raw?.badge ||
      raw?.pulse_tag ||
      (raw?.fits_budget === false || raw?.within_budget === false ? 'Above Budget' : 'Within Budget'),
    within_budget: raw?.fits_budget !== false && raw?.within_budget !== false,
    distance_km:
      distKmRaw !== null && distKmRaw !== undefined && Number.isFinite(Number(distKmRaw))
        ? Number(distKmRaw)
        : null,
    travel_time_hr:
      timeHrRaw !== null && timeHrRaw !== undefined && Number.isFinite(Number(timeHrRaw))
        ? Number(timeHrRaw)
        : null,
    estimated_total_inr: Number.isFinite(Number(estimatedTotalRaw)) ? Number(estimatedTotalRaw) : 0,
    per_person_inr: Number.isFinite(Number(perPersonRaw)) ? Number(perPersonRaw) : 0,
    why_chosen: whyText || 'Sized well for your budget, trip length, and hill drive.',
    permit_note:
      raw?.permit_note ||
      raw?.border_note ||
      (raw?.permit_required ? raw?.permit_notes || 'Inner Line / regional permit required.' : ''),
    lat: hasCoords ? Number(rawLat) : null,
    lng: hasCoords ? Number(rawLng) : null,
    base_daily_stay_inr: Number.isFinite(Number(stayRate)) && Number(stayRate) > 0 ? Number(stayRate) : null,
    base_daily_food_per_person_inr:
      Number.isFinite(Number(foodRate)) && Number(foodRate) > 0 ? Number(foodRate) : 750,
    base_daily_transport_inr:
      Number.isFinite(Number(transportRate)) && Number(transportRate) > 0 ? Number(transportRate) : 2400,
    base_activities_per_person_inr:
      Number.isFinite(Number(actRate)) && Number(actRate) >= 0 ? Number(actRate) : 300,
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

function promptMentionsBudget(text = '') {
  const lower = String(text || '').toLowerCase();
  return (
    /\b\d+(?:\.\d+)?\s*k\b/.test(lower) ||
    /(?:rs\.?|inr|\u20b9|rupees|budget|under|within|around|below|max|upto|up\s+to)\s*[:\-]?\s*\d[\d,]{2,6}/.test(
      lower
    ) ||
    /\b\d[\d,]{2,6}\s*(?:rs\.?|inr|\u20b9|rupees|budget|total|per\s*(?:person|pax|head|traveler|traveller)|\/\s*(?:pax|person|head|pp)|\beach\b|\bpp\b)/.test(
      lower
    ) ||
    /\bfor\s+(?:around\s+|about\s+)?\d[\d,]{3,6}\b/.test(lower)
  );
}

function getRiskRank(riskLabel = '') {
  const low = String(riskLabel || '').toLowerCase();
  if (low.includes('low')) return 1;
  if (low.includes('high')) return 3;
  return 2;
}

function pickSaferOpenRoute(routes = [], currentRouteId = '') {
  const openRoutes = (routes || []).filter((r) => r && !r.blocked);
  if (openRoutes.length <= 1) return null;
  const current = openRoutes.find((r) => r.id === currentRouteId) || openRoutes[0];
  const currentRank = getRiskRank(current?.landslide_risk);
  const alternates = openRoutes.filter((r) => r.id !== current?.id);
  if (alternates.length === 0) return null;

  alternates.sort((a, b) => {
    const rankDiff = getRiskRank(a.landslide_risk) - getRiskRank(b.landslide_risk);
    if (rankDiff !== 0) return rankDiff;
    return (Number(a.distance_km) || 999) - (Number(b.distance_km) || 999);
  });

  const best = alternates[0];
  if (getRiskRank(best.landslide_risk) <= currentRank || currentRank >= 2) {
    return best;
  }
  return best;
}

function PothikPlannerWorkspace() {
  const [activeTab, setActiveTab] = useState('explore');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [liveLocation, setLiveLocation] = useState(() => readLiveLocationCache());
  const [activeOrigin, setActiveOrigin] = useState(
    () => readLiveLocationCache().city || 'Siliguri'
  );
  const [originCoords, setOriginCoords] = useState(() => {
    const loc = readLiveLocationCache();
    return isCoord(loc.lat, loc.lng)
      ? { lat: Number(loc.lat), lng: Number(loc.lng) }
      : { lat: DEFAULT_LIVE_LOCATION.lat, lng: DEFAULT_LIVE_LOCATION.lng };
  });
  const [destCoords, setDestCoords] = useState(() => {
    const cached = readOfflineCache().selectedOption;
    return isCoord(cached?.lat, cached?.lng)
      ? { lat: Number(cached.lat), lng: Number(cached.lng) }
      : { lat: 27.041, lng: 88.2663 };
  });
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

  const [exploreOptions, setExploreOptions] = useState([]);
  const [tripBudgetPerPersonInr, setTripBudgetPerPersonInr] = useState(() => {
    const b = Number(readOfflineCache().tripBudgetPerPersonInr);
    return Number.isFinite(b) && b >= 500 ? Math.round(b) : 5000;
  });
  const [budgetFitMeta, setBudgetFitMeta] = useState(null);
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
        distance_km: 68,
        estimated_total_inr: 15056,
        per_person_inr: 7528,
        within_budget: true,
        fit_badge: 'Starter Plan',
        why_chosen:
          'Classic Siliguri weekend run with cozy stays, shared rides, and tea-estate stops.',
        permit_required: false,
        permit_note:
          'Standard government ID sufficient for Darjeeling town; carry voter ID or passport if crossing toward Sikkim.',
        base_daily_stay_inr: 2800,
        base_daily_food_per_person_inr: 750,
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
  const [replanState, setReplanState] = useState(() => readOfflineCache().replanState ?? null);
  const [budgetResult, setBudgetResult] = useState(null);
  const [budgetSnapshot, setBudgetSnapshot] = useState(null);
  const [packingChecklist, setPackingChecklist] = useState([]);
  const [roomSyncTick, setRoomSyncTick] = useState(0);
  const [explainOpen, setExplainOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);

  const {
    formatMoney,
    narrationEnabled,
    speakText,
    reduceMotion,
    highContrast,
  } = usePreferences();

  usePageMeta({
    title: '',
    description:
      'Plan honest-budget road trips across Siliguri, Darjeeling, Kalimpong, Dooars, and Sikkim with live hill corridors, 2D/3D mountain maps, Fair Meet-Up solving, and offline Trip Pass PDFs.',
    path: '/',
  });

  const [searchParams] = useSearchParams();
  const didHydrateQueryRef = useRef(false);

  const { scrollYProgress } = useScroll();
  const trailScaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  const wsRef = useRef(null);
  const localClientId = useMemo(() => getClientId(), []);
  const syncEngineRef = useRef(null);
  const activeRoomCodeRef = useRef(activeRoomCode);
  activeRoomCodeRef.current = activeRoomCode;
  const dexieHydratedRef = useRef(false);
  const lastAppliedOpIdsRef = useRef(new Set());
  const lastOfflineSosQueuedAtRef = useRef(0);
  const [syncStatus, setSyncStatus] = useState(() => ({
    isOnline: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
    isSyncing: false,
    pendingCount: 0,
    rejectedCount: 0,
    lastSyncedAt: null,
    lastError: null,
    clientId: localClientId,
    activeRoomCode,
  }));
  const lastRemoteSnapshotRef = useRef('');
  const lastRemoteReplanRef = useRef('');
  const latestReplanRef = useRef(replanState);
  latestReplanRef.current = replanState;
  const latestItineraryRef = useRef(itineraryDetails);
  latestItineraryRef.current = itineraryDetails;
  const latestSyncStateRef = useRef({ members, tripDays, selectedOption });
  latestSyncStateRef.current = { members, tripDays, selectedOption };
  const routePlanDestRef = useRef('');
  routePlanDestRef.current = String(routePlan?.destination || '').trim().toLowerCase();
  const routeReqIdRef = useRef(0);
  const lastRouteFetchKeyRef = useRef('');
  const latestRouteContextRef = useRef({
    originCoords,
    destCoords,
    selectedOption,
    travelers: members.length,
    tripDays,
  });
  latestRouteContextRef.current = {
    originCoords,
    destCoords,
    selectedOption,
    travelers: members.length,
    tripDays,
  };

  function rememberAppliedOpId(opId) {
    const clean = String(opId || '').trim();
    if (!clean) return;
    const seen = lastAppliedOpIdsRef.current;
    seen.add(clean);
    if (seen.size > 200) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }
  }

  function applyAuthoritativeRoomState(roomState) {
    if (!roomState || typeof roomState !== 'object') return;
    const curSync = latestSyncStateRef.current;
    const nextMembers =
      Array.isArray(roomState.members) && roomState.members.length > 0
        ? roomState.members
        : curSync.members;
    const nextDays = roomState.days
      ? Math.max(1, Number(roomState.days) || 1)
      : curSync.tripDays;

    lastRemoteSnapshotRef.current = JSON.stringify({
      members: nextMembers,
      tripDays: nextDays,
      selectedOption: curSync.selectedOption,
    });

    if (Array.isArray(roomState.members) && roomState.members.length > 0) {
      setMembers(roomState.members);
    }
    if (roomState.days) {
      setTripDays(nextDays);
    }
    if (Array.isArray(roomState.checklist)) {
      setPackingChecklist(roomState.checklist);
    }
    if (Array.isArray(roomState.sos_events) && roomState.sos_events.length > 0) {
      setActiveSos(roomState.sos_events[0]);
    }
    setRoomSyncTick((t) => t + 1);
  }

  function handleQueueRoomOp(op) {
    const engine = syncEngineRef.current;
    if (!engine || !op) return Promise.resolve({ skipped: true });
    const code = String(op.room_code || activeRoomCodeRef.current || '')
      .trim()
      .toUpperCase();
    if (!code || code === 'LOCAL-DRAFT') {
      return Promise.resolve({ skipped: true, reason: 'local-draft' });
    }
    return engine.enqueue({ ...op, room_code: code });
  }

  function handleBroadcastSos(payload) {
    const code = String(activeRoomCodeRef.current || '').trim().toUpperCase();
    const nextSos = { ...payload, room_code: code || 'LOCAL-DRAFT' };
    setActiveSos(nextSos);
    setLiveMapVisible(true);
    setLiveMapCollapsed(false);

    const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (isOnlineNow && wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'SOS_TRIGGERED', ...payload }));
        return { queuedOffline: false };
      } catch {
        // Fall through to offline SOS queue below.
      }
    }

    if (code && code !== 'LOCAL-DRAFT' && syncEngineRef.current) {
      const now = Date.now();
      if (now - lastOfflineSosQueuedAtRef.current >= 15000) {
        lastOfflineSosQueuedAtRef.current = now;
        syncEngineRef.current
          .enqueue({
            room_code: code,
            op_type: 'SOS_OFFLINE_PING',
            client_ts: now,
            autoFlush: false,
            payload: {
              member_name: payload?.member_name || 'Crew Member',
              lat: payload?.lat,
              lng: payload?.lng,
              accuracy_m: Number(payload?.accuracy_m) || 0,
              note: String(payload?.note || '').trim(),
            },
          })
          .catch(() => {});
      }
      return { queuedOffline: true };
    }

    return { queuedOffline: !isOnlineNow };
  }

  function handleManualRoomSync() {
    const engine = syncEngineRef.current;
    const code = String(activeRoomCodeRef.current || '').trim().toUpperCase();
    if (!engine || !code || code === 'LOCAL-DRAFT') return;
    engine.flush(code).catch(() => {});
  }

  const activeRoute = useMemo(() => {
    const list = routePlan?.routes || [];
    return (
      list.find((r) => r.id === activeRouteId && !r.blocked) ||
      list.find((r) => r.is_recommended) ||
      list[0] ||
      null
    );
  }, [routePlan, activeRouteId]);

  const activeConstraintReport = useMemo(() => {
    const currentDest = String(
      selectedOption?.destination_name || routePlan?.destination || ''
    )
      .trim()
      .toLowerCase();
    const replanMatches =
      replanState?.constraint_report &&
      currentDest &&
      String(replanState.destination || '').trim().toLowerCase() === currentDest;
    return (
      (replanMatches ? replanState.constraint_report : null) ||
      (routePlan?.detour_notice ? routePlan?.constraint_report : null) ||
      itineraryDetails?.constraint_report ||
      routePlan?.constraint_report ||
      selectedOption?.constraint_report ||
      null
    );
  }, [replanState, routePlan, itineraryDetails, selectedOption]);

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

  function buildRouteFetchKey({
    originName,
    oLat,
    oLng,
    destName,
    dLat,
    dLng,
    daysCount,
    travelersCount,
    blockedId = null,
  }) {
    const oLatStr = isCoord(oLat, oLng) ? Number(oLat).toFixed(4) : '';
    const oLngStr = isCoord(oLat, oLng) ? Number(oLng).toFixed(4) : '';
    const dLatStr = isCoord(dLat, dLng) ? Number(dLat).toFixed(4) : '';
    const dLngStr = isCoord(dLat, dLng) ? Number(dLng).toFixed(4) : '';
    return [
      String(originName || 'Siliguri').trim().toLowerCase(),
      oLatStr,
      oLngStr,
      String(destName || 'Darjeeling').trim().toLowerCase(),
      dLatStr,
      dLngStr,
      Math.max(1, Number(daysCount) || 3),
      Math.max(1, Number(travelersCount) || 2),
      blockedId || '',
    ].join('|');
  }

  async function loadTripRouteAndDetails({
    originName,
    oLat,
    oLng,
    destName,
    dLat,
    dLng,
    daysCount,
    travelersCount,
    budgetTotalInr,
    blockedId = null,
  }) {
    const reqId = ++routeReqIdRef.current;
    const ctx = latestRouteContextRef.current;
    const safeOrigin = originName || 'Siliguri';
    const safeDest = destName || 'Darjeeling';
    const safeDays = Math.max(1, Number(daysCount ?? ctx.tripDays) || 3);
    const safePax = Math.max(1, Number(travelersCount ?? ctx.travelers) || 2);
    const safeBudget = Math.max(
      1000,
      Number(budgetTotalInr ?? ctx.selectedOption?.estimated_total_inr) || 12000
    );

    const origLat = oLat !== undefined ? oLat : ctx.originCoords?.lat;
    const origLng = oLng !== undefined ? oLng : ctx.originCoords?.lng;
    const destLat =
      dLat !== undefined ? dLat : ctx.selectedOption?.lat ?? ctx.destCoords?.lat;
    const destLng =
      dLng !== undefined ? dLng : ctx.selectedOption?.lng ?? ctx.destCoords?.lng;

    lastRouteFetchKeyRef.current = buildRouteFetchKey({
      originName: safeOrigin,
      oLat: origLat,
      oLng: origLng,
      destName: safeDest,
      dLat: destLat,
      dLng: destLng,
      daysCount: safeDays,
      travelersCount: safePax,
      blockedId,
    });

    const [routesRes, detailsRes] = await Promise.allSettled([
      planCorridorRoutes({
        origin: safeOrigin,
        destination: safeDest,
        blocked_corridor_id: blockedId ?? null,
        ...(isCoord(origLat, origLng)
          ? { origin_lat: Number(origLat), origin_lng: Number(origLng) }
          : {}),
        ...(isCoord(destLat, destLng)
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
        ...(isCoord(origLat, origLng)
          ? { origin_lat: Number(origLat), origin_lng: Number(origLng) }
          : {}),
        ...(isCoord(destLat, destLng)
          ? { dest_lat: Number(destLat), dest_lng: Number(destLng) }
          : {}),
      }),
    ]);

    if (reqId !== routeReqIdRef.current) return;

    const routeData = routesRes.status === 'fulfilled' ? routesRes.value : null;
    const detailsData = detailsRes.status === 'fulfilled' ? detailsRes.value : null;

    let recommendedRoute = null;
    if (routeData) {
      setRoutePlan(routeData);
      const rList = routeData.routes || [];
      recommendedRoute =
        rList.find((r) => r.is_recommended && !r.blocked) ||
        rList.find((r) => !r.blocked) ||
        rList[0] ||
        null;
      const nextActiveId = routeData.active_route_id || recommendedRoute?.id || '';
      if (nextActiveId) {
        setActiveRouteId(nextActiveId);
      }

      const resolvedDest = routeData.destination_resolved;
      if (resolvedDest && isCoord(resolvedDest.lat, resolvedDest.lng)) {
        const rLat = Number(resolvedDest.lat);
        const rLng = Number(resolvedDest.lng);
        lastRouteFetchKeyRef.current = buildRouteFetchKey({
          originName: safeOrigin,
          oLat: origLat,
          oLng: origLng,
          destName: safeDest,
          dLat: rLat,
          dLng: rLng,
          daysCount: safeDays,
          travelersCount: safePax,
          blockedId,
        });
        setDestCoords((prev) => {
          if (
            isCoord(prev?.lat, prev?.lng) &&
            Math.abs(Number(prev.lat) - rLat) < 0.0001 &&
            Math.abs(Number(prev.lng) - rLng) < 0.0001
          ) {
            return prev;
          }
          return { lat: rLat, lng: rLng };
        });
        setSelectedOption((prev) => {
          if (!prev) return prev;
          const sameDest =
            String(prev.destination_name || '').trim().toLowerCase() ===
            safeDest.trim().toLowerCase();
          if (!sameDest) return prev;
          const nextElev =
            prev.elevation_m ??
            (Number.isFinite(Number(resolvedDest.elevation_m))
              ? Number(resolvedDest.elevation_m)
              : null);
          const nextDist = recommendedRoute?.distance_km ?? prev.distance_km ?? null;
          return {
            ...prev,
            lat: isCoord(prev.lat, prev.lng) ? Number(prev.lat) : rLat,
            lng: isCoord(prev.lat, prev.lng) ? Number(prev.lng) : rLng,
            elevation_m: nextElev,
            distance_km: nextDist,
          };
        });
      }
    }

    const rawPins = [
      ...(Array.isArray(routeData?.enroute_stops) ? routeData.enroute_stops : []),
      ...(Array.isArray(detailsData?.enroute_pins) ? detailsData.enroute_pins : []),
    ];
    if (rawPins.length > 0) {
      const seenPins = new Set();
      const mergedPins = [];
      for (const pin of rawPins) {
        const key = String(pin?.name || '').trim().toLowerCase();
        if (!key || seenPins.has(key) || !isCoord(pin?.lat, pin?.lng)) continue;
        seenPins.add(key);
        mergedPins.push(pin);
        if (mergedPins.length >= 6) break;
      }
      setEnroutePins(mergedPins);
    } else if (detailsData) {
      setEnroutePins(detailsData.enroute_pins || []);
    }

    if (detailsData) {
      const currentReplan = latestReplanRef.current;
      const sameReplanDest =
        currentReplan &&
        Array.isArray(currentReplan.updated_days_plan) &&
        currentReplan.updated_days_plan.length > 0 &&
        String(currentReplan.destination || '').trim().toLowerCase() ===
          safeDest.trim().toLowerCase();
      setItineraryDetails(
        sameReplanDest
          ? {
              ...detailsData,
              day_plans: currentReplan.updated_days_plan,
              days_plan: currentReplan.updated_days_plan,
            }
          : detailsData
      );
    }
  }

  useEffect(() => {
    const destinationName = selectedOption?.destination_name || 'Darjeeling';
    const originName = activeOrigin || 'Siliguri';
    const safeDays = Math.max(1, Number(tripDays) || 3);
    const safePax = Math.max(1, Number(members.length) || 2);
    const safeBudget = Math.max(1000, Number(selectedOption?.estimated_total_inr) || 12000);
    const effDestLat = selectedOption?.lat ?? destCoords?.lat ?? null;
    const effDestLng = selectedOption?.lng ?? destCoords?.lng ?? null;

    const nextKey = buildRouteFetchKey({
      originName,
      oLat: originCoords?.lat,
      oLng: originCoords?.lng,
      destName: destinationName,
      dLat: effDestLat,
      dLng: effDestLng,
      daysCount: safeDays,
      travelersCount: safePax,
      blockedId: null,
    });
    if (lastRouteFetchKeyRef.current === nextKey) return;

    loadTripRouteAndDetails({
      originName,
      oLat: originCoords?.lat,
      oLng: originCoords?.lng,
      destName: destinationName,
      dLat: effDestLat,
      dLng: effDestLng,
      daysCount: safeDays,
      travelersCount: safePax,
      budgetTotalInr: safeBudget,
    });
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
    let cancelled = false;

    async function hydrateOfflineSnapshots() {
      try {
        const [activeSnap, routeSnap, itinerarySnap, replanSnap] = await Promise.all([
          loadTripSnapshot('active_plan'),
          loadTripSnapshot('route_plan'),
          loadTripSnapshot('itinerary_details'),
          loadTripSnapshot('replan_state'),
        ]);
        if (cancelled) return;

        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (activeSnap && typeof activeSnap === 'object' && isOffline) {
          if (activeSnap.selectedOption) {
            setSelectedOption((prev) => prev || activeSnap.selectedOption);
          }
          if (Number.isFinite(Number(activeSnap.tripDays)) && Number(activeSnap.tripDays) >= 1) {
            setTripDays(Math.max(1, Number(activeSnap.tripDays)));
          }
          if (
            Number.isFinite(Number(activeSnap.tripBudgetPerPersonInr)) &&
            Number(activeSnap.tripBudgetPerPersonInr) >= 500
          ) {
            setTripBudgetPerPersonInr(Math.round(Number(activeSnap.tripBudgetPerPersonInr)));
          }
          if (Array.isArray(activeSnap.members) && activeSnap.members.length > 0) {
            setMembers(activeSnap.members);
          }
          if (typeof activeSnap.activeRoomCode === 'string' && activeSnap.activeRoomCode.trim()) {
            setActiveRoomCode(activeSnap.activeRoomCode.trim().toUpperCase());
          }
        }

        if (routeSnap && typeof routeSnap === 'object' && routeSnap.routePlan) {
          setRoutePlan((prev) => prev || routeSnap.routePlan);
          if (typeof routeSnap.activeRouteId === 'string' && routeSnap.activeRouteId) {
            setActiveRouteId((prev) => prev || routeSnap.activeRouteId);
          }
        }
        if (itinerarySnap && typeof itinerarySnap === 'object') {
          setItineraryDetails((prev) => prev || itinerarySnap);
          if (Array.isArray(itinerarySnap.enroute_pins) && itinerarySnap.enroute_pins.length > 0) {
            setEnroutePins((prev) => (prev.length > 0 ? prev : itinerarySnap.enroute_pins));
          }
        }
        if (replanSnap && typeof replanSnap === 'object') {
          setReplanState((prev) => prev || replanSnap);
        }

        const roomCode = String(activeRoomCodeRef.current || '').trim().toUpperCase();
        if (isOffline && roomCode && roomCode !== 'LOCAL-DRAFT') {
          const cachedRoom = await loadCachedRoomState(roomCode);
          if (!cancelled && cachedRoom && Array.isArray(cachedRoom.checklist)) {
            setPackingChecklist((prev) => (prev.length > 0 ? prev : cachedRoom.checklist));
          }
        }
      } finally {
        if (!cancelled) {
          dexieHydratedRef.current = true;
        }
      }
    }

    hydrateOfflineSnapshots();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const engine = createSyncEngine({
      syncOpsRequest: (roomCode, reqBody) => syncRoomOps(roomCode, reqBody),
      onRoomSynced: (roomState, appliedOpIds) => {
        if (Array.isArray(appliedOpIds)) {
          appliedOpIds.forEach((id) => rememberAppliedOpId(id));
        }
        applyAuthoritativeRoomState(roomState);
      },
      onQueueChange: (nextStatus) => {
        setSyncStatus(nextStatus);
      },
    });
    syncEngineRef.current = engine;
    engine.startListeners(() => activeRoomCodeRef.current);

    return () => {
      engine.stopListeners();
      if (syncEngineRef.current === engine) {
        syncEngineRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const engine = syncEngineRef.current;
    if (!engine) return;
    const code = String(activeRoomCode || '').trim().toUpperCase() || 'LOCAL-DRAFT';
    engine.refreshStatus(code);
    if (code !== 'LOCAL-DRAFT' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      engine.flush(code).catch(() => {});
    }
  }, [activeRoomCode]);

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
          // Suppress self-originated echoes and never enqueue from inside WS handlers.
          if (msg?.client_id && msg.client_id === localClientId) {
            return;
          }
          if (
            Array.isArray(msg?.applied_op_ids) &&
            msg.applied_op_ids.length > 0 &&
            msg.applied_op_ids.every((id) => lastAppliedOpIdsRef.current.has(id))
          ) {
            return;
          }
          if (msg?.room_state && typeof msg.room_state === 'object') {
            if (Array.isArray(msg.applied_op_ids)) {
              msg.applied_op_ids.forEach((id) => rememberAppliedOpId(id));
            }
            cacheRoomState(msg.room_state.room_code || activeRoomCode, msg.room_state);
            applyAuthoritativeRoomState(msg.room_state);
            return;
          }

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
          if (msg.syncEvent === 'replan_applied' && msg.replanState) {
            const incomingKey = JSON.stringify({
              updated_at_ist: msg.replanState.updated_at_ist || '',
              disruption: msg.replanState.disruption || '',
              summary: msg.replanState.summary || '',
            });
            if (incomingKey !== lastRemoteReplanRef.current) {
              lastRemoteReplanRef.current = incomingKey;
              applyRemoteReplan(msg.replanState, msg.activeRouteId);
            }
          }
          if (msg.syncEvent === 'replan_reverted') {
            handleRevertReplan({ broadcast: false });
          }
          return;
        }
        if (msg?.type === 'REPLAN_APPLIED' && msg.replanState) {
          const incomingKey = JSON.stringify({
            updated_at_ist: msg.replanState.updated_at_ist || '',
            disruption: msg.replanState.disruption || '',
            summary: msg.replanState.summary || '',
          });
          if (incomingKey !== lastRemoteReplanRef.current) {
            lastRemoteReplanRef.current = incomingKey;
            applyRemoteReplan(msg.replanState, msg.activeRouteId);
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
  }, [activeRoomCode, localClientId]);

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
            client_id: localClientId,
            members,
            tripDays,
            selectedOption,
          })
        );
      } catch {
        // ignore send errors
      }
    }
  }, [members, tripDays, selectedOption, localClientId]);

  useEffect(() => {
    if (!dexieHydratedRef.current) return;
    saveTripSnapshot('active_plan', {
      selectedOption,
      tripDays,
      tripBudgetPerPersonInr,
      members,
      activeRoomCode,
    });
  }, [selectedOption, tripDays, tripBudgetPerPersonInr, members, activeRoomCode]);

  useEffect(() => {
    if (!dexieHydratedRef.current || !routePlan) return;
    saveTripSnapshot('route_plan', { routePlan, activeRouteId });
  }, [routePlan, activeRouteId]);

  useEffect(() => {
    if (!dexieHydratedRef.current || !itineraryDetails) return;
    saveTripSnapshot('itinerary_details', itineraryDetails);
  }, [itineraryDetails]);

  useEffect(() => {
    if (!dexieHydratedRef.current) return;
    saveTripSnapshot('replan_state', replanState);
  }, [replanState]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          selectedOption,
          tripDays,
          tripBudgetPerPersonInr,
          members,
          activeRoomCode,
          routePlan,
          activeRouteId,
          itineraryDetails,
          replanState,
        })
      );
      setOfflineCached(true);
    } catch {
      setOfflineCached(false);
    }
  }, [
    selectedOption,
    tripDays,
    tripBudgetPerPersonInr,
    members,
    activeRoomCode,
    routePlan,
    activeRouteId,
    itineraryDetails,
    replanState,
  ]);

  function notifyPeerSync(syncEvent) {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'ROOM_STATE_SYNC',
            client_id: localClientId,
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
    setExploreOptions(Array.isArray(options) ? options : []);
    if (meta?.days) {
      setTripDays(Math.max(1, Number(meta.days) || 1));
    }
    if (meta?.travelers) {
      setMembers((prev) => resizeMemberList(prev, meta.travelers, meta.origin || 'Siliguri'));
    }
    if (meta?.budgetPerPersonInr && Number(meta.budgetPerPersonInr) > 0) {
      setTripBudgetPerPersonInr(Math.max(500, Math.round(Number(meta.budgetPerPersonInr))));
    }
    if (meta?.budgetFitMeta !== undefined) {
      setBudgetFitMeta(meta.budgetFitMeta);
    }
  }

  function applyRemoteReplan(incomingReplan, remoteRouteId = '') {
    if (!incomingReplan) return;
    const prevOrig =
      latestReplanRef.current?.originalDaysPlan ||
      (Array.isArray(latestItineraryRef.current?.day_plans)
        ? latestItineraryRef.current.day_plans
        : []);
    const mergedState = {
      ...incomingReplan,
      originalDaysPlan: prevOrig,
    };
    setReplanState(mergedState);
    const nextDays = Array.isArray(incomingReplan.updated_days_plan)
      ? incomingReplan.updated_days_plan
      : [];
    if (nextDays.length > 0) {
      setItineraryDetails((prev) => ({
        ...(prev || {
          origin: activeOrigin || 'Siliguri',
          destination: incomingReplan.destination || selectedOption?.destination_name || 'Darjeeling',
          days: nextDays.length || tripDays,
          stays_and_dining: [],
          enroute_pins: enroutePins || [],
        }),
        day_plans: nextDays,
        days_plan: nextDays,
        ...(prev?.itinerary ? { itinerary: nextDays } : {}),
      }));
    }
    if (remoteRouteId) {
      setActiveRouteId(remoteRouteId);
    }
  }

  function handleApplyReplan(replanResponse) {
    if (!replanResponse) return;
    const prevOriginal =
      replanState?.originalDaysPlan ||
      (Array.isArray(itineraryDetails?.day_plans) ? itineraryDetails.day_plans : []);
    const nextState = {
      ...replanResponse,
      originalDaysPlan: prevOriginal,
    };
    setReplanState(nextState);

    const nextDaysPlan = Array.isArray(replanResponse.updated_days_plan)
      ? replanResponse.updated_days_plan
      : [];
    if (nextDaysPlan.length > 0) {
      setItineraryDetails((prev) => ({
        ...(prev || {
          origin: activeOrigin || 'Siliguri',
          destination: replanResponse.destination || selectedOption?.destination_name || 'Darjeeling',
          days: nextDaysPlan.length || tripDays,
          stays_and_dining: [],
          enroute_pins: enroutePins || [],
        }),
        day_plans: nextDaysPlan,
        days_plan: nextDaysPlan,
        ...(prev?.itinerary ? { itinerary: nextDaysPlan } : {}),
      }));
    }

    let nextRouteId = activeRouteId;
    if (replanResponse.recommend_corridor_switch && Array.isArray(routePlan?.routes)) {
      const safer = pickSaferOpenRoute(routePlan.routes, activeRouteId);
      if (safer && safer.id !== activeRouteId) {
        nextRouteId = safer.id;
        setActiveRouteId(safer.id);
        setRoutePlan((prevPlan) => {
          if (!prevPlan?.routes) return prevPlan;
          return {
            ...prevPlan,
            active_route_id: safer.id,
            routes: prevPlan.routes.map((rt) => ({
              ...rt,
              is_recommended: rt.id === safer.id && !rt.blocked,
            })),
          };
        });
      }
    }

    if (
      activeRoomCode &&
      activeRoomCode !== 'LOCAL-DRAFT' &&
      wsRef.current?.readyState === WebSocket.OPEN
    ) {
      try {
        lastRemoteReplanRef.current = JSON.stringify({
          updated_at_ist: nextState.updated_at_ist || '',
          disruption: nextState.disruption || '',
          summary: nextState.summary || '',
        });
        wsRef.current.send(
          JSON.stringify({
            type: 'ROOM_STATE_SYNC',
            client_id: localClientId,
            syncEvent: 'replan_applied',
            replanState: nextState,
            activeRouteId: nextRouteId,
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

  function handleRevertReplan({ broadcast = true } = {}) {
    const activeReplan = latestReplanRef.current;
    const origDays = activeReplan?.originalDaysPlan;
    if (Array.isArray(origDays) && origDays.length > 0) {
      setItineraryDetails((prev) =>
        prev
          ? {
              ...prev,
              day_plans: origDays,
              days_plan: origDays,
              ...(prev.itinerary ? { itinerary: origDays } : {}),
            }
          : prev
      );
    }
    setReplanState(null);

    if (
      broadcast &&
      activeRoomCode &&
      activeRoomCode !== 'LOCAL-DRAFT' &&
      wsRef.current?.readyState === WebSocket.OPEN
    ) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'ROOM_STATE_SYNC',
            client_id: localClientId,
            syncEvent: 'replan_reverted',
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

  const syncedTripPassPayload = useMemo(() => {
    const destName =
      selectedOption?.destination_name ||
      routePlan?.destination ||
      selectedDest?.name ||
      'Darjeeling';
    const origName =
      activeOrigin ||
      routePlan?.origin ||
      liveLocation?.city ||
      members[0]?.origin ||
      'Siliguri';
    const safePax = Math.max(1, members.length || 1);
    const liveDays = itineraryDetails?.day_plans || itineraryDetails?.days_plan || [];
    const rawStays = itineraryDetails?.stays_and_dining || itineraryDetails?.stays || [];
    const liveStays = rawStays.slice(0, 4).map((s) => ({
      name: s.name,
      stay_inr: Number(s.stay_inr || s.per_night_inr || 0),
      meal_inr: Number(s.meal_inr || 240),
      has_stay_and_dine: Boolean(s.has_stay_and_dine),
    }));

    const fallbackBreakdown = selectedOption?.pricing_breakdown
      ? {
          transport: Number(selectedOption.pricing_breakdown.transport_inr || 0),
          stay: Number(selectedOption.pricing_breakdown.stay_inr || 0),
          food: Number(selectedOption.pricing_breakdown.food_inr || 0),
          activities: Number(selectedOption.pricing_breakdown.activities_inr || 0),
          buffer: Math.round(
            Number(selectedOption.pricing_breakdown.total_inr || 0) * 0.1
          ),
        }
      : budgetResult
      ? {
          transport: Number(budgetResult.transport_total_inr || 0),
          stay: Number(budgetResult.stay_total_inr || 0),
          food: Number(budgetResult.food_total_inr || 0),
          activities: Number(budgetResult.activities_total_inr || 0),
          buffer: Math.round(Number(budgetResult.total_trip_inr || 0) * 0.1),
        }
      : {};

    const resolvedBudgetSummary = budgetSnapshot
      ? {
          total_inr: budgetSnapshot.totalInr,
          per_person_inr: budgetSnapshot.perPersonInr,
          tier_label: budgetSnapshot.tierLabel,
          vehicle_recommendation: budgetSnapshot.vehicleRecommendation,
          rooms_needed: budgetSnapshot.roomsNeeded,
          breakdown: budgetSnapshot.breakdown,
        }
      : {
          total_inr: Number(
            budgetResult?.total_trip_inr ?? selectedOption?.estimated_total_inr ?? 0
          ),
          per_person_inr: Number(
            budgetResult?.per_person_inr ??
              selectedOption?.per_person_inr ??
              Math.round((Number(selectedOption?.estimated_total_inr || 0)) / safePax)
          ),
          tier_label:
            budgetResult?.matched_tier_label ||
            selectedOption?.matched_tier_label ||
            'Smart Comfort',
          vehicle_recommendation:
            budgetResult?.vehicle_recommendation ||
            selectedOption?.vehicle_recommendation ||
            selectedOption?.recommended_vehicle ||
            (safePax <= 2
              ? 'Shared Sumo / Hatchback Taxi'
              : safePax <= 4
              ? 'Reserved Hill Sedan / WagonR'
              : 'Reserved Hill SUV'),
          rooms_needed: budgetResult?.rooms_needed || Math.max(1, Math.ceil(safePax / 2)),
          breakdown: fallbackBreakdown,
        };

    const stopList = (enroutePins?.length ? enroutePins : itineraryDetails?.enroute_pins || [])
      .map((p) => {
        if (typeof p === 'string') return p;
        if (!p?.name) return '';
        return p.type ? `${p.name} (${p.type})` : p.name;
      })
      .filter(Boolean);

    const basePackStrings =
      packingChecklist.length > 0
        ? packingChecklist.map((c) => (typeof c === 'string' ? c : c?.label)).filter(Boolean)
        : [
            'Original Government Photo ID + photocopies',
            'Offline route brief & 10,000mAh power bank',
            'Small-denomination INR cash buffer for hill stretches',
            'Motion sickness tablets, ORS sachets & basic first aid',
          ];

    const mergedPackItems = [];
    const seenPack = new Set();
    [...basePackStrings, ...(replanState?.packing_additions || [])].forEach((item) => {
      const clean = String(item || '').trim();
      const key = clean.toLowerCase();
      if (clean && !seenPack.has(key)) {
        seenPack.add(key);
        mergedPackItems.push(clean);
      }
    });

    return {
      destination: destName,
      origin: origName,
      region: selectedOption?.region || 'North Bengal & Eastern Himalayas',
      days: tripDays,
      travelers: safePax,
      members: members.map((m) => (typeof m === 'string' ? m : m?.name)).filter(Boolean),
      generated_by: authUser?.name || members?.[0]?.name || 'Pothik Traveler',
      budget_cap_per_person_inr: tripBudgetPerPersonInr,
      matched_tier_label:
        budgetSnapshot?.tierLabel || selectedOption?.matched_tier_label || 'Smart Comfort',
      vehicle_recommendation:
        budgetSnapshot?.vehicleRecommendation || selectedOption?.vehicle_recommendation || null,
      stay_style: selectedOption?.stay_style || null,
      room_code: activeRoomCode || 'LOCAL-DRAFT',
      route_name: activeRoute?.name || null,
      route_distance_km: activeRoute?.distance_km ?? selectedOption?.distance_km ?? null,
      route_duration_min: activeRoute?.duration_min ?? null,
      route_risk: activeRoute?.landslide_risk ?? null,
      routes: routePlan?.routes || [],
      enroute_stops: stopList,
      days_plan: liveDays,
      day_plans: liveDays,
      stays: liveStays,
      stays_and_dining: rawStays.slice(0, 6),
      budget_summary: resolvedBudgetSummary,
      replan_summary: replanState
        ? {
            disruption: replanState.disruption || replanState.disruption_type || '',
            summary: replanState.summary || '',
            applied_changes: replanState.applied_changes || replanState.adjusted_steps || [],
            custom_note_applied: replanState.custom_note_applied || '',
            days_left: replanState.days_left ?? replanState.remaining_days ?? null,
            updated_at_ist: replanState.updated_at_ist || '',
          }
        : null,
      meetup_summary: meetupResult?.recommended
        ? {
            name: meetupResult.recommended.name,
            area: meetupResult.recommended.area || '',
            avg_eta_min: meetupResult.recommended.avg_eta_min,
            eta_spread_min: meetupResult.recommended.eta_spread_min,
          }
        : null,
      packing_items: mergedPackItems,
      checklist: packingChecklist,
      expenses_total_inr: budgetSnapshot?.expensesTotalInr ?? null,
      settlements: budgetSnapshot?.settlements ?? [],
    };
  }, [
    selectedOption,
    routePlan,
    selectedDest,
    activeOrigin,
    liveLocation,
    members,
    tripDays,
    activeRoomCode,
    activeRoute,
    enroutePins,
    itineraryDetails,
    budgetSnapshot,
    budgetResult,
    replanState,
    meetupResult,
    packingChecklist,
    authUser,
    tripBudgetPerPersonInr,
  ]);

  async function handleQuickExportFieldDossier() {
    const destName = String(
      selectedOption?.destination_name || selectedDest?.name || ''
    ).trim();
    if (!destName) {
      throw new Error('Select a destination before downloading your Field Dossier.');
    }
    const cleanRoom = String(activeRoomCode || '').trim().toUpperCase();
    const origName = String(
      activeOrigin || liveLocation?.city || members?.[0]?.origin || 'Siliguri'
    ).trim() || 'Siliguri';
    const openRoutes = (routePlan?.routes || []).filter((r) => r && !r.blocked);
    const routeSummary = activeRoute
      ? {
          id: activeRoute.id || '',
          name: activeRoute.name || '',
          distance_km: activeRoute.distance_km ?? null,
          duration_min: activeRoute.duration_min ?? null,
          landslide_risk: activeRoute.landslide_risk || '',
          vehicle_note: activeRoute.vehicle_note || '',
          highlights: Array.isArray(activeRoute.highlights) ? activeRoute.highlights.slice(0, 4) : [],
          alternates: openRoutes
            .filter((rt) => rt.id !== activeRoute.id)
            .slice(0, 3)
            .map((rt) => ({
              id: rt.id || '',
              name: rt.name || '',
              distance_km: rt.distance_km ?? null,
              duration_min: rt.duration_min ?? null,
              landslide_risk: rt.landslide_risk || '',
              vehicle_note: rt.vehicle_note || '',
            })),
        }
      : null;

    const itineraryMatches =
      itineraryDetails &&
      String(itineraryDetails.destination || '').trim().toLowerCase() === destName.toLowerCase();
    const itinerarySource = itineraryMatches
      ? itineraryDetails?.day_plans || itineraryDetails?.days_plan || []
      : [];

    const payload = {
      origin: origName,
      destination: destName,
      corridor_id: activeRoute?.id || activeRouteId || null,
      days: Math.max(1, Number(tripDays) || 3),
      travelers: Math.max(1, members.length || 2),
      age_group: selectedOption?.age_group || 'Mixed',
      budget_inr:
        Number(
          budgetResult?.total_trip_inr ||
            budgetSnapshot?.totalInr ||
            selectedOption?.estimated_total_inr ||
            0
        ) || null,
      travel_month: new Date().getMonth() + 1,
      ...(cleanRoom && cleanRoom !== 'LOCAL-DRAFT' ? { room_code: cleanRoom } : {}),
      itinerary: Array.isArray(itinerarySource) ? itinerarySource : [],
      ...(routeSummary ? { route_summary: routeSummary } : {}),
      ...(activeConstraintReport ? { constraint_report: activeConstraintReport } : {}),
    };

    const { blob, filename } = await exportFieldDossierPdf(payload);
    triggerPdfDownload(blob, filename);
    return { filename };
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
      setBudgetSnapshot(null);
      setReplanState(null);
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
    if (meta && Object.prototype.hasOwnProperty.call(meta, 'originLat')) {
      setOriginCoords(
        isCoord(meta.originLat, meta.originLng)
          ? { lat: Number(meta.originLat), lng: Number(meta.originLng) }
          : null
      );
    }
    const lat = Number(opt?.lat);
    const lng = Number(opt?.lng);
    if (isCoord(opt?.lat, opt?.lng)) {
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
    } else if (isCoord(meta?.destLat, meta?.destLng)) {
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
    const hasExplicitOrig =
      meta && Object.prototype.hasOwnProperty.call(meta, 'originLat');
    const useOrigLat = hasExplicitOrig
      ? isCoord(meta.originLat, meta.originLng)
        ? Number(meta.originLat)
        : null
      : originCoords?.lat ?? null;
    const useOrigLng = hasExplicitOrig
      ? isCoord(meta.originLat, meta.originLng)
        ? Number(meta.originLng)
        : null
      : originCoords?.lng ?? null;

    const normalized = normalizeHeroOption(optionOrPick, 0, {
      days: safeDays,
      travelers: safeTravelers,
    });

    if (meta?.origin) {
      setActiveOrigin(safeOrigin);
    }
    if (hasExplicitOrig) {
      setOriginCoords(
        isCoord(useOrigLat, useOrigLng) ? { lat: useOrigLat, lng: useOrigLng } : null
      );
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

    const useDestLat = normalized.lat ?? (isCoord(meta?.destLat, meta?.destLng) ? Number(meta.destLat) : null);
    const useDestLng = normalized.lng ?? (isCoord(meta?.destLat, meta?.destLng) ? Number(meta.destLng) : null);

    handleSelectOption(normalized, {
      days: safeDays,
      travelers: safeTravelers,
      origin: safeOrigin,
      originLat: useOrigLat,
      originLng: useOrigLng,
      destLat: useDestLat,
      destLng: useDestLng,
    });

    setActiveTab('route');
    loadTripRouteAndDetails({
      originName: safeOrigin,
      oLat: useOrigLat,
      oLng: useOrigLng,
      destName: normalized.destination_name,
      dLat: useDestLat,
      dLng: useDestLng,
      daysCount: safeDays,
      travelersCount: safeTravelers,
      budgetTotalInr: normalized.estimated_total_inr || 12000,
    });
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
    const nextOriginName = nextLoc.city || nextLoc.locality || nextLoc.label || 'Siliguri';
    const validLocCoords = isCoord(nextLoc.lat, nextLoc.lng);
    const nextOrigLat = validLocCoords ? Number(nextLoc.lat) : originCoords?.lat;
    const nextOrigLng = validLocCoords ? Number(nextLoc.lng) : originCoords?.lng;

    setLiveLocation(nextLoc);
    setActiveOrigin(nextOriginName);
    if (validLocCoords) {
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

    if (selectedOption?.destination_name) {
      loadTripRouteAndDetails({
        originName: nextOriginName,
        oLat: nextOrigLat,
        oLng: nextOrigLng,
        destName: selectedOption.destination_name,
        dLat: selectedOption.lat ?? destCoords?.lat ?? null,
        dLng: selectedOption.lng ?? destCoords?.lng ?? null,
        daysCount: tripDays,
        travelersCount: members.length,
        budgetTotalInr: selectedOption.estimated_total_inr || 12000,
      });
    }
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
    const safeBudgetPerPerson = Math.max(
      500,
      Math.round(Number(budgetPerPerson) || tripBudgetPerPersonInr || 5000)
    );
    const totalBudgetInr = Math.round(safeBudgetPerPerson * pax);

    const hasOrigProp = originLat !== undefined && originLng !== undefined;
    const resolvedOrigLat = isCoord(originLat, originLng)
      ? Number(originLat)
      : !hasOrigProp &&
        safeOrigin.toLowerCase() === String(activeOrigin || '').trim().toLowerCase() &&
        isCoord(originCoords?.lat, originCoords?.lng)
      ? Number(originCoords.lat)
      : null;
    const resolvedOrigLng = isCoord(originLat, originLng)
      ? Number(originLng)
      : !hasOrigProp &&
        safeOrigin.toLowerCase() === String(activeOrigin || '').trim().toLowerCase() &&
        isCoord(originCoords?.lat, originCoords?.lng)
      ? Number(originCoords.lng)
      : null;
    const hasCustomDestCoords = isCoord(destLat, destLng);

    setTripBudgetPerPersonInr(safeBudgetPerPerson);
    setActiveOrigin(safeOrigin);
    setTripDays(safeDays);
    setReplanState(null);
    handleTravelersChange(pax);
    setOriginCoords(
      isCoord(resolvedOrigLat, resolvedOrigLng)
        ? { lat: resolvedOrigLat, lng: resolvedOrigLng }
        : null
    );
    setDestCoords(
      hasCustomDestCoords ? { lat: Number(destLat), lng: Number(destLng) } : null
    );

    const cleanDestInput = String(destination || '').trim();
    const targetLower = cleanDestInput.toLowerCase();

    try {
      const data = await planByBudget({
        origin: safeOrigin,
        ...(isCoord(resolvedOrigLat, resolvedOrigLng)
          ? { origin_lat: resolvedOrigLat, origin_lng: resolvedOrigLng }
          : {}),
        ...(cleanDestInput ? { preferred_destination: cleanDestInput } : {}),
        ...(hasCustomDestCoords
          ? { dest_lat: Number(destLat), dest_lng: Number(destLng) }
          : {}),
        days: safeDays,
        travelers: pax,
        budget_per_person_inr: safeBudgetPerPerson,
        total_budget_inr: totalBudgetInr,
        strict_budget: true,
        age_group: 'Youth',
        food_pref: 'All',
        vibe: 'Balanced',
      });

      const normalized = (data?.options || []).map((opt, idx) =>
        normalizeHeroOption(opt, idx, { days: safeDays, travelers: pax })
      );
      const nextFitMeta = {
        budget_fit: data?.budget_fit || null,
        requested_destination_fit: data?.requested_destination_fit || null,
      };
      setExploreOptions(normalized);
      setBudgetFitMeta(nextFitMeta);

      const reqFit = data?.requested_destination_fit || null;
      if (reqFit && reqFit.fits === false) {
        if (normalized.length > 0) {
          handleSelectOption(normalized[0], {
            days: safeDays,
            travelers: pax,
            origin: safeOrigin,
            originLat: resolvedOrigLat,
            originLng: resolvedOrigLng,
          });
        }
        setActiveTab('explore');
        scrollToPlanner();
        return;
      }

      const matchedOpt =
        normalized.find(
          (opt) =>
            targetLower &&
            (String(opt.destination_name || '').toLowerCase() === targetLower ||
              String(opt.destination_name || '').toLowerCase().includes(targetLower) ||
              targetLower.includes(String(opt.destination_name || '').toLowerCase()))
        ) ||
        normalized[0] ||
        null;

      if (matchedOpt) {
        const calcMembers = resizeMemberList(
          members.length > 0 ? members : [{ name: authUser?.name || 'You', origin: safeOrigin }],
          pax,
          safeOrigin,
          12
        );
        recalculateGroupBudget({
          members: calcMembers,
          days: safeDays,
          ...(Number.isFinite(Number(matchedOpt.distance_km)) && Number(matchedOpt.distance_km) > 0
            ? { distance_km: Number(matchedOpt.distance_km) }
            : {}),
          destination: matchedOpt.destination_name,
          budget_per_person_inr: safeBudgetPerPerson,
          tier: matchedOpt.matched_tier || 'auto',
        })
          .then((res) => {
            if (res) setBudgetResult(res);
          })
          .catch(() => {});

        handlePlanSpot(matchedOpt, {
          days: safeDays,
          travelers: pax,
          origin: safeOrigin,
          originLat: resolvedOrigLat,
          originLng: resolvedOrigLng,
          destLat: matchedOpt.lat ?? (hasCustomDestCoords ? Number(destLat) : null),
          destLng: matchedOpt.lng ?? (hasCustomDestCoords ? Number(destLng) : null),
        });
        return;
      }

      setActiveTab('explore');
      scrollToPlanner();
    } catch {
      setActiveTab('explore');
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
    const hasPromptBudget = promptMentionsBudget(cleaned);

    const vibePayload = {
      prompt: cleaned,
      ...(passedOrigin ? { origin: passedOrigin } : {}),
      ...(isCoord(passedOrigLat, passedOrigLng)
        ? { origin_lat: Number(passedOrigLat), origin_lng: Number(passedOrigLng) }
        : {}),
      ...(passedTravelers ? { travelers: passedTravelers } : {}),
      budget_per_person_inr: hasPromptBudget ? null : tripBudgetPerPersonInr,
      strict_budget: true,
    };

    try {
      const data = await planByVibe(vibePayload);
      const intent = data?.parsed || data?.parsed_intent || {};
      const nextDays = Math.max(1, Number(intent.days || tripDays || 3));
      const nextTravelers = Math.max(1, Number(intent.travelers || passedTravelers || members.length || 2));
      const nextOrigin = intent.origin || passedOrigin || activeOrigin || 'Siliguri';
      const parsedPp = Number(intent.budget_per_person_inr || 0);
      if (Number.isFinite(parsedPp) && parsedPp > 0) {
        setTripBudgetPerPersonInr(Math.max(500, Math.round(parsedPp)));
      }

      const normalized = (data?.options || []).map((opt, idx) =>
        normalizeHeroOption(opt, idx, { days: nextDays, travelers: nextTravelers })
      );
      const nextFitMeta = {
        budget_fit: data?.budget_fit || null,
        requested_destination_fit: data?.requested_destination_fit || null,
      };

      const sameOrigin =
        !passedOrigin || nextOrigin.trim().toLowerCase() === passedOrigin.trim().toLowerCase();
      setActiveOrigin(nextOrigin);
      setOriginCoords(
        sameOrigin && isCoord(passedOrigLat, passedOrigLng)
          ? { lat: Number(passedOrigLat), lng: Number(passedOrigLng) }
          : null
      );
      setExploreOptions(normalized);
      setBudgetFitMeta(nextFitMeta);
      setTripDays(nextDays);
      setMembers((prev) => resizeMemberList(prev, nextTravelers, nextOrigin || 'Siliguri'));

      if (normalized.length > 0) {
        handleSelectOption(normalized[0], {
          days: nextDays,
          travelers: nextTravelers,
          origin: nextOrigin,
          originLat: sameOrigin ? passedOrigLat : null,
          originLng: sameOrigin ? passedOrigLng : null,
        });
      }
    } catch {
      // keep existing workspace state when offline
    }
    setActiveTab('explore');
    scrollToPlanner();
  }

  async function handleApplySuggestedBudget(newBudgetPerPersonInr, targetDestination = null) {
    const nextBudget = Math.max(500, Math.round(Number(newBudgetPerPersonInr) || 5000));
    const destName = targetDestination || selectedOption?.destination_name || 'Darjeeling';
    const matchesCurrentDest =
      selectedOption?.destination_name &&
      destName.trim().toLowerCase() === String(selectedOption.destination_name).trim().toLowerCase();
    setTripBudgetPerPersonInr(nextBudget);
    await handleBuildTrip({
      origin: activeOrigin || 'Siliguri',
      originLat: originCoords?.lat ?? null,
      originLng: originCoords?.lng ?? null,
      destination: destName,
      destLat: matchesCurrentDest ? selectedOption.lat ?? destCoords?.lat ?? null : null,
      destLng: matchesCurrentDest ? selectedOption.lng ?? destCoords?.lng ?? null : null,
      days: tripDays,
      travelers: members.length,
      budgetPerPerson: nextBudget,
    });
  }

  async function handleApplySuggestedDays(newDays, targetDestination = null) {
    const nextDays = Math.max(1, Math.min(14, Math.round(Number(newDays) || 1)));
    const destName = targetDestination || selectedOption?.destination_name || 'Darjeeling';
    const matchesCurrentDest =
      selectedOption?.destination_name &&
      destName.trim().toLowerCase() === String(selectedOption.destination_name).trim().toLowerCase();
    setTripDays(nextDays);
    await handleBuildTrip({
      origin: activeOrigin || 'Siliguri',
      originLat: originCoords?.lat ?? null,
      originLng: originCoords?.lng ?? null,
      destination: destName,
      destLat: matchesCurrentDest ? selectedOption.lat ?? destCoords?.lat ?? null : null,
      destLng: matchesCurrentDest ? selectedOption.lng ?? destCoords?.lng ?? null : null,
      days: nextDays,
      travelers: members.length,
      budgetPerPerson: tripBudgetPerPersonInr,
    });
  }

  useEffect(() => {
    if (didHydrateQueryRef.current) return;
    didHydrateQueryRef.current = true;

    const qTab = String(searchParams.get('tab') || '').trim().toLowerCase();
    const qDest = String(searchParams.get('dest') || '').trim();
    const qDays = Number(searchParams.get('days'));
    const qPax = Number(searchParams.get('pax'));
    const qBudget = Number(searchParams.get('budget'));
    const qA11y = searchParams.get('a11y');
    const qAuth = searchParams.get('auth');

    if (qA11y === '1') {
      setA11yOpen(true);
    }
    if (qAuth === 'signin') {
      setAuthMode('login');
      setAuthOpen(true);
    }

    const hasValidDays = Number.isFinite(qDays) && qDays >= 1;
    const hasValidPax = Number.isFinite(qPax) && qPax >= 1;
    const hasValidBudget = Number.isFinite(qBudget) && qBudget >= 500;

    const validDays = hasValidDays
      ? Math.max(1, Math.min(14, Math.round(qDays)))
      : tripDays;
    const validPax = hasValidPax
      ? Math.max(1, Math.min(12, Math.round(qPax)))
      : members.length;
    const validBudget = hasValidBudget
      ? Math.round(qBudget)
      : tripBudgetPerPersonInr;

    if (hasValidDays) {
      setTripDays(validDays);
    }
    if (hasValidPax) {
      handleTravelersChange(validPax);
    }
    if (hasValidBudget) {
      setTripBudgetPerPersonInr(validBudget);
    }

    const hasValidTab = ['explore', 'route', 'budget', 'crew'].includes(qTab);
    if (hasValidTab) {
      setActiveTab(qTab);
      window.requestAnimationFrame(() => {
        document.getElementById('planner-section')?.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
        });
      });
    }

    if (qDest) {
      handleBuildTrip({
        origin: activeOrigin || 'Siliguri',
        originLat: null,
        originLng: null,
        destination: qDest,
        destLat: null,
        destLng: null,
        days: validDays,
        travelers: validPax,
        budgetPerPerson: validBudget,
      });
    } else if (!hasValidTab) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {!reduceMotion && !highContrast && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: trailScaleX }}
          className="print:hidden no-print pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[#1B5E3F] via-[#C97A1B] to-[#132625]"
        />
      )}
      <div className="print:hidden no-print">
        <CherryBlossomBg />
      </div>
      <div className="relative z-10 min-h-screen flex flex-col overflow-x-clip bg-transparent text-[#132625] pb-20 lg:pb-0 print:min-h-0 print:overflow-visible print:pb-0">
      <a
        href="#main-content"
        className="print:hidden no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-[#132625] focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-[#FBF9F4] focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="print:hidden no-print">
        <HeroLanding
        origin={activeOrigin}
        destination={selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'}
        days={tripDays}
        budgetPerPersonInr={tripBudgetPerPersonInr}
        onBudgetPerPersonChange={setTripBudgetPerPersonInr}
        budgetSnapshot={budgetSnapshot}
        requestedDestFit={budgetFitMeta?.requested_destination_fit || null}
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
      </div>

      <div className="print:hidden no-print">
        <NerWaveDivider />
      </div>

      {/* Live SOS Broadcast Banner */}
      {activeSos && (
        <div className="bg-[#B83227] text-[#FBF9F4] border-b border-[#96261D]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Radio className="w-4 h-4 animate-pulse shrink-0" />
              <span>
                LIVE SOS ALERT: {activeSos.member_name || 'Crew Member'} at{' '}
                <span className="font-mono-num">
                  {activeSos.lat}, {activeSos.lng}
                </span>
              </span>
            </div>
            <div className="print:hidden no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setLiveMapVisible(true);
                  setLiveMapCollapsed(false);
                }}
                className="px-2.5 py-1 rounded bg-[#FBF9F4]/15 hover:bg-[#FBF9F4]/25 font-semibold cursor-pointer"
              >
                Show on Map
              </button>
              <a
                href={`https://maps.google.com/?q=${activeSos.lat},${activeSos.lng}`}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded bg-[#FBF9F4]/15 hover:bg-[#FBF9F4]/25 font-semibold underline"
              >
                Open in Google Maps
              </a>
              <button
                type="button"
                onClick={() => setSosOpen(true)}
                className="px-3 py-1 rounded bg-[#FBF9F4] text-[#B83227] font-bold hover:bg-[#FBF9F4]/90 cursor-pointer"
              >
                Open SOS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Sidebar + Editorial Planner Workspace */}
      <ErrorBoundary>
        <div id="planner-section" className="flex w-full flex-1 flex-col scroll-mt-6">
          <main
            id="main-content"
            className="mx-auto -mt-2 flex w-full max-w-7xl flex-1 items-start gap-6 px-3.5 pt-4 pb-24 sm:px-6 lg:px-8 lg:pb-10 scroll-mt-6 print:m-0 print:block print:max-w-none print:p-0"
          >
          <DesktopSidebarNav
            activeTab={activeTab}
            collapsed={sidebarCollapsed}
            onSelectTab={setActiveTab}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          />

          <div className="min-w-0 flex-1 space-y-6 print:space-y-4">
          {/* Collapsible Live Map View when SOS or Fair Meet-Up is active on another tab */}
          {activeTab !== 'route' && (activeSos || meetupResult) && liveMapVisible && (
            <section className="rounded-2xl border border-[#132625]/15 bg-white p-4 sm:p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      activeSos ? 'bg-[#B83227]/12 text-[#B83227]' : 'bg-[#C97A1B]/15 text-[#C97A1B]'
                    }`}
                  >
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#132625]">
                      Live Map View{' '}
                      {activeSos ? '— Active SOS Location' : '— Fair Meet-Up Midpoint'}
                    </h2>
                    <p className="text-xs text-[#3B5250]">
                      {activeSos
                        ? `Live alert pin for ${activeSos.member_name || 'Crew Member'} (${activeSos.lat}, ${activeSos.lng})`
                        : `Recommended midpoint: ${meetupResult?.recommended?.name || 'Computed'}`}
                    </p>
                  </div>
                </div>

                <div className="print:hidden no-print flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLiveMapCollapsed((c) => !c)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#132625]/15 bg-[#FBF9F4] px-3 py-1.5 text-xs font-semibold text-[#132625] hover:border-[#132625]/35 cursor-pointer"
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
                    className="rounded-xl bg-[#1B5E3F] px-3 py-1.5 text-xs font-semibold text-[#FBF9F4] transition hover:bg-[#132625] cursor-pointer"
                  >
                    Routes &amp; Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveMapVisible(false)}
                    aria-label="Close live map view"
                    className="rounded-xl border border-[#132625]/15 bg-[#FBF9F4] p-1.5 text-[#3B5250] hover:border-[#B83227] hover:text-[#B83227] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {!liveMapCollapsed && (
                <div className="mt-3.5 h-[360px] w-full">
                  <PothikMap
                    options={exploreOptions}
                    selectedOption={selectedOption}
                    onSelectOption={handleSelectOption}
                    routePlan={routePlan}
                    routes={routePlan?.routes || []}
                    activeRouteId={activeRouteId}
                    onSelectRouteId={setActiveRouteId}
                    enroutePins={enroutePins}
                    liveLocation={liveLocation}
                    meetupResult={meetupResult}
                    activeSos={activeSos}
                  />
                </div>
              )}
            </section>
          )}

          {/* Active Section Header */}
          <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#132625]/10 pb-4">
            <div>
              <span className="font-mono-num text-xs font-semibold uppercase tracking-wider text-[#C97A1B]">
                {currentTabMeta.label}
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#132625]">
                {currentTabMeta.title}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-[#3B5250]">
                {currentTabMeta.description}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#132625]/12 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#132625] shadow-sm">
              <MapPin className="h-3.5 w-3.5 text-[#1B5E3F]" />
              <span>
                {selectedOption?.destination_name || 'Darjeeling'} ·{' '}
                <span className="font-mono-num">{tripDays}</span>{' '}
                {tripDays === 1 ? 'day' : 'days'} ·{' '}
                <span className="font-mono-num">{members.length}</span>{' '}
                {members.length === 1 ? 'traveler' : 'travelers'}
              </span>
            </div>
          </header>

          <OfflineSyncStrip
            isOnline={syncStatus.isOnline}
            pendingCount={syncStatus.pendingCount}
            rejectedCount={syncStatus.rejectedCount}
            isSyncing={syncStatus.isSyncing}
            lastSyncedAt={syncStatus.lastSyncedAt}
            onSyncNow={activeRoomCode !== 'LOCAL-DRAFT' ? handleManualRoomSync : null}
          />

          {/* Active Tab Content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 7 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeTab === 'explore' && (
                <div className="space-y-6">
                  <ExploreTab
                    initialOptions={exploreOptions}
                    tripOptions={exploreOptions}
                    selectedOption={selectedOption}
                    budgetPerPersonInr={tripBudgetPerPersonInr}
                    onBudgetPerPersonChange={setTripBudgetPerPersonInr}
                    budgetFitMeta={budgetFitMeta}
                    onBudgetFitMetaChange={setBudgetFitMeta}
                    onOptionsChange={setExploreOptions}
                    onApplySuggestedBudget={handleApplySuggestedBudget}
                    onApplySuggestedDays={handleApplySuggestedDays}
                    onOptionsGenerated={handleOptionsGenerated}
                    onSelectOption={handleSelectOption}
                    onPlanSpot={handlePlanSpot}
                    origin={activeOrigin}
                    liveLocation={liveLocation}
                    originCoords={originCoords}
                    travelers={members.length}
                    days={tripDays}
                    onTravelersChange={handleTravelersChange}
                    onDaysChange={(nextD) => setTripDays(Math.max(1, Number(nextD) || 1))}
                    initialDays={tripDays}
                    initialTravelers={members.length}
                    initialOrigin={activeOrigin}
                    roomCode={activeRoomCode}
                    onOpenExplain={() => setExplainOpen(true)}
                  />

                  {selectedDest && (
                    <section className="rounded-2xl bg-[#132625] p-5 sm:p-6 text-[#FBF9F4] shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-[#C97A1B]">
                            {selectedDest.region}
                          </div>
                          <h2 className="mt-0.5 text-xl font-bold">{selectedDest.name}</h2>
                        </div>
                        <span className="font-mono-num rounded-full bg-[#1B5E3F] px-3 py-1 text-xs font-semibold text-[#FBF9F4]">
                          {selectedDest.elevation_m} m
                        </span>
                      </div>
                      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#FBF9F4]/85">
                        {selectedDest.summary}
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#FBF9F4]/15 pt-4 text-xs sm:grid-cols-4">
                        <div>
                          <span className="block text-[#FBF9F4]/65">Typical Daily Base</span>
                          <span className="font-mono-num font-semibold">
                            {formatMoney(selectedDest.min_budget_per_day_inr)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[#FBF9F4]/65">Best Months</span>
                          <span className="font-semibold">{selectedDest.best_months}</span>
                        </div>
                        <div className="print:hidden no-print col-span-2 flex items-center sm:justify-end">
                          <button
                            type="button"
                            onClick={() => handleFocusRegionalHub(selectedDest)}
                            className="pothik-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-[#C97A1B] px-4 py-2 text-xs font-bold text-[#FBF9F4] hover:bg-[#A86515] cursor-pointer"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                            Plan {selectedDest.name} Routes
                          </button>
                        </div>
                      </div>
                      {selectedDest.permit_required && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#C97A1B]/40 bg-[#C97A1B]/20 p-3 text-xs">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A1B]" />
                          <span>{selectedDest.permit_notes}</span>
                        </div>
                      )}
                    </section>
                  )}

                  <section className="rounded-2xl border border-[#132625]/15 bg-white p-5 sm:p-6 shadow-sm">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold tracking-tight text-[#132625]">
                          Regional Hubs Directory ({destinations.length})
                        </h2>
                        <p className="text-xs text-[#3B5250]">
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
                                ? 'bg-[#FBF9F4] border-[#C97A1B] ring-1 ring-[#C97A1B]'
                                : 'bg-[#FBF9F4]/60 border-[#132625]/12 hover:border-[#1B5E3F]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <MapPin
                                  className={`h-4 w-4 shrink-0 ${
                                    isSelected ? 'text-[#C97A1B]' : 'text-[#132625]'
                                  }`}
                                />
                                <span className="text-sm font-bold text-[#132625]">{dest.name}</span>
                              </div>
                              <span className="font-mono-num text-xs font-semibold text-[#1B5E3F]">
                                {formatMoney(dest.min_budget_per_day_inr)}/day
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 pl-6 text-xs text-[#3B5250]">
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                <span>{dest.region}</span>
                                <span>·</span>
                                <span className="font-mono-num">{dest.elevation_m} m</span>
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
                  liveLocation={liveLocation}
                  originCoords={originCoords}
                  destCoords={destCoords}
                  selectedDestination={
                    selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'
                  }
                  days={tripDays}
                  members={members}
                  travelers={members.length}
                  budgetInr={
                    budgetResult?.total_trip_inr ||
                    budgetSnapshot?.totalInr ||
                    selectedOption?.estimated_total_inr ||
                    12000
                  }
                  roomCode={
                    activeRoomCode && activeRoomCode !== 'LOCAL-DRAFT'
                      ? activeRoomCode
                      : null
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
                  tripOptions={exploreOptions}
                  selectedOption={selectedOption}
                  onSelectOption={handleSelectOption}
                  meetupResult={meetupResult}
                  activeSos={activeSos}
                  replanState={replanState}
                  budgetSnapshot={budgetSnapshot}
                  isOnline={syncStatus.isOnline}
                  onApplyReplan={handleApplyReplan}
                  onRevertReplan={() => handleRevertReplan({ broadcast: true })}
                  onOpenExplain={() => setExplainOpen(true)}
                  onGoToTab={(tabId) => {
                    setActiveTab(tabId);
                    scrollToPlanner();
                  }}
                />
              )}

              {activeTab === 'budget' && (
                <BudgetSplitTab
                  selectedOption={selectedOption}
                  budgetCapPerPersonInr={tripBudgetPerPersonInr}
                  onBudgetCapChange={setTripBudgetPerPersonInr}
                  members={members}
                  onMembersChange={setMembers}
                  days={tripDays}
                  onDaysChange={setTripDays}
                  routeDistanceKm={activeRoute?.distance_km ?? selectedOption?.distance_km ?? null}
                  activeRoute={activeRoute}
                  roomCode={activeRoomCode}
                  onRoomCodeChange={(code) => setActiveRoomCode(String(code || '').toUpperCase())}
                  roomSyncTick={roomSyncTick}
                  replanState={replanState}
                  onBudgetResultChange={setBudgetResult}
                  onBudgetSnapshotChange={setBudgetSnapshot}
                  onExpenseSynced={() => notifyPeerSync('expenses')}
                  onQueueRoomOp={handleQueueRoomOp}
                />
              )}

              {activeTab === 'crew' && (
                <CrewPackTab
                  selectedOption={selectedOption}
                  liveLocation={liveLocation}
                  origin={activeOrigin}
                  routePlan={routePlan}
                  activeRouteId={activeRouteId}
                  activeRoute={activeRoute}
                  enroutePins={enroutePins}
                  days={tripDays}
                  members={members}
                  activeRoomCode={activeRoomCode}
                  roomCode={activeRoomCode}
                  itineraryDetails={itineraryDetails}
                  budgetResult={budgetResult}
                  budgetSnapshot={budgetSnapshot}
                  replanState={replanState}
                  syncedTripPassPayload={syncedTripPassPayload}
                  roomSyncTick={roomSyncTick}
                  connectedPeers={connectedPeers}
                  meetupResult={meetupResult}
                  onOpenMeetup={() => setMeetupOpen(true)}
                  onChecklistChange={setPackingChecklist}
                  onChecklistSynced={() => notifyPeerSync('checklist')}
                  onQueueRoomOp={handleQueueRoomOp}
                  onRoomSynced={(room) => {
                    if (room?.room_code) {
                      setActiveRoomCode(room.room_code);
                      cacheRoomState(room.room_code, room);
                    }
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
            </motion.div>
          </AnimatePresence>
          </div>
          </main>
        </div>
      </ErrorBoundary>

      <div className="print:hidden no-print">
        <MountainFooter
          onNavigateTab={(tabId) => setActiveTab(tabId)}
          onSelectDestination={handlePlanSpot}
          onOpenSos={() => setSosOpen(true)}
          onOpenAccessibility={() => setA11yOpen(true)}
        />
      </div>

      <div className="print:hidden no-print">
        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            document.getElementById('planner-section')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      </div>

      <FairMeetupModal
        open={meetupOpen}
        onClose={() => setMeetupOpen(false)}
        members={members}
        liveLocation={liveLocation}
        originCoords={originCoords}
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
        destination={selectedOption?.destination_name || selectedDest?.name || ''}
        isOnline={syncStatus.isOnline}
        onExportFieldDossier={handleQuickExportFieldDossier}
        activeSos={activeSos}
        liveLocation={liveLocation}
        originCoords={originCoords}
        selectedOption={selectedOption}
        defaultCoords={{
          lat: Number(
            liveLocation?.lat ?? originCoords?.lat ?? selectedOption?.lat ?? selectedDest?.lat ?? 26.7271
          ),
          lng: Number(
            liveLocation?.lng ?? originCoords?.lng ?? selectedOption?.lng ?? selectedDest?.lng ?? 88.3953
          ),
        }}
        onBroadcastSos={handleBroadcastSos}
        onResolveSos={() => {
          lastOfflineSosQueuedAtRef.current = 0;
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
        constraintReport={activeConstraintReport}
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

export default function App() {
  const navigate = useNavigate();
  const { reduceMotion } = usePreferences();

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <NetworkStatusBanner onOpenOfflineGuide={() => navigate('/offline')} />
      <Routes>
        <Route path="/" element={<PothikPlannerWorkspace />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/cookies" element={<CookiesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/offline" element={<OfflinePage />} />
        <Route path="/status/:code" element={<StatusRoutePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <StorageNoticeBanner />
      <InstallAppPrompt />
    </MotionConfig>
  );
}
