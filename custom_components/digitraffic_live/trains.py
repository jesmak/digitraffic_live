"""Trains: running trains from the railway GraphQL API as map feed features."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from homeassistant.util import dt as dt_util
from homeassistant.util.json import json_loads

from .api import DigitrafficError
from .const import (
    ATTR_DEPARTURE_DATE,
    ATTR_TRAIN_NUMBER,
    CONF_AREA,
    CONF_CATEGORIES,
    CONF_MAX_AGE_MINUTES,
    CONF_ROUTE,
    CONF_SHOW_ROUTE_AHEAD,
    CONF_TRAIL_MINUTES,
    DEFAULT_TRAIL_MINUTES,
    DEFAULT_TRAIN_MAX_AGE_MINUTES,
    DOMAIN,
    SERVICE_GET_TRAIN_COMPOSITION,
)
from .feed import format_time, point_feature, row, shape_feature
from .geo import Area, haversine_km, round_position, simplified_indexes
from .texts import Texts

# Category setting values and the names the railway API uses for them.
TRAIN_CATEGORIES: dict[str, str] = {
    "long_distance": "Long-distance",
    "commuter": "Commuter",
    "cargo": "Cargo",
    "locomotive": "Locomotive",
    "test_drive": "Test drive",
    "on_track_machines": "On-track machines",
    "shunting": "Shunting",
}

# Feed kinds by API category name. Everything else is "train.other".
CATEGORY_KINDS: dict[str, str] = {
    "Long-distance": "train.long_distance",
    "Commuter": "train.commuter",
    "Cargo": "train.cargo",
}

# Services listed in the composition, in display order. Each is also a text key.
TRAIN_SERVICES = ("catering", "pet", "playground", "disabled", "luggage", "video")

# Trains report their position about every three seconds, some more often. A trail keeps one this often.
TRAIL_STEP_SECONDS = 10
# The most past positions asked for each train: about six hours of them on a route, and an hour and a half for every
# train in Finland, whose answer is 14 megabytes with that.
MAX_POSITIONS = 7200
MAX_POSITIONS_WITHOUT_ROUTE = 2000
# Faster than any train in Finland, so a position that would take this is a GPS error.
MAX_SPEED_KMH = 250
# Between positions further apart than this, as after a tunnel, the trail has a gap instead of a straight line.
TRAIL_GAP_KM = 2
TRAIL_TOLERANCE_KM = 0.02
# The trail fades out over the oldest part of its minutes, this share of them.
TRAIL_FADE_SHARE = 0.2

# One request returns everything a feed needs: positions, type, the last station
# passed (with delay), the commercial stops without an actual time (with estimate
# and track), and the first and last station for the route.
TRAIN_FIELDS = """
    trainNumber
    departureDate
    cancelled
    trainType { name trainCategory { name } }
    trainLocations(orderBy: {timestamp: DESCENDING}, take: POSITIONS) { speed timestamp location }
    last: timeTableRows(where: {actualTime: {unequals: null}}, orderBy: {scheduledTime: DESCENDING}, take: 1) {
      station { name shortCode } type scheduledTime differenceInMinutes actualTime
    }
    next: timeTableRows(
      where: {and: [{actualTime: {equals: null}}, {commercialStop: {equals: true}}]}, orderBy: {scheduledTime: ASCENDING}
    ) {
      station { name shortCode location } type scheduledTime liveEstimateTime differenceInMinutes commercialTrack cancelled
    }
    first: timeTableRows(orderBy: {scheduledTime: ASCENDING}, take: 1) { station { name } }
    destination: timeTableRows(orderBy: {scheduledTime: DESCENDING}, take: 1) { station { name } }"""


@dataclass(frozen=True)
class TrainFeedConfig:
    route: tuple[str, ...]  # station short codes; empty = no route filter
    categories: tuple[str, ...]  # API category names; empty = all
    area: Area | None
    max_age_minutes: int
    trail_minutes: int  # 0 = no trails
    show_route_ahead: bool

    @classmethod
    def from_data(cls, data: Mapping[str, Any]) -> TrainFeedConfig:
        """From config subentry data."""
        return cls(
            route=tuple(data.get(CONF_ROUTE) or ()),
            categories=tuple(TRAIN_CATEGORIES[key] for key in data.get(CONF_CATEGORIES) or () if key in TRAIN_CATEGORIES),
            area=Area.from_selector(data[CONF_AREA]) if data.get(CONF_AREA) else None,
            max_age_minutes=int(data.get(CONF_MAX_AGE_MINUTES, DEFAULT_TRAIN_MAX_AGE_MINUTES)),
            trail_minutes=int(data.get(CONF_TRAIL_MINUTES, DEFAULT_TRAIL_MINUTES)),
            show_route_ahead=bool(data.get(CONF_SHOW_ROUTE_AHEAD, False)),
        )


# ---------------- query ----------------


def graphql_string(value: str) -> str:
    """A GraphQL string literal. JSON string syntax is valid GraphQL."""
    return json.dumps(value, ensure_ascii=False)


def build_train_query(route: Sequence[str] = (), categories: Sequence[str] = (), positions: int = 1) -> str:
    """Trains with a commercial stop at every route station, in any of the categories, each with its latest positions."""
    conditions = [
        "{timeTableRows: {contains: {and: ["
        f"{{station: {{shortCode: {{equals: {graphql_string(code)}}}}}}}, "
        "{commercialStop: {equals: true}}]}}}"
        for code in route
    ]
    if categories:
        options = [f"{{trainType: {{trainCategory: {{name: {{equals: {graphql_string(name)}}}}}}}}}" for name in categories]
        conditions.append(options[0] if len(options) == 1 else f"{{or: [{', '.join(options)}]}}")

    arguments = ""
    if len(conditions) == 1:
        arguments = f"(where: {conditions[0]})"
    elif conditions:
        arguments = f"(where: {{and: [{', '.join(conditions)}]}})"
    fields = TRAIN_FIELDS.replace("POSITIONS", str(positions))
    return f"{{ currentlyRunningTrains{arguments} {{{fields}\n  }} }}"


def parse_running_trains(raw: bytes) -> list[dict[str, Any]]:
    """The trains of a `currentlyRunningTrains` answer. Raises DigitrafficError."""
    try:
        response = json_loads(raw)
    except ValueError as err:
        raise DigitrafficError(f"The railway API's answer couldn't be read: {err!r}") from err
    if not isinstance(response, dict):
        raise DigitrafficError("The railway API's answer isn't an object")
    if errors := response.get("errors"):
        raise DigitrafficError("; ".join(str(error.get("message")) for error in errors))
    return (response.get("data") or {}).get("currentlyRunningTrains") or []


# ---------------- interpreting train data ----------------


def first_row(train: Mapping[str, Any], alias: str) -> Mapping[str, Any]:
    rows = train.get(alias) or []
    return rows[0] if rows else {}


def stops_ahead(train: Mapping[str, Any]) -> list[Mapping[str, Any]]:
    """The timetable rows of the commercial stops still to come.

    A stop the train has passed can be left without an actual time for good, so only the rows after the last one that
    has one count.
    """

    def order(timetable_row: Mapping[str, Any]) -> tuple[str, bool]:
        # An arrival and a departure can be in the same minute.
        return timetable_row.get("scheduledTime") or "", timetable_row.get("type") == "DEPARTURE"

    last = first_row(train, "last")
    return [stop for stop in train.get("next") or [] if not last or order(stop) > order(last)]


def delay_minutes(train: Mapping[str, Any]) -> int | None:
    """Minutes late at the last station passed, or at the next stop if none has been passed yet."""
    for timetable_row in (first_row(train, "last"), *stops_ahead(train)[:1]):
        difference = timetable_row.get("differenceInMinutes")
        if isinstance(difference, (int, float)):
            return int(difference)
    return None


def station_name(name: Any) -> str:
    """ "Helsinki asema" → "Helsinki"."""
    return re.sub(r" asema$", "", str(name or ""), flags=re.IGNORECASE)


def train_label(train: Mapping[str, Any]) -> str:
    """ "IC 8" """
    return f"{(train.get('trainType') or {}).get('name') or ''} {train.get('trainNumber') or ''}".strip()


def train_id(train: Mapping[str, Any]) -> str:
    return f"train:{train['departureDate']}/{train['trainNumber']}"


def notice_key(train_number: Any, departure_date: Any) -> str:
    return f"{train_number}|{departure_date}"


def notice_text(message: Mapping[str, Any], language: str) -> str | None:
    """A notice's text in the chosen language when available, otherwise Finnish, English or Swedish."""
    texts = (message.get("video") or {}).get("text") or (message.get("audio") or {}).get("text") or {}
    return texts.get(language) or texts.get("fi") or texts.get("en") or texts.get("sv")


