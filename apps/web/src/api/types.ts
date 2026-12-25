/**
 * Strictly typed API contracts aligned with backend/schemas.py and backend/routers/*.py.
 * Backend math, storage, and settlements stay INR-canonical with zero payment handles.
 */

export type TravelerProfile = "Youth" | "Family" | "Seniors" | "Mixed";

export type DietPreference = "Any" | "Veg" | "Non-Veg" | "Regional";

export type BackendFoodPref = "All" | "Veg" | "Non-Veg" | "Local";

export type ConstraintSeverity = "verified" | "advisory" | "violation";

export type ConstraintWarningSeverity = "advisory" | "violation";

export type ProactiveStatus = "clear" | "advisory" | "alert";

export type ProactiveTriggerSeverity = "advisory" | "alert";

export type ProactiveActionType =
  | "SWITCH_BYPASS"
  | "SHIFT_DEPARTURE"
  | "SWAP_VIEWPOINT";

export type DisplayCurrency = "INR" | "USD" | "EUR" | "GBP" | "NPR" | "BTN";

export type SyncOpType =
  | "MEMBER_JOIN"
  | "EXPENSE_ADD"
  | "EXPENSE_DELETE"
  | "CHECKLIST_TOGGLE"
  | "CHECKLIST_ADD"
  | "STOP_VOTE"
  | "SOS_OFFLINE_PING";

/** GET /api/health */
export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  journal_mode: string;
  seed_destinations: number;
  tables: string[];
  features: string[];
}

/** F22 deterministic regional constraint contracts */
export interface ConstraintFlag {
  code: string;
  severity: ConstraintWarningSeverity;
  title: string;
  reason: string;
  remediation: string;
  time_buffer_mins: number;
}

export interface ConstraintAutoAdjustments {
  recommended_departure_hour: string | null;
  extra_buffer_mins: number;
  suggested_staging_hub: string | null;
  notes: string[];
}

export interface ConstraintReport {
  status: ConstraintSeverity;
  summary: string;
  checks_passed: string[];
  warnings: ConstraintFlag[];
  auto_adjustments: ConstraintAutoAdjustments;
  rules_evaluated: number;
  badges: string[];
}

/** Resolved location metadata returned across planner, route, and trending endpoints */
export interface ResolvedPlace {
  name: string;
  lat: number;
  lng: number;
  region?: string;
  state?: string;
  elevation_m?: number | null;
}

export interface DestinationStayHighlight {
  name: string;
  avg_stay_inr: number;
  has_stay_and_dine: boolean;
}

export interface DestinationDiningHighlight {
  name: string;
  avg_meal_inr: number;
  diet_tags: string[];
}

export interface BudgetTierBreakdown {
  tier?: string;
  label?: string;
  total_inr?: number;
  per_person_inr?: number;
  room_rate_inr?: number;
  transport_inr?: number;
  stay_inr?: number;
  food_inr?: number;
  activities_inr?: number;
  buffer_inr?: number;
  [key: string]: unknown;
}

export interface BudgetTierOption {
  destination_id?: string;
  destination_name?: string;
  region?: string;
  elevation_m?: number;
  days?: number;
  travelers?: number;
  road_km?: number;
  travel_time_hr?: number;
  tier_label?: string;
  estimated_total_inr?: number;
  per_person_inr?: number;
  transport_inr: number;
  stay_inr: number;
  food_inr: number;
  activities_inr: number;
  buffer_inr: number;
  rooms_needed: number;
  nights: number;
  vehicle_recommendation: string;
  recommended_vehicle?: string;
  stay_style: string;
  matched_tier: string;
  matched_tier_label: string;
  fits_budget: boolean;
  within_budget: boolean;
  budget_status: string;
  remaining_budget_inr: number;
  remaining_per_person_inr: number;
  shortfall_total_inr: number;
  shortfall_per_person_inr: number;
  min_viable_total_inr: number;
  min_viable_per_person_inr: number;
  suggested_days: number | null;
  all_tiers: Record<string, BudgetTierBreakdown> | BudgetTierBreakdown[];
  best_months: string;
  rush_summary: string;
  age_fit_note: string;
  permit_required: boolean;
  permit_notes: string;
  wb_sk_border_note: string;
  stay_highlight: DestinationStayHighlight;
  dining_highlight: DestinationDiningHighlight;
  en_route_preview: string[];
  corridor_id: string | null;
  why_chosen: string;
  vibes: string[];
  tags: string[];
  food_options: string[];
  image_url: string;
  pricing_breakdown: Record<string, unknown>;
  cost_inputs: {
    base_daily_stay_inr: number;
    base_daily_food_per_person_inr: number;
    base_daily_transport_inr: number;
    base_activities_per_person_inr: number;
  };
  constraint_report?: ConstraintReport;
}

