"""Config flow.

The config entry holds only the language. Each feed is a config subentry
(ships, trains, traffic messages, road maintenance, road conditions, weather
stations, weather cameras or nautical warnings), added and changed from the integration page, and so
is each railway station's departures and each port.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    SOURCE_RECONFIGURE,
    ConfigEntry,
    ConfigEntryState,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentry,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    LocationSelector,
    LocationSelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
)

from .api import DigitrafficError
from .cache import details_name
from .const import (
    CONF_AREA,
    CONF_CAMERA,
    CONF_CATEGORIES,
    CONF_DEPARTURES,
    CONF_DIRECTION,
    CONF_FORECAST,
    CONF_ICEBREAKERS,
    CONF_INCLUDE_MOORED,
    CONF_LANGUAGE,
    CONF_MARKER_VALUE,
    CONF_MAX_AGE_MINUTES,
    CONF_MESSAGE_TYPES,
    CONF_ONLY_POOR,
    CONF_PORT,
    CONF_PORT_CALLS,
    CONF_REFRESH_SECONDS,
    CONF_RESTRICTION_TYPES,
    CONF_ROUTE,
    CONF_ROUTE_HOURS,
    CONF_SHIP_TYPES,
    CONF_SHOW_ROUTE_AHEAD,
    CONF_SHOW_ROUTES,
    CONF_STATION,
    CONF_STOPS_AT,
    CONF_TASKS,
    CONF_TRAIL_MINUTES,
    CONF_UPCOMING_DAYS,
    CONF_USE_AREA,
    CONF_WINTER_LOCATION,
    DEFAULT_DEPARTURES,
    DEFAULT_MAINTENANCE_MAX_AGE_MINUTES,
    DEFAULT_NAUTICAL_WARNING_REFRESH_SECONDS,
    DEFAULT_REFRESH_SECONDS,
    DEFAULT_ROAD_CONDITION_REFRESH_SECONDS,
    DEFAULT_ROUTE_HOURS,
    DEFAULT_SHIP_MAX_AGE_MINUTES,
    DEFAULT_TRAFFIC_MESSAGE_REFRESH_SECONDS,
    DEFAULT_TRAIL_MINUTES,
    DEFAULT_TRAIN_MAX_AGE_MINUTES,
    DEFAULT_UPCOMING_DAYS,
    DEFAULT_WATER_RESTRICTION_REFRESH_SECONDS,
    DEFAULT_WEATHER_CAMERA_REFRESH_SECONDS,
    DEFAULT_WEATHER_STATION_REFRESH_SECONDS,
    DIRECTION_DEPARTURES,
    DIRECTIONS,
    DOMAIN,
    LANGUAGES,
    MAX_DEPARTURES,
    MAX_TRAIL_MINUTES,
    MIN_REFRESH_SECONDS,
    SUBENTRY_NAUTICAL_WARNINGS,
    SUBENTRY_PORT,
    SUBENTRY_ROAD_CONDITIONS,
    SUBENTRY_ROAD_MAINTENANCE,
    SUBENTRY_ROAD_WEATHER_STATION,
    SUBENTRY_SHIPS,
    SUBENTRY_STATION_DEPARTURES,
    SUBENTRY_TRAFFIC_MESSAGES,
    SUBENTRY_TRAINS,
    SUBENTRY_WATER_RESTRICTIONS,
    SUBENTRY_WEATHER_CAMERA,
    SUBENTRY_WEATHER_CAMERAS,
    SUBENTRY_WEATHER_STATIONS,
)
from .maintenance import MAINTENANCE_TASKS, MAX_ROUTE_HOURS
from .road_conditions import FORECAST_TIMES
from .ships import SHIP_TYPES
from .traffic_messages import MESSAGE_TYPES
from .trains import TRAIN_CATEGORIES, station_name
from .water_restrictions import RESTRICTION_TYPES
from .weather_cameras import camera_options
from .weather_stations import DEFAULT_MARKER_VALUE, MARKER_VALUES, station_options

DEFAULT_SHIP_RADIUS_M = 15_000
DEFAULT_TRAIN_RADIUS_M = 30_000
DEFAULT_ROAD_RADIUS_M = 30_000
DEFAULT_ROAD_CONDITION_RADIUS_M = 50_000
DEFAULT_NAUTICAL_WARNING_RADIUS_M = 50_000
DEFAULT_WATER_RESTRICTION_RADIUS_M = 30_000

MAX_AGE_SELECTOR = NumberSelector(NumberSelectorConfig(min=1, max=240, step=1, unit_of_measurement="min", mode=NumberSelectorMode.BOX))
TRAIL_SELECTOR = NumberSelector(
    NumberSelectorConfig(min=0, max=MAX_TRAIL_MINUTES, step=1, unit_of_measurement="min", mode=NumberSelectorMode.BOX)
)
REFRESH_SELECTOR = NumberSelector(
    NumberSelectorConfig(min=MIN_REFRESH_SECONDS, max=3600, step=1, unit_of_measurement="s", mode=NumberSelectorMode.BOX)
)


def language_schema(default: str) -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(CONF_LANGUAGE, default=default): SelectSelector(
                SelectSelectorConfig(options=LANGUAGES, translation_key=CONF_LANGUAGE, mode=SelectSelectorMode.DROPDOWN)
            )
        }
    )


class DigitrafficLiveConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1
    MINOR_VERSION = 2

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(title="Digitraffic", data=user_input)
        language = self.hass.config.language[:2]
        default = language if language in LANGUAGES else "en"
        return self.async_show_form(step_id="user", data_schema=language_schema(default))

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry = self._get_reconfigure_entry()
        if user_input is not None:
            # The update listener in __init__.py reloads the entry.
            self.hass.config_entries.async_update_entry(entry, data={**entry.data, **user_input})
            return self.async_abort(reason="reconfigure_successful")
        return self.async_show_form(step_id="reconfigure", data_schema=language_schema(entry.data[CONF_LANGUAGE]))

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        return {
            SUBENTRY_SHIPS: ShipFeedFlow,
            SUBENTRY_TRAINS: TrainFeedFlow,
            SUBENTRY_TRAFFIC_MESSAGES: TrafficMessageFeedFlow,
            SUBENTRY_ROAD_MAINTENANCE: RoadMaintenanceFeedFlow,
            SUBENTRY_ROAD_CONDITIONS: RoadConditionFeedFlow,
            SUBENTRY_WEATHER_STATIONS: WeatherStationFeedFlow,
            SUBENTRY_WEATHER_CAMERAS: WeatherCameraFeedFlow,
            SUBENTRY_NAUTICAL_WARNINGS: NauticalWarningFeedFlow,
            SUBENTRY_WATER_RESTRICTIONS: WaterRestrictionFeedFlow,
            SUBENTRY_STATION_DEPARTURES: StationDeparturesFlow,
            SUBENTRY_PORT: PortFlow,
            SUBENTRY_ROAD_WEATHER_STATION: RoadWeatherStationFlow,
            SUBENTRY_WEATHER_CAMERA: WeatherCameraFlow,
        }


class FeedFlow(ConfigSubentryFlow):
    """Adding (step "user") and changing (step "reconfigure") one feed with a single form."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self._async_step_feed("user", user_input, None)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        return await self._async_step_feed("reconfigure", user_input, self._get_reconfigure_subentry())

    async def _async_step_feed(self, step_id: str, user_input: dict[str, Any] | None, current: ConfigSubentry | None) -> SubentryFlowResult:
        schema = await self.async_schema()
        if isinstance(schema, dict):  # an abort result
            return schema

        errors: dict[str, str] = {}
        if user_input is not None:
            data = dict(user_input)
            title = data.pop(CONF_NAME).strip()
            errors = self.validate(data)
            if not title:
                errors[CONF_NAME] = "name_required"
            if not errors:
                data = self.clean(data)
                if current is None:
                    return self.async_create_entry(title=title, data=data)
                return self.async_update_and_abort(self._get_entry(), current, title=title, data=data, reason="reconfigure_successful")

        if user_input is not None:
            values = user_input
        elif current is not None:
            # Defaults fill in settings added after the feed was created.
            values = {**self.defaults(), CONF_NAME: current.title, **current.data}
        else:
            values = self.defaults()
        return self.async_show_form(
            step_id=step_id,
            data_schema=self.add_suggested_values_to_schema(schema, values),
            errors=errors,
        )

    async def async_schema(self) -> vol.Schema | SubentryFlowResult:
        raise NotImplementedError

    def defaults(self) -> dict[str, Any]:
        raise NotImplementedError

    def validate(self, data: dict[str, Any]) -> dict[str, str]:
        return {}

    def clean(self, data: dict[str, Any]) -> dict[str, Any]:
        """Normalises submitted values before they are stored."""
        for key in (CONF_MAX_AGE_MINUTES, CONF_REFRESH_SECONDS, CONF_UPCOMING_DAYS, CONF_ROUTE_HOURS):
            if key in data:
                data[key] = int(data[key])
        return data

    def home_area(self, radius_m: int) -> dict[str, float]:
        return {"latitude": self.hass.config.latitude, "longitude": self.hass.config.longitude, "radius": radius_m}


