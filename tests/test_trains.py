"""Train data interpretation and feed building."""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta

import pytest
from homeassistant.util import dt as dt_util

from custom_components.digitraffic_live.api import DigitrafficError
from custom_components.digitraffic_live.feed import format_time
from custom_components.digitraffic_live.geo import Area
from custom_components.digitraffic_live.texts import load_texts
from custom_components.digitraffic_live.trains import (
    TrainFeedConfig,
    TrainTrails,
    build_train_features,
    build_train_query,
    composition_details,
    delay_minutes,
    parse_running_trains,
    passenger_notice_index,
    station_name,
    train_label,
)

from .conftest import COMPOSITION, PASSENGER_INFORMATION, running_trains


def trains() -> list[dict]:
    return running_trains()["data"]["currentlyRunningTrains"]


def config(**overrides) -> TrainFeedConfig:
    values = {"route": ("HKI", "LR"), "categories": (), "area": None, "max_age_minutes": 15, "trail_minutes": 0, "show_route_ahead": False}
    return TrainFeedConfig(**(values | overrides))


def test_query_without_filters() -> None:
    assert build_train_query().startswith("{ currentlyRunningTrains {")


def test_route_stations_are_combined_with_and() -> None:
    query = build_train_query(route=["HKI", "LR"])
    assert "(where: {and: [" in query
    assert 'equals: "HKI"' in query
    assert 'equals: "LR"' in query


def test_one_route_station_is_the_only_condition() -> None:
    query = build_train_query(route=["LR"])
    assert '(where: {timeTableRows: {contains: {and: [{station: {shortCode: {equals: "LR"}}}, ' in query
    assert "(where: {and: [" not in query


def test_categories_are_combined_with_or() -> None:
    assert "where: {or: [" in build_train_query(categories=["Long-distance", "Commuter"])
    assert '(where: {trainType: {trainCategory: {name: {equals: "Cargo"}}}})' in build_train_query(categories=["Cargo"])


def test_query_values_are_escaped() -> None:
    assert 'equals: "A\\"B"' in build_train_query(route=['A"B', "C"])
    assert 'equals: "KÖK"' in build_train_query(route=["KÖK", "C"])


def test_train_helpers() -> None:
    train = trains()[0]
    assert delay_minutes(train) == 11
    assert delay_minutes({**train, "last": []}) == 11
    assert delay_minutes({**train, "last": [], "next": []}) is None
    assert station_name("Helsinki asema") == "Helsinki"
    assert train_label(train) == "IC 8"


def test_clock_follows_the_language() -> None:
    assert re.fullmatch(r"\d\d\.\d\d", format_time("2026-09-14T18:04:00Z", "fi", with_date=False))
    assert re.fullmatch(r"\d\d:\d\d", format_time("2026-09-14T18:04:00Z", "en", with_date=False))
    assert format_time(None, "fi", with_date=False) == ""


def test_passenger_notices_are_indexed_by_train() -> None:
    messages = [
        *PASSENGER_INFORMATION,
        {"trainNumber": 8, "trainDepartureDate": "2026-09-14", "audio": {"text": {"fi": "Myöhässä"}}},
        {"stations": ["LR"], "video": {"text": {"fi": "Asematiedote"}}},
    ]
    assert passenger_notice_index(messages, "en") == {"8|2026-09-14": ["Delayed by track works.", "Myöhässä"]}
    assert passenger_notice_index("not a list", "en") == {}


def test_composition_details() -> None:
    assert composition_details(COMPOSITION, load_texts("en")) == [{"label": "Train", "value": "5 cars · max 200 km/h · restaurant, pets"}]
    assert composition_details(None, load_texts("en")) == []


def test_features_follow_the_map_feed_format() -> None:
    notices = passenger_notice_index(PASSENGER_INFORMATION, "en")
    features = build_train_features(trains(), notices, config(), load_texts("en"), dt_util.utcnow())

    assert len(features) == 1
    feature = features[0]
    assert feature["id"] == "train:2026-09-14/8"
    assert feature["geometry"]["coordinates"] == [27.3, 60.9]
    props = feature["properties"]
    assert props["name"] == "IC 8"
    assert props["kind"] == "train.long_distance"
    assert props["badge"] == "IC 8"
    assert props["label"] == "→ Helsinki"
    assert props["subtitle"] == "Joensuu → Helsinki"
    assert props["speed_kmh"] == 113
    assert props["delay_minutes"] == 11
    assert "cancelled" not in props
    assert props["notices"] == ["Delayed by track works."]
    assert props["detail_action"] == {
        "action": "digitraffic_live.get_train_composition",
        "data": {"departure_date": "2026-09-14", "train_number": 8},
    }
    assert [detail["label"] for detail in props["details"]] == ["Passed", "Next stop"]
    assert props["details"][1]["value"].startswith("Kouvola ")
    assert props["details"][1]["value"].endswith(", track 6")


