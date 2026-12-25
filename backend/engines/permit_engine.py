"""Deterministic F28 Permit & Checkpost Compliance engine (100% offline)."""

from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
import re
from typing import Any

from engines.intelligence_models import (
    CheckpostStep,
    PermitAlertItem,
    PermitDocumentRequirement,
    PermitEvaluationRequest,
    PermitEvaluationResponse,
    PermitStatusLevel,
    PermitZoneCatalogItem,
    PermitZoneCatalogResponse,
    WeekdayName,
)

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "permit_rules.json"

_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")

_WEEKDAY_FULL: dict[WeekdayName, str] = {
    "Mon": "Monday",
    "Tue": "Tuesday",
    "Wed": "Wednesday",
    "Thu": "Thursday",
    "Fri": "Friday",
    "Sat": "Saturday",
    "Sun": "Sunday",
}

_MONTH_NAMES: dict[int, str] = {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December",
}

_ZONE_ALIASES: dict[str, tuple[str, ...]] = {
    "nathula_pass": ("nathula", "nathu la", "nathula pass"),
    "tsomgo_lake": ("tsomgo", "tsomgo lake", "changu", "changu lake", "baba mandir"),
    "lachen_gurudongmar": (
        "gurudongmar",
        "gurudongmar lake",
        "lachen",
        "lachen gurudongmar",
        "thangu",
        "chopta valley",
    ),
    "lachung_yumthang": (
        "lachung",
        "yumthang",
        "yumthang valley",
        "zero point",
        "yumesamdong",
        "lachung yumthang",
    ),
    "sandakphu_singalila": (
        "sandakphu",
        "singalila",
        "singalila national park",
        "tumling",
        "manebhanjan",
        "phalut",
        "tonglu",
    ),
    "gorumara_dooars": (
        "gorumara",
        "lataguri",
        "dooars",
        "murti",
        "chapramari",
        "chalsa",
        "ramsai",
    ),
    "jaldapara_dooars": ("jaldapara", "madarihat", "holong"),
    "gangtok_pelling_general": (
        "gangtok",
        "pelling",
        "namchi",
        "mg marg",
        "ravangla",
        "jorethang",
        "pemayangtse",
        "rumtek",
        "rangpo",
        "melli",
    ),
}

_STANDARD_WB_TOWNS: dict[str, str] = {
    "darjeeling": "Darjeeling",
    "ghoom": "Darjeeling (Ghoom)",
    "ghum": "Darjeeling (Ghoom)",
    "kurseong": "Kurseong",
    "mirik": "Mirik",
    "sumendu": "Mirik",
    "kalimpong": "Kalimpong",
    "deolo": "Kalimpong",
    "lava": "Lava",
    "rishyap": "Rishyap",
    "rishop": "Rishyap",
    "siliguri": "Siliguri",
    "njp": "NJP / Siliguri",
    "new jalpaiguri": "NJP / Siliguri",
    "bagdogra": "Bagdogra (IXB)",
    "ixb": "Bagdogra (IXB)",
}

# Indicative open-season INR permit/entry fee bands per person (excludes vehicle & guide hire).
_FEE_BANDS_INR: dict[str, dict[str, int]] = {
    "tsomgo_lake": {"indian": 200, "foreign": 400},
    "nathula_pass": {"indian": 400, "foreign": 0},
    "lachung_yumthang": {"indian": 300, "foreign": 500},
    "lachen_gurudongmar": {"indian": 350, "foreign": 0},
    "sandakphu_singalila": {"indian": 200, "foreign": 400},
    "gorumara_dooars": {"indian": 150, "foreign": 500},
    "jaldapara_dooars": {"indian": 150, "foreign": 500},
    "gangtok_pelling_general": {"indian": 0, "foreign": 0},
}

_SIKKIM_PROTECTED_ZONES = frozenset(
    {"tsomgo_lake", "nathula_pass", "lachung_yumthang", "lachen_gurudongmar"}
)
_GROUP_RAP_REQUIRED_ZONES = frozenset({"tsomgo_lake", "lachung_yumthang"})
_CHILD_UNDER_5_ALERT_ZONES = frozenset({"nathula_pass", "lachen_gurudongmar"})
_DOOARS_ZONES = frozenset({"gorumara_dooars", "jaldapara_dooars"})