class ShipFeedFlow(FeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:ferry")),
                vol.Optional(CONF_SHIP_TYPES): SelectSelector(
                    SelectSelectorConfig(options=list(SHIP_TYPES), multiple=True, translation_key=CONF_SHIP_TYPES)
                ),
                vol.Required(CONF_INCLUDE_MOORED): BooleanSelector(),
                vol.Required(CONF_ICEBREAKERS): BooleanSelector(),
                vol.Required(CONF_MAX_AGE_MINUTES): MAX_AGE_SELECTOR,
                vol.Required(CONF_TRAIL_MINUTES): TRAIL_SELECTOR,
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_SHIP_RADIUS_M),
            CONF_INCLUDE_MOORED: True,
            CONF_ICEBREAKERS: False,
            CONF_MAX_AGE_MINUTES: DEFAULT_SHIP_MAX_AGE_MINUTES,
            CONF_TRAIL_MINUTES: DEFAULT_TRAIL_MINUTES,
            CONF_REFRESH_SECONDS: DEFAULT_REFRESH_SECONDS,
        }

    def validate(self, data: dict[str, Any]) -> dict[str, str]:
        if not data[CONF_AREA].get("radius"):
            return {CONF_AREA: "area_radius"}
        return {}


class TrainFeedFlow(FeedFlow):
    _stations: list[SelectOptionDict] | None = None

    async def async_schema(self) -> vol.Schema | SubentryFlowResult:
        if self._stations is None:
            stations = await passenger_stations(self)
            if isinstance(stations, dict):  # an abort result
                return stations
            self._stations = stations

        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Optional(CONF_ROUTE): SelectSelector(
                    SelectSelectorConfig(options=self._stations, multiple=True, mode=SelectSelectorMode.DROPDOWN)
                ),
                vol.Optional(CONF_CATEGORIES): SelectSelector(
                    SelectSelectorConfig(options=list(TRAIN_CATEGORIES), multiple=True, translation_key=CONF_CATEGORIES)
                ),
                vol.Required(CONF_USE_AREA): BooleanSelector(),
                vol.Optional(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:train")),
                vol.Required(CONF_MAX_AGE_MINUTES): MAX_AGE_SELECTOR,
                vol.Required(CONF_TRAIL_MINUTES): TRAIL_SELECTOR,
                vol.Required(CONF_SHOW_ROUTE_AHEAD): BooleanSelector(),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_USE_AREA: False,
            CONF_AREA: self.home_area(DEFAULT_TRAIN_RADIUS_M),
            CONF_MAX_AGE_MINUTES: DEFAULT_TRAIN_MAX_AGE_MINUTES,
            CONF_TRAIL_MINUTES: DEFAULT_TRAIL_MINUTES,
            CONF_SHOW_ROUTE_AHEAD: False,
            CONF_REFRESH_SECONDS: DEFAULT_REFRESH_SECONDS,
        }

    def validate(self, data: dict[str, Any]) -> dict[str, str]:
        route = data.get(CONF_ROUTE) or []
        if data[CONF_USE_AREA]:
            area = data.get(CONF_AREA) or {}
            if not area.get("radius"):
                return {CONF_AREA: "area_radius"}
        elif not route:
            return {"base": "route_or_area"}
        return {}

    def clean(self, data: dict[str, Any]) -> dict[str, Any]:
        data = super().clean(data)
        if not data[CONF_USE_AREA]:
            # Without the area enabled the feed covers all of Finland; don't keep a stale circle around.
            data.pop(CONF_AREA, None)
        return data


