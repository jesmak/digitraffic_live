"""The HTTP client's errors, and the value several feeds share that keeps its last good answer."""

from __future__ import annotations

import logging

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant.test_util.aiohttp import AiohttpClientMocker

from custom_components.digitraffic_live import coordinator
from custom_components.digitraffic_live.api import ROAD_API, DigitrafficClient, DigitrafficError, DigitrafficNotFound
from custom_components.digitraffic_live.coordinator import PeriodicValue

STATION_DATA = f"{ROAD_API}/weather/v1/stations/3036/data"


@pytest.fixture
def client(hass: HomeAssistant, aioclient_mock: AiohttpClientMocker) -> DigitrafficClient:
    return DigitrafficClient(aioclient_mock.create_session(hass.loop), "test")


# ---------------- the client ----------------


async def test_a_missing_resource_is_not_found(client: DigitrafficClient, aioclient_mock: AiohttpClientMocker) -> None:
    aioclient_mock.get(STATION_DATA, status=404)
    with pytest.raises(DigitrafficNotFound):
        await client.weather_station_data("3036")


@pytest.mark.parametrize(
    ("answer", "message"),
    [
        ({"status": 500}, "HTTP 500"),
        ({"exc": TimeoutError()}, "TimeoutError"),
        ({"text": "<html>Service Unavailable</html>"}, "JSONDecodeError"),
    ],
    ids=["server error", "timeout", "not json"],
)
async def test_failures_become_digitraffic_errors(
    client: DigitrafficClient, aioclient_mock: AiohttpClientMocker, answer: dict, message: str
) -> None:
    aioclient_mock.get(STATION_DATA, **answer)
    with pytest.raises(DigitrafficError, match=message) as caught:
        await client.weather_station_data("3036")
    assert not isinstance(caught.value, DigitrafficNotFound)


# ---------------- PeriodicValue ----------------


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


class Source:
    """Answers with the next of its answers, an exception being raised."""

    def __init__(self, *answers: object) -> None:
        self.answers = list(answers)
        self.calls = 0

    async def __call__(self) -> object:
        self.calls += 1
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    clock = Clock()
    monkeypatch.setattr(coordinator.time, "monotonic", clock)
    return clock


async def test_fetches_once_per_interval(clock: Clock) -> None:
    source = Source("first", "second")
    value = PeriodicValue("notices", 3600, source, initial="none")

    assert not value.loaded
    assert await value.get() == "first"
    assert value.loaded
    clock.now += 3599
    assert await value.get() == "first"
    assert source.calls == 1
    clock.now += 1
    assert await value.get() == "second"


async def test_a_failure_keeps_the_last_value_and_retries_sooner(clock: Clock) -> None:
    source = Source("first", DigitrafficError("down"), "third")
    value = PeriodicValue("notices", 3600, source, initial="none", retry_seconds=60)

    await value.get()
    clock.now += 3600
    assert await value.get() == "first"
    clock.now += 59
    assert await value.get() == "first"
    assert source.calls == 2
    clock.now += 1
    assert await value.get() == "third"


async def test_stays_unloaded_with_its_initial_value_until_a_fetch_works(clock: Clock) -> None:
    value = PeriodicValue("notices", 3600, Source(DigitrafficError("down"), "first"), initial="none", retry_seconds=60)

    assert await value.get() == "none"
    assert not value.loaded
    clock.now += 60
    assert await value.get() == "first"
    assert value.loaded


async def test_the_retry_is_never_later_than_the_interval(clock: Clock) -> None:
    source = Source(DigitrafficError("down"), "first")
    value = PeriodicValue("icebreakers", 30, source, initial="none", retry_seconds=60)

    await value.get()
    clock.now += 30
    assert await value.get() == "first"


async def test_warns_once_per_outage(clock: Clock, caplog: pytest.LogCaptureFixture) -> None:
    down = DigitrafficError("down")
    value = PeriodicValue("notices", 3600, Source(down, down, "back", down), initial="none", retry_seconds=60)
    caplog.set_level(logging.DEBUG, logger=coordinator.__name__)

    for _ in range(4):
        await value.get()
        clock.now += 3600

    levels = [(record.levelno, record.getMessage().split(",")[0]) for record in caplog.records]
    assert levels == [
        (logging.WARNING, "Updating notices failed"),
        (logging.DEBUG, "Updating notices failed"),
        (logging.INFO, "Updating notices works again"),
        (logging.WARNING, "Updating notices failed"),
    ]