_WB_SK_HANDOFF_NOTE = (
    "West Bengal (WB) commercial cabs cannot run local Sikkim sightseeing. "
    "Allow a 45-minute WB-to-SK vehicle handoff at Rangpo or Melli checkpost, "
    "or hire an SK-registered cab from Siliguri SNT Stand."
)


@lru_cache(maxsize=1)
def _load_permit_dataset() -> dict[str, Any]:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


def _clean_text(value: str) -> str:
    return _NON_ALNUM_RE.sub(" ", value.lower()).strip()


def _permit_code_for_zone(zone: dict[str, Any]) -> str:
    raw = str(zone.get("permit_type", "")).strip().upper()
    if raw == "PAP":
        return "PAP"
    if raw == "RAP":
        return "RAP"
    if raw == "ILP":
        return "ILP"
    if "FOREST" in raw or "SAFARI" in raw:
        return "FOREST_ENTRY"
    return "NONE"


def _permit_label_for_code(permit_code: str, is_foreign: bool) -> str:
    if permit_code == "PAP":
        return "Protected Area Permit (PAP)"
    if permit_code == "RAP":
        return "Restricted Area Permit (RAP)"
    if permit_code == "ILP":
        return (
            "Inner Line Permit (ILP / Foreign Entry)"
            if is_foreign
            else "Inner Line Permit (ILP)"
        )
    if permit_code == "FOREST_ENTRY":
        return "Forest Entry & Safari Permit"
    return "No Special Permit Needed"


def _match_zone_or_wb_town(
    destination: str,
    zones: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, str | None]:
    cleaned = _clean_text(destination)
    if not cleaned:
        return None, None

    by_id = {str(z["destination_id"]): z for z in zones}

    # Check exact alias match first, then phrase containment by longest alias.
    scored_aliases: list[tuple[int, str, str]] = []
    for zone_id, aliases in _ZONE_ALIASES.items():
        for alias in aliases:
            if cleaned == alias and zone_id in by_id:
                return by_id[zone_id], None
            scored_aliases.append((len(alias), alias, zone_id))

    scored_aliases.sort(key=lambda item: item[0], reverse=True)
    padded = f" {cleaned} "
    for _, alias, zone_id in scored_aliases:
        if f" {alias} " in padded and zone_id in by_id:
            return by_id[zone_id], None

    for alias, label in _STANDARD_WB_TOWNS.items():
        if cleaned == alias or f" {alias} " in padded:
            return None, label

    return None, None