def test_old_positions_and_positions_outside_the_area_are_left_out() -> None:
    texts = load_texts("en")
    later = dt_util.utcnow() + timedelta(minutes=30)
    assert build_train_features(trains(), {}, config(), texts, later) == []

    far_away = Area(latitude=65.0, longitude=25.5, radius_km=10)
    assert build_train_features(trains(), {}, config(area=far_away), texts, dt_util.utcnow()) == []


@pytest.mark.parametrize("raw", [b"<html>", b"[]", b'{"errors": [{"message": "Bad query"}]}'])
def test_an_answer_without_trains_is_an_error(raw: bytes) -> None:
    with pytest.raises(DigitrafficError):
        parse_running_trains(raw)


# ---------------- trails and the route ahead ----------------

NOW = datetime(2026, 9, 14, 18, 0, tzinfo=UTC)


def stop(code: str, kind: str, minutes: int, longitude: float = 27.0, **extra) -> dict:
    """A timetable row `minutes` from NOW."""
    return {
        "station": {"name": code, "shortCode": code, "location": [longitude, 61.0]},
        "type": kind,
        "scheduledTime": (NOW + timedelta(minutes=minutes)).isoformat(),
    } | extra


def moving_train(positions: list[tuple[int, float]], **extra) -> dict:
    """A train with positions as (seconds before NOW, longitude) on the 61st parallel, the newest first as the API has them."""
    locations = [
        {"speed": 100, "timestamp": (NOW - timedelta(seconds=ago)).isoformat(), "location": [longitude, 61.0]}
        for ago, longitude in sorted(positions)
    ]
    return trains()[0] | {"trainLocations": locations} | extra


def features_of(train: dict, trails: TrainTrails | None = None, now: datetime = NOW, **settings) -> dict[str, dict]:
    if trails:
        trails.update([train], now.timestamp())
    features = build_train_features([train], {}, config(**settings), load_texts("en"), now, trails)
    return {feature["id"].removeprefix("train:2026-09-14/8"): feature for feature in features}


def test_a_stop_passed_without_an_actual_time_is_not_the_next_stop() -> None:
    train = moving_train(
        [(0, 27.0)],
        last=[stop("B", "ARRIVAL", -5)],
        next=[stop("A", "ARRIVAL", -20), stop("A", "DEPARTURE", -18), stop("B", "DEPARTURE", -5), stop("C", "ARRIVAL", 10)],
    )
    details = features_of(train)[""]["properties"]["details"]
    assert details[1]["value"].startswith("B "), "standing at B, whose departure is in the same minute as its arrival"

    departed = train | {"last": [stop("B", "DEPARTURE", -5)]}
    assert features_of(departed)[""]["properties"]["details"][1]["value"].startswith("C ")


def test_the_route_ahead_goes_from_the_train_through_its_stops() -> None:
    train = moving_train(
        [(0, 27.0)],
        last=[stop("B", "ARRIVAL", -5, 27.0)],
        next=[
            stop("A", "DEPARTURE", -20, 26.0),
            stop("B", "DEPARTURE", 1, 27.001),
            stop("C", "ARRIVAL", 10, 28.0),
            stop("C", "DEPARTURE", 12, 28.0),
            stop("D", "ARRIVAL", 20, 29.0, cancelled=True),
            stop("E", "ARRIVAL", 30, 30.0),
        ],
    )
    ahead = features_of(train, show_route_ahead=True)["/ahead"]
    assert ahead["geometry"] == {"type": "LineString", "coordinates": [[27.0, 61.0], [28.0, 61.0], [30.0, 61.0]]}
    assert ahead["properties"] == {"kind": "train.long_distance", "point": "train:2026-09-14/8", "ahead": True}
    assert "/ahead" not in features_of(train)
    assert "/ahead" not in features_of(train | {"next": []}, show_route_ahead=True)