export interface RequestedDestinationFit {
  destination_name: string;
  fits: boolean;
  matched_tier?: string;
  matched_tier_label?: string;
  per_person_inr?: number;
  total_inr?: number;
  remaining_per_person_inr?: number;
  remaining_budget_inr?: number;
  entered_budget_per_person_inr?: number;
  entered_total_budget_inr?: number | null;
  min_viable_per_person_inr?: number;
  min_viable_total_inr?: number;
  shortfall_inr: number;
  shortfall_per_person_inr: number;
  shortfall_total_inr: number;
  suggested_days?: number | null;
  reason?: string;
}

export interface BudgetFitSummary {
  fits_any: boolean;
  fits: boolean;
  strict_budget: boolean;
  budget_cap_applied: boolean;
  entered_budget_per_person_inr: number | null;
  entered_total_budget_inr: number | null;
  travelers: number;
  days: number;
  matched_count: number;
  min_regional_per_person_inr: number;
  closest_options: BudgetTierOption[];
  within_budget_alternatives: BudgetTierOption[];
  advisory: string;
  shortfall_inr?: number;
  shortfall_total_inr?: number;
  shortfall_per_person_inr?: number;
  min_viable_per_person_inr?: number;
  suggested_days?: number | null;
}

export interface ParsedVibeIntent {
  origin: string;
  days: number;
  travelers: number;
  budget_inr: number;
  total_budget_inr: number;
  budget_per_person_inr: number;
  budget_explicit: boolean;
  age_group: string;
  food_pref: string;
  vibe: string;
  vibe_cues: string[];
  target_destination: string | null;
  parser_source: string;
  ai_note: string;
}

/** POST /api/plan/vibe */
export interface VibePlanRequest {
  prompt: string;
  origin?: string | null;
  origin_lat?: number | null;
  origin_lng?: number | null;
  days?: number | null;
  travelers?: number | null;
  budget_inr?: number | null;
  age_group?: string | null;
  food_pref?: string | null;
  budget_per_person_inr?: number | null;
  total_budget_inr?: number | null;
  strict_budget?: boolean;
  departure_hour?: number | null;
  travel_month?: number | null;
  travel_weekday?: string | null;
  lead_time_hours?: number | null;
  include_return_transit?: boolean | null;
  excursions?: string[] | null;
}

export interface VibePlanResponse {
  parsed_intent: ParsedVibeIntent;
  parsed: ParsedVibeIntent;
  options: BudgetTierOption[];
  budget_fit: BudgetFitSummary;
  requested_destination_fit: RequestedDestinationFit | null;
  within_budget_alternatives: BudgetTierOption[];
}

/** POST /api/plan/budget-options */
export interface BudgetOptionsRequest {
  budget_inr?: number;
  travelers?: number;
  days?: number;
  age_group?: string;
  origin?: string;
  origin_lat?: number | null;
  origin_lng?: number | null;
  food_pref?: string;
  vibe?: string;
  preferred_destination?: string | null;
  destination?: string | null;
  dest_lat?: number | null;
  dest_lng?: number | null;
  strict_budget?: boolean;
  budget_per_person_inr?: number | null;
  total_budget_inr?: number | null;
  departure_hour?: number | null;
  travel_month?: number | null;
  travel_weekday?: string | null;
  lead_time_hours?: number | null;
  include_return_transit?: boolean | null;
  excursions?: string[] | null;
}

export interface BudgetOptionsResponse {
  query: BudgetOptionsRequest;
  options: BudgetTierOption[];
  budget_fit: BudgetFitSummary;
  requested_destination_fit: RequestedDestinationFit | null;
  within_budget_alternatives: BudgetTierOption[];
}

/** POST /api/itinerary/details */
export interface ItineraryDetailsRequest {
  origin?: string;
  destination?: string;
  days?: number;
  budget_inr?: number;
  food_pref?: string;
  stay_and_dine_only?: boolean;
  origin_lat?: number | null;
  origin_lng?: number | null;
  dest_lat?: number | null;
  dest_lng?: number | null;
  travelers?: number;
  age_group?: string | null;
  departure_hour?: number | null;
  travel_month?: number | null;
  travel_weekday?: string | null;
  lead_time_hours?: number | null;
  include_return_transit?: boolean | null;
  excursions?: string[] | null;
}

