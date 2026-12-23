"""HTTP client for the Digitraffic marine, railway and road APIs, Traficom's nautical warnings and Väylävirasto's
water restriction areas.

API documentation:
  marine:  https://meri.digitraffic.fi/swagger/
  railway: https://rata.digitraffic.fi/swagger/ and https://rata.digitraffic.fi/api/v2/graphql/graphiql
  road:    https://tie.digitraffic.fi/swagger/
  nautical warnings: the capabilities document of Traficom's open WFS (request=GetCapabilities)
  water restriction areas: the same of Väylävirasto's open WFS
"""

from __future__ import annotations

import asyncio
from collections.abc import Iterable, Mapping, Sequence
from typing import Any

import aiohttp

MARINE_API = "https://meri.digitraffic.fi/api"
RAILWAY_API = "https://rata.digitraffic.fi/api"
ROAD_API = "https://tie.digitraffic.fi/api"
TRAFICOM_WFS = "https://julkinen.traficom.fi/inspirepalvelu/avoin/wfs"
VAYLAVIRASTO_WFS = "https://avoinapi.vaylapilvi.fi/vaylatiedot/wfs"

# Traffic message types and their paths in the road API.
TRAFFIC_MESSAGE_PATHS = {
    "road_works": "roadworks",
    "traffic_announcements": "traffic-announcements",
    "weight_restrictions": "weight-restrictions",
    "exempted_transports": "exempted-transports",
}

# The layers of Traficom's WFS that hold the nautical warnings in force: areas, lines and points.
NAUTICAL_WARNING_LAYERS = ("navigational_warnings_a", "navigational_warnings_l", "navigational_warnings_p")

type BoundingBox = tuple[float, float, float, float]  # west, south, east, north

REQUEST_TIMEOUT_SECONDS = 30


class DigitrafficError(Exception):
    """A request to Digitraffic failed."""


class DigitrafficNotFound(DigitrafficError):
    """Digitraffic has no data for the request (HTTP 404)."""


