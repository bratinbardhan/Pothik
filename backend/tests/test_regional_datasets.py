"""Offline schema, ground-truth alignment, and privacy tests for V3 regional datasets."""

from __future__ import annotations

import json
from pathlib import Path
import re
from typing import Any, Iterator

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"

DATASET_FILES: tuple[str, ...] = (
    "syndicate_fares.json",
    "permit_rules.json",
    "hill_phrasebook.json",
    "corridor_waypoints.json",
)

EXPECTED_PHRASE_CATEGORIES: frozenset[str] = frozenset(
    {
        "cab_and_transport",
        "stay_and_homestay",
        "food_and_diet",
        "road_and_weather",
        "medical_and_emergency",
    }
)

EXPECTED_WAYPOINT_TYPES: frozenset[str] = frozenset(
    {
        "atm",
        "fuel",
        "dead_zone",
        "checkpost",
        "hospital",
        "elevation_anchor",
    }
)

FORBIDDEN_PAYMENT_KEYS: frozenset[str] = frozenset(
    {"vpa", "upi", "upi_id", "upi_vpa", "payee_vpa", "upi_uri", "qr_payload"}
)

# Use Unicode escape sequences so this test file contains zero literal emojis.
EMOJI_RE: re.Pattern[str] = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF]")

# Build forbidden legacy hexes programmatically to avoid self-matching literals.
LEGACY_HEXES: tuple[str, ...] = tuple(
    "#" + suffix for suffix in ("FDFBF7", "2A4356", "D48822", "2E6F40", "C0392B")
)
LEGACY_HEX_RE: re.Pattern[str] = re.compile(
    "(" + "|".join(re.escape(hx) for hx in LEGACY_HEXES) + r")\b",
    re.IGNORECASE,
)

VPA_VALUE_RE: re.Pattern[str] = re.compile(
    r"\b[a-z0-9][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9.-]{1,63}\b",
    re.IGNORECASE,
)


def _load_json(filename: str) -> dict[str, Any]:
    path = DATA_DIR / filename
    assert path.is_file(), f"Missing dataset file: {path}"
    data = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(data, dict)
    return data


def _iter_keys_and_strings(obj: Any) -> Iterator[tuple[str, Any]]:
    if isinstance(obj, dict):
        for key, value in obj.items():
            yield ("key", key)
            yield from _iter_keys_and_strings(value)
    elif isinstance(obj, list):
        for item in obj:
            yield from _iter_keys_and_strings(item)
    elif isinstance(obj, str):
        yield ("str", obj)


def test_all_four_datasets_parse_and_declare_v3_schema() -> None:
    for filename in DATASET_FILES:
        data = _load_json(filename)
        assert data.get("schema_version") == "3.0", f"{filename} schema_version mismatch"
        assert data.get("region") == "North Bengal, Dooars & Sikkim"
        assert isinstance(data.get("last_verified_season"), str) and data["last_verified_season"]


def test_syndicate_fares_integrity_and_corridor_alignment() -> None:
    fares = _load_json("syndicate_fares.json")
    assert fares.get("currency") == "INR"
    assert isinstance(fares.get("season_multipliers"), dict)
    assert fares["season_multipliers"]["puja_winter_holiday"] > fares["season_multipliers"]["off_peak"]
    assert fares.get("peak_months") == [3, 4, 5, 10, 11, 12]

    routes = fares["routes"]
    assert len(routes) >= 12
    route_ids = [r["route_id"] for r in routes]
    assert len(route_ids) == len(set(route_ids)), "Duplicate route_id in syndicate_fares.json"

    for route in routes:
        assert isinstance(route["distance_km"], (int, float)) and route["distance_km"] > 0
        assert isinstance(route["typical_duration_min"], int) and route["typical_duration_min"] > 0
        assert isinstance(route["anti_overcharge_tip"], str) and route["anti_overcharge_tip"].strip()

        if route["cross_border_wb_sk"]:
            assert route["handoff_hub"] in {"Rangpo", "Melli"}
            split = route["rangpo_split_estimate_inr"]
            assert isinstance(split, dict)
            assert isinstance(split["wb_leg_suv_inr"], int) and split["wb_leg_suv_inr"] > 0
            assert isinstance(split["sk_leg_suv_inr"], int) and split["sk_leg_suv_inr"] > 0
        else:
            assert route["handoff_hub"] is None
            assert route["rangpo_split_estimate_inr"] is None

        tiers = route["fares_inr"]
        assert isinstance(tiers["reserved_suv"], dict)
        assert tiers["reserved_suv"]["available"] is True

        for tier_name in ("shared_sumo_seat", "reserved_hatchback", "reserved_suv"):
            tier = tiers[tier_name]
            if tier["available"]:
                assert isinstance(tier["min"], int) and isinstance(tier["max"], int)
                assert 0 < tier["min"] <= tier["max"], (
                    f"{route['route_id']} {tier_name}: invalid range {tier['min']}..{tier['max']}"
                )
            else:
                assert tier["min"] is None and tier["max"] is None

        if tiers["reserved_hatchback"]["available"] and tiers["reserved_suv"]["available"]:
            assert tiers["reserved_hatchback"]["min"] <= tiers["reserved_suv"]["min"]

    by_id = {r["route_id"]: r for r in routes}
    assert by_id["gangtok_lachung_yumthang"]["fares_inr"]["shared_sumo_seat"]["available"] is False
    assert by_id["gangtok_lachung_yumthang"]["fares_inr"]["reserved_hatchback"]["available"] is False
    assert by_id["darjeeling_sandakphu_manebhanjan"]["fares_inr"]["shared_sumo_seat"]["available"] is False
    assert by_id["darjeeling_sandakphu_manebhanjan"]["fares_inr"]["reserved_hatchback"]["available"] is False