export interface ItineraryDayPlan {
  day: number;
  title: string;
  best_hours: string;
  rush_level: string;
  stops: string[];
  activities?: string[];
  advisory?: string;
  adapted?: boolean;
  estimated_inr?: number;
  transit_eta_min?: number;
  stay_hint?: string;
}

export interface ItineraryStayDiningItem {
  name: string;
  stay_inr: number;
  meal_inr: number;
  diet_tags: string[];
  food_tags: string[];
  has_stay_and_dine: boolean;
  lat?: number | null;
  lng?: number | null;
  distance_km?: number | null;
  note: string;
  within_budget?: boolean;
}

export interface EnRoutePin {
  name: string;
  type?: string;
  stop_type?: string;
  lat: number;
  lng: number;
  note: string;
}

export interface ItineraryDetailsResponse {
  origin: string;
  destination: string;
  days: number;
  origin_resolved: ResolvedPlace;
  destination_resolved: ResolvedPlace;
  data_quality: string;
  wb_sk_alert: {
    active: boolean;
    title: string;
    message: string;
  };
  return_buffer_alert: {
    active: boolean;
    recommended_buffer_min: number;
    title: string;
    message: string;
  };
  day_plans: ItineraryDayPlan[];
  stays_and_dining: ItineraryStayDiningItem[];
  enroute_pins: EnRoutePin[];
  constraint_report: ConstraintReport;
}

/** POST /api/routes/plan */
export interface RoutePlanRequest {
  origin?: string;
  destination?: string;
  blocked_corridor_id?: string | null;
  origin_lat?: number | null;
  origin_lng?: number | null;
  dest_lat?: number | null;
  dest_lng?: number | null;
  age_group?: string | null;
  departure_hour?: number | null;
  travel_month?: number | null;
  travel_weekday?: string | null;
  lead_time_hours?: number | null;
  include_return_transit?: boolean | null;
  excursions?: string[] | null;
}

export interface CorridorOption {
  id: string;
  name: string;
  is_primary: boolean;
  is_recommended: boolean;
  blocked: boolean;
  block_reason: string;
  distance_km: number;
  duration_min: number;
  slope_grade: string;
  landslide_risk: string;
  vehicle_note: string;
  highlights: string[];
  coordinates: [number, number][];
}

export interface RoutePlanResponse {
  origin: string;
  destination: string;
  origin_resolved: ResolvedPlace;
  destination_resolved: ResolvedPlace;
  routing_source: string;
  data_quality: string;
  detour_notice: string;
  active_route_id: string;
  routes: CorridorOption[];
  enroute_stops: EnRoutePin[];
  constraint_report: ConstraintReport;
}

/** POST /api/routes/replan */
export interface RouteReplanRequest {
  destination?: string;
  origin?: string;
  disruption?: string | null;
  disruption_type?: string | null;
  days_left?: number | null;
  remaining_days?: number | null;
  current_route_name?: string;
  travelers?: number;
  requested_changes?: string[];
  target_budget_inr?: number | null;
  custom_note?: string | null;
  current_days_plan?: ItineraryDayPlan[] | Record<string, unknown>[] | null;
  current_total_inr?: number | null;
  age_group?: string | null;
  departure_hour?: number | null;
  travel_month?: number | null;
  travel_weekday?: string | null;
  lead_time_hours?: number | null;
  include_return_transit?: boolean | null;
  excursions?: string[] | null;
  locked_days?: number[];
}

export interface ReplanBudgetAdjustment {
  delta_inr: number;
  suggested_tier: string | null;
  adjusted_total_inr: number | null;
  adjusted_per_person_inr: number | null;
  note: string;
}

export interface RouteReplanResponse {
  destination: string;
  origin: string;
  disruption: string;
  disruption_type: string;
  days_left: number;
  remaining_days: number;
  action_title: string;
  added_buffer_min: number;
  estimated_cost_delta_inr: number;
  summary: string;
  applied_changes: string[];
  adjusted_steps: string[];
  updated_days_plan: ItineraryDayPlan[];
  recommend_corridor_switch: boolean;
  corridor_guidance: string;
  budget_adjustment: ReplanBudgetAdjustment;
  packing_additions: string[];
  custom_note_applied: string | null;
  updated_at_ist: string;
  constraint_report: ConstraintReport;
}