def _build_checkpost_steps(
    zone_id: str | None,
    is_foreign: bool,
    standard_wb: bool = False,
) -> list[CheckpostStep]:
    if zone_id in ("nathula_pass", "tsomgo_lake"):
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Rangpo Checkpost (WB-SK Border)",
                location_note="NH10 corridor; 06:00-19:00 IST recommended crossing window.",
                requirement=(
                    "WB-to-SK vehicle handoff plus Foreign National ILP stamping."
                    if is_foreign
                    else "WB-to-SK commercial cab handoff; keep original photo ID ready."
                ),
            ),
            CheckpostStep(
                order=2,
                checkpoint_name="Gangtok Tourism / Agency Counter",
                location_note="File through a registered Sikkim tour operator before 15:00 IST prior day.",
                requirement=(
                    "Submit Passport, valid Indian visa, ILP stamp, and 4 photos (groups of 2+ for Tsomgo)."
                    if is_foreign
                    else "Submit Voter ID, Passport, or Driving License with 2 photos and 2 photocopies."
                ),
            ),
            CheckpostStep(
                order=3,
                checkpoint_name="3rd Mile Checkpost",
                location_note="East Sikkim ascent checkpoint above Gangtok toward Tsomgo and Nathula.",
                requirement="Present printed PAP permit copy and matching original ID for every traveler.",
            ),
        ]

    if zone_id in ("lachung_yumthang", "lachen_gurudongmar"):
        branch = "Lachung / Yumthang" if zone_id == "lachung_yumthang" else "Lachen / Gurudongmar"
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Rangpo Checkpost (WB-SK Border)",
                location_note="NH10 corridor; 06:00-19:00 IST recommended; buffer 45 mins.",
                requirement=(
                    "Complete WB-to-SK cab handoff and stamp free Sikkim ILP on arrival."
                    if is_foreign
                    else "Complete WB-to-SK cab handoff and keep non-Aadhaar photo ID accessible."
                ),
            ),
            CheckpostStep(
                order=2,
                checkpoint_name="Gangtok Tour Operator Desk",
                location_note="Submit 48 hours prior to departure; cutoff 15:00 IST.",
                requirement=(
                    "Registered operator files group RAP (2+ travelers) with Passport, visa, and 4 photos."
                    if is_foreign
                    else "Submit Voter ID, Passport, or Driving License with 2 photos and 2 copies."
                ),
            ),
            CheckpostStep(
                order=3,
                checkpoint_name="Mangan Checkpost",
                location_note="North Sikkim entry point; last reliable ATM and fuel stop before the gorge.",
                requirement="Keep printed permit roster ready for police checkpoint logbook.",
            ),
            CheckpostStep(
                order=4,
                checkpoint_name="Chungthang Checkpost",
                location_note=f"Daylight only (06:00-17:00 IST); fork toward {branch}.",
                requirement="Mandatory physical permit verification before proceeding up the valley.",
            ),
        ]

    if zone_id == "gangtok_pelling_general":
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Rangpo Checkpost (WB-SK Border)",
                location_note="Primary NH10 gate for Gangtok and East Sikkim (06:00-19:00 IST).",
                requirement=(
                    "Stamp free Inner Line Permit (Passport, valid visa, 2 photos) and switch to SK cab."
                    if is_foreign
                    else "WB-to-SK commercial cab handoff (allow 45 mins); keep valid photo ID ready."
                ),
            ),
            CheckpostStep(
                order=2,
                checkpoint_name="Melli Checkpost (WB-SK Border)",
                location_note="Primary border gate for Pelling, Namchi, and West/South Sikkim (06:00-19:00 IST).",
                requirement=(
                    "Stamp free Inner Line Permit on arrival and switch to SK-registered vehicle."
                    if is_foreign
                    else "WB-to-SK commercial cab handoff (allow 45 mins); no PAP needed for town visits."
                ),
            ),
        ]

    if zone_id == "sandakphu_singalila":
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Manebhanjan Forest Gate",
                location_note="06:00-16:00 IST (closed June 16 to September 15).",
                requirement=(
                    "Forest entry permit, Passport + visa check, mandatory guide slip, and 4x4 booking."
                    if is_foreign
                    else "Forest entry ticket, photo ID, mandatory guide slip, and Land Rover/4x4 booking."
                ),
            ),
            CheckpostStep(
                order=2,
                checkpoint_name="Tumling Ridge SSB Checkpost",
                location_note="India-Nepal ridge checkpost along the Sandakphu route.",
                requirement=(
                    "Original Passport and Indian visa inspection for border crossing checks."
                    if is_foreign
                    else "Original photo ID verification at the ridge entry point."
                ),
            ),
        ]

    if zone_id == "gorumara_dooars":
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Lataguri Nature Interpretation Centre",
                location_note="Shifts: 06:00-09:00 IST and 14:00-17:00 IST (closed June 16 to September 15).",
                requirement=(
                    "Present original Passport with valid visa and pay foreign-visitor forest entry fee."
                    if is_foreign
                    else "Present original photo ID matching safari booking slot and vehicle roster."
                ),
            ),
        ]

    if zone_id == "jaldapara_dooars":
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Madarihat Forest Range Counter",
                location_note="Shifts: 06:00-09:30 IST and 14:00-17:00 IST (closed June 16 to September 15).",
                requirement=(
                    "Arrive 30 minutes prior with original Passport, visa, and INR cash for entry tariff."
                    if is_foreign
                    else "Arrive 30 minutes prior with original photo ID matching safari reservation."
                ),
            ),
        ]

    if standard_wb:
        return [
            CheckpostStep(
                order=1,
                checkpoint_name="Sevoke Traffic Check (Optional)",
                location_note="Open North Bengal corridor; check weather alerts before heavy monsoon rain.",
                requirement="No state entry permit or vehicle handoff required within West Bengal hills.",
            ),
            CheckpostStep(
                order=2,
                checkpoint_name="Hotel Check-In Registration",
                location_note="Standard local arrival verification across Darjeeling and Kalimpong.",
                requirement=(
                    "Carry original Passport and valid Indian visa for standard hotel C-Form check-in."
                    if is_foreign
                    else "Standard government photo ID (Voter ID, Passport, Driving License, or Aadhaar)."
                ),
            ),
        ]

    return [
        CheckpostStep(
            order=1,
            checkpoint_name="Nearest District or Forest Checkpost",
            location_note="Unlisted hill town; verify route boundaries if crossing into Sikkim or sanctuaries.",
            requirement=(
                "Carry original Passport and valid Indian visa at border or forest desks."
                if is_foreign
                else "Carry original government photo ID and confirm local forest gate hours."
            ),
        ),
    ]


