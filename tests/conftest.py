"""Shared fixtures: sample Digitraffic responses and a mocked API."""

from __future__ import annotations

import json
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from homeassistant.util import dt as dt_util
from pytest_homeassistant.test_util.aiohttp import AiohttpClientMocker

from custom_components.digitraffic_live.api import MARINE_API, RAILWAY_API, ROAD_API, TRAFFIC_MESSAGE_PATHS

HAMINA_AREA = {"latitude": 60.569, "longitude": 27.198, "radius": 15000}
# Luumäki, between Lappeenranta and Hamina: the road fixtures are around it.
ROAD_AREA = {"latitude": 60.9, "longitude": 27.6, "radius": 60000}
FIXTURES = Path(__file__).parent / "fixtures"


def road_fixture(name: str) -> Any:
    """A trimmed real road API response from tests/fixtures."""
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def now_ms() -> int:
    return int(dt_util.utcnow().timestamp() * 1000)


def ais_locations() -> dict[str, Any]:
    """A pilot boat under way and a moored cargo ship near the harbour, and a ship far away."""
    received = now_ms()
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "geometry": {"type": "Point", "coordinates": [27.17, 60.53]},
                "properties": {
                    "mmsi": 111,
                    "sog": 11,
                    "cog": 90,
                    "heading": 88,
                    "navStat": 0,
                    "timestampExternal": received,
                },
            },
            {
                "geometry": {"type": "Point", "coordinates": [27.2, 60.52]},
                "properties": {
                    "mmsi": 222,
                    "sog": 0,
                    "cog": 0,
                    "heading": 511,
                    "navStat": 5,
                    "timestampExternal": received,
                },
            },
            {
                "geometry": {"type": "Point", "coordinates": [28.5, 61.5]},
                "properties": {
                    "mmsi": 333,
                    "sog": 5,
                    "cog": 10,
                    "heading": 10,
                    "navStat": 0,
                    "timestampExternal": received,
                },
            },
        ],
    }


VESSELS: dict[int, dict[str, Any]] = {
    111: {
        "mmsi": 111,
        "name": "PILOT L117",
        "shipType": 50,
        "draught": 22,
        "imo": 0,
        "callSign": "OJ1234",
        "referencePointA": 8,
        "referencePointB": 5,
        "referencePointC": 2,
        "referencePointD": 2,
    },
    222: {"mmsi": 222, "name": "KOTKA", "shipType": 70, "destination": "FIHMN"},
}


def running_trains() -> dict[str, Any]:
    now = dt_util.utcnow().isoformat()
    later = (dt_util.utcnow() + timedelta(minutes=20)).isoformat()
    return {
        "data": {
            "currentlyRunningTrains": [
                {
                    "trainNumber": 8,
                    "departureDate": "2026-09-14",
                    "cancelled": False,
                    "trainType": {"name": "IC", "trainCategory": {"name": "Long-distance"}},
                    "trainLocations": [{"speed": 113, "timestamp": now, "location": [27.3, 60.9]}],
                    "last": [
                        {
                            "station": {"name": "Kaitjärvi", "shortCode": "KTJ"},
                            "type": "DEPARTURE",
                            "scheduledTime": now,
                            "differenceInMinutes": 11,
                            "actualTime": now,
                        }
                    ],
                    "next": [
                        {
                            "station": {"name": "Kouvola asema", "shortCode": "KV", "location": [26.7, 60.87]},
                            "type": "ARRIVAL",
                            "scheduledTime": later,
                            "differenceInMinutes": 11,
                            "commercialTrack": "6",
                        }
                    ],
                    "first": [{"station": {"name": "Joensuu asema"}}],
                    "destination": [{"station": {"name": "Helsinki asema"}}],
                }
            ]
        }
    }


PASSENGER_INFORMATION = [
    {"trainNumber": 8, "trainDepartureDate": "2026-09-14", "video": {"text": {"en": "Delayed by track works."}}},
    {
        "stations": ["LR", "IMR"],
        "startValidity": "2026-01-01T00:00:00Z",
        "endValidity": "2099-01-01T00:00:00Z",
        "video": {"text": {"en": "Track work: buses replace trains between Lappeenranta and Imatra."}},
    },
]

