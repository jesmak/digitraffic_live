"""Road data: geometry helpers, and building traffic message, maintenance, road condition,
weather station and weather camera feeds from sample Digitraffic responses."""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.digitraffic_live.api import DigitrafficError
from custom_components.digitraffic_live.cache import DetailCache
from custom_components.digitraffic_live.geo import Area, representative_position, simplify_path
from custom_components.digitraffic_live.maintenance import (
    MaintenanceFeedConfig,
    build_maintenance_features,
    build_maintenance_feed,
    fetch_maintenance,
    maintenance_in_area,
    merge_routes,
    stable_vehicle_ids,
    task_names,
)
from custom_components.digitraffic_live.road_conditions import (
    RoadConditionFeedConfig,
    build_road_condition_features,
    count_poor,
    section_index,
)
from custom_components.digitraffic_live.texts import load_texts
from custom_components.digitraffic_live.traffic_messages import (
    TrafficMessageFeedConfig,
    build_traffic_message_features,
    fetch_traffic_messages,
    working_hours,
)
from custom_components.digitraffic_live.weather_cameras import (
    build_weather_camera_features,
    camera_options,
    cameras_in_area,
    fetch_picture_times,
    picture_times,
    views_in_collection,
)
from custom_components.digitraffic_live.weather_stations import (
    build_weather_station_features,
    fetch_sensor_values,
    grip_condition,
    station_color,
    station_details,
    station_options,
    station_readings,
    station_values,
    stations_in_area,
)

from .conftest import ROAD_AREA, road_fixture

NOW = datetime(2026, 9, 15, 12, 0, tzinfo=dt_util.UTC)
TEXTS = load_texts("en")


def fixture(name: str) -> Any:
    return road_fixture(name)


def area() -> Area:
    return Area.from_selector(ROAD_AREA)