def _build_documents(
    zone_id: str | None,
    is_foreign: bool,
    permit_required: bool,
    includes_child_under_5: bool,
) -> list[PermitDocumentRequirement]:
    docs: list[PermitDocumentRequirement] = []

    if zone_id in _SIKKIM_PROTECTED_ZONES:
        if is_foreign:
            docs.extend(
                [
                    PermitDocumentRequirement(
                        id="passport-indian-visa",
                        label="Original Passport with Valid Indian Visa",
                        mandatory=True,
                        copies_per_person=2,
                        note="Keep physical passport handy at Rangpo, Gangtok, and valley checkposts.",
                    ),
                    PermitDocumentRequirement(
                        id="sikkim-ilp-stamp",
                        label="Sikkim ILP Stamp (Rangpo or Melli)",
                        mandatory=True,
                        copies_per_person=2,
                        note="Free entry stamp obtained at the WB-SK state border before filing RAP.",
                    ),
                    PermitDocumentRequirement(
                        id="passport-photos-foreign",
                        label="Passport-Size Color Photographs",
                        mandatory=True,
                        copies_per_person=4,
                        note="Operators typically collect 4 prints per foreign traveler for checkpost logs.",
                    ),
                ]
            )
        else:
            docs.extend(
                [
                    PermitDocumentRequirement(
                        id="non-aadhaar-photo-id",
                        label="Original Voter ID, Passport, or Driving License",
                        mandatory=True,
                        copies_per_person=2,
                        note="Aadhaar card alone is NOT accepted for Sikkim protected-area permits.",
                    ),
                    PermitDocumentRequirement(
                        id="passport-photos-indian",
                        label="Passport-Size Color Photographs",
                        mandatory=True,
                        copies_per_person=2,
                        note="Bring 2 clear color photographs per person for each permit application.",
                    ),
                    PermitDocumentRequirement(
                        id="operator-permit-copy",
                        label="Printed PAP/RAP Permit Copies",
                        mandatory=True,
                        copies_per_person=2,
                        note="Printing access is scarce at Mangan, Chungthang, and 3rd Mile checkpoints.",
                    ),
                ]
            )
    elif zone_id == "gangtok_pelling_general":
        if is_foreign:
            docs.extend(
                [
                    PermitDocumentRequirement(
                        id="passport-indian-visa",
                        label="Original Passport with Valid Indian Visa",
                        mandatory=True,
                        copies_per_person=2,
                        note="Required to stamp the free Inner Line Permit at Rangpo or Melli.",
                    ),
                    PermitDocumentRequirement(
                        id="passport-photos-ilp",
                        label="Passport-Size Color Photographs",
                        mandatory=True,
                        copies_per_person=2,
                        note="Attach to the checkpost ILP entry form on arrival.",
                    ),
                ]
            )
        else:
            docs.append(
                PermitDocumentRequirement(
                    id="standard-photo-id",
                    label="Valid Government Photo ID",
                    mandatory=True,
                    copies_per_person=1,
                    note="Needed for hotel check-in; bring Voter ID, Passport, or DL if adding Nathula or Lachung.",
                )
            )
    elif zone_id == "sandakphu_singalila":
        if is_foreign:
            docs.extend(
                [
                    PermitDocumentRequirement(
                        id="passport-indian-visa",
                        label="Original Passport with Valid Indian Visa",
                        mandatory=True,
                        copies_per_person=2,
                        note="Inspected at Manebhanjan forest gate and SSB ridge posts.",
                    ),
                    PermitDocumentRequirement(
                        id="singalila-guide-slip",
                        label="Manebhanjan Forest Entry & Guide Slip",
                        mandatory=True,
                        copies_per_person=1,
                        note="Licensed local guide and registered 4x4 are mandatory inside Singalila park.",
                    ),
                ]
            )
        else:
            docs.extend(
                [
                    PermitDocumentRequirement(
                        id="singalila-photo-id",
                        label="Original Government Photo ID",
                        mandatory=True,
                        copies_per_person=1,
                        note="Voter ID, Passport, Driving License, or Aadhaar accepted at Manebhanjan.",
                    ),
                    PermitDocumentRequirement(
                        id="singalila-guide-slip",
                        label="Forest Entry Ticket & Local Guide Slip",
                        mandatory=True,
                        copies_per_person=1,
                        note="Issued at Manebhanjan counter; keep accessible for Tumling checks.",
                    ),
                ]
            )
    elif zone_id in _DOOARS_ZONES:
        if is_foreign:
            docs.append(
                PermitDocumentRequirement(
                    id="passport-indian-visa",
                    label="Original Passport with Valid Indian Visa",
                    mandatory=True,
                    copies_per_person=1,
                    note="Higher foreign-visitor forest entry tariff applies at the range counter.",
                )
            )
        else:
            docs.append(
                PermitDocumentRequirement(
                    id="safari-booking-id",
                    label="Original Photo ID Matching Safari Slot",
                    mandatory=True,
                    copies_per_person=1,
                    note="Counter staff match traveler names exactly against jeep safari tickets.",
                )
            )
    else:
        docs.append(
            PermitDocumentRequirement(
                id="travel-photo-id",
                label=(
                    "Original Passport with Valid Indian Visa"
                    if is_foreign
                    else "Original Government Photo ID"
                ),
                mandatory=True,
                copies_per_person=1,
                note=(
                    "Standard documentation for hotel C-Form check-in across West Bengal."
                    if is_foreign
                    else "Accepted for hotels and open hill corridors across North Bengal."
                ),
            )
        )

    if includes_child_under_5 and permit_required:
        docs.append(
            PermitDocumentRequirement(
                id="child-birth-certificate",
                label="Child Birth Certificate or School Photo ID",
                mandatory=True,
                copies_per_person=1,
                note="Carry alongside an accompanying parent's primary government photo ID.",
            )
        )

    return docs


