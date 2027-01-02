"""Tests for the HAProxy side of the Reverse Proxy integration (#109)."""

import base64

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.reverse_proxy.const import DOMAIN

HOST = "http://haproxy.local:8404/stats"
DATA = {
    "host": HOST,
    "username": "",
    "password": "",
    "scan_interval": 30,
    "verify_ssl": True,
    "proxy_type": "haproxy",
}
PAGE = "<html><h1><a href='http://www.haproxy.org/'>HAProxy version 3.0.5-8e879a5, released 2024/09/19</a></h1></html>"
COLUMNS = ("pxname", "svname", "status", "bck", "type", "check_status", "check_code", "check_duration", "addr")
ROWS = [
    ("web", "FRONTEND", "OPEN", "", "0", "", "", "", ""),
    ("web", "sock-1", "OPEN", "", "3", "", "", "", "0.0.0.0:80"),
    ("web", "sock-2", "OPEN", "", "3", "", "", "", ":::443"),
    ("home", "ha", "UP", "0", "2", "L7OK", "200", "12", "10.0.0.2:8123"),
    ("home", "BACKEND", "UP", "0", "1", "", "", "", ""),
    ("nas", "nas1", "DOWN 1/2", "0", "2", "L4TOUT", "", "2001", "10.0.0.3:9999"),
    ("nas", "nas2", "UP", "0", "2", "L7OK", "200", "4", "10.0.0.4:9999"),
    ("nas", "BACKEND", "UP", "0", "1", "", "", "", ""),
    ("photos", "p1", "MAINT (via home/ha)", "0", "2", "", "", "", "10.0.0.5:2342"),
    ("photos", "BACKEND", "DOWN", "0", "1", "", "", "", ""),
    ("blog", "b1", "no check", "0", "2", "", "", "", ""),
    ("blog", "BACKEND", "UP", "0", "1", "", "", "", ""),
    ("stats", "FRONTEND", "OPEN", "", "0", "", "", "", ""),
    ("stats", "BACKEND", "UP", "0", "1", "", "", "", ""),
]


def stats(rows=ROWS, columns=COLUMNS) -> str:
    """The CSV export: a header after "# ", a comma at the end of each line."""
    return "\n".join(["# " + ",".join(columns) + ",", *(",".join(r) + "," for r in rows)]) + "\n"


def mock_haproxy(aioclient_mock, *, body=None, status=200, page=PAGE):
    aioclient_mock.get(f"{HOST};csv", text=stats() if body is None else body, status=status)
    aioclient_mock.get(HOST, text=page)


@pytest.fixture
def entry(hass: HomeAssistant) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, data=DATA, unique_id=HOST, version=2, minor_version=1)
    entry.add_to_hass(hass)
    return entry


async def _setup(hass, entry):
    assert await async_setup_component(hass, "http", {})
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def test_entities(hass: HomeAssistant, aioclient_mock, entry) -> None:
    mock_haproxy(aioclient_mock)
    await _setup(hass, entry)
    assert entry.state is ConfigEntryState.LOADED
    running = hass.states.get("binary_sensor.haproxy_proxy_running")
    assert running.state == "on"
    assert running.attributes["proxy_type"] == "haproxy"
    assert running.attributes["features"] == ["upstream_health", "version"]
    assert hass.states.get("sensor.haproxy_version").state == "3.0.5"
    assert hass.states.get("sensor.haproxy_inbound_port").state == "443"
    # Not told by the statistics: unknown, never off
    assert hass.states.get("binary_sensor.haproxy_tls_enabled").state == "unknown"
    rules = hass.states.get("sensor.haproxy_proxy_rules")
    assert rules.state == "4"
    assert rules.attributes["rules"] == [
        {"domain": "home", "target": "10.0.0.2:8123", "enabled": True, "tls": False},
        {"domain": "nas", "target": "10.0.0.4:9999", "enabled": True, "tls": False},
        {"domain": "photos", "target": "10.0.0.5:2342", "enabled": False, "tls": False},
        {"domain": "blog", "target": "b1", "enabled": True, "tls": False},
    ]
    assert hass.states.get("sensor.haproxy_active_rules").state == "3"
    health = {
        d: hass.states.get(f"binary_sensor.haproxy_{d}_upstream").state for d in ("home", "nas", "photos", "blog")
    }
    assert health == {"home": "off", "nas": "on", "photos": "unknown", "blog": "unknown"}
    assert not [e for e in er.async_get(hass).entities.values() if e.domain in ("switch", "button")]
    with pytest.raises(HomeAssistantError):
        await entry.runtime_data.toggle_rule("home", False)


async def test_checks(hass: HomeAssistant, aioclient_mock, entry) -> None:
    mock_haproxy(aioclient_mock)
    await _setup(hass, entry)
    checks = entry.runtime_data.upstream_checks("nas")
    assert [(c["url"], c["online"], c["status_code"], c["latency_ms"]) for c in checks] == [
        ("10.0.0.3:9999", False, None, 2001),
        ("10.0.0.4:9999", True, 200, 4),
    ]


async def test_a_page_without_addresses_nor_version(hass: HomeAssistant, aioclient_mock, entry) -> None:
    """An older HAProxy, or without `show-legends`, `socket-stats` and with `hide-version`."""
    rows = [r[:-1] for r in ROWS if r[4] != "3"]
    mock_haproxy(aioclient_mock, body=stats(rows, COLUMNS[:-1]), page="<html>Statistics Report</html>")
    await _setup(hass, entry)
    rules = hass.states.get("sensor.haproxy_proxy_rules").attributes["rules"]
    assert [r["target"] for r in rules] == ["ha", "nas2", "p1", "b1"]
    assert hass.states.get("sensor.haproxy_inbound_port").state == "unknown"
    assert hass.states.get("sensor.haproxy_version").state == "unknown"


@pytest.mark.parametrize(
    ("status", "body", "state"),
    [
        (401, "", ConfigEntryState.SETUP_ERROR),
        (503, "", ConfigEntryState.SETUP_RETRY),
        (200, "<html>another page</html>", ConfigEntryState.SETUP_RETRY),
    ],
)
async def test_errors(hass: HomeAssistant, aioclient_mock, entry, status, body, state) -> None:
    mock_haproxy(aioclient_mock, status=status, body=body)
    await _setup(hass, entry)
    assert entry.state is state


@pytest.mark.parametrize("typed", [HOST, f"{HOST}/", f"{HOST};csv", f"{HOST}?refresh=5s"])
async def test_config_flow(hass: HomeAssistant, aioclient_mock, typed) -> None:
    """The address as copied from the browser, and the credentials of `stats auth`."""
    mock_haproxy(aioclient_mock)
    assert await async_setup_component(hass, "http", {})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert "haproxy" in result["menu_options"]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"next_step_id": "haproxy"})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"host": typed, "username": "admin", "password": "pass"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["result"].unique_id == HOST
    method, url, _, headers = aioclient_mock.mock_calls[0]
    assert (method.lower(), str(url)) == ("get", f"{HOST};csv")
    assert headers["Authorization"] == "Basic " + base64.b64encode(b"admin:pass").decode()