COMPOSITION = {
    "journeySections": [
        {"maximumSpeed": 200, "wagons": [{"pet": True}, {"catering": True}, {}, {}, {}]},
    ]
}

STATIONS = [
    {"stationName": "Helsinki asema", "stationShortCode": "HKI", "passengerTraffic": True},
    {"stationName": "Lappeenranta", "stationShortCode": "LR", "passengerTraffic": True},
    {"stationName": "Ahonpää", "stationShortCode": "AHO", "passengerTraffic": False},
]


def timetable_row(station: str, kind: str, scheduled: str, **extra: Any) -> dict[str, Any]:
    return {
        "stationShortCode": station,
        "type": kind,
        "scheduledTime": scheduled,
        "commercialStop": True,
        "cancelled": False,
    } | extra


# Made-up trains leaving or reaching Lappeenranta, shaped like the railway API's live-trains/station answer.
STATION_TRAINS = [
    {
        "trainNumber": 101,
        "departureDate": "2026-10-04",
        "trainType": "IC",
        "trainCategory": "Long-distance",
        "commuterLineID": "",
        "cancelled": False,
        "timeTableRows": [
            timetable_row(
                "LR",
                "DEPARTURE",
                "2026-10-04T14:41:00.000Z",
                liveEstimateTime="2026-10-04T14:48:00.000Z",
                differenceInMinutes=7,
                commercialTrack="001",
                causes=[{"categoryCode": "K", "detailedCategoryCode": "K2"}],
            ),
            timetable_row("HKI", "ARRIVAL", "2026-10-04T16:45:00.000Z"),
        ],
    },
    {
        "trainNumber": 103,
        "departureDate": "2026-10-04",
        "trainType": "S",
        "trainCategory": "Long-distance",
        "cancelled": True,
        "timeTableRows": [
            timetable_row("LR", "DEPARTURE", "2026-10-04T15:43:00.000Z", commercialTrack="2", cancelled=True),
            timetable_row("HKI", "ARRIVAL", "2026-10-04T17:45:00.000Z", cancelled=True, causes=[{"categoryCode": "R"}]),
        ],
    },
    {
        "trainNumber": 9001,
        "departureDate": "2026-10-04",
        "trainType": "HL",
        "trainCategory": "Commuter",
        "commuterLineID": "R",
        "cancelled": False,
        "timeTableRows": [
            timetable_row("LR", "DEPARTURE", "2026-10-04T15:10:00.000Z", liveEstimateTime="2026-10-04T15:10:00.000Z"),
            timetable_row("KV", "ARRIVAL", "2026-10-04T16:00:00.000Z"),
        ],
    },
    {
        "trainNumber": 99,
        "departureDate": "2026-10-04",
        "trainType": "IC",
        "trainCategory": "Long-distance",
        "cancelled": False,
        "timeTableRows": [
            timetable_row("LR", "DEPARTURE", "2026-10-04T14:01:00.000Z", actualTime="2026-10-04T14:02:00.000Z"),
            timetable_row("HKI", "ARRIVAL", "2026-10-04T16:05:00.000Z"),
        ],
    },
    {
        "trainNumber": 105,
        "departureDate": "2026-10-04",
        "trainType": "IC",
        "trainCategory": "Long-distance",
        "cancelled": False,
        "timeTableRows": [
            timetable_row("LR", "DEPARTURE", "2026-10-04T17:41:00.000Z", commercialTrack="002"),
            timetable_row("HKI", "ARRIVAL", "2026-10-04T19:45:00.000Z"),
        ],
    },
    # Through the station, so it arrives as well as leaves.
    {
        "trainNumber": 7,
        "departureDate": "2026-10-04",
        "trainType": "IC",
        "trainCategory": "Long-distance",
        "cancelled": False,
        "timeTableRows": [
            timetable_row("HKI", "DEPARTURE", "2026-10-04T16:15:00.000Z"),
            timetable_row("LR", "ARRIVAL", "2026-10-04T18:20:00.000Z", commercialTrack="1"),
            timetable_row("LR", "DEPARTURE", "2026-10-04T18:23:00.000Z", commercialTrack="1"),
            timetable_row("JNS", "ARRIVAL", "2026-10-04T20:40:00.000Z"),
        ],
    },
]


