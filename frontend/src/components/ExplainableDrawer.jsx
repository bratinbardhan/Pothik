import React from "react";
import { X, Brain, ShieldCheck, Route, Users, Wallet, Mountain } from "lucide-react";

export default function ExplainableDrawer({
  open,
  onClose,
  selectedOption = null,
  members = [],
  days = 3,
  routePlan = null,
  activeRouteId = "",
  itineraryDetails = null,
  budgetResult = null,
}) {
  if (!open) return null;

  const destination = selectedOption?.destination_name || routePlan?.destination || "North Bengal / Sikkim";
  const routes = routePlan?.routes || [];
  const activeRoute =
    routes.find((r) => r.id === activeRouteId && !r.blocked) ||
    routes.find((r) => r.is_recommended) ||
    routes[0] ||
    null;
  const pax = Math.max(1, members.length || 1);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#2A4356]/50">
      <div className="h-full w-full max-w-md overflow-y-auto border-l border-[#2A4356]/20 bg-[#FDFBF7] p-5 text-[#2A4356] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2A4356]/15 pb-3">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-[#D48822]" />
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide">
                Why This Plan? (Explainable AI)
              </h2>
              <p className="text-[11px] text-[#2A4356]/70">
                Grounded reasoning behind Pothik&apos;s recommendations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#2A4356]/70 hover:bg-[#2A4356]/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-[#2A4356]">
              <Mountain className="h-4 w-4 text-[#D48822]" />
              Destination &amp; Terrain Fit: {destination}
            </div>
            <p className="mt-1.5 leading-relaxed text-[#2A4356]/80">
              {selectedOption?.why_chosen ||
                `Matched against regional North Bengal, Dooars, and Sikkim seed profiles for a ${days}-day window.`}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-[#2A4356]">
              <Users className="h-4 w-4 text-[#D48822]" />
              Group Scaling ({pax} Travelers, {days} Days)
            </div>
            <p className="mt-1.5 leading-relaxed text-[#2A4356]/80">
              Shared fixed expenses (double-occupancy rooms and hill vehicle tier) are split across {pax} travelers, while food and entry tickets scale linearly per head.
              {budgetResult
                ? ` Live estimate: INR ${Number(budgetResult.per_person_inr || 0).toLocaleString("en-IN")}/person (INR ${Number(budgetResult.total_trip_inr || 0).toLocaleString("en-IN")} total) using ${budgetResult.vehicle_recommendation}.`
                : ""}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-[#2A4356]">
              <Route className="h-4 w-4 text-[#D48822]" />
              Corridor &amp; Landslide Resilience
            </div>
            <p className="mt-1.5 leading-relaxed text-[#2A4356]/80">
              {activeRoute
                ? `Active corridor: ${activeRoute.name} (${activeRoute.distance_km} km, ~${activeRoute.duration_min} min, Risk: ${activeRoute.landslide_risk}). ${activeRoute.vehicle_note}`
                : "Primary highway plus 2 vetted hill-bypass alternates are pre-loaded so landslide closures reroute with one click."}
            </p>
          </div>

          <div className="rounded-xl border border-[#2A4356]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-[#2A4356]">
              <Wallet className="h-4 w-4 text-[#D48822]" />
              Deterministic Grounding Policy
            </div>
            <p className="mt-1.5 leading-relaxed text-[#2A4356]/80">
              Coordinates, distances, ETAs, budget splits, weather values, and emergency numbers are computed strictly by Python engines, OSM/OSRM/Open-Meteo APIs, and verified regional seed data—never LLM guesses.
            </p>
          </div>

          {(itineraryDetails?.wb_sk_alert?.active || itineraryDetails?.return_buffer_alert?.active) && (
            <div className="rounded-xl border border-[#2E6F40]/30 bg-[#2E6F40]/5 p-3.5">
              <div className="flex items-center gap-1.5 font-bold text-[#2E6F40]">
                <ShieldCheck className="h-4 w-4" />
                Active Regional Safety Safeguards
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#2A4356]/85">
                {itineraryDetails?.wb_sk_alert?.active && (
                  <li>WB/SK border taxi handoff flagged automatically.</li>
                )}
                {itineraryDetails?.return_buffer_alert?.active && (
                  <li>
                    +{itineraryDetails.return_buffer_alert.recommended_buffer_min} min NJP/Bagdogra return traffic buffer applied.
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