/** F24 POST /api/routes/proactive-check */
export interface ProactiveTrigger {
  code: string;
  severity: ProactiveTriggerSeverity;
  title: string;
  reason: string;
  remediation: string;
  bypass_corridor: string | null;
  inr_delta_estimate: number;
  time_buffer_mins: number;
  action_type: ProactiveActionType;
  suggested_window: string | null;
  recommended_departure_shift: string | null;
}

export interface ProactiveCheckRequest {
  origin?: string;
  destination?: string;
  corridor_id?: string | null;
  days?: number;
  travelers?: number;
  age_group?: string;
  route_eta_mins?: number | null;
  departure_hour?: number | null;
  eta_delay_mins?: number;
  travel_month?: number | null;
  travel_weekday?: string | null;
  forecast_override?: Record<string, unknown> | null;
}

export interface ProactiveCheckResponse {
  status: ProactiveStatus;
  summary: string;
  checked_at_ist: string;
  source: "forecast" | "fallback" | "provided";
  triggers: ProactiveTrigger[];
  recommended_actions: string[];
  total_inr_delta_estimate: number;
  constraint_report: ConstraintReport;
}

/** Crew rooms, expenses (zero payment handles), checklists, and stop votes */
export interface RoomMember {
  id?: number;
  room_code?: string;
  name: string;
  origin?: string;
  origin_label?: string;
  lat?: number | null;
  lng?: number | null;
  joined_at?: string;
}

export interface RoomExpense {
  id?: number;
  room_code?: string;
  paid_by: string;
  category: string;
  amount: number;
  note?: string;
  created_at?: string;
  client_uuid?: string | null;
}

export interface ExpenseBalance {
  name: string;
  paid_inr: number;
  share_inr: number;
  net_balance_inr: number;
}

export interface ExpenseSettlementTransfer {
  from: string;
  to: string;
  amount_inr: number;
}

export interface ExpenseSettlement {
  total_spent_inr: number;
  equal_share_inr: number;
  balances: ExpenseBalance[];
  settlements: ExpenseSettlementTransfer[];
}

export interface RoomChecklistItem {
  id: string;
  category?: string;
  label: string;
  priority?: string;
  checked: boolean;
}

export interface StopVoteEntry {
  stop_id: string;
  label: string;
  voter: string;
  vote: "in" | "skip";
  updated_at?: string;
}

export interface SosEventRecord {
  id: number;
  room_code: string;
  member_name: string;
  lat: number;
  lng: number;
  accuracy_m: number;
  status: string;
  created_at: string;
  note?: string;
}

export interface TripRoomSnapshot {
  room_code: string;
  destination?: string;
  origin?: string;
  days?: number;
  age_group?: string;
  season?: string;
  members: RoomMember[];
  room_members?: RoomMember[];
  checklist?: RoomChecklistItem[];
  checklist_state?: Record<string, boolean>;
  stop_votes?: Record<string, StopVoteEntry>;
  expenses?: RoomExpense[];
  settlement?: ExpenseSettlement;
  permits?: Record<string, unknown>[];
  sos_events?: SosEventRecord[];
  created_at?: string;
  updated_at?: string;
}

/** POST /api/rooms/create and POST /api/rooms/{room_code}/join */
export interface RoomCreateRequest {
  destination?: string;
  origin?: string;
  days?: number;
  age_group?: string;
  season?: string;
  members?: Array<{ name: string; origin?: string }>;
  custom_room_code?: string | null;
}

export interface RoomJoinRequest {
  member_name: string;
  origin?: string;
}

/** F06 POST /api/meetup */
export interface FairMeetupOriginInput {
  name: string;
  location: string;
  lat?: number | null;
  lng?: number | null;
}

export interface FairMeetupRequest {
  origins: FairMeetupOriginInput[];
  mode?: "hangout" | "rally";
}

export interface FairMeetupPerFriend {
  name: string;
  location: string;
  eta_min: number;
  approx_km: number;
}

export interface FairMeetupCandidate {
  id: string;
  name: string;
  area?: string;
  mode?: string;
  lat: number;
  lng: number;
  note?: string;
  avg_eta_min?: number;
  min_eta_min?: number;
  max_eta_min?: number;
  eta_spread_min?: number;
  per_friend?: FairMeetupPerFriend[];
}

export interface FairMeetupResponse {
  mode: string;
  matrix_source?: string;
  data_quality?: string;
  centroid?: {
    lat: number;
    lng: number;
    label: string;
  };
  recommended: FairMeetupCandidate | null;
  candidates: FairMeetupCandidate[];
  per_friend?: FairMeetupPerFriend[];
}