def test_a_trail_grows_from_update_to_update_and_ends_at_the_train() -> None:
    trails = TrainTrails(10)
    assert trails.positions_needed(NOW.timestamp()) == 300
    # About 50 km/h, and the newest position too close in time to the one before to be kept in the trail.
    trail = features_of(moving_train([(120, 27.0), (60, 27.015), (3, 27.03), (0, 27.0308)]), trails)["/trail"]
    assert trail["properties"] == {"kind": "train.long_distance", "point": "train:2026-09-14/8", "selected_only": True}
    assert trail["geometry"]["coordinates"] == [[27.0, 61.0], [27.0308, 61.0]]

    later = NOW + timedelta(seconds=60)
    assert trails.positions_needed(later.timestamp()) == 30
    trail = features_of(moving_train([(0, 27.0308), (-60, 27.045)]), trails, later)["/trail"]
    assert trail["geometry"]["coordinates"] == [[27.0, 61.0], [27.045, 61.0]]


def test_a_trail_forgets_its_oldest_part_and_fades_towards_it() -> None:
    trails = TrainTrails(10)
    features_of(moving_train([(540, 27.0), (270, 27.02), (0, 27.04)]), trails)
    later = NOW + timedelta(seconds=270)
    trail = features_of(moving_train([(-270, 27.06)]), trails, later)["/trail"]
    assert trail["geometry"]["coordinates"] == [[27.02, 61.0], [27.06, 61.0]]
    assert trail["properties"]["opacities"] == [0.5, 1.0]
    assert "/trail" not in features_of(moving_train([(-2000, 27.5)]), trails, NOW + timedelta(seconds=2000))


def test_the_positions_asked_for_are_capped_and_cover_failed_updates() -> None:
    assert TrainTrails(360).positions_needed(NOW.timestamp()) == 7200
    assert TrainTrails(360, 2000).positions_needed(NOW.timestamp()) == 2000

    trails = TrainTrails(10)
    trails.update([], NOW.timestamp())
    assert trails.positions_needed(NOW.timestamp() + 60) == 30
    # The update a minute ago failed, so this one asks for both minutes.
    assert trails.positions_needed(NOW.timestamp() + 120) == 60


def test_a_feed_saved_without_the_trail_settings_has_neither() -> None:
    saved = TrainFeedConfig.from_data({"route": ["HKI"]})
    assert (saved.trail_minutes, saved.show_route_ahead) == (0, False)


def test_a_gps_error_is_left_out_of_a_trail_and_a_long_silence_is_a_gap() -> None:
    error = moving_train([(90, 27.0), (80, 27.1), (70, 27.005), (0, 27.02)])
    assert features_of(error, TrainTrails(10))["/trail"]["geometry"]["coordinates"] == [[27.0, 61.0], [27.02, 61.0]]

    silent = moving_train([(480, 27.0), (420, 27.015), (60, 27.6), (0, 27.615)])
    trail = features_of(silent, TrainTrails(8))["/trail"]
    assert trail["geometry"] == {
        "type": "MultiLineString",
        "coordinates": [[[27.0, 61.0], [27.015, 61.0]], [[27.6, 61.0], [27.615, 61.0]]],
    }
    assert trail["properties"]["opacities"] == [[0.0, 0.62], [1.0, 1.0]]


def test_a_tracker_that_catches_up_after_repeating_an_old_position_keeps_its_trail() -> None:
    # Digitraffic gives positions like these, with new times on an old position and then the real one.
    train = moving_train([(90, 27.0), (60, 27.02), (30, 27.02), (20, 27.1), (10, 27.11), (0, 27.12)])
    trails = TrainTrails(10)
    assert features_of(train, trails)["/trail"]["geometry"]["coordinates"] == [[27.0, 61.0], [27.12, 61.0]]
    [points] = trails.points.values()
    assert [point.longitude for point in points] == [27.0, 27.02, 27.02, 27.1, 27.11, 27.12]


def test_a_position_given_twice_does_not_confirm_itself() -> None:
    trails = TrainTrails(10)
    for _ in range(2):
        features_of(moving_train([(90, 27.0), (60, 27.5)]), trails)
    [points] = trails.points.values()
    assert [point.longitude for point in points] == [27.0]


def test_a_train_without_a_trail_yet_has_only_its_point() -> None:
    assert list(features_of(moving_train([(0, 27.0)]), TrainTrails(10))) == [""]
