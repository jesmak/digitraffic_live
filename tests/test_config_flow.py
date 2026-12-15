"""The config flow and the feed subentry flows."""

from __future__ import annotations

import pytest
from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import SOURCE_RECONFIGURE, SOURCE_USER, ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.test_util.aiohttp import AiohttpClientMocker

from custom_components.digitraffic_live.const import DOMAIN

from .conftest import HAMINA_AREA, ROAD_AREA

SHIP_FEED = {
    "name": "Ships near the harbour",
    "area": HAMINA_AREA,
    "ship_types": [],
    "include_moored": True,
    "icebreakers": True,
    "max_age_minutes": 30,
    "trail_minutes": 60,
    "refresh_seconds": 60,
}

TRAIN_FEED = {
    "name": "Trains HKI–LR",
    "route": ["HKI", "LR"],
    "categories": [],
    "use_area": False,
    "area": HAMINA_AREA,
    "max_age_minutes": 15,
    "trail_minutes": 30,
    "show_route_ahead": True,
    "refresh_seconds": 60,
}


async def setup_entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, title="Digitraffic", data={"language": "en"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_user_flow_creates_the_entry(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM

    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"language": "fi"})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {"language": "fi"}


async def test_only_one_entry_is_allowed(hass: HomeAssistant) -> None:
    await setup_entry(hass)
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "single_instance_allowed"


async def test_adding_a_ship_feed_creates_its_sensor(hass: HomeAssistant, digitraffic_api: AiohttpClientMocker) -> None:
    entry = await setup_entry(hass)

    result = await hass.config_entries.subentries.async_init((entry.entry_id, "ships"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], SHIP_FEED)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    subentry = next(iter(entry.subentries.values()))
    assert subentry.title == "Ships near the harbour"
    assert subentry.data["area"] == HAMINA_AREA
    assert "name" not in subentry.data

    state = hass.states.get("sensor.ships_near_the_harbour")
    assert state is not None
    assert state.state == "2"


async def test_a_feed_needs_a_name(hass: HomeAssistant) -> None:
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "ships"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {**SHIP_FEED, "name": "   "})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"name": "name_required"}


async def test_ship_feed_needs_a_radius(hass: HomeAssistant) -> None:
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "ships"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], SHIP_FEED | {"area": {"latitude": 60.4, "longitude": 27.3}}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"area": "area_radius"}


async def test_train_feed_validation_and_creation(hass: HomeAssistant, digitraffic_api: AiohttpClientMocker) -> None:
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "trains"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    route_options = result["data_schema"].schema["route"].config["options"]
    assert [option["value"] for option in route_options] == ["HKI", "LR"]

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], TRAIN_FEED | {"route": []})
    assert result["errors"] == {"base": "route_or_area"}

    # One station is a route too: the trains that stop there.
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], TRAIN_FEED | {"route": ["LR"]})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    subentry = next(iter(entry.subentries.values()))
    assert subentry.data["route"] == ["LR"]
    assert (subentry.data["trail_minutes"], subentry.data["show_route_ahead"]) == (30, True)
    assert "area" not in subentry.data, "the area is dropped when it's not in use"
    assert hass.states.get("sensor.trains_hki_lr").state == "1"


async def test_adding_station_departures(hass: HomeAssistant, digitraffic_api: AiohttpClientMocker, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to("2026-10-04T14:00:00+00:00")
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "station_departures"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    departures = {"name": "Lappeenranta → Helsinki", "station": "LR", "departures": 5, "refresh_seconds": 60}

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], departures | {"stops_at": "LR"})
    assert result["errors"] == {"stops_at": "stops_at_same_station"}

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], departures | {"stops_at": "HKI"})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    [query] = [
        url.query for _method, url, _data, _headers in digitraffic_api.mock_calls if url.path.endswith("/live-trains/station/LR/HKI")
    ]
    assert query["limit"] == "10", "twice the count, for the cargo and stale trains left out afterwards"
    state = hass.states.get("sensor.lappeenranta_helsinki")
    assert state.state == "2026-10-04T14:48:00+00:00", "the first train that isn't cancelled"
    assert state.attributes["departures_version"] == 1
    assert (state.attributes["stop_id"], state.attributes["stop_name"]) == ("LR", "Lappeenranta")
    assert state.attributes["notices"] == ["Track work: buses replace trains between Lappeenranta and Imatra."]
    assert [departure["line"] for departure in state.attributes["departures"]] == ["IC 101", "S 103", "IC 105"]
    assert state.attributes["device_class"] == "timestamp"


