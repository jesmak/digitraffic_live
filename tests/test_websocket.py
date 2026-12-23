"""The command the road cameras card asks a camera's earlier pictures with."""

from dataclasses import replace
from typing import Any

import pytest
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.test_util.aiohttp import AiohttpClientMocker

from custom_components.digitraffic_live.api import ROAD_API
from custom_components.digitraffic_live.const import CONF_LANGUAGE, DOMAIN
from custom_components.digitraffic_live.coordinator import WeatherCameraCoordinator
from custom_components.digitraffic_live.weather_cameras import picture_history

HISTORY = f"{ROAD_API}/weathercam/v1/stations/C03558/history"
VIEW = "image.road_6_lappeenranta_saimaa_channel_imatralle"


@pytest.fixture
async def camera(hass: HomeAssistant, road_api) -> WeatherCameraCoordinator:
    """The integration set up with one weather camera and one road weather station."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        minor_version=2,
        data={CONF_LANGUAGE: "en"},
        subentries_data=[
            ConfigSubentryData(
                subentry_type="weather_camera",
                title="Road 6 Lappeenranta, Saimaa channel",
                unique_id="C03558",
                data={"camera": "C03558", "refresh_seconds": 600},
            ),
            ConfigSubentryData(
                subentry_type="road_weather_station",
                title="Road 6 Lappeenranta, Kärki",
                unique_id="3036",
                data={"station": "3036", "refresh_seconds": 300},
            ),
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return next(item for item in entry.runtime_data.coordinators.values() if isinstance(item, WeatherCameraCoordinator))


async def _ask(client, entity_id: str) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "digitraffic_live/camera_history", "entity_id": entity_id})
    return await client.receive_json()


def _fetches(aioclient_mock: AiohttpClientMocker) -> int:
    return sum(str(call[1]) == HISTORY for call in aioclient_mock.mock_calls)


async def test_the_history_has_every_view_of_the_camera(hass: HomeAssistant, camera, hass_ws_client):
    answer = await _ask(await hass_ws_client(hass), VIEW)
    assert answer["success"]
    pictures = answer["result"]["pictures"]
    assert {entity_id: len(taken) for entity_id, taken in pictures.items()} == {
        VIEW: 3,
        "image.road_6_lappeenranta_saimaa_channel_lappeenrantaan": 2,
        # A view the history doesn't have.
        "image.road_6_lappeenranta_saimaa_channel_tienpinta": 0,
    }
    assert pictures[VIEW][0] == [1789471653, "https://weathercam.digitraffic.fi/C0355801.jpg?versionId=C0355801-0"]


async def test_a_view_removed_from_the_registry_is_left_out(hass: HomeAssistant, camera, hass_ws_client):
    er.async_get(hass).async_remove("image.road_6_lappeenranta_saimaa_channel_tienpinta")
    answer = await _ask(await hass_ws_client(hass), VIEW)
    assert list(answer["result"]["pictures"]) == [VIEW, "image.road_6_lappeenranta_saimaa_channel_lappeenrantaan"]


async def test_the_history_is_fetched_again_only_once_there_is_a_newer_picture(
    hass: HomeAssistant, camera, hass_ws_client, aioclient_mock: AiohttpClientMocker
):
    assert _fetches(aioclient_mock) == 0, "nothing is fetched before the card asks"
    client = await hass_ws_client(hass)
    await _ask(client, VIEW)
    # Another view of the same camera is in the same answer.
    await _ask(client, "image.road_6_lappeenranta_saimaa_channel_lappeenrantaan")
    assert _fetches(aioclient_mock) == 1
    camera.async_set_updated_data(replace(camera.data, picture_times={"C0355801": "2026-09-15T11:57:33Z"}))
    await _ask(client, VIEW)
    assert _fetches(aioclient_mock) == 2


async def test_a_failed_fetch_is_an_error_and_tried_again(
    hass: HomeAssistant, camera, hass_ws_client, aioclient_mock: AiohttpClientMocker, road_api
):
    client = await hass_ws_client(hass)
    aioclient_mock.clear_requests()
    aioclient_mock.get(HISTORY, status=503)
    answer = await _ask(client, VIEW)
    assert not answer["success"]
    assert answer["error"]["code"] == "home_assistant_error"
    aioclient_mock.clear_requests()
    aioclient_mock.get(HISTORY, json={"presets": []})
    assert (await _ask(client, VIEW))["success"]


async def test_only_a_cameras_view_has_a_history(hass: HomeAssistant, camera, hass_ws_client):
    client = await hass_ws_client(hass)
    for entity_id in ("image.not_there", "sensor.road_6_lappeenranta_karki_road_temperature"):
        answer = await _ask(client, entity_id)
        assert answer["error"]["code"] == "not_found"
    entry_id = er.async_get(hass).async_get(VIEW).config_entry_id
    assert await hass.config_entries.async_unload(entry_id)
    assert (await _ask(client, VIEW))["error"]["code"] == "not_found"


def test_the_pictures_are_in_order_and_those_without_a_time_or_an_address_are_left_out():
    pictures = [
        {"lastModified": "2026-09-15T11:47:33Z", "imageUrl": "second"},
        {"lastModified": "2026-09-15T11:37:33Z", "imageUrl": "first"},
        {"lastModified": None, "imageUrl": "no time"},
        {"lastModified": "2026-09-15T11:57:33Z"},
    ]
    assert picture_history({"presets": [{"id": "C1", "history": pictures}, {"id": "C2"}]}) == {
        "C1": [(1789472253, "first"), (1789472853, "second")],
        "C2": [],
    }
    assert picture_history({}) == {}
