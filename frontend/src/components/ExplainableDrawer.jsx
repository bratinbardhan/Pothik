import React from "react";
import {
  X,
  Brain,
  ShieldCheck,
  Route,
  Users,
  Wallet,
  Mountain,
  CheckCircle2,
  Clock,
  Compass,
} from "lucide-react";
import { ConstraintStatusBadge } from "./SemanticBadges";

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
  constraintReport = null,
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

  const resolvedReport =
    constraintReport ||
    itineraryDetails?.constraint_report ||
    routePlan?.constraint_report ||
    selectedOption?.constraint_report ||
    null;
  const reportWarnings = Array.isArray(resolvedReport?.warnings) ? resolvedReport.warnings : [];
  const reportPassed = Array.isArray(resolvedReport?.checks_passed) ? resolvedReport.checks_passed : [];
  const reportAdjust = resolvedReport?.auto_adjustments || {};
  const reportNotes = Array.isArray(reportAdjust.notes) ? reportAdjust.notes : [];
  const hasAdjustGuidance = Boolean(
    reportAdjust.recommended_departure_hour ||
      Number(reportAdjust.extra_buffer_mins || 0) > 0 ||
      reportAdjust.suggested_staging_hub ||
      reportNotes.length > 0
  );
  const checkCount = Math.max(
    0,
    Number(resolvedReport?.rules_evaluated) || reportPassed.length + reportWarnings.length
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#132625]/50">
      <div className="h-full w-full max-w-md overflow-y-auto overflow-x-clip border-l border-[#132625]/20 bg-[#FBF9F4] p-5 text-[#132625] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#132625]/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Brain className="h-5 w-5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[#132625]">
                Why This Plan?
              </h2>
              <p className="text-[11px] text-[#3B5250]">
                Grounded reasoning behind Pothik&apos;s recommendations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reasoning drawer"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#132625]/12 text-[#3B5250] transition-colors hover:bg-[#F1ECE1] hover:text-[#132625] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="rounded-xl border border-[#132625]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#132625]">
              <Mountain className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Destination &amp; Terrain Fit: {destination}</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#3B5250]">
              {selectedOption?.why_chosen ||
                `Matched against vetted North Bengal, Dooars, and Sikkim regional guides for a ${days}-day window.`}
            </p>
          </div>

          <div className="rounded-xl border border-[#132625]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#132625]">
              <Users className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Group Scaling ({pax} Travelers, {days} Days)</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#3B5250]">
              Shared fixed expenses (double-occupancy rooms and hill vehicle tier) are split across {pax} travelers, while food and entry tickets scale linearly per head.
              {budgetResult
                ? ` Live estimate: INR ${Number(budgetResult.per_person_inr || 0).toLocaleString("en-IN")}/person (INR ${Number(budgetResult.total_trip_inr || 0).toLocaleString("en-IN")} total) using ${budgetResult.vehicle_recommendation}.`
                : ""}
            </p>
          </div>

          <div className="rounded-xl border border-[#132625]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#132625]">
              <Route className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Corridor &amp; Landslide Resilience</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#3B5250]">
              {activeRoute
                ? `Active corridor: ${activeRoute.name} (${activeRoute.distance_km} km, ~${activeRoute.duration_min} min, Risk: ${activeRoute.landslide_risk}). ${activeRoute.vehicle_note}`
                : "Primary highway plus 2 vetted hill-bypass alternates are pre-loaded so landslide closures reroute with one click."}
            </p>
          </div>

          <div className="rounded-xl border border-[#132625]/15 bg-white p-3.5">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#132625]">
              <Wallet className="h-4 w-4 shrink-0 text-[#C97A1B]" aria-hidden="true" />
              <span>Verified Regional Data Policy</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-[#3B5250]">
              Coordinates, road distances, ETAs, budget splits, weather forecasts, and emergency numbers are grounded strictly in verified mapping data, live forecasts, and regional fare guides.
            </p>
          </div>

          {resolvedReport && (
            <section
              aria-label="Regional field constraints and safety checks"
              className="rounded-xl border border-[#132625]/15 bg-white overflow-hidden"
            >
              <div className="border-b border-[#132625]/10 bg-[#F1ECE1]/70 p-3.5">
                <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#132625]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                  <span>Regional Field Constraints &amp; Safety Checks</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ConstraintStatusBadge report={resolvedReport} />
                  {checkCount > 0 && (
                    <span className="font-mono-num text-[11px] font-medium text-[#3B5250]">
                      {checkCount} field {checkCount === 1 ? "check" : "checks"}
                    </span>
                  )}
                </div>
                {resolvedReport.summary && (
                  <p className="mt-2 leading-relaxed text-[#132625]">
                    {resolvedReport.summary}
                  </p>
                )}
              </div>

              {reportWarnings.length > 0 && (
                <div className="border-b border-[#132625]/10 p-3.5">
                  <h3 className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                    Warnings &amp; Remediations
                  </h3>
                  <div className="mt-2.5 divide-y divide-[#132625]/10">
                    {reportWarnings.map((warn, idx) => {
                      const isViolation = String(warn?.severity || "").toLowerCase() === "violation";
                      const bufMins = Math.max(0, Number(warn?.time_buffer_mins) || 0);
                      return (
                        <div key={`${warn?.title || "warn"}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span
                              className={`font-display text-sm font-bold ${
                                isViolation ? "text-[#B83227]" : "text-[#9A5B10]"
                              }`}
                            >
                              {warn?.title}
                            </span>
                            {bufMins > 0 && (
                              <span className="font-mono-num shrink-0 rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
                                +{bufMins}m buffer
                              </span>
                            )}
                          </div>
                          {warn?.reason && (
                            <p className="mt-1 leading-relaxed text-[#3B5250]">
                              {warn.reason}
                            </p>
                          )}
                          {warn?.remediation && (
                            <p className="mt-1 rounded-lg bg-[#F1ECE1]/65 px-2.5 py-1.5 leading-relaxed text-[#132625]">
                              <span className="font-semibold">Next step: </span>
                              {warn.remediation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {hasAdjustGuidance && (
                <div className="border-b border-[#132625]/10 bg-[#FBF9F4] p-3.5">
                  <h3 className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                    Auto-Adjustment Guidance
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[#132625]">
                    {reportAdjust.recommended_departure_hour && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#C97A1B]" aria-hidden="true" />
                        <span>
                          Suggested start:{" "}
                          <strong className="font-mono-num font-semibold">
                            {reportAdjust.recommended_departure_hour}
                          </strong>
                        </span>
                      </span>
                    )}
                    {reportAdjust.suggested_staging_hub && (
                      <span className="inline-flex items-center gap-1.5">
                        <Compass className="h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                        <span>
                          Staging stop:{" "}
                          <strong className="font-semibold">{reportAdjust.suggested_staging_hub}</strong>
                        </span>
                      </span>
                    )}
                    {Number(reportAdjust.extra_buffer_mins || 0) > 0 && (
                      <span className="font-mono-num rounded-md border border-[#132625]/12 bg-[#F1ECE1] px-2 py-0.5 text-[11px] font-semibold text-[#132625]">
                        +{Number(reportAdjust.extra_buffer_mins)}m total buffer
                      </span>
                    )}
                  </div>
                  {reportNotes.length > 0 && (
                    <ul className="mt-2 space-y-1 text-[#3B5250]">
                      {reportNotes.map((note, idx) => (
                        <li key={`${note}-${idx}`} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C97A1B]" aria-hidden="true" />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {reportPassed.length > 0 && (
                <div className="p-3.5">
                  <h3 className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3B5250]">
                    Passed Regional Checks
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-[#132625]/85">
                    {reportPassed.map((item, idx) => (
                      <li key={`${item}-${idx}`} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B5E3F]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {!resolvedReport && (itineraryDetails?.wb_sk_alert?.active || itineraryDetails?.return_buffer_alert?.active) && (
            <div className="rounded-xl border border-[#1B5E3F]/30 bg-[#1B5E3F]/5 p-3.5">
              <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#1B5E3F]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Active Regional Safety Safeguards</span>
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#132625]/85">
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