/** POST /api/rooms/{room_code}/sync-ops */
export interface RoomSyncOp {
  op_id: string;
  op_type: SyncOpType;
  client_ts: number;
  payload: Record<string, unknown>;
}

export interface RoomSyncOpsRequest {
  client_id: string;
  ops: RoomSyncOp[];
}

export interface RoomSyncOpResult {
  op_id: string;
  op_type: string;
  status: "applied" | "duplicate" | "rejected";
  detail: string | null;
  server_id: number | null;
  client_uuid: string | null;
}

export interface RoomSyncOpsResponse {
  room_code: string;
  client_id: string;
  applied_op_ids: string[];
  duplicate_op_ids: string[];
  rejected_ops: RoomSyncOpResult[];
  results: RoomSyncOpResult[];
  room_state: TripRoomSnapshot;
}

/** F26 POST /api/dossier/export (strictly zero payment handles) */
export interface DossierExportRequest {
  origin?: string;
  destination: string;
  corridor_id?: string | null;
  days?: number;
  travelers?: number;
  age_group?: string;
  budget_inr?: number | null;
  departure_hour?: number | null;
  travel_month?: number | null;
  room_code?: string | null;
  itinerary?: Record<string, unknown>[];
  route_summary?: Record<string, unknown> | null;
  constraint_report?: ConstraintReport | Record<string, unknown> | null;
  proactive_report?: ProactiveCheckResponse | Record<string, unknown> | null;
}

/** GET /api/geo/search */
export interface GeocodeSuggestion {
  name: string;
  display_name: string;
  locality: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  source: string;
  elevation_m?: number;
}

export interface GeocodeSearchResponse {
  query: string;
  results: GeocodeSuggestion[];
}

/** GET /api/trending-picks */
export interface HotPickItem {
  destination_id: string;
  destination_name: string;
  region: string;
  elevation_m: number | null;
  rush_level: string;
  best_window: string;
  drive_hours: number | null;
  lat: number | null;
  lng: number | null;
  permit_note: string;
  distance_km: number;
  base_daily_stay_inr: number;
  base_daily_food_per_person_inr: number;
  base_daily_transport_inr: number;
  base_activities_per_person_inr: number;
  approx_per_person_day_inr: number;
  estimated_per_person_day_inr: number;
  active_plans_count: number;
  active_plans: number;
  pulse_tag: string;
  tags: string[];
  why_trending: string;
}

export interface HotPicksResponse {
  origin: string;
  origin_resolved: ResolvedPlace;
  generated_at: string;
  picks: HotPickItem[];
}

/** F29 Syndicate Fare Benchmark contracts (backend/engines/intelligence_models.py) */
export type SeasonKey =
  | "off_peak"
  | "standard"
  | "peak_spring_autumn"
  | "puja_winter_holiday";

export type VehicleTierId =
  | "shared_sumo_seat"
  | "reserved_hatchback"
  | "reserved_suv";

export interface FareBenchmarkRequest {
  origin?: string;
  destination: string;
  travelers?: number;
  travel_month?: number;
  season_override?: SeasonKey | null;
}

export interface FareTierEstimate {
  tier_id: VehicleTierId;
  label: string;
  available: boolean;
  unit_basis: "per_seat" | "per_vehicle";
  vehicles_needed: number;
  per_unit_min_inr: number | null;
  per_unit_max_inr: number | null;
  total_min_inr: number | null;
  total_max_inr: number | null;
  per_person_min_inr: number | null;
  per_person_max_inr: number | null;
  stand_name: string | null;
  notes: string;
}

export interface RangpoSplitEstimate {
  handoff_hub: string;
  wb_leg_suv_inr: number;
  sk_leg_suv_inr: number;
  total_suv_inr: number;
  handoff_wait_note: string;
}

export interface FareBenchmarkResponse {
  currency: "INR";
  matched_route_id: string | null;
  is_estimated_fallback: boolean;
  origin: string;
  destination: string;
  corridor_id: string | null;
  distance_km: number;
  typical_duration_min: number;
  travelers: number;
  travel_month: number;
  season_key: SeasonKey;
  season_label: string;
  season_multiplier: number;
  recommended_tier: VehicleTierId;
  recommended_reason: string;
  tiers: FareTierEstimate[];
  cross_border_wb_sk: boolean;
  handoff_hub: string | null;
  rangpo_split_inr: RangpoSplitEstimate | null;
  anti_overcharge_tip: string;
}