def test_permit_rules_align_with_regional_constraints() -> None:
    permits = _load_json("permit_rules.json")
    constraints = _load_json("regional_constraints.json")

    destinations = permits["destinations"]
    assert len(destinations) >= 8
    dest_ids = [d["destination_id"] for d in destinations]
    assert len(dest_ids) == len(set(dest_ids)), "Duplicate destination_id in permit_rules.json"

    by_id = {d["destination_id"]: d for d in destinations}
    required_traveler_keys = {"indian_national", "foreign_national", "child_under_18"}
    for dest in destinations:
        rules = dest["traveler_rules"]
        assert set(rules.keys()) == required_traveler_keys
        assert isinstance(dest["lead_time_hours"], int) and dest["lead_time_hours"] >= 0
        for t_key, rule in rules.items():
            assert isinstance(rule["eligible"], bool), f"{dest['destination_id']}.{t_key}"
            assert isinstance(rule["permit_required"], bool)
            assert isinstance(rule["aadhaar_alone_accepted"], bool)
            assert isinstance(rule["required_documents"], list)
            assert isinstance(rule["notes"], str) and rule["notes"].strip()

    # Exact alignment with regional_constraints.json for Nathula Pass.
    nathula = by_id["nathula_pass"]
    expected_closed = constraints["sikkim_permits"]["nathula_closed_weekdays"]
    assert nathula["closed_weekdays"] == expected_closed
    assert nathula["elevation_m"] == constraints["destination_profiles"]["nathula"]["elevation_m"]
    assert nathula["traveler_rules"]["foreign_national"]["eligible"] is False

    # Exact alignment for Dooars & Singalila monsoon closures.
    expected_monsoon_label = constraints["dooars_safari_rules"]["monsoon_closure"]["label"]
    for monsoon_id in ("gorumara_dooars", "jaldapara_dooars", "sandakphu_singalila"):
        assert by_id[monsoon_id]["monsoon_closed_months"] == [6, 7, 8, 9]
        assert by_id[monsoon_id]["monsoon_closure_window"] == expected_monsoon_label

    # Sikkim PAP/RAP destinations never accept Aadhaar alone for Indian nationals.
    for sikkim_pap_id in ("tsomgo_lake", "nathula_pass", "lachung_yumthang", "lachen_gurudongmar"):
        assert by_id[sikkim_pap_id]["traveler_rules"]["indian_national"]["aadhaar_alone_accepted"] is False
        assert by_id[sikkim_pap_id]["lead_time_hours"] >= constraints["sikkim_permits"]["min_lead_time_hours"]

    # Foreign nationals are restricted from Gurudongmar Lake.
    assert by_id["lachen_gurudongmar"]["traveler_rules"]["foreign_national"]["eligible"] is False


def test_hill_phrasebook_categories_counts_and_phonetics() -> None:
    phrasebook = _load_json("hill_phrasebook.json")
    assert set(phrasebook["categories"]) == EXPECTED_PHRASE_CATEGORIES

    phrases = phrasebook["phrases"]
    assert len(phrases) >= 30
    ids = [p["id"] for p in phrases]
    assert len(ids) == len(set(ids)), "Duplicate phrase id in hill_phrasebook.json"

    per_category: dict[str, int] = {cat: 0 for cat in EXPECTED_PHRASE_CATEGORIES}
    for phrase in phrases:
        cat = phrase["category"]
        assert cat in EXPECTED_PHRASE_CATEGORIES
        per_category[cat] += 1
        assert phrase["urgency"] in {"normal", "high"}
        assert isinstance(phrase["english"], str) and phrase["english"].strip()
        for lang in ("nepali", "bangla", "hindi"):
            entry = phrase[lang]
            assert isinstance(entry["phonetic"], str) and entry["phonetic"].strip()
            assert isinstance(entry["context_note"], str) and entry["context_note"].strip()
            # Romanized ASCII check prevents tofu glyph rendering offline.
            assert entry["phonetic"].isascii(), f"Non-ASCII phonetic in {phrase['id']}.{lang}"

    for cat, count in per_category.items():
        assert count >= 6, f"Category '{cat}' has only {count} phrases (expected >= 6)"