class FakeRoadClient:
    """Answers road API calls from the fixtures and records them."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, tuple]] = []

    async def traffic_messages(self, message_type: str, bbox: Any, until: str | None) -> Any:
        self.calls.append(("traffic_messages", (message_type, bbox, until)))
        return fixture(message_type)

    async def maintenance_latest(self, bbox: Any, end_from: str, tasks: Any) -> Any:
        self.calls.append(("maintenance_latest", (end_from, tuple(tasks))))
        return fixture("maintenance_latest")

    async def maintenance_routes(self, bbox: Any, end_from: str, tasks: Any) -> Any:
        self.calls.append(("maintenance_routes", (end_from, tuple(tasks))))
        return json.dumps(fixture("maintenance_routes")).encode()

    async def weather_station(self, station_id: str) -> Any:
        if station_id != "3036":
            raise DigitrafficError("no details")
        return fixture("weather_station_3036")

    async def weather_station_data(self, station_id: str) -> Any:
        if station_id != "3036":
            raise DigitrafficError("no data")
        return fixture("weather_station_3036_data")

    async def weathercam_station(self, station_id: str) -> Any:
        return fixture(f"weathercam_{station_id}")

    async def weathercam_station_data(self, station_id: str) -> Any:
        return fixture(f"weathercam_{station_id}_data")


# ---------------- geometry ----------------


def test_an_area_touches_lines_that_cross_it_without_a_point_inside() -> None:
    circle = Area(60.9, 27.6, 5)
    crossing = {"type": "LineString", "coordinates": [[27.4, 60.9], [27.8, 60.9]]}
    beside = {"type": "LineString", "coordinates": [[27.4, 61.2], [27.8, 61.2]]}
    around = {"type": "Polygon", "coordinates": [[[27, 60.5], [28.2, 60.5], [28.2, 61.3], [27, 61.3], [27, 60.5]]]}
    assert circle.touches(crossing)
    assert not circle.touches(beside)
    assert circle.touches(around), "a circle inside a large polygon touches it"
    assert circle.touches({"type": "Point", "coordinates": [27.6, 60.92]})
    assert not circle.touches(None)


def test_bounding_box_stays_within_what_digitraffic_accepts() -> None:
    west, south, east, north = Area(60.9, 27.6, 60).bbox()
    assert west < 27.6 < east and south < 60.9 < north
    assert Area(59.1, 19.1, 500).bbox()[:2] == (19.0, 59.0)


def test_simplifying_keeps_the_shape_and_drops_points_on_a_straight_line() -> None:
    straight = [[27.0 + i / 100, 60.0] for i in range(101)]
    assert simplify_path(straight, 0.01) == [[27.0, 60.0], [28.0, 60.0]]
    corner = [[27.0, 60.0], [27.5, 60.0], [27.5, 60.5]]
    assert simplify_path(corner, 0.01) == corner


def test_representative_position_is_the_middle_of_the_longest_line() -> None:
    lines = {"type": "MultiLineString", "coordinates": [[[27, 60], [27.01, 60]], [[27, 61], [27.5, 61], [28, 61]]]}
    assert representative_position(lines) == (61, 27.5)


# ---------------- traffic messages ----------------


async def test_traffic_messages_are_fetched_per_type_and_limited_to_the_area() -> None:
    client = FakeRoadClient()
    config = TrafficMessageFeedConfig.from_data({"area": ROAD_AREA, "message_types": [], "upcoming_days": 7})
    situations = await fetch_traffic_messages(client, config, NOW)

    assert [call[1][0] for call in client.calls] == [
        "road_works",
        "traffic_announcements",
        "weight_restrictions",
        "exempted_transports",
    ]
    assert client.calls[0][1][2] == "2026-09-22T12:00:00Z"
    # Two road works nearby (a third is far away), the accident and the exempted transport's area.
    assert len(situations) == 4


async def test_traffic_message_features() -> None:
    config = TrafficMessageFeedConfig.from_data({"area": ROAD_AREA, "message_types": ["road_works", "traffic_announcements"]})
    situations = await fetch_traffic_messages(FakeRoadClient(), config, NOW)
    features = build_traffic_message_features(situations, TEXTS, NOW)
    by_id = {feature["id"]: feature for feature in features}

    road_work = next(feature for feature in features if feature["properties"].get("name", "").startswith("Tie 26"))
    props = road_work["properties"]
    assert props["kind"] == "road.roadwork"
    assert props["name"] == "Tie 26, Hamina, Luumäki. Tietyö"
    assert props["subtitle"] == "Tie 26 välillä Hamina - Lappeenranta."
    details = {item["label"]: item["value"] for item in props["details"]}
    assert details["Status"].startswith("starts ")
    assert details["Working hours"] == "Mon–Fri 18:00–06:00"
    assert details["Restrictions"] == "One lane closed, Slow-moving works vehicle"
    assert "Roadside equipment" in details["Work"]

    area_feature = by_id[f"{road_work['id']}/area"]
    assert area_feature["geometry"]["type"] == "MultiLineString"
    assert area_feature["properties"] == {"kind": "road.roadwork", "point": road_work["id"]}

    accident = [feature for feature in features if feature["properties"].get("kind") == "road.accident"]
    assert len(accident) == 1
    assert accident[0]["geometry"]["type"] == "Point"


def test_working_hours_group_days_with_the_same_hours() -> None:
    hours = [
        {"weekday": "Friday", "startTime": "07:00", "endTime": "15:00"},
        {"weekday": "Monday", "startTime": "07:00", "endTime": "15:00"},
        {"weekday": "Saturday", "startTime": "09:00", "endTime": "13:00"},
    ]
    assert working_hours(hours, load_texts("fi")) == "ma, pe 07.00–15.00 · la 09.00–13.00"
    weekdays = [{"weekday": day, "startTime": "18:00", "endTime": "06:00"} for day in ("Wednesday", "Monday", "Tuesday")]
    assert working_hours(weekdays, load_texts("en")) == "Mon–Wed 18:00–06:00"


# ---------------- maintenance ----------------


async def test_hidden_routes_are_requested_only_over_the_vehicles_window() -> None:
    client = FakeRoadClient()
    hidden = MaintenanceFeedConfig.from_data({"area": ROAD_AREA, "show_routes": False, "max_age_minutes": 30})
    vehicles, routes = maintenance_in_area(*await fetch_maintenance(client, hidden, NOW), hidden)
    assert client.calls == [
        ("maintenance_latest", ("2026-09-15T11:30:00Z", ())),
        ("maintenance_routes", ("2026-09-15T11:30:00Z", ())),
    ]
    assert len(vehicles) == 2 and len(routes) == 4

    client.calls.clear()
    shown = MaintenanceFeedConfig.from_data({"area": ROAD_AREA, "tasks": ["salting"], "route_hours": 99})
    assert shown.route_hours == 24
    await fetch_maintenance(client, shown, NOW)
    # Digitraffic refuses a request from a full 24 hours back.
    assert client.calls[1] == ("maintenance_routes", ("2026-09-14T12:01:00Z", ("SALTING",)))

    with pytest.raises(DigitrafficError, match="couldn't be read"):
        maintenance_in_area({}, b"<html>", hidden)


def test_a_vehicle_keeps_its_id_while_its_route_pieces_chain() -> None:
    def piece(piece_id: int, previous: int | None = None) -> dict[str, Any]:
        return {"properties": {"id": piece_id, "previousId": previous}}

    first = stable_vehicle_ids([piece(10), piece(20)], [], {})
    assert first == {10: 10, 20: 20}
    # Vehicle 10 drove two new pieces; vehicle 20's chain broke, so it starts over with its new id.
    second = stable_vehicle_ids([piece(12), piece(25)], [piece(11, 10), piece(12, 11), piece(25, 24)], first)
    assert second == {12: 10, 25: 25}
    assert stable_vehicle_ids([piece(13)], [piece(13, 12)], second) == {13: 10}

    features = build_maintenance_features(
        [{**piece(12), "geometry": {"type": "Point", "coordinates": [28.1, 61.0]}}], [], {}, TEXTS, second
    )
    assert features[0]["id"] == "maintenance:10"


def test_hidden_routes_still_keep_a_vehicles_id() -> None:
    def piece(piece_id: int, previous: int, longitude: float) -> dict[str, Any]:
        return {
            "geometry": {"type": "LineString", "coordinates": [[longitude, 60.9], [longitude + 0.01, 60.9]]},
            "properties": {"id": piece_id, "previousId": previous, "tasks": ["SALTING"], "startTime": f"2026-09-15T11:{piece_id}:00Z"},
        }

    latest = {"features": [{"geometry": {"type": "Point", "coordinates": [27.62, 60.9]}, "properties": {"id": 12}}]}
    routes = json.dumps({"features": [piece(11, 10, 27.6), piece(12, 11, 27.61)]}).encode()

    hidden = MaintenanceFeedConfig.from_data({"area": ROAD_AREA, "show_routes": False})
    features, vehicle_ids = build_maintenance_feed(latest, routes, hidden, {}, TEXTS, {10: 10})
    assert vehicle_ids == {12: 10}
    assert [feature["id"] for feature in features] == ["maintenance:10"]

    shown = MaintenanceFeedConfig.from_data({"area": ROAD_AREA})
    features, vehicle_ids = build_maintenance_feed(latest, routes, shown, {}, TEXTS, {10: 10})
    assert vehicle_ids == {12: 10}
    assert [feature["id"] for feature in features] == ["maintenance:10", "maintenance_route:11"]


def test_route_pieces_of_the_same_work_are_joined() -> None:
    chains = merge_routes(fixture("maintenance_routes")["features"])
    assert [chain.tasks for chain in chains] == [("LEVELLING_GRAVEL_ROAD_SURFACE",), ("SPREADING_OF_CRUSH",)] or [
        chain.tasks for chain in chains
    ] == [("SPREADING_OF_CRUSH",), ("LEVELLING_GRAVEL_ROAD_SURFACE",)]
    crush = next(chain for chain in chains if chain.tasks == ("SPREADING_OF_CRUSH",))
    assert crush.first_id == 200125740
    assert crush.end == fixture("maintenance_routes")["features"][2]["properties"]["endTime"]


def test_maintenance_features() -> None:
    names = task_names(fixture("maintenance_tasks"), "en")
    latest = fixture("maintenance_latest")["features"]
    features = build_maintenance_features(latest, fixture("maintenance_routes")["features"], names, TEXTS)
    vehicles = [feature for feature in features if feature["geometry"]["type"] == "Point"]
    routes = [feature for feature in features if feature["geometry"]["type"] != "Point"]

    assert len(vehicles) == 2
    first = vehicles[0]["properties"]
    assert first["kind"] == "road.maintenance"
    assert first["name"] == names[latest[0]["properties"]["tasks"][0]]
    assert first["details"][-1] == {"label": "Source", "value": "Harja/Väylävirasto"}
    assert len(routes) == 2
    assert {route["properties"]["kind"] for route in routes} == {"road.maintenance_track"}


# ---------------- road conditions ----------------


def test_road_condition_features() -> None:
    sections = section_index(json.dumps(fixture("forecast_sections")).encode())
    now = RoadConditionFeedConfig.from_data({"area": ROAD_AREA})
    features = build_road_condition_features(fixture("forecasts"), sections, now, TEXTS)
    assert len(features) == 2
    assert count_poor(features) == 0

    later = RoadConditionFeedConfig.from_data({"area": ROAD_AREA, "forecast": "2h", "only_poor": True})
    [poor] = build_road_condition_features(fixture("forecasts"), sections, later, TEXTS)
    props = poor["properties"]
    assert props["kind"] == "road.condition.poor"
    assert props["subtitle"].startswith("Forecast for ")
    details = {item["label"]: item["value"] for item in props["details"]}
    assert details["Driving conditions"] == "Poor"
    assert details["Road surface"] == "Ice"
    assert details["Grip"] == "Slippery"
    assert count_poor([poor]) == 1


# ---------------- weather stations and cameras ----------------


async def test_a_station_feed_is_down_when_no_station_answers(hass: HomeAssistant) -> None:
    with pytest.raises(DigitrafficError, match="None of the 1 weather stations"):
        await fetch_sensor_values(hass, FakeRoadClient(), ["5007"])


class FakeBulkClient:
    """Answers only the whole country's station and camera data, with one station besides the 26 asked for."""

    def __init__(self) -> None:
        self.calls = 0

    def answer(self, field: str, value: object) -> bytes:
        self.calls += 1
        return json.dumps({"stations": [{"id": number, field: [value]} for number in range(1, 28)]}).encode()

    async def weather_stations_data(self) -> bytes:
        return self.answer("sensorValues", {"name": "ILMA", "value": 1.5})

    async def weathercam_stations_data(self) -> bytes:
        return self.answer("presets", {"id": "P1", "measuredTime": "2026-12-10T10:00:00Z"})


