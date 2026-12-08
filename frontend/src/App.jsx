import { useEffect, useMemo, useRef, useState } from 'react';
import ExploreTab from './components/ExploreTab';
import RouteLiveTab from './components/RouteLiveTab';
import BudgetSplitTab from './components/BudgetSplitTab';
import CrewPackTab from './components/CrewPackTab';
import PothikMap from './components/PothikMap';
import ErrorBoundary from './components/ErrorBoundary';
import ExplainableDrawer from './components/ExplainableDrawer';
import AuthModal from './components/AuthModal';
import HeroLanding from './components/HeroLanding';
import { FairMeetupModal, SosEmergencyModal } from './components/DockedUtilities';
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
} from './api';
import {
  AlertTriangle,
  Backpack,
  Compass,
  HelpCircle,
  Map as MapIcon,
  MapPin,
  Navigation,
  Radio,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';

const STORAGE_KEY = 'pothik_offline_pass_v1';
const AUTH_STORAGE_KEY = 'pothik_auth_v1';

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
    label: '01 Explore',
    icon: Compass,
    title: 'Explore Regional Hubs & Vibe Discovery',
    description:
      'Discover North Bengal, Dooars, and Sikkim hubs matched to budget, group size, and age profile.',
  },
  {
    id: 'routes',
    label: '02 Route & Live',
    icon: MapIcon,
    title: 'Adaptive Hill Routes & Day Logistics',
    description:
      'Compare primary corridors with two vetted hill-bypass routes, en-route stops, stays, and weather.',
  },
  {
    id: 'budget',
    label: '03 Budget & Split',
    icon: Wallet,
    title: 'Live Group Budget & Trip Pass Export',
    description:
      'Calculate fixed cab/stay splits vs. per-head meals, settle expenses, and export your PDF Trip Pass.',
  },
  {
    id: 'crew',
    label: '04 Crew & Pack',
    icon: Backpack,
    title: 'Shared Trip Rooms, Packing & Offline Brief',
    description:
      'Create or join a persistent trip room, verify Sikkim/Bengal permits, check off hill gear, and export an offline brief.',
  },
];