class StationDeparturesFlow(FeedFlow):
    """The next departures from one station, its arrivals or both, the departures optionally only of trains that stop at
    another station later.

    The direction is chosen when the station is added and kept after, as an airport's is in finavia_flights, so changing
    the station never leaves a sensor behind.
    """

    _stations: list[SelectOptionDict] | None = None

    def _direction(self, data: dict[str, Any]) -> str:
        """The direction being added, or the one the station being changed has."""
        if self.source == SOURCE_RECONFIGURE:
            return str(self._get_reconfigure_subentry().data.get(CONF_DIRECTION, DIRECTION_DEPARTURES))
        return str(data.get(CONF_DIRECTION, DIRECTION_DEPARTURES))

    async def async_schema(self) -> vol.Schema | SubentryFlowResult:
        if self._stations is None:
            stations = await passenger_stations(self)
            if isinstance(stations, dict):  # an abort result
                return stations
            self._stations = stations

        direction: dict[vol.Marker, Any] = {}
        if self.source != SOURCE_RECONFIGURE:
            direction[vol.Required(CONF_DIRECTION, default=DIRECTION_DEPARTURES)] = SelectSelector(
                SelectSelectorConfig(options=DIRECTIONS, translation_key=CONF_DIRECTION, mode=SelectSelectorMode.LIST)
            )
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_STATION): SelectSelector(SelectSelectorConfig(options=self._stations, mode=SelectSelectorMode.DROPDOWN)),
                **direction,
                vol.Optional(CONF_STOPS_AT): SelectSelector(SelectSelectorConfig(options=self._stations, mode=SelectSelectorMode.DROPDOWN)),
                vol.Required(CONF_DEPARTURES): NumberSelector(
                    NumberSelectorConfig(min=1, max=MAX_DEPARTURES, step=1, mode=NumberSelectorMode.BOX)
                ),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {CONF_DEPARTURES: DEFAULT_DEPARTURES, CONF_REFRESH_SECONDS: DEFAULT_REFRESH_SECONDS}

    def validate(self, data: dict[str, Any]) -> dict[str, str]:
        if data.get(CONF_STOPS_AT) and data[CONF_STOPS_AT] == data[CONF_STATION]:
            return {CONF_STOPS_AT: "stops_at_same_station"}
        # Arrivals list every train, as a bus stop lists every bus.
        if data.get(CONF_STOPS_AT) and self._direction(data) != DIRECTION_DEPARTURES:
            return {CONF_STOPS_AT: "stops_at_departures_only"}
        return {}

    def clean(self, data: dict[str, Any]) -> dict[str, Any]:
        data = super().clean(data)
        data[CONF_DEPARTURES] = int(data[CONF_DEPARTURES])
        # A subentry from before arrivals has no direction, and stays without one: it is departures.
        if self.source == SOURCE_RECONFIGURE:
            data.pop(CONF_DIRECTION, None)
            if CONF_DIRECTION in self._get_reconfigure_subentry().data:
                data[CONF_DIRECTION] = self._direction(data)
        if not data.get(CONF_STOPS_AT):
            data.pop(CONF_STOPS_AT, None)
        return data