def list_permit_zones() -> PermitZoneCatalogResponse:
    """Return the verified regional permit zone catalog from permit_rules.json."""
    dataset = _load_permit_dataset()
    zones_raw = list(dataset.get("destinations", []))
    items: list[PermitZoneCatalogItem] = []

    for zone in zones_raw:
        traveler_rules = zone.get("traveler_rules") or {}
        indian_rule = traveler_rules.get("indian_national") or {}
        foreign_rule = traveler_rules.get("foreign_national") or {}
        items.append(
            PermitZoneCatalogItem(
                destination_id=str(zone["destination_id"]),
                name=str(zone["name"]),
                state=str(zone["state"]),
                elevation_m=int(zone.get("elevation_m", 0)),
                permit_code=_permit_code_for_zone(zone),
                permit_type=str(zone["permit_type"]),
                lead_time_hours=int(zone.get("lead_time_hours", 0)),
                closed_weekdays=list(zone.get("closed_weekdays") or []),
                monsoon_closure_window=zone.get("monsoon_closure_window"),
                checkpost_hub=str(zone.get("checkpost_hub", "")),
                wb_sk_vehicle_handoff_required=bool(
                    zone.get("wb_sk_vehicle_handoff_required", False)
                ),
                aadhaar_alone_accepted_indian=bool(
                    indian_rule.get("aadhaar_alone_accepted", True)
                ),
                foreign_eligible=bool(foreign_rule.get("eligible", True)),
            )
        )

    return PermitZoneCatalogResponse(
        schema_version=str(dataset.get("schema_version", "3.0")),
        total_zones=len(items),
        zones=items,
    )