function normalizeHeroOption(raw, idx = 0) {
  const lat = Number(raw?.lat ?? raw?.latitude ?? raw?.coordinates?.lat ?? raw?.coords?.[0]);
  const lng = Number(raw?.lng ?? raw?.lon ?? raw?.longitude ?? raw?.coordinates?.lng ?? raw?.coords?.[1]);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const costInputs = raw?.cost_inputs || {};
  return {
    ...raw,
    _key: raw?.option_id || raw?.id || raw?.destination_id || `${raw?.destination_name || raw?.name || 'opt'}-${idx}`,
    destination_name: raw?.destination_name || raw?.name || raw?.destination || `Option ${idx + 1}`,
    region: raw?.region || raw?.corridor || 'North Bengal / Sikkim',
    elevation_m: raw?.elevation_m ?? raw?.elevation ?? null,
    rush_level: raw?.rush_level || raw?.rush_summary || raw?.crowd_level || 'Moderate',
    fit_badge:
      raw?.fit_label ||
      raw?.budget_status ||
      raw?.budget_fit ||
      raw?.badge ||
      (raw?.within_budget === false ? 'Stretch Fit' : 'Budget Fit'),
    within_budget: raw?.within_budget !== false,
    estimated_total_inr: Number(raw?.estimated_total_inr ?? raw?.total_cost_inr ?? 0),
    per_person_inr: Number(raw?.per_person_inr ?? raw?.estimated_per_person_inr ?? 0),
    why_chosen: raw?.why_chosen || 'Matched to your budget, duration, and North Bengal/Sikkim corridor.',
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

function resizeMemberList(prevMembers, targetCount, defaultOrigin = 'Siliguri') {
  const safeCount = Math.max(1, Math.min(20, Number(targetCount) || 1));
  if (prevMembers.length === safeCount) return prevMembers;
  if (prevMembers.length > safeCount) {
    return prevMembers.slice(0, safeCount);
  }
  const next = [...prevMembers];
  while (next.length < safeCount) {
    next.push({
      name: `Friend ${next.length}`,
      origin: defaultOrigin || 'Siliguri',
    });
  }
  return next;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('explore');
  const [activeOrigin, setActiveOrigin] = useState('Siliguri');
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
          'Classic Himalayan escape from Siliguri with balanced stay, shared cab, and tea-estate stops.',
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

  const wsRef = useRef(null);
  const lastRemoteSnapshotRef = useRef('');
  const latestSyncStateRef = useRef({ members, tripDays, selectedOption });
  latestSyncStateRef.current = { members, tripDays, selectedOption };
  const routePlanDestRef = useRef('');
  routePlanDestRef.current = String(routePlan?.destination || '').trim().toLowerCase();

  useEffect(() => {
    let cancelled = false;

    async function loadDestinations() {
      try {
        const data = await getDestinations();
        const list = Array.isArray(data?.destinations) && data.destinations.length > 0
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
            setActiveOrigin(user.home_city);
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

  useEffect(() => {
    const destinationName = selectedOption?.destination_name || 'Darjeeling';
    const originName = activeOrigin || 'Siliguri';
    const safeDays = Math.max(1, Number(tripDays) || 3);
    const safeBudget = Math.max(1000, Number(selectedOption?.estimated_total_inr) || 12000);
    let cancelled = false;

    async function syncCorridorAndStops() {
      const [routesRes, detailsRes] = await Promise.allSettled([
        planCorridorRoutes({
          origin: originName,
          destination: destinationName,
          blocked_corridor_id: null,
        }),
        getItineraryDetails({
          origin: originName,
          destination: destinationName,
          days: safeDays,
          budget_inr: safeBudget,
          food_pref: 'All',
          stay_and_dine_only: false,
        }),
      ]);

      if (cancelled) return;

      if (routesRes.status === 'fulfilled' && routesRes.value) {
        setRoutePlan(routesRes.value);
        if (routesRes.value.active_route_id) {
          setActiveRouteId(routesRes.value.active_route_id);
        } else if (Array.isArray(routesRes.value.routes) && routesRes.value.routes[0]?.id) {
          setActiveRouteId(routesRes.value.routes[0].id);
        }
      }

      if (detailsRes.status === 'fulfilled' && detailsRes.value) {
        setItineraryDetails(detailsRes.value);
        setEnroutePins(detailsRes.value.enroute_pins || []);
      }
    }

    syncCorridorAndStops();
    return () => {
      cancelled = true;
    };
  }, [activeOrigin, selectedOption?.destination_name, tripDays]);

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
            const nextDestLower = String(msg.selectedOption?.destination_name || '').trim().toLowerCase();
            if (nextDestLower && routePlanDestRef.current && nextDestLower !== routePlanDestRef.current) {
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
    const lat = Number(opt?.lat);
    const lng = Number(opt?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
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
    }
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
      0
    );
    handleSelectOption(hubOption);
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
      if (nextUser.home_city) {
        setActiveOrigin(nextUser.home_city);
      }
      setMembers((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) {
          return [{ name: nextUser.name || 'You', origin: nextUser.home_city || 'Siliguri' }];
        }
        const firstName = String(prev[0]?.name || '').trim().toLowerCase();
        if (firstName === 'you' || firstName === 'bratin') {
          const next = [...prev];
          next[0] = {
            ...next[0],
            name: nextUser.name || next[0].name,
            origin: nextUser.home_city || next[0].origin || 'Siliguri',
          };
          return next;
        }
        return prev;
      });
    }
  }

  async function handleLogout() {
    const token = authToken;
    setAuthToken('');
    setAuthUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (token) {
      try {
        await logoutUser(token);
      } catch {
        // ignore network errors on logout
      }
    }
  }

  function scrollToWorkspace() {
    setTimeout(() => {
      document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  async function handleBuildTrip({ origin, destination, days, budgetPerPerson }) {
    const safeOrigin = origin || 'Siliguri';
    const safeDays = Math.max(1, Number(days) || 2);
    const pax = Math.max(1, members.length || 2);
    const safeBudgetPerPerson = Math.max(500, Number(budgetPerPerson) || 5000);
    const totalBudgetInr = Math.round(safeBudgetPerPerson * pax);

    setActiveOrigin(safeOrigin);
    setTripDays(safeDays);

    const targetLower = String(destination || 'Darjeeling').trim().toLowerCase();
    const matchedSeed = destinations.find(
      (d) =>
        String(d.name || '').toLowerCase() === targetLower ||
        String(d.name || '').toLowerCase().includes(targetLower) ||
        targetLower.includes(String(d.name || '').toLowerCase()) ||
        String(d.id || '').toLowerCase() === targetLower
    );

    try {
      const data = await planByBudget({
        budget_inr: totalBudgetInr,
        travelers: pax,
        days: safeDays,
        age_group: 'Youth',
        origin: safeOrigin,
        food_pref: 'All',
        vibe: 'Balanced',
      });
      const normalized = (data?.options || []).map(normalizeHeroOption);
      const matchedOpt = normalized.find(
        (opt) =>
          String(opt.destination_name || '').toLowerCase().includes(targetLower) ||
          targetLower.includes(String(opt.destination_name || '').toLowerCase())
      );

      let chosenOption = matchedOpt || null;
      if (!chosenOption && matchedSeed) {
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
          0
        );
      }
      if (!chosenOption && normalized.length > 0) {
        chosenOption = normalized[0];
      }

      handleOptionsGenerated(normalized, { days: safeDays, travelers: pax, origin: safeOrigin });
      if (chosenOption) {
        handleSelectOption(chosenOption, { days: safeDays, travelers: pax, origin: safeOrigin });
      }
    } catch {
      if (matchedSeed) {
        const fallbackOpt = normalizeHeroOption(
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
            why_chosen: matchedSeed.summary || `Selected ${matchedSeed.name} from ${safeOrigin}.`,
          },
          0
        );
        handleSelectOption(fallbackOpt, { days: safeDays, travelers: pax, origin: safeOrigin });
      }
    }

    setActiveTab('explore');
    scrollToWorkspace();
  }

  async function handleQuickVibe(promptText) {
    const cleaned = String(promptText || '').trim();
    if (!cleaned) return;
    try {
      const data = await planByVibe(cleaned);
      const intent = data?.parsed_intent || {};
      const normalized = (data?.options || []).map(normalizeHeroOption);
      const nextDays = Number(intent.days || tripDays || 3);
      const nextTravelers = Number(intent.travelers || members.length || 2);
      const nextOrigin = intent.origin || activeOrigin || 'Siliguri';

      setActiveOrigin(nextOrigin);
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
        });
      }
    } catch {
      // keep existing workspace state when offline
    }
    setActiveTab('explore');
    scrollToWorkspace();
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2A4356] flex flex-col">
      <ErrorBoundary>
        <HeroLanding
          origin={activeOrigin}
          destination={selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'}
          days={tripDays}
          budgetPerPerson={selectedOption?.per_person_inr || 5000}
          travelers={members.length}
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
        />

        {/* Post-Hero Sticky Workspace Navigation */}
        <nav className="sticky top-0 z-30 border-y border-[#2A4356]/10 bg-[#FDFBF7]/95 backdrop-blur">
          <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex max-w-full items-center gap-1.5 overflow-x-auto">
              {CORE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#2A4356] text-[#FDFBF7] shadow-xs'
                        : 'border border-[#2A4356]/12 bg-white text-[#2A4356]/80 hover:border-[#2A4356]/30 hover:text-[#2A4356]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? 'text-[#D48822]' : 'text-[#2A4356]/65'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('crew')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/15 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-[#2A4356] transition-colors hover:border-[#D48822] cursor-pointer"
              >
                <Users className="h-4 w-4 text-[#D48822]" />
                <span>Room ({connectedPeers})</span>
              </button>
              <button
                type="button"
                onClick={() => setMeetupOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A4356]/15 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-[#2A4356] transition-colors hover:border-[#D48822] cursor-pointer"
              >
                <Navigation className="h-4 w-4 text-[#D48822]" />
                <span>Fair Meet-Up</span>
              </button>
              <button
                type="button"
                onClick={() => setExplainOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  explainOpen
                    ? 'bg-[#2E6F40] text-[#FDFBF7]'
                    : 'border border-[#2A4356]/15 bg-white text-[#2A4356] hover:border-[#2E6F40]'
                }`}
              >
                <HelpCircle className={`h-4 w-4 ${explainOpen ? 'text-[#FDFBF7]' : 'text-[#D48822]'}`} />
                <span>Why This Plan?</span>
              </button>
              <button
                type="button"
                onClick={() => setSosOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl bg-[#C0392B] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#FDFBF7] shadow-xs transition-colors hover:bg-[#A93226] cursor-pointer ${
                  activeSos ? 'animate-pulse ring-2 ring-[#C0392B]/45' : ''
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                <span>SOS</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Live SOS Broadcast Banner */}
        {activeSos && (
          <div className="bg-[#C0392B] text-[#FDFBF7] border-b border-[#922B21]">
            <div className="max-w-[1600px] mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <Radio className="w-4 h-4 animate-pulse shrink-0" />
                <span>
                  LIVE SOS ALERT: {activeSos.member_name || 'Crew Member'} at {activeSos.lat}, {activeSos.lng}
                </span>
              </div>
              <div className="flex items-center gap-2">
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

        {/* Main Split Workspace */}
        <main id="workspace" className="flex-1 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 px-4 py-5 sm:px-6 lg:px-8 items-start">
        {/* Left Panel: Active Step + Destinations List */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* Active Step Summary Card */}
          <div className="bg-white border border-[#2A4356]/15 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#D48822]">
                {currentTabMeta.label}
              </span>
              <span className="text-xs font-medium text-[#2A4356]/70">
                Team CHRONEMICS&apos;
              </span>
            </div>
            <h1 className="text-lg font-bold text-[#2A4356]">
              {currentTabMeta.title}
            </h1>
            <p className="text-sm text-[#2A4356]/80 mt-1">
              {currentTabMeta.description}
            </p>
          </div>

          {/* Tab Content */}
          {activeTab === 'explore' && (
            <ExploreTab
              tripOptions={tripOptions}
              selectedOption={selectedOption}
              onOptionsGenerated={handleOptionsGenerated}
              onSelectOption={handleSelectOption}
              initialDays={tripDays}
              initialTravelers={members.length}
              initialOrigin={activeOrigin}
              roomCode={activeRoomCode}
            />
          )}

          {activeTab === 'routes' && (
            <RouteLiveTab
              defaultOrigin={activeOrigin || members[0]?.origin || 'Siliguri'}
              selectedDestination={selectedOption?.destination_name || selectedDest?.name || 'Darjeeling'}
              days={tripDays}
              travelers={members.length}
              budgetInr={budgetResult?.total_trip_inr || selectedOption?.estimated_total_inr || 12000}
              routePlan={routePlan}
              activeRouteId={activeRouteId}
              onRoutePlanChange={setRoutePlan}
              onSelectRouteId={setActiveRouteId}
              onEnroutePinsChange={setEnroutePins}
              onItineraryDetailsChange={setItineraryDetails}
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
              onChecklistSynced={() => notifyPeerSync('checklist')}
              onRoomSynced={(room) => {
                if (room?.room_code) setActiveRoomCode(room.room_code);
                if (Array.isArray(room?.members) && room.members.length > 0) setMembers(room.members);
                if (room?.days) setTripDays(Number(room.days));
                if (room?.destination) {
                  const matchedDest = destinations.find(
                    (d) =>
                      String(d.name || '').toLowerCase() === String(room.destination || '').toLowerCase()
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

          {/* Selected Destination Highlight & Regional Hubs (Explore & Routes) */}
          {(activeTab === 'explore' || activeTab === 'routes') && selectedDest && (
            <div className="bg-[#2A4356] text-[#FDFBF7] rounded-xl p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#D48822] font-semibold">
                    {selectedDest.region}
                  </div>
                  <h2 className="text-lg font-bold mt-0.5">{selectedDest.name}</h2>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#2E6F40] text-[#FDFBF7]">
                  {selectedDest.elevation_m} m
                </span>
              </div>
              <p className="text-xs text-[#FDFBF7]/85 mt-2 leading-relaxed">
                {selectedDest.summary}
              </p>
              <div className="mt-3 pt-3 border-t border-[#FDFBF7]/15 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[#FDFBF7]/65 block">Min Budget / Day</span>
                  <span className="font-semibold">
                    INR {selectedDest.min_budget_per_day_inr}
                  </span>
                </div>
                <div>
                  <span className="text-[#FDFBF7]/65 block">Best Months</span>
                  <span className="font-semibold">{selectedDest.best_months}</span>
                </div>
              </div>
              {selectedDest.permit_required && (
                <div className="mt-3 p-2.5 rounded-lg bg-[#D48822]/20 border border-[#D48822]/40 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D48822] shrink-0 mt-0.5" />
                  <span>{selectedDest.permit_notes}</span>
                </div>
              )}
            </div>
          )}

          {(activeTab === 'explore' || activeTab === 'routes') && (
            <div className="bg-white border border-[#2A4356]/15 rounded-xl p-4 shadow-xs flex-1">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#2A4356]">
                  Regional Hubs ({destinations.length})
                </h2>
                <span className="text-xs text-[#2A4356]/65">
                  Click a hub to focus map
                </span>
              </div>

              <div className="space-y-2">
                {destinations.map((dest) => {
                  const isSelected = selectedDest?.id === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => handleFocusRegionalHub(dest)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#FDFBF7] border-[#D48822] ring-1 ring-[#D48822]'
                          : 'bg-[#FDFBF7]/50 border-[#2A4356]/10 hover:border-[#2A4356]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <MapPin
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-[#D48822]' : 'text-[#2A4356]'
                            }`}
                          />
                          <span className="font-semibold text-sm text-[#2A4356]">
                            {dest.name}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-[#2E6F40]">
                          INR {dest.min_budget_per_day_inr}/day
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#2A4356]/70 pl-6">
                        <span>{dest.region}</span>
                        <span>Elev: {dest.elevation_m}m</span>
                        <span>Weekend: {dest.weekend_rush}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Panel: Interactive Leaflet Map */}
        <section className="lg:col-span-7 relative min-h-[420px] lg:sticky lg:top-20 lg:h-[calc(100vh-6.5rem)]">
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
        </section>
      </main>

      <FairMeetupModal
        open={meetupOpen}
        onClose={() => setMeetupOpen(false)}
        members={members}
        onMeetupComputed={(res) => setMeetupResult(res)}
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

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      </ErrorBoundary>
    </div>
  );
}