def passenger_notice_index(messages: Any, language: str) -> dict[str, list[str]]:
    """Train-specific passenger notices by notice_key(). Station-wide notices (without a train number) are left out."""
    index: dict[str, list[str]] = {}
    for message in messages if isinstance(messages, list) else []:
        if not message.get("trainNumber") or not message.get("trainDepartureDate"):
            continue
        text = notice_text(message, language)
        if not text:
            continue
        notices = index.setdefault(notice_key(message["trainNumber"], message["trainDepartureDate"]), [])
        if text not in notices:
            notices.append(text)
    return index


@dataclass(frozen=True)
class StationNotice:
    """A notice for stations rather than one train, such as track works with buses replacing trains."""

    stations: frozenset[str]
    start: datetime | None
    end: datetime | None
    text: str


@dataclass(frozen=True)
class PassengerNotices:
    trains: dict[str, list[str]]
    stations: list[StationNotice]

    def for_station(self, station: str, now: datetime) -> list[str]:
        """The station-wide notices in force at a station.

        Only the validity period counts. The notices also say when station screens show them (9.55–18.20, say), but the
        track works go on when the screen goes quiet.
        """
        texts: list[str] = []
        for notice in self.stations:
            in_force = (notice.start is None or notice.start <= now) and (notice.end is None or now <= notice.end)
            if station in notice.stations and in_force and notice.text not in texts:
                texts.append(notice.text)
        return texts