async def test_a_station_both_ways_has_two_sensors_and_keeps_its_direction(
    hass: HomeAssistant, digitraffic_api: AiohttpClientMocker, freezer: FrozenDateTimeFactory
) -> None:
    freezer.move_to("2026-10-04T14:00:00+00:00")
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "station_departures"), context={"source": SOURCE_USER})
    station = {"name": "Lappeenranta", "station": "LR", "direction": "both", "departures": 5, "refresh_seconds": 60}

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], station | {"stops_at": "HKI"})
    assert result["errors"] == {"stops_at": "stops_at_departures_only"}, "arrivals list every train"

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], station)
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    departures, arrivals = hass.states.get("sensor.lappeenranta"), hass.states.get("sensor.lappeenranta_arrivals")
    assert departures.attributes["direction"] == "departures", "next to its arrivals, the departures say so"
    assert departures.state == "2026-10-04T14:48:00+00:00"
    assert arrivals.attributes["direction"] == "arrivals"
    assert arrivals.state == "2026-10-04T18:20:00+00:00"
    assert [(arrival["line"], arrival["headsign"]) for arrival in arrivals.attributes["departures"]] == [("IC 7", "Helsinki")]

    subentry_id = next(iter(entry.subentries))
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "station_departures"), context={"source": SOURCE_RECONFIGURE, "subentry_id": subentry_id}
    )
    assert "direction" not in result["data_schema"].schema, "the direction is chosen only when adding"
    reconfigured = {key: value for key, value in station.items() if key != "direction"}
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], reconfigured | {"stops_at": "HKI"})
    assert result["errors"] == {"stops_at": "stops_at_departures_only"}, "the kept direction counts"
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], reconfigured | {"departures": 3})
    await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful"
    assert result.get("translation_domain") is None, "the integration's own text"
    assert entry.subentries[subentry_id].data["direction"] == "both"


async def test_a_station_from_before_arrivals_stays_departures(hass: HomeAssistant, digitraffic_api: AiohttpClientMocker) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Digitraffic",
        data={"language": "en"},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="station_departures",
                title="Lappeenranta",
                unique_id=None,
                data={"station": "LR", "departures": 5, "refresh_seconds": 60},
            )
        ],
    )
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    subentry_id = next(iter(entry.subentries))
    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "station_departures"), context={"source": SOURCE_RECONFIGURE, "subentry_id": subentry_id}
    )
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "Lappeenranta", "station": "LR", "stops_at": "HKI", "departures": 5, "refresh_seconds": 60}
    )
    await hass.async_block_till_done()
    assert result["reason"] == "reconfigure_successful", "stops at is fine for departures"
    assert result.get("translation_domain") is None, "the integration's own text"
    assert entry.subentries[subentry_id].data == {"station": "LR", "stops_at": "HKI", "departures": 5, "refresh_seconds": 60}


# What each direction asks Digitraffic for, twice the count for the trains left out afterwards, and the sensors it
# makes: the departures keep the subentry's own unique id and name, as before arrivals, and the arrivals have theirs.
@pytest.mark.parametrize(
    ("direction", "counts", "sensors"),
    [
        (None, ("10", "0", "0"), {"sensor.lappeenranta": ("{id}", "Lappeenranta", None, "mdi:train-variant")}),
        ("departures", ("10", "0", "0"), {"sensor.lappeenranta": ("{id}", "Lappeenranta", None, "mdi:train-variant")}),
        (
            "arrivals",
            ("0", "10", "4"),
            {"sensor.lappeenranta_arrivals": ("{id}_arrivals", "Lappeenranta Arrivals", "arrivals", "mdi:train")},
        ),
        (
            "both",
            ("10", "10", "4"),
            {
                "sensor.lappeenranta": ("{id}", "Lappeenranta", "departures", "mdi:train-variant"),
                "sensor.lappeenranta_arrivals": ("{id}_arrivals", "Lappeenranta Arrivals", "arrivals", "mdi:train"),
            },
        ),
    ],
)
async def test_a_stations_direction_decides_its_request_and_sensors(
    hass: HomeAssistant, digitraffic_api: AiohttpClientMocker, direction: str | None, counts: tuple, sensors: dict
) -> None:
    data = {"station": "LR", "departures": 5, "refresh_seconds": 60} | ({"direction": direction} if direction else {})
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Digitraffic",
        data={"language": "en"},
        subentries_data=[ConfigSubentryData(subentry_type="station_departures", title="Lappeenranta", unique_id=None, data=data)],
    )
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()

    [query] = [url.query for _method, url, _data, _headers in digitraffic_api.mock_calls if url.path.endswith("/live-trains/station/LR")]
    assert (query["departing_trains"], query["arriving_trains"], query["arrived_trains"]) == counts
    subentry_id = next(iter(entry.subentries))
    registry = er.async_get(hass)
    found = {entity.entity_id for entity in er.async_entries_for_config_entry(registry, entry.entry_id) if entity.domain == "sensor"}
    assert found == set(sensors)
    for entity_id, (unique_id, name, stated, icon) in sensors.items():
        assert registry.async_get(entity_id).unique_id == unique_id.format(id=subentry_id)
        state = hass.states.get(entity_id)
        assert (state.attributes["friendly_name"], state.attributes.get("direction"), state.attributes["icon"]) == (name, stated, icon)