async def test_many_stations_are_read_from_the_whole_country_in_one_request(hass: HomeAssistant) -> None:
    client = FakeBulkClient()
    wanted = [str(number) for number in range(1, 27)]

    values = await fetch_sensor_values(hass, client, wanted)

    assert client.calls == 1
    assert sorted(values, key=int) == wanted, "the station not asked for is left out"
    assert values["26"] == [{"name": "ILMA", "value": 1.5}]


async def test_many_cameras_are_read_from_the_whole_country_in_one_request(hass: HomeAssistant) -> None:
    client = FakeBulkClient()
    wanted = [str(number) for number in range(1, 27)]

    times = await fetch_picture_times(hass, client, wanted)

    assert client.calls == 1
    assert sorted(times, key=int) == wanted, "the camera not asked for is left out"
    assert times["26"] == {"P1": "2026-12-10T10:00:00Z"}


async def test_weather_station_features(hass: HomeAssistant) -> None:
    client = FakeRoadClient()
    stations = stations_in_area(fixture("weather_stations"), area())
    assert [station.id for station in stations] == ["3036", "5007"]

    details = DetailCache("weather station", client.weather_station)
    await details.ensure([station.id for station in stations])
    values = await fetch_sensor_values(hass, client, [station.id for station in stations])
    [feature] = build_weather_station_features(stations, details, values, TEXTS)
    [road] = build_weather_station_features(stations, details, values, TEXTS, "road_temperature")
    assert road["properties"]["badge"] == "23°"

    props = feature["properties"]
    assert feature["id"] == "weather_station:3036"
    assert props["name"] == "Road 6 Lappeenranta, Kärki"
    assert props["kind"] == "road.weather_station"
    assert props["badge"] == "15°", "air temperature by default"
    assert "color" not in props
    details_by_label = {item["label"]: item for item in props["details"]}
    assert details_by_label["Road temperature"] == {"label": "Road temperature", "value": "22.9", "unit": "°C"}
    assert details_by_label["Road surface"]["value"] == "Dry"


