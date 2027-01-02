# ha-reverse-proxy

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-reverse-proxy/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-reverse-proxy/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-reverse-proxy/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-reverse-proxy/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-reverse-proxy/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-reverse-proxy/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-reverse-proxy)](https://github.com/juju35/ha-reverse-proxy/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-reverse-proxy/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/custom_components/reverse_proxy/brand/icon.png" alt="Reverse Proxy (Zoraxy, Traefik, Nginx Proxy Manager, HAProxy)" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-reverse-proxy">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://github.com/tobychui/zoraxy"><img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/images/zoraxy.svg" alt="Zoraxy" height="48"></a>&nbsp;&nbsp;
  <a href="https://traefik.io/traefik/"><img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/images/traefik.svg" alt="Traefik" height="48"></a>&nbsp;&nbsp;
  <a href="https://nginxproxymanager.com/"><img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/images/nginx_proxy_manager.svg" alt="Nginx Proxy Manager" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.haproxy.org/"><img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/images/haproxy.svg" alt="HAProxy" height="48"></a>
</p>

Home Assistant integration and Lovelace cards for your reverse proxy — [Zoraxy](https://github.com/tobychui/zoraxy), [Traefik](https://traefik.io/traefik/), [Nginx Proxy Manager](https://nginxproxymanager.com/) or [HAProxy](https://www.haproxy.org/): proxy status, proxy rules and their upstream health, redirects and, where the proxy's API allows it, controls, TLS certificates with ACME renewal and rules you can switch on and off from the dashboard. Formerly *ha-zoraxy*: see [Upgrading from ha-zoraxy](#upgrading-from-ha-zoraxy).

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-reverse-proxy&category=integration)

| Zoraxy | Traefik | Nginx Proxy Manager | HAProxy |
|---|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card.png" alt="reverse-proxy-card, Zoraxy" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-traefik.png" alt="reverse-proxy-card, Traefik" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-npm.png" alt="reverse-proxy-card, Nginx Proxy Manager" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-haproxy.png" alt="reverse-proxy-card, HAProxy" width="300"> |

## Supported reverse proxies

| | Zoraxy (v3.3.2+) | Traefik (v2 / v3) | Nginx Proxy Manager (v2), NPMplus | HAProxy (2.x / 3.x) |
|---|---|---|---|---|
| Proxy status, TLS flag, inbound port | ✓ | ✓ (`/api/overview`, entrypoints) | ✓ (`/api/`; 443 once a host has a certificate, else 80) | ✓ status; TLS flag `unknown`; port with `option socket-stats`, else `unknown` |
| Proxy rules, active rules | ✓ | ✓ (HTTP routers, Traefik's own `@internal` ones aside) | ✓ proxy hosts (first domain name) | ✓ its backends with servers, by their name; active: not every server in maintenance |
| Upstream health per rule | ✓ Zoraxy's uptime monitor | ✓ service health checks (`serverStatus`), `unknown` without a health check | — no sensor (NPM does not check its upstreams) | ✓ health checks of the servers (`check`), `unknown` without one |
| Redirects | ✓ redirection rules | ✓ `redirectScheme` / `redirectRegex` middlewares | ✓ redirection hosts | — |
| Access rules / middlewares count | access rules | middlewares | access lists | — |
| Version | — | ✓ | ✓ | ✓ (`unknown` with `stats hide-version`) |
| HTTPS redirect, port 80, dev mode switches | ✓ | — (API read-only) | — (per host in NPM) | — (read-only) |
| TLS certificates, expiry, ACME renewal | ✓ | — (not exposed by the API: `acme.json`) | ✓ (renewal: Let's Encrypt certificates) | — |
| Enable / disable a rule | ✓ (`reverse_proxy.toggle_proxy_rule`) | — (API read-only) | ✓ (`reverse_proxy.toggle_proxy_rule`) | — (read-only) |
| Login | Zoraxy account | none, or HTTP basic auth (dashboard behind a `basicAuth` middleware) | NPM account (email and password, without two-factor authentication); NPMplus works the same way (its token cookie is handled by the integration) | none, or HTTP basic auth (`stats auth`) |

The cards only show the controls the proxy has.

## Features

- Sensors for proxy rules, active rules, the inbound port, and per proxy: TLS certificates and access rules (Zoraxy), middlewares and version (Traefik), TLS certificates, access lists and version (Nginx Proxy Manager), version (HAProxy)
- One upstream health binary sensor per proxy rule (Zoraxy, Traefik and HAProxy: Nginx Proxy Manager does not check its upstreams)
- **Repairs**: an issue when a certificate expires within 30 days (an error once expired), and when every upstream of a rule has been offline for 10 minutes; each goes away by itself once fixed
- Zoraxy and Nginx Proxy Manager: one expiry sensor, one "expiring soon" binary sensor and one renewal button per certificate (a certificate added later in Zoraxy gets its entities at the next update); a `reverse_proxy.toggle_proxy_rule` action (administrators only) to enable or disable a proxy rule from an automation; Zoraxy: switches for the HTTPS redirect, the port 80 listener and the development mode
- A Lovelace card, shipped with the integration and registered automatically:
  - proxy status, brand mark and key metrics
  - proxy rules with the rule's state, a *Down* badge when the proxy finds the rule's upstream offline, and redirects
  - Zoraxy: direct controls (HTTPS redirect, port 80, dev mode; turning port 80 off asks for confirmation first, as it also stops the ACME HTTP challenges)
  - Zoraxy and Nginx Proxy Manager: certificates with days left and a renewal button, an on/off button per rule (disabling a rule asks for confirmation first)
  - an unavailable entity shows as *Unavailable* (its control disabled), never as *Off* or *Inactive*
- A mini card in the same file: status and key figures on two lines, alerts highlighted, and a detail button showing the full card; at its narrowest (4 columns of a Sections view) the status pill shows its coloured dot only
- Visual editors for both cards, light and dark mode, English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek
- Several instances, of any of these proxies, each with its own device and card
- Automatic reconnection when the Zoraxy session (about one hour) or the Nginx Proxy Manager token (a day) expires

## Prerequisites

- Home Assistant **2024.12** or later
- Zoraxy **v3.3.2** or later and an account on its web interface, or Traefik with its [API](https://doc.traefik.io/traefik/operations/api/) reachable from Home Assistant (`api.insecure: true` on the `traefik` entrypoint, or the dashboard router; with a `basicAuth` middleware, give the integration its credentials), or Nginx Proxy Manager v2 and an account on its admin interface (port 81) without two-factor authentication: a dedicated user whose permissions allow managing the proxy hosts and certificates is enough, or HAProxy with its [statistics page](#haproxy) reachable from Home Assistant

## Installation

<!-- ha-marketplace:exclude-start -->
### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-reverse-proxy&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-reverse-proxy` — Type: **Integration**
3. Open **Reverse Proxy** and click **Install**
4. Restart Home Assistant

### Manual

1. Copy `custom_components/reverse_proxy/` from the [latest release](https://github.com/juju35/ha-reverse-proxy/releases/latest) to `/config/custom_components/reverse_proxy/`
2. Restart Home Assistant

The card file `reverse-proxy-card.js` (full card and mini card) is part of the integration: it is served at `/reverse_proxy/reverse-proxy-card.js` and added to the dashboard resources at startup (nothing is written to `/config/www/`). If the automatic registration fails, add it in **Settings → Dashboards → ⋮ → Resources**:
- URL: `/reverse_proxy/reverse-proxy-card.js`
- Type: **JavaScript Module**
<!-- ha-marketplace:exclude-end -->

### Upgrading from ha-zoraxy

Version 2.0.0 renames the integration (domain `zoraxy` → `reverse_proxy`, repository `ha-zoraxy` → `ha-reverse-proxy`). The old GitHub address redirects to the new one.

1. Update through the Marketplace (or copy `custom_components/reverse_proxy/`), make sure `custom_components/zoraxy/` is gone, restart
2. Add **Reverse Proxy → Zoraxy** for your Zoraxy address (**Settings → Devices & services → Add integration**)

The new entry takes over the former Zoraxy entry of the same address: its device, its entities (ids, names, areas, history) move to the new integration and the old entry is removed. Dashboards keep working: `custom:zoraxy-card` and `custom:zoraxy-mini-card` stay as aliases of the new cards, the `zoraxy_url` option is still read, and the card resource is replaced by the new one at startup. Automations calling `zoraxy.toggle_proxy_rule` must call `reverse_proxy.toggle_proxy_rule` instead.

## Configuration

### Integration

**Settings → Devices & services → Add integration → Reverse Proxy**, pick **Zoraxy**, **Traefik**, **Nginx Proxy Manager** or **HAProxy**, then fill in:

| Field | Zoraxy | Traefik | Nginx Proxy Manager | HAProxy |
|---|---|---|---|---|
| Address | `http://zoraxy.local:8000` | `http://traefik.local:8080` (the API entrypoint or the dashboard address) | `http://npm.local:81` (the admin interface) | The statistics page, as opened in the browser: `http://haproxy.local:8404/stats` |
| Username / Password | Your Zoraxy credentials | Only when the API or dashboard is behind a `basicAuth` middleware | The email and password of an NPM account | Only with `stats auth` |
| Refresh interval | `30` seconds (10 minimum) | same | same | same |
| Verify the TLS certificate | On by default; turn it off only for an `https://` address with a self-signed certificate | same | same | same |

The refresh interval and the TLS verification can be changed later with **Configure** on the integration. To change the address, the username (Nginx Proxy Manager: the email) or the password without removing the integration, use **⋮ → Reconfigure** on it: the new settings are saved only once the proxy accepts them. When the proxy refuses the credentials, Home Assistant asks for new ones in **Settings → Devices & services**. Zoraxy entries created with version 1.5.0 or earlier keep the TLS verification off, as before; turn it on in the options if your certificate is valid.

### HAProxy

HAProxy is read through its statistics page. Turn it on if it is not, then give the integration its address:

```haproxy
frontend stats
    bind :8404
    stats enable
    stats uri /stats
    stats show-legends          # the addresses of the servers, else their names are shown
    # stats auth user:password  # then give them to the integration
```

- The page tells neither the host names (they are in the ACLs of the frontends) nor the certificates: a rule is a **backend**, under its own name.
- The health of a server is known when it has a `check`; a server in maintenance is not checked.
- The inbound port is told with `option socket-stats` in the frontends, as the address of their listeners.
- Keep this page on your local network: it describes your services. Nothing can be changed from it here.

### Card

Edit a dashboard, click **Add card** and search for **Reverse Proxy Card**. Set the proxy URL (opened when clicking the header icon) and, with several instances, the device. Or in YAML:

```yaml
type: custom:reverse-proxy-card
proxy_url: http://zoraxy.local:8000
```

| Option | Default | Description |
|---|---|---|
| `device` | — | Device id of the proxy instance to show, picked in the visual editor; left out, the instance whose entity ids start with `entity_prefix`, else the first one |
| `proxy_url` | — | The proxy's web interface (`http://` or `https://`), opened from the header icon and shown under the title (`zoraxy_url`, the option's name up to 1.14.x, is still read) |
| `show_title` | `true` | Show the title in the header (e.g. `false` under a section heading of your own) |
| `show_subtitle` | `true` | Show the subtitle under the title |
| `illustration` | `true` | Illustrated header: the status icon (with the proxy's logo as a badge) and the title on the left, a picture of the Internet → proxy → servers on the right (green links with traffic flowing when every route is up, the routes whose upstream is down dashed in red, a red proxy when it is stopped, all grey when unavailable; the padlock follows the closest certificate expiry), over a network strip. `false` keeps the classic header |
| `animations` | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | `auto` | Day or night picture: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` force it |
| `entity_prefix` | `zoraxy_reverse_proxy_zoraxy` | Common part of the entity ids of a Zoraxy install of 1.x: picks the instance when `device` is left out, and finds the entities when the entity registry is not available |
| `language` | Auto | Force the card language: `en`, `fr`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` (by default, the Home Assistant language) |

The header icon is always tinted with the proxy's status: green when it runs and every route is up, orange when some routes are down, red when it is stopped, grey when unavailable. The picture is animated (traffic, LEDs) unless the system asks for reduced motion, and is hidden on a card narrower than 300 px.

The card finds its entities in the entity registry, by their device and their kind, so renamed entity ids keep working, and reads which proxy the device is (and what its API allows) from the *Proxy running* binary sensor: a Traefik card has no controls, certificates or rule buttons, nor has a HAProxy one, a Nginx Proxy Manager card no controls (its certificates and rule buttons are there). With several instances, pick the device of each card in the visual editor (or set `device`).

### Mini card

`custom:reverse-proxy-mini-card` shows the full card's essentials for a compact dashboard: the same illustrated header (or, with `illustration: false`, the header icon, title and status pill on one line), then a chip per key figure:

- active / total proxy rules
- the number of rules whose upstream is down, in red, only when there are some
- Zoraxy and Nginx Proxy Manager: the number of certificates, or one chip per certificate expiring within 30 days (orange, red under 7 days), the closest first; Traefik: the number of middlewares
- the inbound port
- Zoraxy: *HTTPS redirect Off* and *Dev mode On*, in orange, only when they apply; Traefik, Nginx Proxy Manager and HAProxy: the version

Chips needing attention are tinted; a click on a chip opens its entity. The **detail** button (top right) switches the card to the full [card](#card), with the same configuration, and back, as does a click anywhere else on the page (`zoom: false` removes it). Search for **Reverse Proxy Mini Card** when adding a card, or in YAML:

```yaml
type: custom:reverse-proxy-mini-card
proxy_url: http://zoraxy.local:8000
zoom: true
```

Same options as the full card, plus:

| Option | Default | Description |
|---|---|---|
| `zoom` | `true` | Detail button switching to the full card and back |

| Zoraxy | Traefik | Nginx Proxy Manager | HAProxy |
|---|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini.png" alt="reverse-proxy-mini-card, Zoraxy" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-traefik.png" alt="reverse-proxy-mini-card, Traefik" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-npm.png" alt="reverse-proxy-mini-card, Nginx Proxy Manager" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-haproxy.png" alt="reverse-proxy-mini-card, HAProxy" width="300"> |

### Entities

Every proxy:

| Entity | Description |
|---|---|
| `sensor.* proxy rules` | Number of proxy rules (rules and redirects as attributes) |
| `sensor.* active rules` | Active proxy rules |
| `sensor.* inbound port` | Proxy listening port (Traefik: the `websecure` entrypoint, else the first TLS entrypoint, else the first one; Nginx Proxy Manager: 443 once a host has a certificate, else 80; HAProxy: 443 when a listener has it, else the first one, `unknown` without `option socket-stats`) |
| `binary_sensor.* proxy running` | Proxy running; `proxy_type` and `features` attributes tell the cards which proxy it is |
| `binary_sensor.* TLS enabled` | TLS enabled (Traefik: a router or an entrypoint with TLS; Nginx Proxy Manager: a proxy host with a certificate; HAProxy: `unknown`) |
| `binary_sensor.* {domain} upstream` | Upstream health of a proxy rule (problem): `on` when the proxy found an upstream of the rule offline at its last check, `unknown` when it has no check of the rule (none for Nginx Proxy Manager, which does not check its upstreams: the rule's target is in the *Proxy rules* sensor); `upstreams` attribute with each upstream's URL and online flag (Zoraxy adds the status code, latency and check time) |

Zoraxy and Nginx Proxy Manager:

| Entity | Description |
|---|---|
| `sensor.* TLS certificates` | Number of TLS certificates |
| `sensor.* access rules` | Number of access rules (Nginx Proxy Manager: access lists) |
| `sensor.* {domain} certificate` | Certificate expiry date (Nginx Proxy Manager: named after its first domain name, an imported certificate without one after its name) |
| `binary_sensor.* {domain} certificate expiring` | `on` when the certificate expires in less than 30 days |
| `button.* renew {domain}` | Renews the certificate. Zoraxy: ACME renewal (HTTP challenge); a wildcard certificate (listed by Zoraxy as `_.example.org`) needs a DNS challenge: renew it in Zoraxy, the button only explains it. Nginx Proxy Manager: Let's Encrypt certificates only (an imported one can't be renewed by NPM) |

Zoraxy only:

| Entity | Description |
|---|---|
| `binary_sensor.* HTTPS redirect`, `switch.* HTTPS redirect` | HTTP → HTTPS redirect, and its switch |
| `binary_sensor.* port 80 listener`, `switch.* port 80 listener` | Listening on port 80, and its switch |
| `binary_sensor.* development mode`, `switch.* development mode` | Development mode (no cache), and its switch |

Traefik only:

| Entity | Description |
|---|---|
| `sensor.* middlewares` | Number of HTTP middlewares (Traefik's own `@internal` ones aside) |

Traefik, Nginx Proxy Manager and HAProxy:

| Entity | Description |
|---|---|
| `sensor.* version` | Proxy version (diagnostic; also the device's software version) |

Names follow the Home Assistant language under the **Zoraxy Reverse Proxy**, **Traefik Reverse Proxy**, **Nginx Proxy Manager** or **HAProxy** device. Zoraxy entity ids keep their historical French suffixes (`sensor.zoraxy_reverse_proxy_zoraxy_regles_proxy`…) so dashboards and automations from 1.x keep working, on new installs too; Traefik and Nginx Proxy Manager entities get Home Assistant's default ids (`sensor.traefik_reverse_proxy_proxy_rules`, `sensor.nginx_proxy_manager_proxy_rules`…).

### Repairs

The integration raises issues in **Settings → Repairs**, removed by themselves once the cause is gone:

| Issue | When | Severity |
|---|---|---|
| Certificate of *domain* expires soon | A certificate expires within 30 days (the *expiring soon* binary sensor is on) | Warning |
| Certificate of *domain* expired | Its expiry date has passed | Error |
| *domain* unreachable behind *proxy* | Every upstream of the rule has been offline at each check for 10 minutes (a service restarting raises nothing) | Error |

They follow the proxy's data: while the proxy itself can't be reached, the issues raised stay as they are. Removing the integration entry removes its issues.

### Action `reverse_proxy.toggle_proxy_rule` (Zoraxy, Nginx Proxy Manager)

| Parameter | Type | Required | Description |
|---|---|---|---|
| `domain` | `string` | yes | Domain of the rule (e.g. `myapp.example.com`; Nginx Proxy Manager: the first domain name of the proxy host) |
| `enable` | `boolean` | no | `true` to enable, `false` to disable; left out, the rule is toggled |
| `config_entry_id` | `string` | no | The instance (config entry) the rule belongs to; left out, the instance that lists the domain |

The action is reserved to administrators. It fails (and the card's button goes back) when the rule is not found or the proxy refuses the change; for a Traefik or HAProxy rule it fails too, as these are read-only. With several instances, the rule is looked up in all of them, unless `config_entry_id` names one.

```yaml
action: reverse_proxy.toggle_proxy_rule
data:
  domain: myapp.example.com
  enable: false
```

## Screenshots

### Animated captures

The header of the full card in its states, in a loop of 6 seconds (with `prefers-reduced-motion`, everything stays still).

| Running, every route up: packets flow from the Internet through the proxy to the servers | Running, every route up: packets flow from the Internet through the proxy to the servers, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-running.gif" alt="running animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-running-dark.gif" alt="running animation, dark theme" width="400"> |

| Running, a route down: its link dashed red, its LED red | Running, a route down: its link dashed red, its LED red, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-upstream-down.gif" alt="upstream down animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-upstream-down-dark.gif" alt="upstream down animation, dark theme" width="400"> |

| Night picture | Night picture, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-night.gif" alt="night animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/anim-night-dark.gif" alt="night animation, dark theme" width="400"> |

### Stills

| Full card, Zoraxy (certificates and proxy rules open) | Full card, Zoraxy, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card.png" alt="card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-dark.png" alt="card dark" width="400"> |

| Full card, Traefik (proxy rules open) | Full card, Traefik, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-traefik.png" alt="card Traefik" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-traefik-dark.png" alt="card Traefik dark" width="400"> |

| Full card, Nginx Proxy Manager (certificates and proxy rules open) | Full card, Nginx Proxy Manager, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-npm.png" alt="card Nginx Proxy Manager" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-npm-dark.png" alt="card Nginx Proxy Manager dark" width="400"> |

| Full card, HAProxy (proxy rules open) | Full card, HAProxy, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-haproxy.png" alt="card HAProxy" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/card-haproxy-dark.png" alt="card HAProxy dark" width="400"> |

| Mini card, Zoraxy | Mini card, Zoraxy, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini.png" alt="mini" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-dark.png" alt="mini dark" width="400"> |

| Mini card, Traefik | Mini card, Traefik, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-traefik.png" alt="mini Traefik" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-traefik-dark.png" alt="mini Traefik dark" width="400"> |

| Mini card, Nginx Proxy Manager | Mini card, Nginx Proxy Manager, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-npm.png" alt="mini Nginx Proxy Manager" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-npm-dark.png" alt="mini Nginx Proxy Manager dark" width="400"> |

| Mini card, HAProxy | Mini card, HAProxy, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-haproxy.png" alt="mini HAProxy" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-haproxy-dark.png" alt="mini HAProxy dark" width="400"> |

| Mini card zoomed in | Mini card zoomed in (dark) |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-zoom.png" alt="mini zoomed" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-reverse-proxy/main/screenshots/mini-zoom-dark.png" alt="mini zoomed dark" width="400"> |

## How it works

The integration polls the proxy's API at the refresh interval. Zoraxy: it logs in to the web API and logs in again when the session expires; the uptime monitor's results (`/api/utm/list`) are read at most once a minute (Zoraxy itself checks each upstream every 5 minutes, every 30 seconds while it is down). Traefik: `/api/overview`, the HTTP routers, services, middlewares and entrypoints are read at each poll, the version once an hour. Nginx Proxy Manager: it asks for a token with the account's email and password (`/api/tokens`), then reads `/api/`, the proxy hosts, redirection hosts, certificates and access lists at each poll, and asks for a new token when it expires. The entities of a certificate or proxy rule added in the proxy appear at the next update, without reloading the integration, and those of a removed one are deleted. HAProxy: the CSV export of its statistics page, and the page itself once an hour for the version.

On the card, the button next to each Zoraxy or Nginx Proxy Manager rule calls `reverse_proxy.toggle_proxy_rule` for the card's own instance; for users who are not administrators the button only shows the rule's state and is disabled, and a failed change shows its error in a toast; the button updates at once and the card refreshes when the integration has polled the proxy again. Certificates turn orange under 30 days and red under 7 days.

To debug:

```yaml
logger:
  logs:
    custom_components.reverse_proxy: debug
```

**⋮ → Download diagnostics** on the integration gives its settings and the last data read from the proxy, with the address, usernames, passwords, tokens, secrets, cookies and email addresses replaced by `**REDACTED**`.

## Development

The frontend source is split into ES modules under `src/reverse-proxy-card/` (entry `src/reverse-proxy-card/index.js`). `node scripts/build-frontend.mjs` (or `npm run build`) assembles them into `custom_components/reverse_proxy/frontend/reverse-proxy-card.js`, not committed: build before the tests, the screenshots and the release. Modules share one scope once assembled, so top-level names stay unique; a new module must be listed in its `index.js`.

```bash
npm ci && npm test              # assembles the frontend (npm run build), then the card tests (node --test)
pip install playwright pillow && playwright install chromium
python scripts/screenshots.py   # renders both cards, for Zoraxy, Traefik and Nginx Proxy Manager, with mock entities into screenshots/, and the animated GIFs (needs ffmpeg; CHROMIUM_PATH: an installed Chromium)
```

### Releasing

1. Bump the version in `custom_components/reverse_proxy/manifest.json` and `REVERSE_PROXY_CARD_VERSION` in `src/reverse-proxy-card/card-picker.js`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-reverse-proxy/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it creates the tag and the GitHub release with the changelog section as notes

## Translations

The integration and the card follow the language of Home Assistant (the card's `language` option can force another one). Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Brazilian Portuguese (`pt-BR`): pt-BR uses the European Portuguese texts, in the integration (`pt-BR.json` is a copy of `pt.json`) and in the card. Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-reverse-proxy/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