def test_corridor_waypoints_bounds_types_and_key_anchors() -> None:
    data = _load_json("corridor_waypoints.json")
    assert set(data["waypoint_types"]) == EXPECTED_WAYPOINT_TYPES

    waypoints = data["waypoints"]
    assert len(waypoints) >= 28
    ids = [wp["id"] for wp in waypoints]
    assert len(ids) == len(set(ids)), "Duplicate waypoint id in corridor_waypoints.json"

    seen_types: set[str] = set()
    for wp in waypoints:
        assert wp["type"] in EXPECTED_WAYPOINT_TYPES
        seen_types.add(wp["type"])
        assert isinstance(wp["corridor_ids"], list) and len(wp["corridor_ids"]) >= 1
        assert 26.3 <= float(wp["lat"]) <= 28.2, f"lat out of bounds for {wp['id']}"
        assert 87.9 <= float(wp["lng"]) <= 89.9, f"lng out of bounds for {wp['id']}"
        assert isinstance(wp["elevation_m"], int) and 50 <= wp["elevation_m"] <= 5600
        assert isinstance(wp["operating_hours"], str) and wp["operating_hours"].strip()
        assert isinstance(wp["network_note"], str) and wp["network_note"].strip()
        assert isinstance(wp["field_tip"], str) and wp["field_tip"].strip()

    assert seen_types == EXPECTED_WAYPOINT_TYPES

    by_id = {wp["id"]: wp for wp in waypoints}
    assert "STNM" in by_id["hosp_stnm_gangtok"]["name"]
    assert "Rangpo" in by_id["chk_rangpo"]["name"]
    assert "Mangan" in by_id["atm_mangan_bazaar"]["name"]
    assert "Teesta Gorge" in by_id["dz_teesta_gorge"]["name"]


def test_zero_emojis_zero_rupee_glyph_and_zero_legacy_hexes() -> None:
    for filename in DATASET_FILES:
        raw_text = (DATA_DIR / filename).read_text(encoding="utf-8")
        assert EMOJI_RE.search(raw_text) is None, f"Forbidden emoji found in {filename}"
        assert "\u20b9" not in raw_text, f"Raw rupee glyph found in {filename}; use 'INR'"
        assert LEGACY_HEX_RE.search(raw_text) is None, f"Legacy hex found in {filename}"


def test_zero_vpa_and_payment_keys_across_datasets() -> None:
    for filename in DATASET_FILES:
        data = _load_json(filename)
        for kind, token in _iter_keys_and_strings(data):
            if kind == "key":
                assert token.strip().lower() not in FORBIDDEN_PAYMENT_KEYS, (
                    f"Forbidden payment key '{token}' in {filename}"
                )
            else:
                low = token.lower()
                assert "upi://" not in low, f"Forbidden upi:// URI in {filename}"
                assert VPA_VALUE_RE.search(token) is None, (
                    f"VPA-like token '{token}' found in {filename}"
                )


def test_elevation_anchors_ascending_and_match_constraints() -> None:
    waypoints = _load_json("corridor_waypoints.json")["waypoints"]
    constraints = _load_json("regional_constraints.json")["destination_profiles"]
    anchors = {wp["id"]: wp["elevation_m"] for wp in waypoints if wp["type"] == "elevation_anchor"}

    ordered_ids = [
        "elev_siliguri",
        "elev_darjeeling",
        "elev_lachung",
        "elev_nathula",
        "elev_gurudongmar",
    ]
    elevations = [anchors[aid] for aid in ordered_ids]
    assert elevations == sorted(elevations) and len(elevations) == len(set(elevations))

    # Cross-check Siliguri -> Gangtok -> Lachung -> Nathula -> Gurudongmar sequence.
    assert anchors["elev_siliguri"] < anchors["elev_gangtok"] < anchors["elev_darjeeling"]
    assert anchors["elev_darjeeling"] < anchors["elev_lachung"] < anchors["elev_nathula"] < anchors["elev_gurudongmar"]

    profile_map = {
        "elev_siliguri": "siliguri",
        "elev_kurseong": "kurseong",
        "elev_gangtok": "gangtok",
        "elev_darjeeling": "darjeeling",
        "elev_pelling": "pelling",
        "elev_lachung": "lachung",
        "elev_lachen": "lachen",
        "elev_yumthang": "yumthang",
        "elev_tsomgo": "tsomgo",
        "elev_nathula": "nathula",
        "elev_gurudongmar": "gurudongmar",
    }
    for anchor_id, profile_id in profile_map.items():
        assert anchors[anchor_id] == constraints[profile_id]["elevation_m"], (
            f"Elevation drift between {anchor_id} and regional_constraints.{profile_id}"
        )