def passenger_notices(messages: Any, language: str) -> PassengerNotices:
    """Active passenger notices, per train and per station."""
    stations = []
    for message in messages if isinstance(messages, list) else []:
        if message.get("trainNumber") or not (text := notice_text(message, language)):
            continue
        stations.append(
            StationNotice(
                stations=frozenset(str(code) for code in message.get("stations") or ()),
                start=dt_util.parse_datetime(message.get("startValidity") or ""),
                end=dt_util.parse_datetime(message.get("endValidity") or ""),
                text=text,
            )
        )
    return PassengerNotices(passenger_notice_index(messages, language), stations)


def composition_details(data: Mapping[str, Any] | None, texts: Texts) -> list[dict[str, Any]]:
    """Popup rows for a composition: cars, top speed and services.

    A train can change composition on the way; the journey section with the
    most cars is used.
    """
    sections = (data or {}).get("journeySections") or []
    if not sections:
        return []
    largest = max(sections, key=lambda section: len(section.get("wagons") or []))
    wagons = largest.get("wagons") or []

    parts = [texts("cars", n=len(wagons))]
    if largest.get("maximumSpeed"):
        parts.append(texts("max_speed", n=largest["maximumSpeed"]))
    services = [texts(service) for service in TRAIN_SERVICES if any(wagon.get(service) for wagon in wagons)]
    if services:
        parts.append(", ".join(services))
    return [row(texts("composition"), " · ".join(parts))]


# ---------------- routes ----------------


@dataclass(frozen=True)
class TrailPoint:
    time: float
    longitude: float
    latitude: float


def trail_point(location: Mapping[str, Any]) -> TrailPoint | None:
    coordinates = location.get("location") or []
    measured = dt_util.parse_datetime(location.get("timestamp") or "")
    if len(coordinates) < 2 or measured is None:
        return None
    return TrailPoint(measured.timestamp(), float(coordinates[0]), float(coordinates[1]))


def distance_km(a: TrailPoint, b: TrailPoint) -> float:
    return haversine_km(a.latitude, a.longitude, b.latitude, b.longitude)


@dataclass
class TrainTrails:
    """Where each train has been in the last minutes, kept in memory between updates.

    The first update asks for the whole trail, the later ones only for the positions since the one before.
    """

    minutes: int
    max_positions: int = MAX_POSITIONS
    points: dict[str, list[TrailPoint]] = field(default_factory=dict)
    updated: float | None = None

    def positions_needed(self, now: float) -> int:
        seconds = self.minutes * 60
        if self.updated is not None:
            seconds = min(seconds, now - self.updated)
        # One for every two seconds, as some trains report more often than every three.
        return min(self.max_positions, max(1, round(seconds / 2)))

    def update(self, trains: Sequence[Mapping[str, Any]], now: float) -> None:
        for train in trains:
            trail = self.points.setdefault(train_id(train), [])
            # The newest comes first.
            for location in reversed(train.get("trainLocations") or []):
                point = trail_point(location)
                if point is None:
                    continue
                if trail:
                    elapsed = point.time - trail[-1].time
                    if elapsed < TRAIL_STEP_SECONDS or distance_km(trail[-1], point) / elapsed * 3600 > MAX_SPEED_KMH:
                        continue
                trail.append(point)
        cutoff = now - self.minutes * 60
        kept = {key: [point for point in trail if point.time >= cutoff] for key, trail in self.points.items()}
        self.points = {key: trail for key, trail in kept.items() if trail}
        self.updated = now

    def feature(self, key: str, kind: str, current: TrailPoint) -> dict[str, Any] | None:
        """The train's trail as a line that ends at its current position, or None when it hasn't moved."""
        points = list(self.points.get(key, ()))
        if not points or current.time > points[-1].time:
            points.append(current)
        parts = [[points[0]]]
        for point in points[1:]:
            if distance_km(parts[-1][-1], point) > TRAIL_GAP_KM:
                parts.append([])
            parts[-1].append(point)

        cutoff = (self.updated or 0) - self.minutes * 60
        fade_seconds = self.minutes * 60 * TRAIL_FADE_SHARE
        paths = []
        opacities = []
        for part in parts:
            path = [(point.longitude, point.latitude) for point in part]
            indexes = simplified_indexes(path, TRAIL_TOLERANCE_KM)
            if len(indexes) < 2:
                continue
            paths.append([round_position(path[index]) for index in indexes])
            opacities.append([round(min(1.0, max(0.0, (part[index].time - cutoff) / fade_seconds)), 2) for index in indexes])
        if not paths:
            return None
        fades = any(opacity < 1 for part in opacities for opacity in part)
        single = len(paths) == 1
        return shape_feature(
            f"{key}/trail",
            {"type": "LineString", "coordinates": paths[0]} if single else {"type": "MultiLineString", "coordinates": paths},
            {"kind": kind, "point": key, "selected_only": True, "opacities": (opacities[0] if single else opacities) if fades else None},
        )