class DigitrafficClient:
    """Async JSON client for Digitraffic.

    Every request carries a Digitraffic-User header, as Digitraffic's terms ask.
    aiohttp negotiates the gzip compression Digitraffic requires.
    """

    def __init__(self, session: aiohttp.ClientSession, user: str) -> None:
        self._session = session
        self._user = user

    # ---------------- marine ----------------

    async def ais_locations(
        self,
        since_ms: int,
        latitude: float | None = None,
        longitude: float | None = None,
        radius_km: int | None = None,
    ) -> dict[str, Any]:
        """Latest AIS positions received after `since_ms`, optionally within a circle."""
        params = {"from": str(since_ms)}
        if latitude is not None and longitude is not None and radius_km is not None:
            params |= {
                "latitude": f"{latitude:.5f}",
                "longitude": f"{longitude:.5f}",
                "radius": str(radius_km),
            }
        return await self._request("GET", f"{MARINE_API}/ais/v1/locations", params=params)

    async def vessel(self, mmsi: int) -> dict[str, Any]:
        """Register data (name, type, destination…) for one vessel."""
        return await self._request("GET", f"{MARINE_API}/ais/v1/vessels/{mmsi}")

    async def vessels(self) -> list[dict[str, Any]]:
        """Register data for every vessel."""
        return await self._request("GET", f"{MARINE_API}/ais/v1/vessels")

    async def winter_navigation_vessels(self) -> dict[str, Any]:
        """Icebreakers and the vessels they assist."""
        return await self._request("GET", f"{MARINE_API}/winter-navigation/v2/vessels")

    async def winter_navigation_locations(self) -> dict[str, Any]:
        """Every port and fairway in winter navigation, with its restrictions and suspensions, as GeoJSON."""
        return await self._request("GET", f"{MARINE_API}/winter-navigation/v2/locations")

    async def ports(self) -> bytes:
        """The port call service's locations, port areas and berths, as unparsed JSON. It is about five megabytes, so the
        caller parses it off the event loop."""
        return await self._request("GET", f"{MARINE_API}/port-call/v1/ports", raw=True)

    async def port_calls(self, locode: str, time: str, start: str, end: str) -> bytes:
        """The calls at a port whose `time` (eta or etd) is between `start` and `end` (ISO 8601), as unparsed JSON, as a
        busy port's are hundreds of kilobytes."""
        params = {"locode": locode, f"{time}From": start, f"{time}To": end}
        return await self._request("GET", f"{MARINE_API}/port-call/v1/port-calls", params=params, raw=True)

    # ---------------- railway ----------------

    async def running_trains(self, query: str) -> bytes:
        """Runs a `currentlyRunningTrains` GraphQL query and returns the answer as unparsed JSON, as with the trains' past
        positions it can be megabytes."""
        return await self._request("POST", f"{RAILWAY_API}/v2/graphql/graphql", body={"query": query}, raw=True)

    async def passenger_information(self) -> list[dict[str, Any]]:
        """Active passenger information messages."""
        return await self._request("GET", f"{RAILWAY_API}/v1/passenger-information/active")

    async def composition(self, departure_date: str, train_number: int) -> dict[str, Any]:
        """Cars and services of one train run. Raises DigitrafficNotFound for trains without one."""
        return await self._request("GET", f"{RAILWAY_API}/v1/compositions/{departure_date}/{train_number}")

    async def station_trains(
        self, station: str, categories: Sequence[str], departing: int = 0, arriving: int = 0, arrived: int = 0
    ) -> list[dict[str, Any]]:
        """The next trains to leave or reach a station, and those that just reached it, with their whole timetables.

        Digitraffic counts each kind separately and answers each train once.
        """
        params = {
            "departing_trains": str(departing),
            "arriving_trains": str(arriving),
            "departed_trains": "0",
            "arrived_trains": str(arrived),
            "include_nonstopping": "false",
            "train_categories": ",".join(categories),
        }
        return await self._request("GET", f"{RAILWAY_API}/v1/live-trains/station/{station}", params=params)

    async def trains_between(self, station: str, stops_at: str, count: int) -> list[dict[str, Any]]:
        """The next `count` trains to leave `station` that stop at `stops_at` later, of any category."""
        params = {"limit": str(count), "include_nonstopping": "false"}
        return await self._request("GET", f"{RAILWAY_API}/v1/live-trains/station/{station}/{stops_at}", params=params)

    async def stations(self) -> list[dict[str, Any]]:
        """Every station and stop, with names and short codes."""
        return await self._request("GET", f"{RAILWAY_API}/v1/metadata/stations")

    # ---------------- road ----------------

    async def traffic_messages(self, message_type: str, bbox: BoundingBox, until: str | None) -> dict[str, Any]:
        """Active traffic messages of one type (see TRAFFIC_MESSAGE_PATHS) inside a bounding box.

        Road works starting before `until` (ISO 8601) are included; without it, all known ones are.
        """
        params = bbox_params(bbox)
        if until:
            params.append(("to", until))
        return await self._request("GET", f"{ROAD_API}/traffic-message/v2/{TRAFFIC_MESSAGE_PATHS[message_type]}", params=params)

    async def maintenance_latest(self, bbox: BoundingBox, end_from: str, tasks: Iterable[str]) -> dict[str, Any]:
        """The latest position of each maintenance vehicle that has worked since `end_from`."""
        params = [*bbox_params(bbox), ("endFrom", end_from), *(("taskId", task) for task in tasks)]
        return await self._request("GET", f"{ROAD_API}/maintenance/v1/tracking/routes/latest", params=params)

    async def maintenance_routes(self, bbox: BoundingBox, end_from: str, tasks: Iterable[str]) -> bytes:
        """Where maintenance vehicles have worked since `end_from` (less than 24 hours ago), as unparsed JSON.

        A day of a wide area's routes is tens of megabytes, so the caller parses it off the event loop.
        """
        params = [*bbox_params(bbox), ("endFrom", end_from), *(("taskId", task) for task in tasks)]
        return await self._request("GET", f"{ROAD_API}/maintenance/v1/tracking/routes", params=params, raw=True)

    async def maintenance_tasks(self) -> list[dict[str, Any]]:
        """Maintenance task ids with their names in Finnish, Swedish and English."""
        return await self._request("GET", f"{ROAD_API}/maintenance/v1/tracking/tasks")

    async def forecast_sections(self) -> bytes:
        """Road sections that have a road weather forecast, with their geometry, as unparsed JSON for the caller to parse
        off the event loop."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/forecast-sections-simple", raw=True)

    async def forecasts(self, bbox: BoundingBox) -> bytes:
        """Current observation and forecasts for the road sections inside a bounding box, as unparsed JSON, as the whole
        country's is most of a megabyte."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/forecast-sections-simple/forecasts", params=bbox_params(bbox), raw=True)

    async def weather_stations(self) -> dict[str, Any]:
        """Every road weather station, with its position."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/stations")

    async def weather_station(self, station_id: str) -> dict[str, Any]:
        """One road weather station, with its names in Finnish, Swedish and English."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/stations/{station_id}")

    async def weather_station_data(self, station_id: str) -> dict[str, Any]:
        """The latest sensor values of one road weather station."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/stations/{station_id}/data")

    async def weather_stations_data(self) -> bytes:
        """The latest sensor values of every road weather station, as unparsed JSON, as it is several megabytes."""
        return await self._request("GET", f"{ROAD_API}/weather/v1/stations/data", raw=True)

    async def weathercam_stations(self) -> dict[str, Any]:
        """Every road weather camera, with its position."""
        return await self._request("GET", f"{ROAD_API}/weathercam/v1/stations")

    async def weathercam_station(self, station_id: str) -> dict[str, Any]:
        """One road weather camera, with its names and the names of its views."""
        return await self._request("GET", f"{ROAD_API}/weathercam/v1/stations/{station_id}")

    async def weathercam_station_data(self, station_id: str) -> dict[str, Any]:
        """When each view of one camera was last photographed."""
        return await self._request("GET", f"{ROAD_API}/weathercam/v1/stations/{station_id}/data")

    async def weathercam_station_history(self, station_id: str) -> dict[str, Any]:
        """The pictures one camera's views have taken in the last 24 hours, with the address of each."""
        return await self._request("GET", f"{ROAD_API}/weathercam/v1/stations/{station_id}/history")

    async def weathercam_stations_data(self) -> bytes:
        """When each view of every camera was last photographed, as unparsed JSON for the caller to parse off the event
        loop."""
        return await self._request("GET", f"{ROAD_API}/weathercam/v1/stations/data", raw=True)

    # ---------------- Traficom ----------------

    async def nautical_warnings(self, layer: str) -> dict[str, Any]:
        """The nautical warnings in force in one layer (see NAUTICAL_WARNING_LAYERS), as GeoJSON in WGS84."""
        params = {
            "service": "WFS",
            "version": "2.0.0",
            "request": "GetFeature",
            "typeNames": f"avoin:{layer}",
            "outputFormat": "application/json",
            "srsName": "EPSG:4326",
        }
        return await self._request("GET", TRAFICOM_WFS, params=params)

    # ---------------- Väylävirasto ----------------

    async def water_restrictions(self, bbox: BoundingBox) -> dict[str, Any]:
        """The water restriction areas that touch a bounding box, as GeoJSON in WGS84.

        The whole country is 18 megabytes, so the layer is always asked by area.
        """
        params = {
            "service": "WFS",
            "version": "2.0.0",
            "request": "GetFeature",
            "typeNames": "vesivaylatiedot:rajoitusalue_a_uusi",
            "outputFormat": "application/json",
            "srsName": "EPSG:4326",
            "bbox": ",".join(str(value) for value in bbox) + ",EPSG:4326",
        }
        return await self._request("GET", VAYLAVIRASTO_WFS, params=params)

    # ---------------- plumbing ----------------

    async def _request(
        self,
        method: str,
        url: str,
        *,
        params: Mapping[str, str] | Sequence[tuple[str, str]] | None = None,
        body: dict[str, Any] | None = None,
        raw: bool = False,
    ) -> Any:
        """The response's JSON, or with `raw` its body as bytes."""
        headers = {"Digitraffic-User": self._user, "Accept-Encoding": "gzip"}
        try:
            async with asyncio.timeout(REQUEST_TIMEOUT_SECONDS):
                async with self._session.request(method, url, params=params, json=body, headers=headers) as response:
                    if response.status == 404:
                        raise DigitrafficNotFound(f"No data at {url}")
                    if response.status != 200:
                        raise DigitrafficError(f"HTTP {response.status} from {url}")
                    return await response.read() if raw else await response.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise DigitrafficError(f"Request to {url} failed: {err!r}") from err


def bbox_params(bbox: BoundingBox) -> list[tuple[str, str]]:
    west, south, east, north = bbox
    return [("xMin", str(west)), ("yMin", str(south)), ("xMax", str(east)), ("yMax", str(north))]