@pytest.fixture
def digitraffic_api(aioclient_mock: AiohttpClientMocker) -> AiohttpClientMocker:
    """Every Digitraffic endpoint the integration uses, answering with the samples above."""
    aioclient_mock.get(f"{MARINE_API}/ais/v1/locations", json=ais_locations())
    for mmsi, vessel in VESSELS.items():
        aioclient_mock.get(f"{MARINE_API}/ais/v1/vessels/{mmsi}", json=vessel)
    aioclient_mock.get(f"{MARINE_API}/ais/v1/vessels/333", status=404)
    aioclient_mock.get(f"{MARINE_API}/winter-navigation/v2/vessels", json={"vessels": []})
    aioclient_mock.post(f"{RAILWAY_API}/v2/graphql/graphql", json=running_trains())
    aioclient_mock.get(f"{RAILWAY_API}/v1/passenger-information/active", json=PASSENGER_INFORMATION)
    aioclient_mock.get(f"{RAILWAY_API}/v1/compositions/2026-09-14/8", json=COMPOSITION)
    aioclient_mock.get(f"{RAILWAY_API}/v1/compositions/2026-09-14/9", status=404)
    aioclient_mock.get(f"{RAILWAY_API}/v1/metadata/stations", json=STATIONS)
    aioclient_mock.get(f"{RAILWAY_API}/v1/live-trains/station/LR/HKI", json=STATION_TRAINS)
    aioclient_mock.get(f"{RAILWAY_API}/v1/live-trains/station/LR", json=STATION_TRAINS)
    return aioclient_mock


@pytest.fixture
def road_api(aioclient_mock: AiohttpClientMocker) -> AiohttpClientMocker:
    """Every road API endpoint the integration uses, answering with the fixtures."""
    for message_type, path in TRAFFIC_MESSAGE_PATHS.items():
        aioclient_mock.get(f"{ROAD_API}/traffic-message/v2/{path}", json=road_fixture(message_type))
    aioclient_mock.get(f"{ROAD_API}/maintenance/v1/tracking/routes/latest", json=road_fixture("maintenance_latest"))
    aioclient_mock.get(f"{ROAD_API}/maintenance/v1/tracking/routes", json=road_fixture("maintenance_routes"))
    aioclient_mock.get(f"{ROAD_API}/maintenance/v1/tracking/tasks", json=road_fixture("maintenance_tasks"))
    aioclient_mock.get(f"{ROAD_API}/weather/v1/forecast-sections-simple/forecasts", json=road_fixture("forecasts"))
    aioclient_mock.get(f"{ROAD_API}/weather/v1/forecast-sections-simple", json=road_fixture("forecast_sections"))
    aioclient_mock.get(f"{ROAD_API}/weather/v1/stations/3036/data", json=road_fixture("weather_station_3036_data"))
    aioclient_mock.get(f"{ROAD_API}/weather/v1/stations/3036", json=road_fixture("weather_station_3036"))
    aioclient_mock.get(f"{ROAD_API}/weather/v1/stations/5007/data", status=404)
    aioclient_mock.get(f"{ROAD_API}/weather/v1/stations/5007", status=404)
    aioclient_mock.get(f"{ROAD_API}/weather/v1/stations", json=road_fixture("weather_stations"))
    aioclient_mock.get(f"{ROAD_API}/weathercam/v1/stations/C03558/data", json=road_fixture("weathercam_C03558_data"))
    aioclient_mock.get(f"{ROAD_API}/weathercam/v1/stations/C03558/history", json=road_fixture("weathercam_C03558_history"))
    aioclient_mock.get(f"{ROAD_API}/weathercam/v1/stations/C03558", json=road_fixture("weathercam_C03558"))
    aioclient_mock.get(f"{ROAD_API}/weathercam/v1/stations", json=road_fixture("weathercam_stations"))
    return aioclient_mock
