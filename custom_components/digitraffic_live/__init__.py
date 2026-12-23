"""Digitraffic Live: live ships, trains and road traffic data from Fintraffic's Digitraffic, as map feeds, the next
departures from railway stations, and ports' winter navigation restrictions and ships.

Each feed is a config subentry with its own coordinator and sensor. The sensor
writes the Map Feed format, which map-feed-card draws.
Road weather stations and weather cameras are subentries too, each a device
with its own sensors or image entities.
"""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
from typing import Any

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import DigitrafficClient, DigitrafficError
from .cache import DetailCache
from .card import async_add_card_resources, async_remove_card_resources, async_serve_cards
from .const import CONF_LANGUAGE, DOMAIN, LANGUAGES
from .coordinator import COORDINATORS, DigitrafficConfigEntry, DigitrafficRuntimeData, PeriodicValue, ShipFeedCoordinator
from .ports import PortIndex, WinterLocation, port_index, winter_locations
from .road_conditions import section_index
from .services import async_setup_services
from .ship_trails import ShipTrailStore
from .ships import VesselRegister, icebreaker_mmsis
from .station_departures import station_name_index
from .texts import async_load_texts
from .trains import PassengerNotices, passenger_notices
from .websocket import async_register_commands

PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR, Platform.IMAGE]

# Icebreaker assignments, winter navigation's restrictions and passenger notices change slowly, and every feed shares them.
ICEBREAKER_REFRESH_SECONDS = 600
WINTER_LOCATION_REFRESH_SECONDS = 600
PASSENGER_NOTICES_REFRESH_SECONDS = 300
# Road station lists and road sections change rarely. They're fetched only when a feed needs them.
STATION_LIST_REFRESH_SECONDS = 3600
DAILY_REFRESH_SECONDS = 24 * 3600

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    async_setup_services(hass)
    async_register_commands(hass)
    await async_serve_cards(hass)
    return True


async def async_migrate_entry(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> bool:
    if entry.version > 1:
        return False
    if entry.minor_version < 2:
        # Swedish was dropped in 1.1. An entry still set to it is switched to English, which it already wrote mostly.
        data = dict(entry.data)
        if data.get(CONF_LANGUAGE) not in LANGUAGES:
            data[CONF_LANGUAGE] = "en"
        hass.config_entries.async_update_entry(entry, data=data, minor_version=2)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> bool:
    # A change saved before the update listener is added below has nothing to reload the entry, so it is looked for then.
    modified = entry.modified_at
    integration = await async_get_integration(hass, DOMAIN)
    # Identifies the integration to Digitraffic, as its terms ask. Contains no personal information.
    client = DigitrafficClient(async_get_clientsession(hass), f"{DOMAIN}/{integration.version}")
    language = entry.data[CONF_LANGUAGE]
    await async_add_card_resources(hass)

    async def fetch_icebreakers() -> set[int]:
        return icebreaker_mmsis(await client.winter_navigation_vessels())

    async def fetch_notices() -> PassengerNotices:
        return passenger_notices(await client.passenger_information(), language)

    async def fetch_station_names() -> dict[str, str]:
        return station_name_index(await client.stations())

    async def fetch_winter_locations() -> dict[str, WinterLocation]:
        return winter_locations(await client.winter_navigation_locations())

    async def fetch_forecast_sections() -> dict[str, Mapping[str, Any]]:
        raw = await client.forecast_sections()
        try:
            return await hass.async_add_executor_job(section_index, raw)
        except ValueError as err:
            raise DigitrafficError(f"The forecast sections couldn't be read: {err}") from err

    async def fetch_port_index() -> PortIndex:
        raw = await client.ports()
        try:
            return await hass.async_add_executor_job(port_index, raw)
        except ValueError as err:
            raise DigitrafficError(f"The port list couldn't be read: {err}") from err

    entry.runtime_data = DigitrafficRuntimeData(
        client=client,
        texts=await async_load_texts(hass, language),
        vessel_register=VesselRegister(),
        icebreakers=PeriodicValue("icebreakers", ICEBREAKER_REFRESH_SECONDS, fetch_icebreakers, set()),
        notices=PeriodicValue("passenger notices", PASSENGER_NOTICES_REFRESH_SECONDS, fetch_notices, PassengerNotices({}, [])),
        maintenance_tasks=PeriodicValue("maintenance tasks", DAILY_REFRESH_SECONDS, client.maintenance_tasks, []),
        forecast_sections=PeriodicValue("forecast sections", DAILY_REFRESH_SECONDS, fetch_forecast_sections, {}),
        weather_station_list=PeriodicValue("weather stations", STATION_LIST_REFRESH_SECONDS, client.weather_stations, {}),
        weather_station_details=DetailCache("weather station", client.weather_station),
        camera_list=PeriodicValue("weather cameras", STATION_LIST_REFRESH_SECONDS, client.weathercam_stations, {}),
        camera_details=DetailCache("weather camera", client.weathercam_station),
        station_names=PeriodicValue("railway stations", DAILY_REFRESH_SECONDS, fetch_station_names, {}),
        winter_locations=PeriodicValue("winter navigation", WINTER_LOCATION_REFRESH_SECONDS, fetch_winter_locations, {}),
        port_index=PeriodicValue("ports", DAILY_REFRESH_SECONDS, fetch_port_index, PortIndex({}, {})),
    )

    remove_stale_devices(hass, entry)
    for subentry in entry.subentries.values():
        if coordinator_class := COORDINATORS.get(subentry.subentry_type):
            entry.runtime_data.coordinators[subentry.subentry_id] = coordinator_class(hass, entry, subentry)

    ship_trails = {
        subentry_id: coordinator.trails
        for subentry_id, coordinator in entry.runtime_data.coordinators.items()
        if isinstance(coordinator, ShipFeedCoordinator) and coordinator.trails is not None
    }
    entry.runtime_data.ship_trails = ShipTrailStore(hass, ship_trails)
    await entry.runtime_data.ship_trails.async_load()

    # A feed that fails becomes unavailable and keeps retrying; it doesn't stop the others from loading.
    await asyncio.gather(*(coordinator.async_refresh() for coordinator in entry.runtime_data.coordinators.values()))

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    # Adding, changing or removing a feed (subentry), or changing the language, reloads everything.
    entry.async_on_unload(entry.add_update_listener(async_reload_entry))
    if entry.modified_at != modified:
        hass.config_entries.async_schedule_reload(entry.entry_id)
    return True


def remove_stale_devices(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> None:
    """Removes devices that belong to no subentry, such as those an earlier version created, with their entities."""
    device_registry = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(device_registry, entry.entry_id):
        if not any(domain == DOMAIN and identifier in entry.subentries for domain, identifier in device.identifiers):
            device_registry.async_update_device(device.id, remove_config_entry_id=entry.entry_id)


async def async_reload_entry(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> bool:
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded and entry.runtime_data.ship_trails:
        # Setting the entry up again, as after any change to a feed, reads them back.
        await entry.runtime_data.ship_trails.async_save()
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: DigitrafficConfigEntry) -> None:
    await async_remove_card_resources(hass)
    await ShipTrailStore(hass, {}).async_remove()
