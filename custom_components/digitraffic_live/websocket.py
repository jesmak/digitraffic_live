"""The websocket command the road cameras card asks a camera's earlier pictures with."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from .api import DigitrafficError
from .const import DOMAIN
from .coordinator import DigitrafficConfigEntry, WeatherCameraCoordinator
from .image import view_unique_id


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, websocket_camera_history)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/camera_history", vol.Required("entity_id"): str})
@websocket_api.async_response
async def websocket_camera_history(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The last 24 hours' pictures of every view of the camera the image entity belongs to, by the views' entities."""
    coordinator = camera_coordinator(hass, msg["entity_id"])
    if coordinator is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, f"{msg['entity_id']} is not a weather camera's view")
        return
    if coordinator.data is None:
        connection.send_error(msg["id"], websocket_api.ERR_HOME_ASSISTANT_ERROR, "The camera has not been fetched yet")
        return
    try:
        history = await coordinator.async_history()
    except DigitrafficError as err:
        connection.send_error(msg["id"], websocket_api.ERR_HOME_ASSISTANT_ERROR, str(err))
        return
    registry = er.async_get(hass)
    pictures = {}
    for view in coordinator.data.views:
        entity_id = registry.async_get_entity_id(Platform.IMAGE, DOMAIN, view_unique_id(coordinator.subentry.subentry_id, view))
        if entity_id is not None:
            pictures[entity_id] = history.get(view, [])
    connection.send_result(msg["id"], {"pictures": pictures})


def camera_coordinator(hass: HomeAssistant, entity_id: str) -> WeatherCameraCoordinator | None:
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None or entry.platform != DOMAIN or entry.config_entry_id is None or entry.config_subentry_id is None:
        return None
    config_entry: DigitrafficConfigEntry | None = hass.config_entries.async_get_entry(entry.config_entry_id)
    if config_entry is None or config_entry.state is not ConfigEntryState.LOADED:
        return None
    coordinator = config_entry.runtime_data.coordinators.get(entry.config_subentry_id)
    return coordinator if isinstance(coordinator, WeatherCameraCoordinator) else None