async def passenger_stations(flow: ConfigSubentryFlow) -> list[SelectOptionDict] | SubentryFlowResult:
    """Every station passenger trains stop at, as options sorted by name; an abort when the list can't be had."""
    entry = flow._get_entry()
    if entry.state is not ConfigEntryState.LOADED:
        return flow.async_abort(reason="entry_not_loaded")
    try:
        stations = await entry.runtime_data.client.stations()
    except DigitrafficError:
        return flow.async_abort(reason="cannot_connect")
    return sorted(
        (
            SelectOptionDict(
                value=station["stationShortCode"],
                label=f"{station_name(station['stationName'])} ({station['stationShortCode']})",
            )
            for station in stations
            if station.get("passengerTraffic")
        ),
        key=lambda option: option["label"],
    )


class PortFlow(ConfigSubentryFlow):
    """One port, chosen from winter navigation's ports and the Finnish ports that have calls.

    A port with calls has a second form for which of the two are followed, and how many ships are listed. A port without
    them, as every foreign port is in Digitraffic, is added straight away. The subentry's unique id is the port's
    UN/LOCODE.
    """

    _ports: dict[str, str] | None = None  # every port's name by UN/LOCODE
    _winter: list[str] = []  # the ports in winter navigation
    _calls: list[str] = []  # the ports with calls
    _port: str = ""

    async def _async_load(self) -> SubentryFlowResult | None:
        """Loads the ports, or returns an abort when they can't be had."""
        if self._ports is not None:
            return None
        entry = self._get_entry()
        if entry.state is not ConfigEntryState.LOADED:
            return self.async_abort(reason="entry_not_loaded")
        runtime = entry.runtime_data
        locations = await runtime.winter_locations.get()
        index = await runtime.port_index.get()
        if not runtime.winter_locations.loaded or not runtime.port_index.loaded:
            return self.async_abort(reason="cannot_connect")
        self._winter = sorted(locations)
        self._calls = sorted(index.harbours)
        self._ports = {
            locode: (index.names.get(locode) or locations[locode].name.title()) if locode in locations else index.names.get(locode, locode)
            for locode in {*locations, *index.harbours}
        }
        return None

    def _options(self, locodes: list[str]) -> list[SelectOptionDict]:
        ports = self._ports or {}
        options = [SelectOptionDict(value=locode, label=f"{ports.get(locode, locode)} ({locode})") for locode in locodes]
        return sorted(options, key=lambda option: option["label"])

    def _schema(self, port: str) -> vol.Schema:
        fields: dict[vol.Marker, Any] = {}
        if port in self._winter:
            fields[vol.Required(CONF_WINTER_LOCATION)] = BooleanSelector()
        if port in self._calls:
            fields[vol.Required(CONF_PORT_CALLS)] = BooleanSelector()
            fields[vol.Required(CONF_DEPARTURES)] = NumberSelector(
                NumberSelectorConfig(min=1, max=MAX_DEPARTURES, step=1, mode=NumberSelectorMode.BOX)
            )
        return vol.Schema(fields)

    def _data(self, port: str, user_input: dict[str, Any]) -> dict[str, Any]:
        data: dict[str, Any] = {CONF_PORT: port}
        if user_input.get(CONF_WINTER_LOCATION):
            data[CONF_WINTER_LOCATION] = True
        if user_input.get(CONF_PORT_CALLS):
            data[CONF_PORT_CALLS] = True
            data[CONF_DEPARTURES] = int(user_input[CONF_DEPARTURES])
        return data

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if abort := await self._async_load():
            return abort
        if user_input is not None:
            port = str(user_input[CONF_PORT])
            if any(
                subentry.subentry_type == SUBENTRY_PORT and subentry.unique_id == port for subentry in self._get_entry().subentries.values()
            ):
                return self.async_abort(reason="already_configured")
            self._port = port
            if port in self._calls:
                return await self.async_step_port()
            return self.async_create_entry(
                title=(self._ports or {})[port], data={CONF_PORT: port, CONF_WINTER_LOCATION: True}, unique_id=port
            )
        ports = self._options(sorted(self._ports or {}))
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {vol.Required(CONF_PORT): SelectSelector(SelectSelectorConfig(options=ports, mode=SelectSelectorMode.DROPDOWN, sort=False))}
            ),
        )

    async def async_step_port(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        port = self._port
        if user_input is not None:
            if not user_input.get(CONF_WINTER_LOCATION) and not user_input.get(CONF_PORT_CALLS):
                return self._show("port", port, user_input, {"base": "nothing_followed"})
            return self.async_create_entry(title=(self._ports or {})[port], data=self._data(port, user_input), unique_id=port)
        return self._show("port", port, {CONF_WINTER_LOCATION: True, CONF_PORT_CALLS: True, CONF_DEPARTURES: DEFAULT_DEPARTURES}, {})

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if abort := await self._async_load():
            return abort
        subentry = self._get_reconfigure_subentry()
        port = str(subentry.data[CONF_PORT])
        if user_input is not None:
            if not user_input.get(CONF_WINTER_LOCATION) and not user_input.get(CONF_PORT_CALLS):
                return self._show("reconfigure", port, user_input, {"base": "nothing_followed"})
            return self.async_update_and_abort(
                self._get_entry(), subentry, data=self._data(port, user_input), reason="reconfigure_successful"
            )
        # A port from before the two were switches named the ports they were read from.
        followed = {key: bool(subentry.data.get(key)) for key in (CONF_WINTER_LOCATION, CONF_PORT_CALLS)}
        values = {CONF_DEPARTURES: DEFAULT_DEPARTURES, **subentry.data, **followed}
        return self._show("reconfigure", port, values, {})

    def _show(self, step_id: str, port: str, values: dict[str, Any], errors: dict[str, str]) -> SubentryFlowResult:
        return self.async_show_form(
            step_id=step_id,
            data_schema=self.add_suggested_values_to_schema(self._schema(port), values),
            errors=errors,
            description_placeholders={"port": (self._ports or {}).get(port, port)},
        )


class AreaFeedFlow(FeedFlow):
    """A feed of things inside a circle picked on a map."""

    def validate(self, data: dict[str, Any]) -> dict[str, str]:
        if not data[CONF_AREA].get("radius"):
            return {CONF_AREA: "area_radius"}
        return {}


class TrafficMessageFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:alert")),
                vol.Optional(CONF_MESSAGE_TYPES): SelectSelector(
                    SelectSelectorConfig(options=list(MESSAGE_TYPES), multiple=True, translation_key=CONF_MESSAGE_TYPES)
                ),
                vol.Required(CONF_UPCOMING_DAYS): NumberSelector(
                    NumberSelectorConfig(min=0, max=90, step=1, unit_of_measurement="d", mode=NumberSelectorMode.BOX)
                ),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_ROAD_RADIUS_M),
            CONF_UPCOMING_DAYS: DEFAULT_UPCOMING_DAYS,
            CONF_REFRESH_SECONDS: DEFAULT_TRAFFIC_MESSAGE_REFRESH_SECONDS,
        }


class RoadMaintenanceFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:truck-snowflake")),
                vol.Optional(CONF_TASKS): SelectSelector(
                    SelectSelectorConfig(
                        options=[task.lower() for task in MAINTENANCE_TASKS],
                        multiple=True,
                        translation_key=CONF_TASKS,
                        mode=SelectSelectorMode.DROPDOWN,
                    )
                ),
                vol.Required(CONF_MAX_AGE_MINUTES): MAX_AGE_SELECTOR,
                vol.Required(CONF_SHOW_ROUTES): BooleanSelector(),
                vol.Required(CONF_ROUTE_HOURS): NumberSelector(
                    NumberSelectorConfig(min=1, max=MAX_ROUTE_HOURS, step=1, unit_of_measurement="h", mode=NumberSelectorMode.BOX)
                ),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_ROAD_RADIUS_M),
            CONF_MAX_AGE_MINUTES: DEFAULT_MAINTENANCE_MAX_AGE_MINUTES,
            CONF_SHOW_ROUTES: True,
            CONF_ROUTE_HOURS: DEFAULT_ROUTE_HOURS,
            CONF_REFRESH_SECONDS: DEFAULT_REFRESH_SECONDS,
        }


class RoadConditionFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:road-variant")),
                vol.Required(CONF_FORECAST): SelectSelector(
                    SelectSelectorConfig(options=list(FORECAST_TIMES), translation_key=CONF_FORECAST, mode=SelectSelectorMode.DROPDOWN)
                ),
                vol.Required(CONF_ONLY_POOR): BooleanSelector(),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_ROAD_CONDITION_RADIUS_M),
            CONF_FORECAST: FORECAST_TIMES[0],
            CONF_ONLY_POOR: False,
            CONF_REFRESH_SECONDS: DEFAULT_ROAD_CONDITION_REFRESH_SECONDS,
        }


class WeatherStationFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:thermometer")),
                vol.Required(CONF_MARKER_VALUE): SelectSelector(
                    SelectSelectorConfig(options=list(MARKER_VALUES), translation_key=CONF_MARKER_VALUE, mode=SelectSelectorMode.DROPDOWN)
                ),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_ROAD_RADIUS_M),
            CONF_MARKER_VALUE: DEFAULT_MARKER_VALUE,
            CONF_REFRESH_SECONDS: DEFAULT_WEATHER_STATION_REFRESH_SECONDS,
        }


class WeatherCameraFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:cctv")),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_ROAD_RADIUS_M),
            CONF_REFRESH_SECONDS: DEFAULT_WEATHER_CAMERA_REFRESH_SECONDS,
        }


class NauticalWarningFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:lighthouse")),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_NAUTICAL_WARNING_RADIUS_M),
            CONF_REFRESH_SECONDS: DEFAULT_NAUTICAL_WARNING_REFRESH_SECONDS,
        }


class WaterRestrictionFeedFlow(AreaFeedFlow):
    async def async_schema(self) -> vol.Schema:
        return vol.Schema(
            {
                vol.Required(CONF_NAME): TextSelector(),
                vol.Required(CONF_AREA): LocationSelector(LocationSelectorConfig(radius=True, icon="mdi:speedometer-slow")),
                vol.Optional(CONF_RESTRICTION_TYPES): SelectSelector(
                    SelectSelectorConfig(options=list(RESTRICTION_TYPES), multiple=True, translation_key=CONF_RESTRICTION_TYPES)
                ),
                vol.Required(CONF_REFRESH_SECONDS): REFRESH_SELECTOR,
            }
        )

    def defaults(self) -> dict[str, Any]:
        return {
            CONF_AREA: self.home_area(DEFAULT_WATER_RESTRICTION_RADIUS_M),
            CONF_REFRESH_SECONDS: DEFAULT_WATER_RESTRICTION_REFRESH_SECONDS,
        }