def test_station_colour_warns_about_ice_and_uses_the_second_sensor_on_a_fault() -> None:
    def values(**sensors: float) -> dict[str, dict[str, float]]:
        return {name: {"value": value} for name, value in sensors.items()}

    assert station_color(values(KELI_1=1, VAROITUS_1=0)) is None
    assert station_color(values(KELI_1=7)) == "#c62828"
    assert station_color(values(KELI_1=0, KELI_2=6)) == "#f9a825"
    assert station_color(values(KELI_1=1, VAROITUS_1=2)) == "#c62828"


async def test_weather_camera_features(hass: HomeAssistant) -> None:
    client = FakeRoadClient()
    cameras = cameras_in_area(fixture("weathercam_stations"), area())
    assert [camera.id for camera in cameras] == ["C03558"]

    details = DetailCache("weather camera", client.weathercam_station)
    await details.ensure(["C03558"])
    times = await fetch_picture_times(hass, client, ["C03558"])
    [feature] = build_weather_camera_features(cameras, details, times, "en")

    props = feature["properties"]
    assert props["name"] == "Road 6 Lappeenranta, Saimaa channel"
    assert props["kind"] == "road.camera"
    first = props["images"][0]
    assert first["url"].startswith("https://weathercam.digitraffic.fi/C0355801.jpg?t=")
    assert first["caption"] == "Imatralle"
    assert len(props["images"]) == 3