def route_ahead_feature(train: Mapping[str, Any], key: str, kind: str, current: TrailPoint) -> dict[str, Any] | None:
    """Straight lines from the train through its coming stops, or None when none is left."""
    path = [round_position((current.longitude, current.latitude))]
    # A train standing at a stop has its departure from there still to come.
    station = (first_row(train, "last").get("station") or {}).get("shortCode")
    for stop in stops_ahead(train):
        stop_station = stop.get("station") or {}
        location = stop_station.get("location") or []
        if stop.get("cancelled") or len(location) < 2 or stop_station.get("shortCode") == station:
            continue
        station = stop_station.get("shortCode")
        path.append(round_position(location))
    if len(path) < 2:
        return None
    return shape_feature(f"{key}/ahead", {"type": "LineString", "coordinates": path}, {"kind": kind, "point": key, "ahead": True})


# ---------------- building the feed ----------------


def build_train_features(
    trains: list[dict[str, Any]],
    notices: Mapping[str, list[str]],
    config: TrainFeedConfig,
    texts: Texts,
    now: datetime,
    trails: TrainTrails | None = None,
) -> list[dict[str, Any]]:
    """A point for each train, followed by its trail and its route ahead when the feed has them."""
    cutoff = now - timedelta(minutes=config.max_age_minutes)
    features = []
    for train in trains:
        location = first_row(train, "trainLocations")
        current = trail_point(location)
        if current is None or current.time < cutoff.timestamp():
            continue
        if config.area is not None and not config.area.contains(current.latitude, current.longitude):
            continue

        label = train_label(train)
        origin = station_name(first_row(train, "first").get("station", {}).get("name"))
        destination = station_name(first_row(train, "destination").get("station", {}).get("name"))
        category = ((train.get("trainType") or {}).get("trainCategory") or {}).get("name")
        kind = CATEGORY_KINDS.get(category, "train.other")
        key = train_id(train)

        features.append(
            point_feature(
                key,
                current.latitude,
                current.longitude,
                {
                    "name": label,
                    "kind": kind,
                    "updated": location.get("timestamp"),
                    "speed_kmh": location.get("speed"),
                    "delay_minutes": delay_minutes(train),
                    "cancelled": True if train.get("cancelled") else None,
                    "badge": label,
                    "label": f"→ {destination}" if destination else None,
                    "subtitle": f"{origin} → {destination}" if origin and destination else None,
                    "details": train_details(train, texts),
                    "notices": notices.get(notice_key(train["trainNumber"], train["departureDate"])),
                    "detail_action": {
                        "action": f"{DOMAIN}.{SERVICE_GET_TRAIN_COMPOSITION}",
                        "data": {
                            ATTR_DEPARTURE_DATE: train["departureDate"],
                            ATTR_TRAIN_NUMBER: train["trainNumber"],
                        },
                    },
                },
            )
        )
        if trails is not None and (trail := trails.feature(key, kind, current)):
            features.append(trail)
        if config.show_route_ahead and (ahead := route_ahead_feature(train, key, kind, current)):
            features.append(ahead)
    return features


def train_details(train: Mapping[str, Any], texts: Texts) -> list[dict[str, Any]]:
    rows = []

    if last := first_row(train, "last"):
        clock = format_time(last.get("actualTime"), texts.language, with_date=False)
        rows.append(row(texts("passed"), join_words(station_name(last.get("station", {}).get("name")), clock)))

    if stops := stops_ahead(train):
        upcoming = stops[0]
        clock = format_time(upcoming.get("liveEstimateTime") or upcoming.get("scheduledTime"), texts.language, with_date=False)
        value = join_words(station_name(upcoming.get("station", {}).get("name")), clock)
        if track := upcoming.get("commercialTrack"):
            value += f", {texts('track')} {track}"
        if upcoming.get("cancelled"):
            value += f" ({texts('cancelled')})"
        rows.append(row(texts("next_stop"), value))

    return rows


def join_words(*words: str) -> str:
    return " ".join(word for word in words if word)
