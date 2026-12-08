import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import ExploreTab from './components/ExploreTab';
import BudgetSplitTab from './components/BudgetSplitTab';
import {
  AlertTriangle,
  Compass,
  Info,
  Map as MapIcon,
  MapPin,
  Mountain,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';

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
];

function createPinIcon(isSelected) {
  const fill = isSelected ? '#D48822' : '#2A4356';
  const ring = isSelected ? '#FDFBF7' : '#D48822';
  const size = isSelected ? 22 : 16;

  return L.divIcon({
    className: 'pothik-custom-pin',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid ${ring};box-shadow:0 2px 6px rgba(42,67,86,0.45);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function MapFlyController({ selected, mapFocus }) {
  const map = useMap();
  useEffect(() => {
    const target = mapFocus?.lat != null && mapFocus?.lng != null ? mapFocus : selected;
    if (target?.lat != null && target?.lng != null) {
      map.flyTo([target.lat, target.lng], 11, { duration: 0.7 });
    }
  }, [selected, mapFocus, map]);
  return null;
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
  const [destinations, setDestinations] = useState([]);
  const [selectedDest, setSelectedDest] = useState(null);
  const [apiStatus, setApiStatus] = useState('connecting');
  const [activeDrawer, setActiveDrawer] = useState(null);

  const [tripOptions, setTripOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [tripDays, setTripDays] = useState(3);
  const [members, setMembers] = useState([
    { name: 'You', origin: 'Siliguri' },
    { name: 'Friend 1', origin: 'Siliguri' },
  ]);
  const [activeRoomCode, setActiveRoomCode] = useState('LOCAL-DRAFT');
  const [mapFocus, setMapFocus] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadDestinations() {
      try {
        const res = await fetch(`${API_BASE}/api/destinations`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        const list = Array.isArray(data.destinations) && data.destinations.length > 0
          ? data.destinations
          : FALLBACK_DESTINATIONS;
        if (!cancelled) {
          setDestinations(list);
          setSelectedDest(list[0] || null);
          setApiStatus('connected');
        }
      } catch {
        if (!cancelled) {
          setDestinations(FALLBACK_DESTINATIONS);
          setSelectedDest(FALLBACK_DESTINATIONS[0]);
          setApiStatus('fallback');
        }
      }
    }

    loadDestinations();
    return () => {
      cancelled = true;
    };
  }, []);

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

  function handleSelectOption(opt, meta) {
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
              <div className="text-lg font-bold tracking-tight leading-none">
                Pothik
              </div>
              <div className="text-xs text-[#FDFBF7]/80 mt-0.5">
                Adaptive Hill &amp; Local Travel Companion
              </div>
            </div>
          </div>

          {/* 3-Step Core Tabs */}
          <nav className="flex items-center gap-1.5 bg-[#1F3342] p-1 rounded-lg">
            {CORE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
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
          </nav>

          {/* Docked Utility Triggers + SOS */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveDrawer('room')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-[#1F3342] hover:bg-[#35536A] text-[#FDFBF7] border border-[#FDFBF7]/15 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#D48822]" />
              <span>Group Room</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('meetup')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-[#1F3342] hover:bg-[#35536A] text-[#FDFBF7] border border-[#FDFBF7]/15 transition-colors cursor-pointer"
            >
              <Navigation className="w-4 h-4 text-[#D48822]" />
              <span>Fair Meet-Up</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('sos')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-bold bg-[#C0392B] hover:bg-[#A93226] text-[#FDFBF7] shadow-sm transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>SOS</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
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
            <div className="rounded-xl border border-[#2A4356]/15 bg-white p-4 shadow-xs text-xs text-[#2A4356]/80">
              Adaptive 3-route hill corridor comparison, en-route stops, stays, and live weather will load here in Phase 3.
              {selectedOption ? ` Currently focused on ${selectedOption.destination_name}.` : ''}
            </div>
          )}

          {activeTab === 'budget' && (
            <BudgetSplitTab
              selectedOption={selectedOption}
              members={members}
              onMembersChange={setMembers}
              days={tripDays}
              onDaysChange={setTripDays}
              roomCode={activeRoomCode}
              onRoomCodeChange={setActiveRoomCode}
            />
          )}

          {/* Selected Destination Highlight & Regional Hubs (Explore & Routes) */}
          {activeTab !== 'budget' && selectedDest && (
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

          {activeTab !== 'budget' && (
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
                      onClick={() => {
                        setSelectedDest(dest);
                        setMapFocus({ lat: dest.lat, lng: dest.lng });
                      }}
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

          <MapContainer
            center={[26.85, 88.35]}
            zoom={9}
            className="w-full h-full min-h-[420px]"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapFlyController selected={selectedDest} mapFocus={mapFocus} />
            {destinations.map((dest) => (
              <Marker
                key={dest.id}
                position={[dest.lat, dest.lng]}
                icon={createPinIcon(selectedDest?.id === dest.id)}
                eventHandlers={{
                  click: () => setSelectedDest(dest),
                }}
              >
                <Popup>
                  <div className="text-[#2A4356] min-w-[180px]">
                    <div className="font-bold text-sm">{dest.name}</div>
                    <div className="text-xs text-[#2A4356]/75">
                      {dest.region} | {dest.elevation_m} m
                    </div>
                    <div className="text-xs mt-1">{dest.summary}</div>
                    <div className="text-xs font-semibold text-[#2E6F40] mt-1">
                      Min Budget: INR {dest.min_budget_per_day_inr}/day
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </section>
      </main>

      {/* Utility Drawer / Modal */}
      {activeDrawer && (
        <div className="fixed inset-0 z-40 bg-[#2A4356]/50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] border border-[#2A4356]/20 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#2A4356]/15">
              <div className="flex items-center gap-2 font-bold text-[#2A4356]">
                {activeDrawer === 'sos' ? (
                  <>
                    <ShieldAlert className="w-5 h-5 text-[#C0392B]" />
                    <span>Emergency SOS &amp; Essentials</span>
                  </>
                ) : activeDrawer === 'room' ? (
                  <>
                    <Users className="w-5 h-5 text-[#D48822]" />
                    <span>Group Trip Room Sync</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-5 h-5 text-[#D48822]" />
                    <span>Fair Meet-Up Midpoint Solver</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="p-1 rounded-md hover:bg-[#2A4356]/10 cursor-pointer"
                aria-label="Close panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4 text-sm text-[#2A4356]/85 space-y-2">
              {activeDrawer === 'sos' && (
                <>
                  <p>
                    One-tap live GPS broadcast and regional emergency directory
                    (112, 100, 102, 1363) will activate here in Phase 4.
                  </p>
                  <div className="p-3 rounded-lg bg-[#C0392B]/10 border border-[#C0392B]/30 text-xs text-[#C0392B] font-medium flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Emergency helplines ready via /api/emergency-directory</span>
                  </div>
                </>
              )}
              {activeDrawer === 'room' && (
                <p>
                  Create or join a 6-character WebSocket room code to sync
                  itineraries, routes, and live expenses across all friends&apos;
                  phones in Phase 4.
                </p>
              )}
              {activeDrawer === 'meetup' && (
                <p>
                  Enter multiple starting towns to compute the fairest road-time
                  hangout or Trip Rally Hub via OpenRouteService Matrix API in
                  Phase 4.
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="px-4 py-1.5 rounded-lg bg-[#2A4356] text-[#FDFBF7] text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