def test_station_readings() -> None:
    values = {value["name"]: value for value in fixture("weather_station_3036_data")["sensorValues"]}
    assert station_readings(values) == {
        "road_temperature": 22.9,
        "air_temperature": 14.6,
        "road_surface": "dry",
        "grip": 0.82,
        "grip_condition": "good",
        "road_warning": "ok",
        "wind_speed": 1.5,
        "wind_gusts": 3.2,
        "precipitation": "none",
        "precipitation_type": "none",
        "rain_intensity": 0.0,
        "visibility": 20.0,
    }


STATION_KEYS = {
    "road_temperature",
    "air_temperature",
    "road_surface",
    "grip",
    "grip_condition",
    "road_warning",
    "wind_speed",
    "wind_gusts",
    "precipitation",
    "precipitation_type",
    "rain_intensity",
    "visibility",
}


@pytest.mark.parametrize(
    ("sensors", "expected"),
    [
        ({}, set()),
        # A station with no friction, surface or warning sensor, only a DST road temperature and visibility in both units.
        (
            ["ILMA", "TIEN_LÄMPÖTILA_DST-ANT", "KESKITUULI", "MAKSIMITUULI", "SADE", "SADE_INTENSITEETTI"]
            + ["SATEEN_OLOMUOTO_PWDXX", "NÄKYVYYS_KM", "NÄKYVYYS_M"],
            STATION_KEYS - {"road_surface", "grip", "grip_condition", "road_warning"},
        ),
        # Each sensor on its own, so no two values' sources can be swapped unnoticed.
        (["TIE_1"], {"road_temperature"}),
        (["TIE_2"], {"road_temperature"}),
        (["TIE_3"], {"road_temperature"}),
        (["TIE_4"], {"road_temperature"}),
        (["TIEN_LÄMPÖTILA_DST-ANT"], {"road_temperature"}),
        (["ILMA"], {"air_temperature"}),
        (["KELI_1"], {"road_surface"}),
        (["KELI_2"], {"road_surface"}),
        (["KELI_3"], {"road_surface"}),
        (["KELI_4"], {"road_surface"}),
        (["OPTISEN_ANTURIN_KELI1"], {"road_surface"}),
        (["OPTISEN_ANTURIN_KELI2"], {"road_surface"}),
        (["VAROITUS_1"], {"road_warning"}),
        (["VAROITUS_2"], {"road_warning"}),
        (["VAROITUS_3"], {"road_warning"}),
        (["VAROITUS_4"], {"road_warning"}),
        (["OPTISEN_ANTURIN_VAROITUS1"], {"road_warning"}),
        (["OPTISEN_ANTURIN_VAROITUS2"], {"road_warning"}),
        (["KESKITUULI"], {"wind_speed"}),
        (["MAKSIMITUULI"], {"wind_gusts"}),
        (["SADE"], {"precipitation"}),
        (["SATEEN_OLOMUOTO_PWDXX"], {"precipitation_type"}),
        (["SADE_INTENSITEETTI"], {"rain_intensity"}),
        (["NÄKYVYYS_KM"], {"visibility"}),
        (["NÄKYVYYS_M"], {"visibility"}),
        (["KITKA1"], {"grip", "grip_condition"}),
        (["KITKA2"], {"grip", "grip_condition"}),
        # Sensors no value comes from.
        (["TUULENSUUNTA", "ILMAN_KOSTEUS", "LUMEN_MÄÄRÄ1"], set()),
    ],
)
def test_a_station_has_the_values_whose_sensors_it_reports(sensors: list[str], expected: set[str]) -> None:
    assert station_values({name: {"name": name, "value": 1.0} for name in sensors}) == expected


