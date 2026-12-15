"""Ship trails kept over a restart, as Digitraffic has only each ship's latest position."""

from __future__ import annotations

import time
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .trails import TrailPoint, Trails

SAVE_SECONDS = 300


class ShipTrailStore:
    """Saves every ship feed's trails in one file, every few minutes and when Home Assistant stops."""

    def __init__(self, hass: HomeAssistant, trails: dict[str, Trails]) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.ship_trails")
        # By config subentry id.
        self._trails = trails
        self._saved = time.monotonic()

    async def async_load(self) -> None:
        if not self._trails:
            await self._store.async_remove()
            return
        saved = await self._store.async_load() or {}
        for subentry_id, trails in self._trails.items():
            trails.points = {key: [TrailPoint(*point) for point in trail] for key, trail in saved.get(subentry_id, {}).items()}

    @callback
    def async_updated(self) -> None:
        """Saves the trails when the last save is old enough. Until then, only a stopping Home Assistant does."""
        due = time.monotonic() - self._saved >= SAVE_SECONDS
        if due:
            self._saved = time.monotonic()
        # A delay longer than the time between two saves, as the next save replaces it.
        self._store.async_delay_save(self._data, 0 if due else 2 * SAVE_SECONDS)

    async def async_save(self) -> None:
        if self._trails:
            await self._store.async_save(self._data())

    async def async_remove(self) -> None:
        await self._store.async_remove()

    def _data(self) -> dict[str, Any]:
        # Copies, as a feed can be adding to its trails in an executor meanwhile.
        return {
            subentry_id: {
                key: [(round(point.time), point.longitude, point.latitude) for point in list(trail)]
                for key, trail in list(trails.points.items())
            }
            for subentry_id, trails in self._trails.items()
        }
