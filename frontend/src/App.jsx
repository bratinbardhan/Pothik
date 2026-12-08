import { useEffect, useMemo, useRef, useState } from 'react';
import ExploreTab from './components/ExploreTab';
import RouteLiveTab from './components/RouteLiveTab';
import BudgetSplitTab from './components/BudgetSplitTab';
import CrewPackTab from './components/CrewPackTab';
import PothikMap from './components/PothikMap';
import ErrorBoundary from './components/ErrorBoundary';
import ExplainableDrawer from './components/ExplainableDrawer';
import { FairMeetupModal, SosEmergencyModal } from './components/DockedUtilities';
import { checkBackendHealth, getDestinations, getRoomWebSocketUrl } from './api';
import {
  Activity,
  AlertTriangle,
  Backpack,
  Compass,
  HardDrive,
  HelpCircle,
  Info,
  Map as MapIcon,
  MapPin,
  Mountain,
  Navigation,
  Play,
  Radio,
  ShieldAlert,
  Users,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';

const STORAGE_KEY = 'pothik_offline_pass_v1';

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
    label: '02 Routes & Plan',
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

const DARJEELING_DEMO_OPTION = {
  destination_name: 'Darjeeling',
  region: 'Darjeeling Hills',
  elevation_m: 2042,
  rush_level: 'Moderate',
  lat: 27.041,
  lng: 88.2663,
  estimated_total_inr: 11400,
  per_person_inr: 3800,
  base_daily_stay_inr: 1800,
  base_daily_food_per_person_inr: 600,
  base_daily_transport_inr: 2400,
  base_activities_per_person_inr: 300,
};

const GANGTOK_DEMO_OPTION = {
  destination_name: 'Gangtok',
  region: 'East Sikkim',
  elevation_m: 1650,
  rush_level: 'High',
  lat: 27.3314,
  lng: 88.6138,
  estimated_total_inr: 18500,
  per_person_inr: 4625,
  base_daily_stay_inr: 2200,
  base_daily_food_per_person_inr: 650,
  base_daily_transport_inr: 3200,
  base_activities_per_person_inr: 400,
};

const DARJEELING_DEMO_MEMBERS = [
  { name: 'Bratin', origin: 'Siliguri' },
  { name: 'Rohan', origin: 'Bagdogra' },
  { name: 'Ananya', origin: 'NJP' },
];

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
  const [destinations, setDestinations] = useState([]);
  const [selectedDest, setSelectedDest] = useState(null);
  const [apiStatus, setApiStatus] = useState('connecting');
  const [apiHealth, setApiHealth] = useState({ status: 'checking', seedCount: 0 });
  const [meetupOpen, setMeetupOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [meetupResult, setMeetupResult] = useState(null);
  const [activeSos, setActiveSos] = useState(null);
  const [connectedPeers, setConnectedPeers] = useState(1);

  const [tripOptions, setTripOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(() => readOfflineCache().selectedOption ?? null);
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
  const [offlineCached, setOfflineCached] = useState(false);
  const [mapFocus, setMapFocus] = useState(null);
  const [routePlan, setRoutePlan] = useState(() => readOfflineCache().routePlan ?? null);
  const [activeRouteId, setActiveRouteId] = useState(() => {
    const r = readOfflineCache().activeRouteId;
    return typeof r === 'string' ? r : '';
  });
  const [enroutePins, setEnroutePins] = useState([]);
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
          setSelectedDest((prev) => prev || list[0] || null);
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
    clearStaleRouteStateIfDestChanged(dest.name);
    if (
      selectedOption &&
      String(selectedOption.destination_name || '').trim().toLowerCase() !==
        String(dest.name || '').trim().toLowerCase()
    ) {
      setSelectedOption(null);
    }
    setSelectedDest(dest);
    if (Number.isFinite(Number(dest.lat)) && Number.isFinite(Number(dest.lng))) {
      setMapFocus({ lat: Number(dest.lat), lng: Number(dest.lng) });
    }
  }

  function applyDemoPreset(presetKey) {
    setMeetupResult(null);
    setActiveRoomCode('LOCAL-DRAFT');
    if (presetKey === 'darjeeling-split') {
      setTripDays(3);
      setMembers(DARJEELING_DEMO_MEMBERS);
      handleSelectOption(DARJEELING_DEMO_OPTION);
      setActiveTab('budget');
      return;
    }
    if (presetKey === 'gangtok-detour') {
      setTripDays(4);
      handleSelectOption(GANGTOK_DEMO_OPTION);
      setActiveTab('routes');
      return;
    }
    if (presetKey === 'sikkim-crew') {
      setTripDays(4);
      handleSelectOption(GANGTOK_DEMO_OPTION);
      setActiveTab('crew');
    }
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2A4356] flex flex-col">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#2A4356] text-[#FDFBF7] border-b border-[#1E3140] shadow-sm">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#D48822] text-[#FDFBF7] flex items-center justify-center shrink-0">
              <Mountain className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight leading-none">
                  Pothik
                </span>
                <span
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F3342] text-[#FDFBF7] border border-[#FDFBF7]/15"
                  title="Backend API Health"
                >
                  <Activity className="w-3 h-3 text-[#D48822]" />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      apiHealth.status === 'ready'
                        ? 'bg-[#2E6F40]'
                        : apiHealth.status === 'offline'
                          ? 'bg-[#C0392B]'
                          : 'bg-[#D48822]'
                    }`}
                  />
                  <span>
                    {apiHealth.status === 'ready'
                      ? apiHealth.seedCount > 0
                        ? `API Ready (${apiHealth.seedCount})`
                        : 'API Ready'
                      : apiHealth.status === 'offline'
                        ? 'API Offline'
                        : 'Checking API'}
                  </span>
                </span>
                {offlineCached && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#2E6F40]/30 text-[#FDFBF7] border border-[#2E6F40]/50"
                    title="Trip pass cached locally in browser"
                  >
                    <HardDrive className="w-3 h-3 text-[#D48822]" />
                    <span>Offline Cached</span>
                  </span>
                )}
              </div>
              <div className="text-xs text-[#FDFBF7]/80 mt-0.5">
                Adaptive Hill &amp; Local Travel Companion
              </div>
            </div>
          </div>

          {/* 3-Step Core Tabs */}
          <nav className="w-full lg:w-auto max-w-full overflow-x-auto flex items-center gap-1.5 bg-[#1F3342] p-1 rounded-lg">
            {CORE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#D48822] text-[#FDFBF7]'
                      : 'text-[#FDFBF7]/80 hover:text-[#FDFBF7] hover:bg-[#2A4356]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setExplainOpen((v) => !v)}
              className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                explainOpen
                  ? 'bg-[#2E6F40] text-[#FDFBF7]'
                  : 'text-[#FDFBF7]/85 hover:text-[#FDFBF7] hover:bg-[#2A4356]'
              }`}
            >
              <HelpCircle className="w-4 h-4 text-[#D48822]" />
              <span>Why This Plan?</span>
            </button>
          </nav>

          {/* Docked Utility Triggers + SOS */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('crew')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-[#1F3342] hover:bg-[#35536A] text-[#FDFBF7] border border-[#FDFBF7]/15 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#D48822]" />
              <span>Room ({connectedPeers})</span>
            </button>
            <button
              type="button"
              onClick={() => setMeetupOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-[#1F3342] hover:bg-[#35536A] text-[#FDFBF7] border border-[#FDFBF7]/15 transition-colors cursor-pointer"
            >
              <Navigation className="w-4 h-4 text-[#D48822]" />
              <span>Fair Meet-Up</span>
            </button>
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-bold bg-[#C0392B] hover:bg-[#A93226] text-[#FDFBF7] shadow-sm transition-colors cursor-pointer ${
                activeSos ? 'animate-pulse ring-2 ring-[#FDFBF7]/70' : ''
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              <span>SOS</span>
            </button>
          </div>
        </div>
      </header>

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

      {/* Quick Demo Presets Strip */}
      <div className="bg-[#FDFBF7] border-b border-[#2A4356]/15">
        <div className="max-w-[1600px] mx-auto px-4 py-2 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2A4356]/70 mr-1">
            Quick Demo Presets
          </span>
          <button
            type="button"
            onClick={() => applyDemoPreset('darjeeling-split')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#2A4356]/20 text-[#2A4356] hover:border-[#D48822] hover:bg-[#D48822]/10 transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3 text-[#D48822]" />
            <span>Darjeeling 3-Friend Split</span>
          </button>
          <button
            type="button"
            onClick={() => applyDemoPreset('gangtok-detour')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#2A4356]/20 text-[#2A4356] hover:border-[#D48822] hover:bg-[#D48822]/10 transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3 text-[#D48822]" />
            <span>Gangtok NH10 Detour</span>
          </button>
          <button
            type="button"
            onClick={() => applyDemoPreset('sikkim-crew')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#2A4356]/20 text-[#2A4356] hover:border-[#D48822] hover:bg-[#D48822]/10 transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3 text-[#D48822]" />
            <span>Sikkim Permit &amp; Crew Pack</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <ErrorBoundary>
        <main className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* Left Panel: Active Step + Destinations List */}
        <section className="lg:col-span-5 flex flex-col gap-4 lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto pr-0.5">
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
              roomCode={activeRoomCode}
            />
          )}

          {activeTab === 'routes' && (
            <RouteLiveTab
              defaultOrigin={members[0]?.origin || 'Siliguri'}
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
        <section className="lg:col-span-7 relative rounded-xl overflow-hidden border border-[#2A4356]/20 shadow-sm min-h-[420px] lg:h-[calc(100vh-88px)] bg-[#E8ECEF]">
          {/* API Connection Status Badge */}
          <div className="absolute top-3 right-3 z-20">
            {apiStatus === 'connected' ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#2E6F40] text-[#FDFBF7] shadow-md">
                <Wifi className="w-3.5 h-3.5" />
                <span>FastAPI Connected ({destinations.length} Hubs)</span>
              </div>
            ) : apiStatus === 'connecting' ? (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#2A4356] text-[#FDFBF7] shadow-md">
                <Info className="w-3.5 h-3.5" />
                <span>Connecting to Backend...</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#D48822] text-[#FDFBF7] shadow-md">
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline Seed Fallback</span>
              </div>
            )}
          </div>

          <PothikMap
            destinations={destinations}
            selectedDest={selectedDest}
            onSelectDest={handleFocusRegionalHub}
            mapFocus={mapFocus}
            options={tripOptions}
            selectedOption={selectedOption}
            onSelectOption={handleSelectOption}
            routes={routePlan?.routes || []}
            activeRouteId={activeRouteId}
            meetupResult={meetupResult}
            activeSos={activeSos}
            enroutePins={enroutePins}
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
      </ErrorBoundary>
    </div>
  );
}