def test_a_sensor_that_reports_a_fault_still_counts() -> None:
    # Surface code 0 is the sensor's fault: the station measures the surface, just not right now.
    assert station_values({"KELI_1": {"name": "KELI_1", "value": 0}}) == {"road_surface"}


def test_every_value_has_its_sensors() -> None:
    values = {value["name"]: value for value in fixture("weather_station_3036_data")["sensorValues"]}
    assert set(station_readings(values)) == STATION_KEYS
    assert station_values(values) == STATION_KEYS


def values(**sensors: float) -> dict[str, dict[str, float]]:
    return {name.replace("DST_ANT", "DST-ANT"): {"value": value} for name, value in sensors.items()}


def test_each_value_comes_from_the_first_sensor_that_has_one() -> None:
    # Many stations lack sensor 1 and have only sensor 2, or only optical sensors.
    lane_two = station_readings(values(TIE_2=-0.6, KELI_1=0, KELI_2=7, VAROITUS_2=2, KITKA2=0.31))
    assert lane_two == {
        "road_temperature": -0.6,
        "air_temperature": None,
        "road_surface": "ice",
        "grip": 0.31,
        "grip_condition": "fair",
        "road_warning": "alarm",
        "wind_speed": None,
        "wind_gusts": None,
        "precipitation": None,
        "precipitation_type": None,
        "rain_intensity": None,
        "visibility": None,
    }
    optical = station_readings(values(TIEN_LÄMPÖTILA_DST_ANT=-1.4, ILMA=2.0, OPTISEN_ANTURIN_KELI1=5, OPTISEN_ANTURIN_VAROITUS1=3))
    assert optical["road_temperature"] == -1.4
    assert optical["road_surface"] == "frost"
    assert optical["road_warning"] == "frost"
    assert optical["grip"] is None
    assert optical["grip_condition"] is None
    assert station_readings(values(NÄKYVYYS_KM=12.0, NÄKYVYYS_M=850))["visibility"] == 12.0