export interface FareRouteCatalogItem {
  route_id: string;
  origin: string;
  destination: string;
  corridor_id: string | null;
  distance_km: number;
  typical_duration_min: number;
  cross_border_wb_sk: boolean;
  handoff_hub: string | null;
}

export interface FareRouteCatalogResponse {
  schema_version: string;
  currency: "INR";
  total_routes: number;
  routes: FareRouteCatalogItem[];
}

/** F30 Elevation & AMS Acclimatization Guard contracts (backend/engines/intelligence_models.py) */
export type AmsRiskLevel = "low" | "moderate" | "high";

export interface AmsAssessmentRequest {
  origin?: string;
  destination: string;
  days?: number;
  travel_month?: number;
  traveler_profile?: TravelerProfile;
  overnight_stops?: string[] | null;
}

export interface ElevationProfilePoint {
  day_number: number;
  stop_name: string;
  elevation_m: number;
  sleep_gain_m: number;
  oxygen_pct: number;
  estimated_night_temp_c: number;
  risk_level: AmsRiskLevel;
  is_day_excursion: boolean;
  note: string;
}

export interface AmsWarningFlag {
  code: string;
  severity: "advisory" | "alert";
  day_number: number;
  title: string;
  message: string;
  recommended_action: string;
}

export interface AmsAssessmentResponse {
  origin: string;
  destination: string;
  days: number;
  travel_month: number;
  traveler_profile: TravelerProfile;
  is_estimated_fallback: boolean;
  max_elevation_m: number;
  max_sleep_elevation_m: number;
  max_single_night_gain_m: number;
  overall_risk: AmsRiskLevel;
  requires_acclimatization_night: boolean;
  flags: AmsWarningFlag[];
  elevation_profile: ElevationProfilePoint[];
  acclimatization_tips: string[];
  nearest_medical_hub: string;
}

/** F28 Permit & Checkpost Compliance Desk contracts (backend/engines/intelligence_models.py) */
export type NationalityType = "indian" | "foreign" | "oci_nri";

export type WeekdayName =
  | "Mon"
  | "Tue"
  | "Wed"
  | "Thu"
  | "Fri"
  | "Sat"
  | "Sun";

export type PermitStatusLevel =
  | "no_permit"
  | "permit_required"
  | "restricted_entry"
  | "closed_season";

export interface PermitEvaluationRequest {
  destination: string;
  nationality?: NationalityType;
  travelers?: number;
  travel_month?: number;
  travel_weekday?: WeekdayName;
  lead_time_hours?: number;
  includes_child_under_5?: boolean;
}

export interface PermitAlertItem {
  code: string;
  severity: "advisory" | "alert";
  title: string;
  message: string;
  action_tip: string;
}

export interface CheckpostStep {
  order: number;
  checkpoint_name: string;
  location_note: string;
  requirement: string;
}

export interface PermitDocumentRequirement {
  id: string;
  label: string;
  mandatory: boolean;
  copies_per_person: number;
  note: string;
}

export interface PermitEvaluationResponse {
  currency: "INR";
  matched_zone_id: string | null;
  zone_name: string;
  destination: string;
  is_estimated_fallback: boolean;
  status: PermitStatusLevel;
  permit_code: string;
  permit_label: string;
  issuing_authority: string;
  minimum_lead_time_hours: number;
  estimated_fee_per_person_inr: number;
  estimated_total_fee_inr: number;
  aadhaar_accepted: boolean;
  accepted_ids: string[];
  rejected_ids: string[];
  closed_weekdays: string[];
  alerts: PermitAlertItem[];
  documents: PermitDocumentRequirement[];
  checkpost_steps: CheckpostStep[];
  wb_sk_handoff_note: string | null;
  summary_note: string;
}

export interface PermitZoneCatalogItem {
  destination_id: string;
  name: string;
  state: string;
  elevation_m: number;
  permit_code: string;
  permit_type: string;
  lead_time_hours: number;
  closed_weekdays: string[];
  monsoon_closure_window: string | null;
  checkpost_hub: string;
  wb_sk_vehicle_handoff_required: boolean;
  aadhaar_alone_accepted_indian: boolean;
  foreign_eligible: boolean;
}

export interface PermitZoneCatalogResponse {
  schema_version: string;
  total_zones: number;
  zones: PermitZoneCatalogItem[];
}