async def test_reconfiguring_a_feed(hass: HomeAssistant, digitraffic_api: AiohttpClientMocker) -> None:
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "ships"), context={"source": SOURCE_USER})
    await hass.config_entries.subentries.async_configure(result["flow_id"], SHIP_FEED)
    await hass.async_block_till_done()
    subentry_id = next(iter(entry.subentries))

    result = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "ships"), context={"source": SOURCE_RECONFIGURE, "subentry_id": subentry_id}
    )
    assert result["type"] is FlowResultType.FORM

    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], SHIP_FEED | {"name": "Harbour ships", "include_moored": False}
    )
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert result.get("translation_domain") is None, "the integration's own text"
    await hass.async_block_till_done()

    subentry = entry.subentries[subentry_id]
    assert subentry.title == "Harbour ships"
    assert subentry.data["include_moored"] is False
    assert hass.states.get("sensor.ships_near_the_harbour").state == "1", "the moored ship is left out after reload"


async def test_station_list_failure_aborts(hass: HomeAssistant, aioclient_mock: AiohttpClientMocker) -> None:
    entry = await setup_entry(hass)
    aioclient_mock.get("https://rata.digitraffic.fi/api/v1/metadata/stations", status=500)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "trains"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "cannot_connect"


@pytest.mark.usefixtures("road_api")
async def test_adding_a_traffic_message_feed(hass: HomeAssistant) -> None:
    entry = await setup_entry(hass)

    result = await hass.config_entries.subentries.async_init((entry.entry_id, "traffic_messages"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM

    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"],
        {
            "name": "Road works",
            "area": ROAD_AREA,
            "message_types": ["road_works"],
            "upcoming_days": 3.0,
            "refresh_seconds": 300.0,
        },
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    subentry = next(iter(entry.subentries.values()))
    assert subentry.data["upcoming_days"] == 3
    assert subentry.data["message_types"] == ["road_works"]
    assert hass.states.get("sensor.road_works").state == "2"


@pytest.mark.usefixtures("road_api")
async def test_adding_a_road_weather_station(hass: HomeAssistant) -> None:
    entry = await setup_entry(hass)

    result = await hass.config_entries.subentries.async_init((entry.entry_id, "road_weather_station"), context={"source": SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    options = result["data_schema"].schema["station"].config["options"]
    assert options[0] == {"value": "3036", "label": "vt6 Lappeenranta Kärki (3036)"}

    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"station": "3036", "refresh_seconds": 300.0})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Road 6 Lappeenranta, Kärki", "named after the station, in the integration's language"
    await hass.async_block_till_done()
    assert hass.states.get("sensor.road_6_lappeenranta_karki_road_temperature").state == "22.9"

    subentry = next(iter(entry.subentries.values()))
    assert subentry.unique_id == "3036"
    assert subentry.data == {"station": "3036", "refresh_seconds": 300}

    # The same station can't be added twice.
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "road_weather_station"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"station": "3036", "refresh_seconds": 300.0})
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "already_configured"

    # Changing a station changes only its update interval.
    result = await entry.start_subentry_reconfigure_flow(hass, subentry.subentry_id)
    assert [str(key) for key in result["data_schema"].schema] == ["refresh_seconds"]
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"refresh_seconds": 120.0})
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert result.get("translation_domain") is None, "the integration's own text"
    await hass.async_block_till_done()
    assert entry.subentries[subentry.subentry_id].data == {"station": "3036", "refresh_seconds": 120}


@pytest.mark.usefixtures("road_api")
async def test_adding_a_weather_camera(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to("2026-09-15T12:00:00+00:00")
    entry = await setup_entry(hass)

    result = await hass.config_entries.subentries.async_init((entry.entry_id, "weather_camera"), context={"source": SOURCE_USER})
    assert result["data_schema"].schema["camera"].config["options"] == [
        {"value": "C03558", "label": "vt6 Lappeenranta Saimaan kanava (C03558)"}
    ]
    result = await hass.config_entries.subentries.async_configure(result["flow_id"], {"camera": "C03558", "refresh_seconds": 600.0})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Road 6 Lappeenranta, Saimaa channel"
    await hass.async_block_till_done()
    assert hass.states.get("image.road_6_lappeenranta_saimaa_channel_imatralle").state == "2026-09-15T11:47:33+00:00"


@pytest.mark.usefixtures("road_api")
async def test_reconfiguring_a_feed_created_before_a_setting_existed(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Digitraffic",
        data={"language": "en"},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="weather_stations",
                title="Road weather",
                unique_id=None,
                data={"area": ROAD_AREA, "refresh_seconds": 300},
            )
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    subentry = next(iter(entry.subentries.values()))

    result = await entry.start_subentry_reconfigure_flow(hass, subentry.subentry_id)
    schema = result["data_schema"].schema
    marker = next(key for key in schema if key == "marker_value")
    assert marker.description == {"suggested_value": "air_temperature"}


@pytest.mark.usefixtures("road_api")
async def test_road_feeds_need_a_radius(hass: HomeAssistant) -> None:
    entry = await setup_entry(hass)
    result = await hass.config_entries.subentries.async_init((entry.entry_id, "weather_cameras"), context={"source": SOURCE_USER})
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "Cameras", "area": {**ROAD_AREA, "radius": 0}, "refresh_seconds": 600}
    )
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"area": "area_radius"}