def test_precipitation_codes_and_visibility_in_metres_are_read() -> None:
    assert station_readings(values(SADE=5))["precipitation"] == "moderate_snow"
    assert station_readings(values(SATEEN_OLOMUOTO_PWDXX=19))["precipitation_type"] == "freezing_rain"
    assert station_readings(values(NÄKYVYYS_M=850))["visibility"] == 0.85


def test_a_station_on_the_map_is_coloured_by_its_road_and_badged_with_its_value() -> None:
    assert station_color(values(TIE_2=-0.6, KELI_2=7)) == "#c62828"

    [feature] = build_weather_station_features(
        stations_in_area(fixture("weather_stations"), area())[:1],
        DetailCache("weather station", FakeRoadClient().weather_station),
        {"3036": [{"name": "TIEN_LÄMPÖTILA_DST-ANT", "value": -1.4}]},
        TEXTS,
        "road_temperature",
    )
    assert feature["properties"]["badge"] == "-1°"
    assert feature["properties"]["details"][0]["value"] == "-1.4"


def test_grip_condition_limits() -> None:
    # Each limit belongs to the class above it.
    expected = {
        0.82: "good",
        0.45: "good",
        0.44: "fair",
        0.30: "fair",
        0.29: "good_winter",
        0.25: "good_winter",
        0.24: "fair_winter",
        0.20: "fair_winter",
        0.19: "slippery",
        0.15: "slippery",
        0.14: "very_slippery",
        0.0: "very_slippery",
    }
    assert {grip: grip_condition(grip) for grip in expected} == expected
    assert grip_condition(None) is None


def test_grip_colours_the_station_and_shows_in_the_popup() -> None:
    def values(**sensors: float) -> dict[str, dict[str, float]]:
        return {name: {"value": value} for name, value in sensors.items()}

    assert station_color(values(KELI_1=1, KITKA1=0.82)) is None
    assert station_color(values(KELI_1=3, KITKA1=0.35)) is None
    assert station_color(values(KELI_1=1, KITKA1=0.27)) == "#f9a825"
    assert station_color(values(KELI_1=1, KITKA1=0.12)) == "#c62828"

    rows = station_details(values(KITKA1=0.22), TEXTS)
    assert rows[0] == {"label": "Grip condition", "value": "Fair winter conditions"}
    assert rows[1] == {"label": "Grip", "value": "0.22", "unit": "µ"}


def test_precipitation_type_shows_in_the_popup_unless_it_is_dry() -> None:
    def values(**sensors: float) -> dict[str, dict[str, float]]:
        return {name: {"value": value} for name, value in sensors.items()}

    assert station_details(values(SATEEN_OLOMUOTO_PWDXX=18), TEXTS) == [{"label": "Precipitation type", "value": "Freezing drizzle"}]
    assert station_details(values(SATEEN_OLOMUOTO_PWDXX=7), TEXTS) == []


def test_station_and_camera_choices() -> None:
    assert station_options(fixture("weather_stations")) == [
        ("3036", "vt6 Lappeenranta Kärki (3036)"),
        ("5007", "vt6 Luumäki kko (5007)"),
        ("2002", "vt8 Pyhäranta Ihode (2002)"),
    ]
    assert camera_options(fixture("weathercam_stations")) == [("C03558", "vt6 Lappeenranta Saimaan kanava (C03558)")]


def test_camera_views_and_picture_times() -> None:
    assert views_in_collection(fixture("weathercam_C03558")) == ("C0355801", "C0355802", "C0355809")
    times = picture_times(fixture("weathercam_C03558_data"))
    assert times["C0355801"] == "2026-09-15T11:47:33Z"
    assert len(times) == 3