async def choice_options(
    flow: ConfigSubentryFlow, list_name: str, to_options: Callable[[Any], list[tuple[str, str]]]
) -> list[SelectOptionDict] | SubentryFlowResult:
    """Options for choosing a station or camera from a list the integration keeps; an abort when unavailable."""
    entry = flow._get_entry()
    if entry.state is not ConfigEntryState.LOADED:
        return flow.async_abort(reason="entry_not_loaded")
    shared = getattr(entry.runtime_data, list_name)
    data = await shared.get()
    if not shared.loaded:
        return flow.async_abort(reason="cannot_connect")
    return [SelectOptionDict(value=value, label=label) for value, label in to_options(data)]


class RoadDeviceFlow(ConfigSubentryFlow):
    """Adding one road weather station or camera, which becomes a device. Changing it only changes the update interval.

    The subentry's unique id is the station or camera id, so the same one can't be added twice.
    """

    choice_key: str
    list_name: str
    details_cache: str
    default_refresh_seconds: int
    to_options: Callable[[Any], list[tuple[str, str]]]
    _options: list[SelectOptionDict] | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if self._options is None:
            options = await choice_options(self, self.list_name, type(self).to_options)
            if isinstance(options, dict):  # an abort result
                return options
            self._options = options

        if user_input is not None:
            chosen = str(user_input[self.choice_key])
            subentry_type = self.handler[1]
            if any(
                subentry.subentry_type == subentry_type and subentry.unique_id == chosen
                for subentry in self._get_entry().subentries.values()
            ):
                return self.async_abort(reason="already_configured")
            return self.async_create_entry(
                title=await self._async_title(chosen),
                data={self.choice_key: chosen, CONF_REFRESH_SECONDS: int(user_input[CONF_REFRESH_SECONDS])},
                unique_id=chosen,
            )

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(self.choice_key): SelectSelector(
                        SelectSelectorConfig(options=self._options, mode=SelectSelectorMode.DROPDOWN, sort=False)
                    ),
                    vol.Required(CONF_REFRESH_SECONDS, default=self.default_refresh_seconds): REFRESH_SELECTOR,
                }
            ),
        )

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        subentry = self._get_reconfigure_subentry()
        if user_input is not None:
            return self.async_update_and_abort(
                self._get_entry(),
                subentry,
                data={**subentry.data, CONF_REFRESH_SECONDS: int(user_input[CONF_REFRESH_SECONDS])},
                reason="reconfigure_successful",
            )
        refresh_seconds = subentry.data.get(CONF_REFRESH_SECONDS, self.default_refresh_seconds)
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=vol.Schema({vol.Required(CONF_REFRESH_SECONDS, default=refresh_seconds): REFRESH_SELECTOR}),
            description_placeholders={"name": subentry.title},
        )

    async def _async_title(self, chosen: str) -> str:
        """The station's or camera's name in the integration's language, or its name in the list."""
        runtime = self._get_entry().runtime_data
        details = getattr(runtime, self.details_cache)
        await details.ensure([chosen])
        if name := details_name(details.get(chosen), runtime.texts.language):
            return name
        label = next((option["label"] for option in self._options or [] if option["value"] == chosen), chosen)
        return label.removesuffix(f" ({chosen})")


class RoadWeatherStationFlow(RoadDeviceFlow):
    choice_key = CONF_STATION
    list_name = "weather_station_list"
    details_cache = "weather_station_details"
    default_refresh_seconds = DEFAULT_WEATHER_STATION_REFRESH_SECONDS
    to_options = staticmethod(station_options)


class WeatherCameraFlow(RoadDeviceFlow):
    choice_key = CONF_CAMERA
    list_name = "camera_list"
    details_cache = "camera_details"
    default_refresh_seconds = DEFAULT_WEATHER_CAMERA_REFRESH_SECONDS
    to_options = staticmethod(camera_options)