def evaluate_permit_requirements(
    req: PermitEvaluationRequest,
) -> PermitEvaluationResponse:
    """Evaluate deterministic permit rules, ID traps, closures, and checkposts."""
    dataset = _load_permit_dataset()
    zones = list(dataset.get("destinations", []))
    matched_zone, standard_wb_label = _match_zone_or_wb_town(req.destination, zones)
    is_foreign = req.nationality in ("foreign", "oci_nri")

    # Case 1: Standard open North Bengal hill town (Darjeeling, Kalimpong, Kurseong, etc.)
    if matched_zone is None and standard_wb_label is not None:
        accepted_ids = (
            ["Original Passport", "Valid Indian Visa"]
            if is_foreign
            else ["Voter ID", "Passport", "Driving License", "Aadhaar Card"]
        )
        rejected_ids = (
            ["Aadhaar Card", "Foreign Driving License"] if is_foreign else []
        )
        return PermitEvaluationResponse(
            currency="INR",
            matched_zone_id=None,
            zone_name=f"{standard_wb_label} (North Bengal)",
            destination=req.destination,
            is_estimated_fallback=False,
            status="no_permit",
            permit_code="NONE",
            permit_label="No Special Permit Needed",
            issuing_authority="Not required for open West Bengal hill corridors",
            minimum_lead_time_hours=0,
            estimated_fee_per_person_inr=0,
            estimated_total_fee_inr=0,
            aadhaar_accepted=not is_foreign,
            accepted_ids=accepted_ids,
            rejected_ids=rejected_ids,
            closed_weekdays=[],
            alerts=[],
            documents=_build_documents(
                zone_id=None,
                is_foreign=is_foreign,
                permit_required=False,
                includes_child_under_5=req.includes_child_under_5,
            ),
            checkpost_steps=_build_checkpost_steps(
                zone_id=None,
                is_foreign=is_foreign,
                standard_wb=True,
            ),
            wb_sk_handoff_note=None,
            summary_note=(
                f"{standard_wb_label} needs no entry permit. Foreign nationals should carry Passport "
                "and valid Indian visa for standard hotel C-Form check-in."
                if is_foreign
                else f"No special entry permit is required for {standard_wb_label}. Carry a valid photo ID for hotel check-in."
            ),
        )

    # Case 2: Unknown unlisted town (graceful deterministic fallback)
    if matched_zone is None:
        accepted_ids = (
            ["Original Passport", "Valid Indian Visa"]
            if is_foreign
            else ["Voter ID", "Passport", "Driving License", "Aadhaar Card"]
        )
        rejected_ids = (
            ["Aadhaar Card", "Foreign Driving License"] if is_foreign else []
        )
        return PermitEvaluationResponse(
            currency="INR",
            matched_zone_id=None,
            zone_name=req.destination,
            destination=req.destination,
            is_estimated_fallback=True,
            status="no_permit",
            permit_code="NONE",
            permit_label="Unlisted Town (Verify Locally)",
            issuing_authority="Confirm at nearest district or forest checkpost",
            minimum_lead_time_hours=0,
            estimated_fee_per_person_inr=0,
            estimated_total_fee_inr=0,
            aadhaar_accepted=not is_foreign,
            accepted_ids=accepted_ids,
            rejected_ids=rejected_ids,
            closed_weekdays=[],
            alerts=[],
            documents=_build_documents(
                zone_id=None,
                is_foreign=is_foreign,
                permit_required=False,
                includes_child_under_5=req.includes_child_under_5,
            ),
            checkpost_steps=_build_checkpost_steps(
                zone_id=None,
                is_foreign=is_foreign,
                standard_wb=False,
            ),
            wb_sk_handoff_note=None,
            summary_note=(
                f"{req.destination} is outside our verified permit directory. "
                "Standard corridors need no permit, but verify locally if crossing into Sikkim or a protected forest."
            ),
        )

    # Case 3: Matched verified regional permit zone from permit_rules.json
    zone_id = str(matched_zone["destination_id"])
    zone_name = str(matched_zone["name"])
    elevation_m = int(matched_zone.get("elevation_m", 0))
    closed_weekdays = list(matched_zone.get("closed_weekdays") or [])
    monsoon_months = list(matched_zone.get("monsoon_closed_months") or [])
    monsoon_window = matched_zone.get("monsoon_closure_window")
    issuing_authority = str(matched_zone.get("official_filing_channel", ""))
    handoff_required = bool(matched_zone.get("wb_sk_vehicle_handoff_required", False))
    min_lead_time = int(matched_zone.get("lead_time_hours", 0))

    traveler_rules = matched_zone.get("traveler_rules") or {}
    rule_key = "foreign_national" if is_foreign else "indian_national"
    rule = traveler_rules.get(rule_key) or {}
    eligible = bool(rule.get("eligible", True))
    permit_required = bool(rule.get("permit_required", False))
    aadhaar_accepted = bool(rule.get("aadhaar_alone_accepted", False))

    raw_permit_code = _permit_code_for_zone(matched_zone)
    permit_code = raw_permit_code if permit_required else "NONE"
    permit_label = _permit_label_for_code(permit_code, is_foreign)

    fee_entry = _FEE_BANDS_INR.get(zone_id, {"indian": 0, "foreign": 0})
    fee_per_person = 0 if not eligible else fee_entry["foreign" if is_foreign else "indian"]
    if not permit_required:
        fee_per_person = 0

    alerts: list[PermitAlertItem] = []

    # 1. Explicit Foreign National / OCI restricted-zone hard block.
    if is_foreign and not eligible:
        alt_tip = (
            "Consider Tsomgo Lake viewpoint under a 2+ traveler group RAP instead."
            if zone_id == "nathula_pass"
            else "Foreign and OCI travelers may visit Thangu and Chopta Valley (groups of 2+) instead of Gurudongmar Lake."
        )
        alerts.append(
            PermitAlertItem(
                code="foreign_restricted_zone",
                severity="alert",
                title="Restricted for Foreign & OCI Travelers",
                message=(
                    f"{zone_name} is closed to foreign nationals and OCI cardholders "
                    "under current Sikkim border access regulations."
                ),
                action_tip=alt_tip,
            )
        )

    # 2. Foreign solo RAP rule for eligible Sikkim protected areas.
    if is_foreign and eligible and zone_id in _GROUP_RAP_REQUIRED_ZONES and req.travelers < 2:
        alerts.append(
            PermitAlertItem(
                code="foreign_solo_rap_rule",
                severity="alert",
                title="Minimum 2 Foreign Travelers Required",
                message=(
                    f"{zone_name} RAP permits for foreign and OCI nationals require "
                    "a group of at least 2 travelers registered together."
                ),
                action_tip="Add a co-traveler or join a registered Gangtok tour operator departure batch.",
            )
        )

    # 3. Weekly weekday closure (e.g., Nathula Pass Monday & Tuesday).
    full_weekday = _WEEKDAY_FULL[req.travel_weekday]
    is_closed_weekday = full_weekday in closed_weekdays
    if is_closed_weekday:
        closed_list = " and ".join(closed_weekdays)
        alerts.append(
            PermitAlertItem(
                code="nathula_closed_weekday",
                severity="alert",
                title=f"Closed on {full_weekday}",
                message=(
                    f"{zone_name} is closed every {closed_list}. "
                    "No permits are issued or honored on closed weekdays."
                ),
                action_tip="Shift your pass visit to Wednesday through Sunday.",
            )
        )

    # 4. Annual monsoon sanctuary closure (Dooars & Singalila: June 16 to September 15).
    is_closed_monsoon = req.travel_month in monsoon_months
    if is_closed_monsoon:
        month_label = _MONTH_NAMES.get(req.travel_month, f"Month {req.travel_month}")
        closure_code = (
            "dooars_monsoon_closure"
            if zone_id in _DOOARS_ZONES
            else "singalila_monsoon_closure"
        )
        partial_note = (
            " This is a partial-closure month; confirm exact gate dates before booking."
            if req.travel_month in (6, 9)
            else ""
        )
        alerts.append(
            PermitAlertItem(
                code=closure_code,
                severity="alert",
                title="Monsoon Sanctuary Closure",
                message=(
                    f"{zone_name} closes annually for monsoon breeding from {monsoon_window}. "
                    f"{month_label} falls inside the closure window.{partial_note}"
                ),
                action_tip="Plan forest safaris between October and May, or pick open hill towns such as Kalimpong or Darjeeling.",
            )
        )

    # 5. Child under 5 restriction on >= 4,000m passes (Nathula & Gurudongmar).
    if req.includes_child_under_5 and zone_id in _CHILD_UNDER_5_ALERT_ZONES:
        alerts.append(
            PermitAlertItem(
                code="child_under_5_restriction",
                severity="alert",
                title="Child Under 5 High-Altitude Alert",
                message=(
                    f"{zone_name} reaches {elevation_m:,}m. Children under 5 face severe hypoxia risk "
                    "and are frequently denied clearance at upper checkpoints."
                ),
                action_tip="Stay overnight below 2,800m or plan lower viewpoints such as Gangtok or Pelling.",
            )
        )

    # 6. Non-Aadhaar ID trap for Sikkim protected areas (PAP/RAP).
    if zone_id in _SIKKIM_PROTECTED_ZONES and not aadhaar_accepted:
        alerts.append(
            PermitAlertItem(
                code="aadhaar_rejected",
                severity="advisory",
                title="Aadhaar Not Accepted",
                message=(
                    "Aadhaar card alone is rejected at Sikkim PAP/RAP counters. "
                    "Carry original Voter ID, Passport, or Driving License."
                    if not is_foreign
                    else "Foreign and OCI travelers must present original Passport with valid Indian visa; Aadhaar is not accepted."
                ),
                action_tip="Pack physical original IDs and at least 2 photocopies plus passport photographs per traveler.",
            )
        )

    # 7. Short lead-time warning when filing window is tight.
    if permit_required and eligible and min_lead_time > 0 and req.lead_time_hours < min_lead_time:
        cutoff_ist = str(matched_zone.get("cutoff_submission_time_ist", "15:00"))
        alerts.append(
            PermitAlertItem(
                code="short_lead_time",
                severity="alert",
                title="Submission Lead Time Too Short",
                message=(
                    f"{zone_name} requires at least {min_lead_time} hours of advance filing "
                    f"(daily cutoff {cutoff_ist} IST). You entered {req.lead_time_hours} hours."
                ),
                action_tip=f"Allow at least {min_lead_time} hours before departure or move the excursion to a later day.",
            )
        )

    # Resolve overall status precedence.
    if is_foreign and not eligible:
        status: PermitStatusLevel = "restricted_entry"
    elif is_closed_weekday or is_closed_monsoon:
        status = "closed_season"
    elif permit_required:
        status = "permit_required"
    else:
        status = "no_permit"

    # Build accepted vs rejected ID lists verbatim with permit_rules.json policy.
    if is_foreign:
        accepted_ids = ["Original Passport", "Valid Indian Visa"]
        if zone_id in _SIKKIM_PROTECTED_ZONES:
            accepted_ids.append("Sikkim ILP Stamp")
        rejected_ids = ["Aadhaar Card", "Foreign Driving License", "Photocopy-Only ID"]
    elif not aadhaar_accepted:
        policy = dataset.get("id_policy_summary") or {}
        accepted_ids = list(
            policy.get("accepted_primary_ids")
            or ["Voter ID", "Passport", "Driving License"]
        )
        rejected_ids = ["Aadhaar Card (alone)", "PAN Card", "Student ID"]
    else:
        accepted_ids = ["Voter ID", "Passport", "Driving License", "Aadhaar Card"]
        rejected_ids = []

    if req.nationality == "oci_nri":
        oci_note = (
            " OCI/foreign-passport travelers follow restricted-area rules; "
            "Indian-passport NRIs follow Indian citizen rules."
        )
    else:
        oci_note = ""

    base_note = str(rule.get("notes") or "")
    if status == "restricted_entry":
        summary_note = (
            f"Entry to {zone_name} is restricted for foreign nationals and OCI cardholders.{oci_note}"
        )
    elif status == "closed_season":
        summary_note = (
            f"{zone_name} is closed on the selected schedule ({full_weekday if is_closed_weekday else monsoon_window}). "
            f"Open-season fee band is INR {fee_per_person} per person.{oci_note}"
        )
    elif status == "permit_required":
        summary_note = (
            f"{permit_label} required for {zone_name}. "
            f"{base_note}{oci_note}"
        ).strip()
    else:
        summary_note = (
            f"No advance entry permit is needed for {zone_name}. {base_note}"
        ).strip()

    return PermitEvaluationResponse(
        currency="INR",
        matched_zone_id=zone_id,
        zone_name=zone_name,
        destination=req.destination,
        is_estimated_fallback=False,
        status=status,
        permit_code=permit_code,
        permit_label=permit_label,
        issuing_authority=issuing_authority,
        minimum_lead_time_hours=min_lead_time if permit_required else 0,
        estimated_fee_per_person_inr=fee_per_person,
        estimated_total_fee_inr=fee_per_person * req.travelers,
        aadhaar_accepted=aadhaar_accepted,
        accepted_ids=accepted_ids,
        rejected_ids=rejected_ids,
        closed_weekdays=closed_weekdays,
        alerts=alerts,
        documents=(
            []
            if not eligible
            else _build_documents(
                zone_id=zone_id,
                is_foreign=is_foreign,
                permit_required=permit_required,
                includes_child_under_5=req.includes_child_under_5,
            )
        ),
        checkpost_steps=_build_checkpost_steps(
            zone_id=zone_id,
            is_foreign=is_foreign,
            standard_wb=False,
        ),
        wb_sk_handoff_note=_WB_SK_HANDOFF_NOTE if handoff_required else None,
        summary_note=summary_note,
    )
