// Unit tests for the card: the card file is evaluated with stubs, no browser needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(
  new URL('../custom_components/reverse_proxy/frontend/reverse-proxy-card.js', import.meta.url),
  'utf8',
);
const context = {
  HTMLElement: class {
    attachShadow() {
      this.shadowRoot = {
        innerHTML: '',
        querySelector: () => null,
        querySelectorAll: () => [],
        getElementById: () => null,
        listeners: {},
        addEventListener(type, fn) {
          this.listeners[type] = fn;
        },
      };
      return this.shadowRoot;
    }
  },
  // get() returning true: the define() calls at the bottom of the file are skipped.
  customElements: { get: () => true, define() {} },
  window: { customCards: [], addEventListener() {}, removeEventListener() {} },
  document: { createElement: () => ({}), addEventListener() {}, removeEventListener() {} },
  navigator: { language: 'en' },
  CustomEvent: class {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  },
  console,
  Date,
  Infinity,
  setTimeout,
  clearTimeout,
};
vm.createContext(context);
vm.runInContext(
  `${source}\nthis.zx = { ReverseProxyCard, ReverseProxyMiniCard, ReverseProxyCardEditor, ReverseProxyMiniCardEditor, ZoraxyCard, ZoraxyMiniCard, rpEsc, rpSafeUrl, rpPatchChildren, REVERSE_PROXY_CARD_VERSION };`,
  context,
);
const { ReverseProxyCard, ReverseProxyMiniCard, ReverseProxyCardEditor, ReverseProxyMiniCardEditor, ZoraxyCard, ZoraxyMiniCard, rpEsc, rpSafeUrl, rpPatchChildren, REVERSE_PROXY_CARD_VERSION } = context.zx;

const PREFIX = 'zoraxy_reverse_proxy_zoraxy';
const isoInDays = (n) => new Date(Date.now() + n * 86400000 + 3600000).toISOString();

// A card wired to a fake hass, enough for the HTML builders.
function makeCard(states = {}, Cls = ReverseProxyCard, config = {}) {
  const card = new Cls();
  card._config = config;
  card._hass = { states, locale: { language: 'en' }, entities: undefined };
  return card;
}

test('rpEsc escapes HTML and attribute characters', () => {
  assert.equal(rpEsc(`<img src=x onerror="a">&'`), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
  assert.equal(rpEsc(null), '');
  assert.equal(rpEsc(0), '0');
});

test('rpSafeUrl only keeps http(s) URLs', () => {
  assert.equal(rpSafeUrl('https://zoraxy.local:8000'), 'https://zoraxy.local:8000');
  assert.equal(rpSafeUrl('  http://a '), 'http://a');
  assert.equal(rpSafeUrl('javascript:alert(1)'), '');
  assert.equal(rpSafeUrl('data:text/html,x'), '');
  assert.equal(rpSafeUrl(undefined), '');
});

test('card version is the manifest version', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../custom_components/reverse_proxy/manifest.json', import.meta.url), 'utf8'),
  );
  assert.equal(REVERSE_PROXY_CARD_VERSION, manifest.version);
});

test('I18N locales all carry the same keys', () => {
  const langs = Object.keys(ReverseProxyCard.I18N);
  for (const lang of ['en', 'fr', 'de', 'es', 'sr', 'sr-Latn', 'it', 'nl', 'pt', 'pl', 'ro', 'da', 'sv', 'bg', 'ru', 'uk', 'hu', 'sk', 'cs', 'sl', 'lv', 'el']) assert.ok(langs.includes(lang), `missing ${lang}`);
  const reference = Object.keys(ReverseProxyCard.I18N.en).sort();
  for (const lang of langs) {
    assert.deepEqual(Object.keys(ReverseProxyCard.I18N[lang]).sort(), reference, `keys of ${lang}`);
  }
});

test('I18N parity: every language has exactly the English keys and placeholders, none empty', () => {
  const en = ReverseProxyCard.I18N.en;
  const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  for (const lang of ['fr', 'de', 'es', 'sr', 'sr-Latn', 'it', 'nl', 'pt', 'pl', 'ro', 'da', 'sv', 'bg', 'ru', 'uk', 'hu', 'sk', 'cs', 'sl', 'lv', 'el']) {
    const strings = ReverseProxyCard.I18N[lang];
    assert.ok(strings, `missing ${lang}`);
    assert.deepEqual(Object.keys(strings).sort(), Object.keys(en).sort(), `${lang}: keys`);
    for (const key of Object.keys(en)) {
      assert.equal(typeof strings[key], typeof en[key], `${lang}.${key}: type`);
      if (Array.isArray(en[key])) assert.equal(strings[key].length, en[key].length, `${lang}.${key}: length`);
      assert.equal(placeholders(String(strings[key])), placeholders(String(en[key])), `${lang}.${key}: placeholders`);
      assert.ok(String(strings[key]).trim(), `${lang}.${key}: empty`);
    }
  }
});

test('I18N Serbian: the Cyrillic and Latin cards say the same thing, letter for letter', () => {
  const cyr = 'абвгдђежзијклљмнњопрстћуфхцчџш';
  const lat = ['a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š'];
  const map = new Map();
  [...cyr].forEach((c, i) => {
    map.set(c, lat[i]);
    map.set(c.toUpperCase(), lat[i][0].toUpperCase() + lat[i].slice(1));
  });
  for (const [key, text] of Object.entries(ReverseProxyCard.I18N.sr)) {
    assert.equal([...text].map((c) => map.get(c) ?? c).join(''), ReverseProxyCard.I18N['sr-Latn'][key], key);
  }
});

test('I18N Serbian: no Latin letter in sr, no Cyrillic letter in sr-Latn (names and acronyms aside)', () => {
  const kept = /Zoraxy|Traefik|HTTPS|HTTP|ACME|URL|Home Assistant|zoraxy_reverse_proxy_zoraxy|\{\w+\}/g;
  for (const [key, text] of Object.entries(ReverseProxyCard.I18N.sr)) {
    assert.ok(!/[A-Za-z]/.test(text.replace(kept, '')), `sr.${key}: ${text}`);
  }
  for (const [key, text] of Object.entries(ReverseProxyCard.I18N['sr-Latn'])) {
    assert.ok(!/[Ѐ-ӿ]/.test(text), `sr-Latn.${key}: ${text}`);
  }
});

test('langOf: full locale, then the part before the dash, then English', () => {
  assert.equal(ReverseProxyCard.langOf('fr-FR'), 'fr');
  assert.equal(ReverseProxyCard.langOf('sr-Latn'), 'sr-Latn');
  assert.equal(ReverseProxyCard.langOf('sr'), 'sr');
  assert.equal(ReverseProxyCard.langOf('sr-Cyrl'), 'sr');
  assert.equal(ReverseProxyCard.langOf('ja'), 'en');
  assert.equal(ReverseProxyCard.langOf('it-IT'), 'it');
  assert.equal(ReverseProxyCard.langOf('nl-BE'), 'nl');
  assert.equal(ReverseProxyCard.langOf('pt'), 'pt');
  // Brazilian Portuguese falls back to European Portuguese, the only Portuguese the card has.
  assert.equal(ReverseProxyCard.langOf('pt-BR'), 'pt');
  assert.equal(ReverseProxyCard.langOf('pl-PL'), 'pl');
  for (const lang of ['ro', 'da', 'sv', 'bg', 'ru', 'uk', 'hu', 'sk', 'cs', 'sl', 'lv', 'el']) {
    assert.equal(ReverseProxyCard.langOf(lang), lang);
    assert.equal(ReverseProxyCard.langOf(`${lang}-${lang.toUpperCase()}`), lang);
  }
  assert.equal(ReverseProxyCard.langOf('sv-FI'), 'sv');
  assert.equal(ReverseProxyCard.langOf(undefined), 'en');
  // Home Assistant in sr-Latn picks the Latin script, unless the card option says otherwise.
  assert.equal(ReverseProxyCard.langOfHass({ locale: { language: 'sr-Latn' }, language: 'sr-Latn' }), 'sr-Latn');
  assert.equal(ReverseProxyCard.langOfHass({ language: 'sr-Latn' }), 'sr-Latn');
  assert.equal(ReverseProxyCard.langOfHass({ locale: { language: 'sr-Latn' } }, { language: 'sr' }), 'sr');
  const card = makeCard();
  card._hass.locale.language = 'sr-Latn';
  assert.equal(card._t('certsSection'), 'Sertifikati');
  card._hass.locale.language = 'sr';
  assert.equal(card._t('certsSection'), 'Сертификати');
});

test('every I18N key is read by the card or an editor', () => {
  // Source outside the I18N table: keys passed to _t() / t() as string literals.
  const code = source.replace(/static I18N = \{[\s\S]*?\n {2}\};\n/, '');
  const used = new Set();
  for (const call of code.matchAll(/\b_?t\(([^()]*)\)/g)) {
    for (const lit of call[1].matchAll(/["']([A-Za-z0-9_]+)["']/g)) used.add(lit[1]);
  }
  // The control tiles name their label and confirmation keys in ReverseProxyCard.CONTROLS.
  for (const c of ReverseProxyCard.CONTROLS) for (const key of [c.label, c.confirm].filter(Boolean)) used.add(key);
  // Editor labels are built as ed_<field> and ed_<field>_helper.
  const fields = new Set(
    [ReverseProxyCardEditor, ReverseProxyMiniCardEditor].flatMap((E) => E.schema(() => '').map((f) => f.name)),
  );
  const unused = Object.keys(ReverseProxyCard.I18N.en).filter((key) => {
    const ed = key.match(/^ed_(.+?)(_helper)?$/);
    return ed ? !fields.has(ed[1]) : !used.has(key);
  });
  assert.deepEqual(unused, []);
});

test('_t falls back to English, then to the key', () => {
  const card = makeCard();
  card._hass.locale.language = 'ja';
  assert.equal(card._t('rules'), ReverseProxyCard.I18N.en.rules);
  assert.equal(card._t('no_such_key'), 'no_such_key');
  card._hass.locale.language = 'fr-CA';
  assert.equal(card._t('rules'), ReverseProxyCard.I18N.fr.rules);
  card._hass.locale.language = 'de-AT';
  assert.equal(card._t('rules'), ReverseProxyCard.I18N.de.rules);
  card._hass.locale.language = 'es-419';
  assert.equal(card._t('rules'), ReverseProxyCard.I18N.es.rules);
});

test('setConfig validates the option types', () => {
  const card = new ReverseProxyCard();
  assert.throws(() => card.setConfig(null), /Invalid configuration/);
  assert.throws(() => card.setConfig({ zoraxy_url: 42 }), /zoraxy_url/);
  assert.throws(() => card.setConfig({ entity_prefix: {} }), /entity_prefix/);
  card.setConfig({ zoraxy_url: 'http://zoraxy.local:8000' });
  assert.equal(card._prefix(), PREFIX);
  card.setConfig({ entity_prefix: 'zoraxy_b' });
  assert.equal(card._prefix(), 'zoraxy_b');
  const mini = new ReverseProxyMiniCard();
  assert.throws(() => mini.setConfig({ zoom: 'yes' }), /zoom/);
});

test('_daysUntil handles unknown and invalid dates', () => {
  const card = makeCard();
  assert.equal(card._daysUntil(null), null);
  assert.equal(card._daysUntil('unavailable'), null);
  assert.equal(card._daysUntil('unknown'), null);
  assert.equal(card._daysUntil('garbage'), null);
  assert.equal(card._daysUntil(isoInDays(3)), 3);
  assert.equal(card._daysUntil(isoInDays(-2)), -2);
});

test('_buildRules links plain domains but not wildcard ones', () => {
  const card = makeCard();
  const html = card._buildRules([
    { domain: 'app.example.org', target: '10.0.0.2:80', enabled: true },
    { domain: '*.example.org', target: '10.0.0.3:80', enabled: false },
  ]);
  assert.match(html, /data-href="https:\/\/app\.example\.org"/);
  assert.ok(!html.includes('data-href="https://*.example.org"'), 'wildcard domain must not be a link');
  const wildcardRow = html.split('<div class="row">').find((part) => part.includes('*.example.org'));
  assert.ok(!wildcardRow.includes('domain-link'), 'wildcard domain must not look clickable');
});

test('_buildRules escapes hostile values and says when there is nothing', () => {
  const card = makeCard();
  const html = card._buildRules([{ domain: '<img src=x>', target: '"><script>', enabled: true }]);
  assert.ok(!html.includes('<img'), 'domain must be escaped');
  assert.ok(!html.includes('<script'), 'target must be escaped');
  assert.equal(card._buildRules([]), `<p class="empty">${ReverseProxyCard.I18N.en.noRules}</p>`);
});

test('mini chips sort unknown-expiry certificates last', () => {
  const states = {
    [`sensor.${PREFIX}_regles_proxy`]: { state: '5', attributes: {} },
    [`sensor.${PREFIX}_regles_actives`]: { state: '4', attributes: {} },
    [`sensor.${PREFIX}_certificats_tls`]: { state: '3', attributes: {} },
    [`sensor.${PREFIX}_port_entrant`]: { state: '443', attributes: {} },
    [`binary_sensor.${PREFIX}_redirection_https`]: { state: 'on', attributes: {} },
    [`binary_sensor.${PREFIX}_mode_developpement`]: { state: 'off', attributes: {} },
    // soon.example expires first, later.example after; nodate.example has no readable date
    // but its "expiring" binary sensor is on: it must come last, not first.
    [`sensor.${PREFIX}_cert_soon_example`]: { state: isoInDays(3), attributes: { domain: 'soon.example' } },
    [`sensor.${PREFIX}_cert_later_example`]: { state: isoInDays(10), attributes: { domain: 'later.example' } },
    [`sensor.${PREFIX}_cert_nodate_example`]: { state: 'unknown', attributes: { domain: 'nodate.example' } },
    [`binary_sensor.${PREFIX}_cert_expirant_nodate_example`]: { state: 'on', attributes: {} },
  };
  const html = makeCard(states, ReverseProxyMiniCard)._miniChips();
  const order = ['soon.example', 'later.example', 'nodate.example'].map((d) => html.indexOf(d));
  assert.ok(order.every((i) => i >= 0), 'every expiring certificate gets a chip');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'closest expiry first, unknown last');
});

test('the mini card editor adds zoom to the full editor schema', () => {
  const base = ReverseProxyCardEditor.SCHEMA.map((f) => f.name);
  const mini = ReverseProxyMiniCardEditor.SCHEMA.map((f) => f.name);
  // joined: the vm realm's arrays are not deepStrictEqual to this realm's.
  assert.equal(mini.join(), [...base, 'zoom'].join());
  assert.equal(ReverseProxyMiniCardEditor.DEFAULTS.zoom, true);
});

test('mini chips show a dash, not the raw state, for unknown or unavailable values', () => {
  const states = {
    [`sensor.${PREFIX}_regles_proxy`]: { state: 'unavailable', attributes: {} },
    [`sensor.${PREFIX}_regles_actives`]: { state: 'unavailable', attributes: {} },
    [`sensor.${PREFIX}_certificats_tls`]: { state: '2', attributes: {} },
    [`sensor.${PREFIX}_port_entrant`]: { state: 'unknown', attributes: {} },
  };
  const html = makeCard(states, ReverseProxyMiniCard)._miniChips();
  assert.ok(!/unknown|unavailable/.test(html), html);
  assert.match(html, /Port –/);
  assert.match(html, /–\/– rules/);
  assert.match(html, /2 certs/);
});

test('the card and the editors resolve the language the same way', () => {
  assert.equal(ReverseProxyCard.langOfHass({ locale: { language: 'de-AT' }, language: 'fr' }), 'de');
  assert.equal(ReverseProxyCard.langOfHass({ language: 'fr' }), 'fr');
  assert.equal(ReverseProxyCard.langOfHass(undefined), 'en');
});

test('the language option wins over the Home Assistant language', () => {
  const card = makeCard({}, ReverseProxyCard, { language: 'es' });
  card._hass.locale.language = 'fr';
  assert.equal(card._lang(), 'es');
  assert.equal(card._t('certsSection'), 'Certificados');
  card._config = { language: '' };
  assert.equal(card._lang(), 'fr');
  assert.equal(ReverseProxyCard.langOfHass({ language: 'fr' }, { language: 'de' }), 'de');
  assert.throws(() => new ReverseProxyCard().setConfig({ language: 3 }), /language must be a string/);
});

test('the editors offer the language picker, labelled in the picked language', () => {
  for (const Editor of [ReverseProxyCardEditor, ReverseProxyMiniCardEditor]) {
    const editor = new Editor();
    editor.appendChild = () => {};
    context.document.createElement = () => ({ addEventListener() {} });
    editor._hass = { locale: { language: 'en' } };
    editor.setConfig({ language: 'de' });
    const names = editor._form.schema.map((f) => f.name);
    assert.equal(names.at(-1), 'language');
    const picker = editor._form.schema.at(-1).selector.select.options;
    assert.deepEqual([...picker.map((o) => o.value)], [
      '', 'en', 'fr', 'de', 'es', 'sr', 'sr-Latn', 'it', 'nl', 'pt', 'pl',
      'ro', 'da', 'sv', 'bg', 'ru', 'uk', 'hu', 'sk', 'cs', 'sl', 'lv', 'el',
    ]);
    assert.deepEqual(
      ['it', 'nl', 'pt', 'pl'].map((v) => picker.find((o) => o.value === v).label),
      ['Italiano', 'Nederlands', 'Português (Portugal)', 'Polski'],
    );
    assert.deepEqual(
      ['ro', 'da', 'sv', 'bg', 'ru', 'uk', 'hu', 'sk', 'cs', 'sl', 'lv', 'el'].map((v) => picker.find((o) => o.value === v).label),
      ['Română', 'Dansk', 'Svenska', 'Български', 'Русский', 'Українська', 'Magyar', 'Slovenčina', 'Čeština', 'Slovenščina', 'Latviešu', 'Ελληνικά'],
    );
    assert.equal(picker.find((o) => o.value === 'sr').label, 'Српски');
    assert.equal(picker.find((o) => o.value === 'sr-Latn').label, 'Srpski (latinica)');
    assert.equal(picker[0].label, ReverseProxyCard.I18N.de.lang_auto);
    assert.equal(editor._form.computeLabel({ name: 'language' }), 'Sprache');
    editor.setConfig({});
    assert.equal(editor._form.computeLabel({ name: 'language' }), 'Language');
    let sent;
    editor.dispatchEvent = (ev) => { sent = ev.detail.config; };
    editor._valueChanged({ stopPropagation() {}, detail: { value: { proxy_url: 'http://z', language: '' } } });
    assert.deepEqual({ ...sent }, { proxy_url: 'http://z' });
  }
});

test('French control labels are translated', () => {
  assert.equal(ReverseProxyCard.I18N.fr.httpsRedirect, 'Redirection HTTPS');
  assert.equal(ReverseProxyCard.I18N.fr.devMode, 'Mode dev');
});

// ── Colour contrast of the state-coloured text (WCAG 2.x) ─────────────────────
// A tiny evaluator for the colour syntax the card uses: hex, transparent, var() with fallback and
// color-mix(in srgb, …). The themes are Home Assistant's default light and dark palettes.
const THEMES = {
  light: {
    '--primary-text-color': '#212121', '--secondary-text-color': '#727272', '--card-background-color': '#ffffff',
    '--secondary-background-color': '#e5e5e5', '--primary-color': '#03a9f4',
    '--success-color': '#43a047', '--warning-color': '#ffa600', '--error-color': '#db4437',
  },
  dark: {
    '--primary-text-color': '#e1e1e1', '--secondary-text-color': '#9b9b9b', '--card-background-color': '#1c1c1c',
    '--secondary-background-color': '#282828', '--primary-color': '#03a9f4',
    '--success-color': '#43a047', '--warning-color': '#ffa600', '--error-color': '#db4437',
  },
};
const STATE_VARS = { ok: 'var(--zx-ok)', warn: 'var(--zx-warn)', crit: 'var(--zx-crit)', idle: 'var(--secondary-text-color)' };

function splitTop(s, sep = ',') {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === sep && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

// → [r, g, b, a] with r, g, b in 0..255 (not premultiplied).
function evalColor(expr, vars) {
  const e = expr.trim();
  if (e === 'transparent') return [0, 0, 0, 0];
  if (/^#[0-9a-f]{6}$/i.test(e)) return [1, 3, 5].map((i) => Number.parseInt(e.slice(i, i + 2), 16)).concat(1);
  let m = e.match(/^var\((--[\w-]+)\s*(?:,(.*))?\)$/s);
  if (m) {
    if (vars[m[1]] !== undefined) return evalColor(vars[m[1]], vars);
    if (m[2] === undefined) throw new Error(`undefined ${m[1]}`);
    return evalColor(m[2], vars);
  }
  m = e.match(/^color-mix\(in srgb,(.*)\)$/s);
  if (m) {
    const [a, b] = splitTop(m[1]).map((part) => {
      const pm = part.match(/^(.*?)\s+([\d.]+)%$/s);
      return pm ? { c: evalColor(pm[1], vars), p: Number(pm[2]) / 100 } : { c: evalColor(part, vars), p: null };
    });
    const pa = a.p ?? 1 - b.p;
    const pb = b.p ?? 1 - pa;
    // Premultiplied interpolation, as CSS Color 5 specifies.
    const alpha = a.c[3] * pa + b.c[3] * pb;
    const rgb = [0, 1, 2].map((i) => (alpha ? (a.c[i] * a.c[3] * pa + b.c[i] * b.c[3] * pb) / alpha : 0));
    return [...rgb, alpha];
  }
  throw new Error(`cannot evaluate ${e}`);
}

const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
const luminance = (c) =>
  c.slice(0, 3).reduce((sum, v, i) => {
    const s = v / 255;
    const lin = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    return sum + lin * [0.2126, 0.7152, 0.0722][i];
  }, 0);
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// The declaration `prop` of the rule whose selector list contains exactly `selector`.
function decl(css, selector, prop) {
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').map((s) => s.trim()).includes(selector)) continue;
    const d = m[2].split(';').map((s) => s.trim()).find((s) => s.startsWith(`${prop}:`));
    if (d) return d.slice(prop.length + 1).trim();
  }
  return undefined;
}

function cardVars(theme, state) {
  const vars = { ...THEMES[theme] };
  for (const [k, v] of Object.entries({
    '--zx-accent': 'var(--primary-color, #03a9f4)', '--zx-ok': 'var(--success-color, #43a047)',
    '--zx-warn': 'var(--warning-color, #ffa600)', '--zx-crit': 'var(--error-color, #db4437)',
  })) vars[k] = v;
  if (state !== 'none') vars['--c'] = STATE_VARS[state];
  return vars;
}

// [css, text selector, background selector (null: the card itself), states]
const TEXT_ON_STATE = [
  ['card', '.chip', '.chip', ['ok', 'warn', 'crit']],
  ['card', '.icon-btn.rule-btn', '.icon-btn.rule-btn', ['ok', 'crit']],
  ['card', '.cs', '.ctrl', ['ok', 'idle']],
  ['mini', '.r.pill', '.r.pill', ['ok', 'warn', 'crit']],
  // Edge cases: a chip without a state class (its colour falls back to --zx-ok), and the hovered pills.
  ['card', '.chip', '.chip', ['none']],
  ['card', '.icon-btn.rule-btn', '.icon-btn.rule-btn:not(:disabled):hover', ['ok', 'crit']],
  ['card', '.modal-actions .btn.primary', '.modal-actions .btn.primary:hover', ['crit']],
  ['mini', '.r.pill', '.r.pill:hover', ['ok', 'warn', 'crit']],
  // The confirmation's main button (its --c is set by the rule itself, on the popup's card-coloured background).
  ['card', '.modal-actions .btn.primary', '.modal-actions .btn.primary', ['crit']],
];

function textContrast(cssName, textSel, bgSel, theme, state) {
  const css = cssName === 'card' ? ReverseProxyCard.CSS : ReverseProxyMiniCard.CSS;
  const vars = cardVars(theme, state);
  const card = evalColor('var(--card-background-color)', vars);
  const bgDecl = decl(css, bgSel, 'background');
  const bg = bgDecl ? over(evalColor(bgDecl, vars), card) : card;
  const fg = over(evalColor(decl(css, textSel, 'color'), vars), bg);
  return contrast(fg, bg);
}

test('state-coloured text reaches 4.5:1 in the light and dark themes', () => {
  const failures = [];
  for (const [cssName, textSel, bgSel, states] of TEXT_ON_STATE) {
    for (const theme of ['light', 'dark']) {
      for (const state of states) {
        const ratio = textContrast(cssName, textSel, bgSel, theme, state);
        if (ratio < 4.5) failures.push(`${textSel} ${state} ${theme}: ${ratio.toFixed(2)}:1`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('the dot and the icons keep the plain state colour', () => {
  assert.equal(decl(ReverseProxyCard.CSS, '.dot', 'background'), 'var(--c, var(--zx-ok))');
  assert.equal(decl(ReverseProxyCard.CSS, '.ctrl .icon', 'color'), 'var(--c, var(--secondary-text-color))');
  assert.equal(decl(ReverseProxyMiniCard.CSS, '.r .icon', 'color'), 'var(--c)');
});

test('every transition is switched off under prefers-reduced-motion', () => {
  for (const raw of [ReverseProxyCard.CSS, ReverseProxyMiniCard.CSS]) {
    const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
    const block = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?\})\s*\}/);
    assert.ok(block, 'no prefers-reduced-motion media query');
    const reduced = [...block[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => /transition:\s*none/.test(m[2]))
      .flatMap((m) => m[1].split(',').map((s) => s.trim()));
    const animated = [...css.replace(block[0], '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter((m) => /(^|;)\s*(transition|animation)\s*:/.test(m[2]))
      .flatMap((m) => m[1].split(',').map((s) => s.trim()));
    assert.ok(animated.length > 0);
    assert.deepEqual(animated.filter((s) => !reduced.includes(s)), []);
  }
});

test('rule and generic rows give the full domain as a title, for the ellipsis', () => {
  const card = makeCard();
  const html = card._buildRules([
    { domain: 'photos.example.org', target: '192.168.1.20:2342', enabled: true },
    { domain: '*.example.org', target: '192.168.1.30:80', enabled: false },
  ]);
  assert.match(html, /class="row-label domain-link" title="photos\.example\.org"/);
  assert.match(html, /class="row-label" title="\*\.example\.org"/);
  assert.match(card._row(true, 'nas.example.org', ''), /class="row-label" title="nas\.example\.org"/);
});

// ── Review pass 9: narrow header, control labels, rule rows, confirmation, unavailable states ──────────────

// Every declaration of the rules whose selector list contains `selector`, inside `@container (max-width: …)`
// blocks when `container` is true, outside them otherwise.
// `container` may also be a width: only the `@container (max-width: <width>px)` blocks.
function rules(css, selector, container = false) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [...clean.matchAll(/@container \(max-width: (\d+)px\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
  const inside = blocks
    .filter((b) => typeof container !== 'number' || Number(b[1]) === container)
    .map((b) => b[2])
    .join('\n');
  const outside = blocks.reduce((rest, b) => rest.replace(b[0], ''), clean);
  const out = {};
  for (const m of (container ? inside : outside).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').map((s) => s.trim()).includes(selector)) continue;
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':');
      if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim();
    }
  }
  return out;
}

test('narrow header: the title keeps about four letters, the status pill gives way, the icon buttons never shrink', () => {
  for (const css of [ReverseProxyCard.CSS, ReverseProxyMiniCard.CSS]) {
    assert.equal(rules(css, 'ha-card')['container-type'], 'inline-size');
    // The title block takes what the pill leaves (zero basis): the pill is cut only when space really lacks.
    const titles = rules(css, '.titles');
    assert.equal(titles.flex, '1 1 0');
    assert.match(titles['min-width'], /^[4-6](\.\d+)?ch$/);
    const status = rules(css, '#status');
    assert.equal(status.flex, '0 1 auto');
    assert.equal(status['min-width'], '0');
    assert.equal(status['max-width'], undefined, 'no cap: "Active" is not cut at 245-500 px');
    const chip = rules(css, '.chip');
    assert.equal(chip['min-width'], '0');
    assert.equal(chip['max-width'], '100%');
    const text = rules(css, '.chip .ct');
    assert.equal(text['text-overflow'], 'ellipsis');
    assert.equal(text.overflow, 'hidden');
    // Under the threshold the pill shows its dot only, its text hidden visually but still read out.
    const narrow = rules(css, '#status .ct', true);
    assert.equal(narrow.position, 'absolute');
    assert.equal(narrow['clip-path'], 'inset(50%)');
    assert.notEqual(narrow.display, 'none');
  }
  const mini = ReverseProxyMiniCard.CSS;
  // The title row: the whole title, the pill right after it at its natural width (placed by _fitPill).
  assert.equal(rules(mini, '.trow .name').flex, '0 1 auto');
  assert.equal(rules(mini, '.trow #status').flex, 'none');
  assert.match(rules(mini, '.zoom').flex, /^none$/);
});

test('the mini card keeps the full card\'s 40 px logo; only a narrow card makes it smaller', () => {
  const mini = ReverseProxyMiniCard.CSS;
  assert.equal(rules(mini, '.logo').width, '40px');
  assert.equal(rules(mini, '.mini .logo').width, undefined, 'no mini-only logo size');
  assert.equal(rules(mini, '.mini .logo').height, undefined, 'no mini-only logo size');
  assert.equal(rules(mini, '.mini .logo', 200).width, '28px', 'the narrow breakpoint still shrinks it');
});

test('the status pill carries its text as a title, and says unavailable rather than inactive', () => {
  const card = makeCard();
  assert.match(card._statusChip('on'), /class="chip ok" title="Active"><span class="dot"><\/span><span class="ct">Active<\/span>/);
  assert.match(card._statusChip('off'), /class="chip crit" title="Inactive"/);
  for (const state of ['unavailable', 'unknown', undefined]) {
    const html = card._statusChip(state);
    assert.match(html, /class="chip idle" title="Unavailable"/);
    assert.doesNotMatch(html, /Inactive/);
  }
  card._hass.locale.language = 'pl';
  assert.match(card._statusChip('unavailable'), /title="Niedostępny"/);
});

test('control tile labels break at a soft hyphen, never in the middle of a word', () => {
  assert.notEqual(rules(ReverseProxyCard.CSS, '.cl')['overflow-wrap'], 'anywhere');
  // The label takes the free height: the On / Off lines of the three tiles line up.
  assert.equal(rules(ReverseProxyCard.CSS, '.cl').flex, '1 0 auto');
  // A 245 px card leaves about 60 px of text per tile: 11 letters at 11 px. Longer words need a break point.
  for (const [lang, strings] of Object.entries(ReverseProxyCard.I18N)) {
    for (const key of ['httpsRedirect', 'port80', 'devMode']) {
      for (const word of strings[key].split(/[\s-]/)) {
        const parts = word.split('­');
        assert.ok(parts.every((p) => [...p].length <= 11), `${lang}.${key}: "${word}" needs a soft hyphen`);
      }
    }
  }
  // The soft hyphen never shows in a single-line text (mini chip, tooltip).
  assert.equal(ReverseProxyCard.I18N.it.httpsRedirect.replace('­', ''), 'Reindirizzamento HTTPS');
});

test('a rule row gives way on its target first, down to about four characters, before the domain', () => {
  const right = rules(ReverseProxyCard.CSS, '.row-right:has(> .row-sub)');
  assert.equal(right.flex, '1 1 auto');
  assert.equal(right['min-width'], undefined, 'the row end keeps its automatic minimum (target 4ch + button)');
  const sub = rules(ReverseProxyCard.CSS, '.row-sub');
  assert.equal(sub.width, '0');
  assert.equal(sub['flex-grow'], '1');
  assert.equal(sub['min-width'], '4ch');
  assert.equal(sub['max-width'], 'max-content');
  // The redirect code (→ 301) keeps its own width.
  const code = rules(ReverseProxyCard.CSS, '.row-sub.row-code');
  assert.equal(code.width, 'auto');
  assert.equal(code['flex-grow'], '0');
});

// A card with the three controls and a fake callService recording the calls.
function controlCard(over = {}) {
  const states = {};
  for (const suffix of ['redirection_https', 'ecoute_port_80', 'mode_developpement']) {
    const on = suffix !== 'mode_developpement';
    states[`binary_sensor.${PREFIX}_${suffix}`] = { state: on ? 'on' : 'off', attributes: {} };
    states[`switch.${PREFIX}_${suffix}`] = { state: on ? 'on' : 'off', attributes: {} };
  }
  for (const [id, state] of Object.entries(over)) states[id] = { state, attributes: {} };
  const card = makeCard(states);
  card.calls = [];
  card._hass.callService = (domain, service, data) => {
    card.calls.push(`${domain}.${service} ${data.entity_id ?? `${data.domain}=${data.enable}`}`);
    return Promise.resolve();
  };
  return card;
}

test('turning port 80 off asks first; turning it on, and the other controls, act at once', () => {
  const card = controlCard();
  card._onCtrl('ctrl-port80');
  assert.deepEqual(card.calls, [], 'no call before the confirmation');
  assert.equal(card._confirm.text, ReverseProxyCard.I18N.en.confirmPort80Off.replace('{proxy}', 'Zoraxy'));
  assert.deepEqual({ ...card._confirm.from }, { id: 'ctrl-port80' });
  const { run } = card._confirm;
  card._closeConfirm();
  run();
  assert.deepEqual(card.calls, [`homeassistant.turn_off switch.${PREFIX}_ecoute_port_80`]);

  // Turning on, HTTPS redirect off and dev mode on: one click, no popup.
  const other = controlCard({ [`switch.${PREFIX}_ecoute_port_80`]: 'off', [`binary_sensor.${PREFIX}_ecoute_port_80`]: 'off' });
  for (const id of ['ctrl-port80', 'ctrl-https', 'ctrl-devmode']) other._onCtrl(id);
  assert.equal(other._confirm, undefined);
  assert.deepEqual(other.calls, [
    `homeassistant.turn_on switch.${PREFIX}_ecoute_port_80`,
    `homeassistant.turn_off switch.${PREFIX}_redirection_https`,
    `homeassistant.turn_on switch.${PREFIX}_mode_developpement`,
  ]);
});

test('the confirmed "turn port 80 off" never turns it on, even if it went off meanwhile (action frozen at the request)', () => {
  const card = controlCard();
  card._onCtrl('ctrl-port80');
  // An automation or the Zoraxy UI turns port 80 off while the popup is open.
  for (const id of [`switch.${PREFIX}_ecoute_port_80`, `binary_sensor.${PREFIX}_ecoute_port_80`]) {
    card._hass.states[id] = { state: 'off', attributes: {} };
  }
  const { run } = card._confirm;
  card._closeConfirm();
  run();
  assert.deepEqual(card.calls, [`homeassistant.turn_off switch.${PREFIX}_ecoute_port_80`]);
  assert.ok(!card.calls.some((c) => c.includes('turn_on')), 'never turn_on');
});

test('a direct control click sends the service decided at the click (turn_on / turn_off, never a re-read toggle)', async () => {
  const card = controlCard();
  card._onCtrl('ctrl-https');
  card._onCtrl('ctrl-devmode');
  // Even if the state flips before the call resolves, the decided service is kept.
  assert.deepEqual(card.calls, [
    `homeassistant.turn_off switch.${PREFIX}_redirection_https`,
    `homeassistant.turn_on switch.${PREFIX}_mode_developpement`,
  ]);
  // A failing call is only logged (HA shows the toast).
  card._hass.callService = () => Promise.reject(new Error('boom'));
  const warn = console.warn;
  console.warn = () => {};
  try {
    await card._setSwitch(`switch.${PREFIX}_redirection_https`, true);
  } finally {
    console.warn = warn;
  }
});

test('cancelling the confirmation does nothing, and a double click on its button does not act twice', () => {
  const card = controlCard();
  card._onCtrl('ctrl-port80');
  card._closeConfirm();
  assert.equal(card._confirm, null);
  // The second click of a double click lands on the tile under the popup: ignored.
  card._onCtrl('ctrl-port80');
  assert.equal(card._confirm, null);
  assert.deepEqual(card.calls, []);
  card._confirmClosedAt = Date.now() - ReverseProxyCard.CONFIRM_GUARD_MS - 1;
  card._onCtrl('ctrl-port80');
  assert.ok(card._confirm, 'a later click asks again');
});

test('a click outside the card closes the confirmation without acting', () => {
  const card = controlCard();
  card._onCtrl('ctrl-port80');
  card.connectedCallback();
  card._onOutside({ composedPath: () => [] });
  assert.equal(card._confirm, null);
  assert.deepEqual(card.calls, []);
});

test('folding: a tap elsewhere (pointer), not a drag that ends outside; leaving the page folds back too', () => {
  const card = controlCard();
  card.connectedCallback();
  card._onCtrl('ctrl-port80');
  // Pressed in the card and released outside of it (a slider dragged out): nothing closes.
  card._outside.tap({ composedPath: () => [card] });
  assert.ok(card._confirm);
  // A tap on a spot that sends no click (iOS): the pointer alone closes it, without acting.
  card._outside.tap({ composedPath: () => [] });
  assert.equal(card._confirm, null);
  assert.deepEqual(card.calls, []);
  // A section left unfolded comes back folded once the card is back on the page.
  card._setSection('certs', true);
  card.disconnectedCallback();
  card.connectedCallback();
  assert.equal(card._sectionOpen.certs, false);
  card.disconnectedCallback();
  // The mini card goes back to its compact view, on a tap elsewhere and when it leaves the page.
  const mini = makeCard(card._hass.states, ReverseProxyMiniCard);
  mini.connectedCallback();
  mini._zoomed = true;
  mini._unzoom.tap({ composedPath: () => [] });
  assert.equal(mini._zoomed, false);
  mini._zoomed = true;
  mini.disconnectedCallback();
  assert.equal(mini._zoomed, false);
});

test('no rewrite under a press: drawn once released; focus kept for the keyboard only', async () => {
  const card = controlCard();
  let renders = 0;
  card._render = () => renders++;
  card.hass = { ...card._hass };
  assert.equal(renders, 1);
  card._onPressStart();
  card.hass = { ...card._hass, states: { ...card._hass.states, [`switch.${PREFIX}_mode_developpement`]: { state: 'on', attributes: {} } } };
  assert.equal(renders, 1, 'no rewrite under the pointer');
  card._onPressEnd();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(renders, 2, 'drawn once released');
  assert.equal(card._pressing, false);
  // After a pointer press no focus is put back on a rewrite; after a key it is.
  delete card._render;
  let spots = 0;
  card._focusKey = () => (spots++, null);
  card._draw = () => {};
  card._render();
  assert.equal(spots, 0, 'pointer: focus not kept');
  card.shadowRoot.listeners.keydown({ key: 'Tab' });
  card._render();
  assert.equal(spots, 1, 'keyboard: focus kept');
});

test('disabling a proxy rule asks first; enabling it acts at once', async () => {
  const card = controlCard();
  const btn = (domain, enabled) => ({ dataset: { ruleDomain: domain, ruleEnabled: String(enabled) }, disabled: false, focus() {} });
  const on = btn('nas.example.org', true);
  card.shadowRoot.querySelectorAll = (sel) => (sel === '.rule-btn' ? [on] : []);
  card._onRule(on);
  assert.deepEqual(card.calls, []);
  assert.equal(card._confirm.text, 'Disable the proxy rule for nas.example.org? The service will no longer be reachable through Zoraxy.');
  const { run } = card._confirm;
  card._closeConfirm();
  await run();
  assert.deepEqual(card.calls, ['reverse_proxy.toggle_proxy_rule nas.example.org=false']);
  clearTimeout(card._refreshTimer);

  card._confirmClosedAt = 0;
  card.calls = [];
  await card._onRule(btn('off.example.org', false));
  assert.equal(card._confirm, null);
  assert.deepEqual(card.calls, ['reverse_proxy.toggle_proxy_rule off.example.org=true']);
  clearTimeout(card._refreshTimer);
});

test('a rule toggle targets the card\'s instance and shows a failure in a toast', async () => {
  const card = registryCard();
  card._hass.devices = { dev1: { id: 'dev1', primary_config_entry: 'entry1', config_entries: ['entry1'] } };
  const sent = [];
  card._hass.callService = (domain, service, data, _target, notify) => {
    sent.push({ domain, service, data: { ...data }, notify });
    return Promise.resolve();
  };
  const btn = { dataset: {}, disabled: false };
  await card._toggleRule('app.proxy_one.org', false, btn);
  clearTimeout(card._refreshTimer);
  assert.deepEqual(sent[0].data, { domain: 'app.proxy_one.org', enable: true, config_entry_id: 'entry1' });
  assert.equal(sent[0].notify, false, 'the card shows the error, not a second toast');

  const toasts = [];
  card.dispatchEvent = (ev) => toasts.push(ev);
  card._render = () => {};
  card._hass.callService = () => Promise.reject(new Error('Zoraxy: could not change the rule'));
  const error = console.error;
  console.error = () => assert.fail('no console.error');
  try {
    await card._toggleRule('app.proxy_one.org', false, btn);
  } finally {
    console.error = error;
  }
  assert.equal(toasts.length, 1);
  assert.equal(toasts[0].type, 'hass-notification');
  assert.equal(toasts[0].detail.message, 'Zoraxy: could not change the rule');
  assert.equal(btn.disabled, false);
});

test('non-admin users see the rules\' state on disabled buttons and cannot toggle them', () => {
  const card = registryCard();
  card._sectionOpen.rules = true;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /class="icon-btn rule-btn[^"]*"[^>]*title=/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /rule-btn[^>]*\sdisabled/);

  card._hass = { ...card._hass, user: { is_admin: false } };
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /rule-btn[^>]*\sdisabled>/);
  assert.doesNotMatch(html, /title="(Disable|Enable)"/);
  card._onRule({ dataset: { ruleDomain: 'app.proxy_one.org', ruleEnabled: 'false' }, disabled: true });
  assert.deepEqual(card.calls, []);
  assert.equal(card._confirm ?? null, null);
  const key = card._key();
  card._hass.user.is_admin = true;
  assert.notEqual(card._key(), key, 'the admin flag re-renders');
});

test('the confirmation text is escaped (a rule domain comes from Zoraxy)', () => {
  const card = controlCard();
  card._confirm = { text: '<img src=x onerror=alert(1)>', ok: 'OK' };
  const html = card._confirmHtml();
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /role="dialog" aria-modal="true"/);
  assert.match(html, /data-action="confirm_cancel">Cancel</);
});

test('unavailable or unknown controls say so, are disabled and do nothing', () => {
  for (const [id, state] of [
    [`switch.${PREFIX}_ecoute_port_80`, 'unavailable'],
    [`binary_sensor.${PREFIX}_ecoute_port_80`, 'unknown'],
  ]) {
    const card = controlCard({ [id]: state });
    assert.equal(card._ctrlState('ctrl-port80'), null);
    card._onCtrl('ctrl-port80');
    assert.equal(card._confirm, undefined);
    assert.deepEqual(card.calls, []);
    card._render();
    const tile = card.shadowRoot.innerHTML.match(/<button class="ctrl[^"]*" id="ctrl-port80"[\s\S]*?<\/button>/)[0];
    assert.match(tile, / disabled>/);
    assert.match(tile, /<span class="cs">Unavailable<\/span>/);
    assert.doesNotMatch(tile, />Off</);
  }
  // A missing switch entity (older install, wrong prefix) is unavailable too.
  const card = controlCard();
  delete card._hass.states[`switch.${PREFIX}_mode_developpement`];
  assert.equal(card._ctrlState('ctrl-devmode'), null);
  // The others still work.
  assert.equal(card._ctrlState('ctrl-https'), 'on');
});

test('an unavailable rules sensor is not shown as "no rule"', () => {
  const card = makeCard({ [`sensor.${PREFIX}_regles_proxy`]: { state: 'unavailable', attributes: {} } });
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /Proxy rules \(–\)/);
  assert.match(html, /Redirections \(–\)/);
  assert.doesNotMatch(html, /No rule configured|No redirect configured|\(0\)/);
  // Known and empty: "no rule" again.
  const empty = makeCard({ [`sensor.${PREFIX}_regles_proxy`]: { state: '0', attributes: { rules: [], redirects: [] } } });
  empty._render();
  assert.match(empty.shadowRoot.innerHTML, /Proxy rules \(0\)[\s\S]*No rule configured/);
});

test('the mini card does not report "HTTPS redirect off" when the sensor is unavailable', () => {
  for (const state of ['unavailable', 'unknown']) {
    const html = makeCard({ [`binary_sensor.${PREFIX}_redirection_https`]: { state, attributes: {} } }, ReverseProxyMiniCard)._miniChips();
    assert.doesNotMatch(html, /HTTPS redirect/);
  }
  const off = makeCard({ [`binary_sensor.${PREFIX}_redirection_https`]: { state: 'off', attributes: {} } }, ReverseProxyMiniCard)._miniChips();
  assert.match(off, /HTTPS redirect Off/);
});

test('the renew button of an unavailable certificate button entity is disabled', () => {
  const states = {
    [`sensor.${PREFIX}_cert_a_example`]: { state: isoInDays(40), attributes: { domain: 'a.example' } },
    [`sensor.${PREFIX}_cert_b_example`]: { state: isoInDays(40), attributes: { domain: 'b.example' } },
    // Never pressed: "unknown", still usable.
    [`button.${PREFIX}_renouveler_a_example`]: { state: 'unknown', attributes: {} },
    [`button.${PREFIX}_renouveler_b_example`]: { state: 'unavailable', attributes: {} },
  };
  const html = makeCard(states)._buildCerts();
  assert.match(html, /data-entity="button\.zoraxy_reverse_proxy_zoraxy_renouveler_a_example" title="Renew">/);
  assert.match(html, /data-entity="button\.zoraxy_reverse_proxy_zoraxy_renouveler_b_example" title="Renew" disabled>/);
});

test('both cards set their language on ha-card (hyphenation, screen readers)', () => {
  for (const Cls of [ZoraxyCard, ReverseProxyMiniCard]) {
    const card = makeCard({}, Cls);
    card._hass.locale.language = 'sr-Latn';
    card._render();
    assert.match(card.shadowRoot.innerHTML, /<ha-card lang="sr-Latn">/);
  }
});

test('the card keeps a natural width in an inline-block, without a minimum width in a "1fr 1fr" grid', () => {
  // A size container (container-type: inline-size) ignores its content's width: without help it falls to its
  // padding (~24 px) in an inline-block or a grid "auto" column. contain-intrinsic-inline-size or a min-width in
  // px would fix that but become a minimum: in a "1fr 1fr" grid (layout-card, grid or horizontal stack), wrapped
  // or not, the card then refuses to shrink and overflows (measured 316-500 px).
  for (const css of [ReverseProxyCard.CSS, ReverseProxyMiniCard.CSS]) {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(clean, /contain-intrinsic/);
    assert.equal(rules(css, 'ha-card')['container-type'], 'inline-size');
    assert.equal(rules(css, ':host')['min-width'], '0');
    // An empty, zero-height grid whose only column is minmax(0, W): max-content W, min-content 0.
    const before = rules(css, ':host::before');
    assert.equal(before.display, 'grid');
    assert.equal(before.height, '0');
    assert.equal(before['grid-template-columns'], 'minmax(0, var(--zx-natural-width))');
  }
  assert.equal(rules(ReverseProxyCard.CSS, ':host')['--zx-natural-width'], '360px');
  assert.equal(rules(ReverseProxyMiniCard.CSS, ':host')['--zx-natural-width'], '300px');
});

test('narrow card (4 columns on a phone): the controls stack label and state, a row keeps its domain', () => {
  const css = ReverseProxyCard.CSS;
  // ≤ 200 px: icon, then the label with its state under it; the state never squeezes the label.
  const ctrl = rules(css, '.ctrl', 200);
  assert.equal(ctrl.display, 'grid');
  assert.equal(ctrl['grid-template-columns'], 'auto minmax(0, 1fr)');
  assert.equal(rules(css, '.ctrl .icon', 200)['grid-row'], 'span 2');
  assert.equal(rules(css, '.ctrl .cs', 200)['max-width'], '100%');
  assert.equal(rules(css, '.ctrl .cs', 200).overflow, undefined, 'the state is never cut');
  // Under its domain (see the next test), the rule's target gives way completely to the buttons.
  assert.equal(rules(css, '.row-sub', 200)['min-width'], '0');
  // ≤ 150 px: label and state take the whole tile.
  assert.equal(rules(css, '.ctrl', 150)['grid-template-columns'], 'minmax(0, 1fr)');
  assert.equal(rules(css, '.ctrl .icon', 150).display, 'none');
  // ≤ 260 px: tighter header gaps, so a long status keeps its whole text beside the title and detail button.
  assert.equal(rules(css, '.header', 260).gap, '6px');
});

test('a rule or redirect row wraps up to 200 px, so its target keeps a visible width on a phone', () => {
  const css = ReverseProxyCard.CSS;
  // 151-200 px (the full card at 6 columns on a phone, the zoomed mini card at 160 px): without the wrap the
  // domain took the whole line and the target fell to 0 px. The domain gets its own line, the target and the
  // buttons go under it, exactly as at 150 px and below.
  assert.equal(rules(css, '.row', 200)['flex-wrap'], 'wrap');
  assert.equal(rules(css, '.row-left', 200).flex, '1 0 100%');
  assert.equal(rules(css, '.row-right', 200)['margin-left'], 'auto');
  // Above 200 px the row stays on one line.
  assert.equal(rules(css, '.row')['flex-wrap'], undefined);
});

test('every focus given back by the card does not scroll the page (preventScroll)', () => {
  const calls = [...source.matchAll(/\.focus\(([^)]*)\)/g)].map((m) => m[1]);
  assert.ok(calls.length >= 4);
  for (const arg of calls) assert.match(arg, /^\{ preventScroll: true \}$/, `.focus(${arg})`);
});

test('the mini card detail button keeps the focus through a state update, without scrolling', () => {
  const made = [];
  const createElement = context.document.createElement;
  context.document.createElement = () => {
    const b = { dataset: {}, attrs: {}, listeners: {}, setAttribute(a, v) { this.attrs[a] = v; },
      addEventListener(t, f) { this.listeners[t] = f; } };
    made.push(b);
    return b;
  };
  try {
    const card = makeCard({}, ReverseProxyMiniCard, {});
    const head = { appendChild() {} };
    card.shadowRoot.querySelector = (sel) => (sel === '.head, .header' ? head : null);
    card._addZoom();
    const [button] = made;
    assert.equal(button.className, 'zoom');
    assert.equal(button.dataset.action, 'zoom');
    assert.ok(ReverseProxyCard.FOCUS_ATTRS.includes('data-action'));
    // A hass update redraws the card: the new detail button gets the focus back, without scrolling.
    const el = (attrs) => ({ classList: ['zoom'], getAttribute: (a) => attrs[a] ?? null, args: null, focus(arg) { this.args = arg; } });
    card.shadowRoot.activeElement = el({ 'data-action': 'zoom' });
    const key = card._focusKey();
    assert.deepEqual({ ...key }, { cls: 'zoom', attr: 'data-action', value: 'zoom' });
    card.shadowRoot.activeElement = null;
    const fresh = el({ 'data-action': 'zoom' });
    card.shadowRoot.querySelectorAll = (sel) => (sel === '[data-action]' ? [fresh] : []);
    card._restoreFocus(key);
    assert.deepEqual({ ...fresh.args }, { preventScroll: true });
    // Keyboard use of the button (no click count): the focus goes to the new button, without scrolling.
    card._render = () => {};
    const next = el({});
    card.shadowRoot.querySelector = (sel) => (sel === '.zoom' ? next : null);
    button.listeners.click({ detail: 0, stopPropagation() {} });
    assert.deepEqual({ ...next.args }, { preventScroll: true });
  } finally {
    context.document.createElement = createElement;
  }
});

test('a redraw gives the focus back to the same control', () => {
  const card = makeCard();
  const el = (cls, attrs) => ({ classList: cls.split(' '), getAttribute: (a) => attrs[a] ?? null, focused: false, focus() { this.focused = true; } });
  card.shadowRoot.activeElement = el('ctrl ok', { id: 'ctrl-port80' });
  const key = card._focusKey();
  // After the redraw nothing has the focus; the tile is now "idle" (its state changed).
  card.shadowRoot.activeElement = null;
  const header = el('sec-header', { 'data-id': 'controls' });
  const tile = el('ctrl idle', { id: 'ctrl-port80' });
  card.shadowRoot.querySelectorAll = (sel) => (sel === '[id]' ? [tile] : [header]);
  card._restoreFocus(key);
  assert.equal(tile.focused, true);
  // Nothing focused before: nothing to restore.
  assert.equal(card._focusKey(), null);
});

// ── Entities from the registry, several instances, upstream health ───────────

// Two Zoraxy devices whose entities were renamed: only the registry (platform, device, translation key) finds them.
function registryCard(config = {}, Cls = ReverseProxyCard) {
  const entities = {};
  const states = {};
  const add = (id, device, key, state, attributes = {}) => {
    entities[id] = { entity_id: id, platform: 'reverse_proxy', device_id: device, translation_key: key };
    states[id] = { entity_id: id, state, attributes };
  };
  for (const [dev, name, rules, port] of [['dev1', 'proxy_one', '3', '443'], ['dev2', 'proxy_two', '7', '8443']]) {
    add(`sensor.${name}_rules`, dev, 'proxy_rules', rules, {
      rules: [{ domain: `app.${name}.org`, target: '10.0.0.2:80', enabled: true }, { domain: `ok.${name}.org`, target: '10.0.0.3:80', enabled: true }],
      redirects: [],
    });
    add(`sensor.${name}_active`, dev, 'active_rules', rules);
    add(`sensor.${name}_certs`, dev, 'tls_certificates', '1');
    add(`sensor.${name}_port`, dev, 'inbound_port', port);
    add(`binary_sensor.${name}_running`, dev, 'proxy_running', 'on');
    add(`binary_sensor.${name}_https`, dev, 'https_redirect', 'on');
    add(`switch.${name}_https`, dev, 'https_redirect', 'on');
    add(`binary_sensor.${name}_port80`, dev, 'port_80', 'on');
    add(`switch.${name}_port80`, dev, 'port_80', 'on');
    add(`binary_sensor.${name}_dev`, dev, 'development_mode', 'off');
    add(`switch.${name}_dev`, dev, 'development_mode', 'off');
    add(`sensor.${name}_cert_a`, dev, 'certificate', isoInDays(3), { domain: `a.${name}.org` });
    add(`binary_sensor.${name}_cert_a_expiring`, dev, 'certificate_expiring', 'on', { domain: `a.${name}.org` });
    add(`button.${name}_renew_a`, dev, 'renew', 'unknown', { domain: `a.${name}.org` });
    add(`binary_sensor.${name}_up_app`, dev, 'upstream_problem', 'on', { domain: `app.${name}.org` });
    add(`binary_sensor.${name}_up_ok`, dev, 'upstream_problem', 'off', { domain: `ok.${name}.org` });
  }
  // Another integration's entity on the page is ignored.
  entities['sensor.other'] = { entity_id: 'sensor.other', platform: 'other', device_id: 'dev3', translation_key: 'proxy_rules' };
  const card = new Cls();
  card._config = config;
  card._hass = { states, entities, locale: { language: 'en' } };
  card.calls = [];
  card._hass.callService = (domain, service, data) => {
    card.calls.push(`${domain}.${service} ${data.entity_id}`);
    return Promise.resolve();
  };
  return card;
}

test('entities are found in the registry by device and translation key, whatever their ids', () => {
  const card = registryCard();
  assert.equal(card._eid('sensor.proxy_rules'), 'sensor.proxy_one_rules');
  assert.equal(card._eid('switch.port_80'), 'switch.proxy_one_port80');
  assert.ok(card._entityIds().every((id) => id.includes('proxy_one')));
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /<div class="mv">443<\/div>/);
  assert.match(html, /Proxy rules \(2\)/);
  // The certificate row finds its renew button and expiring sensor by their domain attribute.
  assert.match(html, /a\.proxy_one\.org/);
  assert.match(html, /data-entity="button\.proxy_one_renew_a"/);
  card._onCtrl('ctrl-devmode');
  assert.deepEqual(card.calls, ['homeassistant.turn_on switch.proxy_one_dev']);
});

test('the device option picks another Zoraxy instance', () => {
  const card = registryCard({ device: 'dev2' });
  assert.equal(card._eid('sensor.inbound_port'), 'sensor.proxy_two_port');
  card._render();
  assert.match(card.shadowRoot.innerHTML, /<div class="mv">8443<\/div>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /proxy_one/);
  // The default picks the device of the entity named after the prefix (the first install keeps its 1.4.x ids).
  const named = registryCard();
  named._hass.entities[`sensor.${PREFIX}_regles_proxy`] = { entity_id: `sensor.${PREFIX}_regles_proxy`, platform: 'reverse_proxy', device_id: 'dev2', translation_key: 'x' };
  assert.equal(named._eid('sensor.inbound_port'), 'sensor.proxy_two_port');
  assert.throws(() => new ReverseProxyCard().setConfig({ device: 3 }), /device/);
});

test('without the registry (or without any Zoraxy entity in it) the ids come from the prefix', () => {
  const card = makeCard();
  assert.equal(card._eid('sensor.proxy_rules'), `sensor.${PREFIX}_regles_proxy`);
  assert.equal(card._eid('binary_sensor.port_80'), `binary_sensor.${PREFIX}_ecoute_port_80`);
  card._hass.entities = { 'sensor.x': { entity_id: 'sensor.x', platform: 'other', device_id: 'd' } };
  assert.equal(card._eid('switch.development_mode'), `switch.${PREFIX}_mode_developpement`);
});

test('a rule whose upstream is down gets a badge; the mini card counts them', () => {
  const card = registryCard();
  const rows = card._buildRules(card._attr('sensor.proxy_one_rules', 'rules')).split('<div class="row">');
  assert.match(rows.find((r) => r.includes('app.proxy_one.org')), /up-badge[^>]*title="Upstream down \(Zoraxy uptime monitor\)"[\s\S]*>Down</);
  assert.doesNotMatch(rows.find((r) => r.includes('ok.proxy_one.org')), /up-badge/);
  const mini = registryCard({}, ReverseProxyMiniCard)._miniChips();
  assert.match(mini, /data-entity="binary_sensor\.proxy_one_up_app"[^>]*>[\s\S]*Upstreams down: 1/);
  // Found from the prefix too.
  const legacy = makeCard({
    [`sensor.${PREFIX}_regles_proxy`]: { state: '1', attributes: { rules: [{ domain: 'x.org', target: 't', enabled: true }] } },
    [`binary_sensor.${PREFIX}_upstream_x_org`]: { state: 'on', attributes: { domain: 'x.org' } },
  });
  assert.match(legacy._buildRules(legacy._attr(`sensor.${PREFIX}_regles_proxy`, 'rules')), /up-badge/);
});

test('the editors offer the reverse proxy device picker', () => {
  const field = ReverseProxyCardEditor.SCHEMA.find((f) => f.name === 'device');
  assert.equal(field.selector.device.integration, 'reverse_proxy');
  assert.ok(ReverseProxyMiniCardEditor.SCHEMA.some((f) => f.name === 'device'));
});

test('the header icon links to the Zoraxy web interface, tinted with the status; the title is plain text', () => {
  const card = registryCard();
  card._config = { ...card._config, proxy_url: 'http://zoraxy.local:8000' };
  card._render();
  let html = card.shadowRoot.innerHTML;
  assert.match(html, /<a class="brand-link" href="http:\/\/zoraxy\.local:8000" target="_blank" rel="noopener noreferrer" title="Open the Zoraxy web interface"/);
  // Running, with one upstream down (registryCard): amber.
  assert.match(html, /<span class="logo warn" aria-hidden="true"><svg viewBox="0 0 24 24">/);
  assert.match(html, /<span class="badge"><svg viewBox="0 0 512 512"/);
  assert.match(html, /<span class="name">Zoraxy<\/span>/);
  assert.doesNotMatch(html, /<a class="name"/);
  // Without a URL: the icon alone, no link; the proxy stopped turns it red.
  card._config = { ...card._config, proxy_url: '' };
  const running = card._hass.states['binary_sensor.proxy_one_running'];
  card._hass = { ...card._hass, states: { ...card._hass.states, 'binary_sensor.proxy_one_running': { ...running, state: 'off' } } };
  card._render();
  html = card.shadowRoot.innerHTML;
  assert.doesNotMatch(html, /<a class="brand-link"/);
  assert.match(html, /<span class="logo crit"/);
});

// ── Several reverse proxies ──────────────────────────────────────────────────
// A Traefik device: Home Assistant's default ids, a read-only API (no controls, no certificates, no rule toggle).
function traefikCard(Cls = ReverseProxyCard, config = {}) {
  const entities = {};
  const states = {};
  const add = (id, key, state, attributes = {}) => {
    entities[id] = { entity_id: id, platform: 'reverse_proxy', device_id: 'devT', translation_key: key };
    states[id] = { entity_id: id, state, attributes };
  };
  const T = 'traefik_reverse_proxy';
  add(`binary_sensor.${T}_proxy_running`, 'proxy_running', 'on', { proxy_type: 'traefik', features: ['middlewares', 'redirects', 'version'] });
  add(`binary_sensor.${T}_tls_enabled`, 'tls_enabled', 'on');
  add(`sensor.${T}_proxy_rules`, 'proxy_rules', '2', {
    rules: [{ domain: 'ha.example.org', target: 'http://10.0.0.2:8123', enabled: true }, { domain: 'nas.example.org', target: 'http://10.0.0.3:9999', enabled: false }],
    redirects: [{ RedirectURL: 'redirect-to-https', TargetURL: 'https://…', StatusCode: 301 }],
  });
  add(`sensor.${T}_active_rules`, 'active_rules', '1');
  add(`sensor.${T}_middlewares`, 'middlewares', '4');
  add(`sensor.${T}_inbound_port`, 'inbound_port', '443');
  add(`sensor.${T}_version`, 'version', '3.3.6');
  add(`binary_sensor.${T}_nas_example_org_upstream`, 'upstream_problem', 'on', { domain: 'nas.example.org' });
  const card = new Cls();
  card._config = config;
  card._hass = { states, entities, locale: { language: 'en' }, user: { is_admin: true } };
  return card;
}

test('a Traefik device: brand name and mark, no controls or certificates, rules shown read-only', () => {
  const card = traefikCard();
  assert.equal(card._proxyType(), 'traefik');
  assert.equal(card._t('openProxy'), 'Open the Traefik web interface');
  card._sectionOpen.rules = true;
  card._render();
  const html = card.shadowRoot.innerHTML.split('</style>')[1];
  assert.match(html, /<span class="name">Traefik<\/span>/);
  assert.match(html, /<span class="badge"><svg viewBox="2.67 10.17 123.05 110.77"/);
  assert.match(html, /<div class="mv">4<\/div><div class="ml">Middlewares<\/div>/);
  assert.doesNotMatch(html, /Certs/);
  assert.doesNotMatch(html, /data-id="controls"/);
  assert.doesNotMatch(html, /data-id="certs"/);
  assert.match(html, /data-id="rules"/);
  assert.match(html, /data-id="redirects"/);
  // The rule's state is a plain chip, not a toggle button; the upstream badge still shows.
  assert.doesNotMatch(html, /rule-btn/);
  assert.match(html, /<span class="chip rule-state ok"><span class="dot"><\/span>On<\/span>/);
  assert.match(html, /<span class="chip rule-state crit"><span class="dot"><\/span>Off<\/span>/);
  assert.match(html, /up-badge[^>]*title="Upstream down \(Traefik uptime monitor\)"/);
  assert.equal(card.getCardSize(), 2 + 2 + 1);
});

test('the Traefik mini card shows middlewares and the version, no certificate or control chips', () => {
  const mini = traefikCard(ReverseProxyMiniCard)._miniChips();
  assert.match(mini, /1\/2 rules/);
  assert.match(mini, /Upstreams down: 1/);
  assert.match(mini, /4 Middlewares/);
  assert.match(mini, /Port 443/);
  assert.match(mini, /v3\.3\.6/);
  assert.doesNotMatch(mini, /certs|HTTPS redirect|Dev mode/);
});

// A HAProxy device: its backends and their health, a version, and a port only when its listeners are told (#109).
function haproxyCard(Cls = ReverseProxyCard, port = 'unknown') {
  const entities = {};
  const states = {};
  const add = (id, key, state, attributes = {}) => {
    entities[id] = { entity_id: id, platform: 'reverse_proxy', device_id: 'devH', translation_key: key };
    states[id] = { entity_id: id, state, attributes };
  };
  add('binary_sensor.haproxy_proxy_running', 'proxy_running', 'on', { proxy_type: 'haproxy', features: ['upstream_health', 'version'] });
  add('sensor.haproxy_proxy_rules', 'proxy_rules', '1', { rules: [{ domain: 'home', target: '10.0.0.2:8123', enabled: true }], redirects: [] });
  add('sensor.haproxy_active_rules', 'active_rules', '1');
  add('sensor.haproxy_inbound_port', 'inbound_port', port);
  add('sensor.haproxy_version', 'version', '3.0.5');
  add('binary_sensor.haproxy_home_upstream', 'upstream_problem', 'on', { domain: 'home' });
  const card = new Cls();
  card._config = {};
  card._hass = { states, entities, locale: { language: 'en' }, user: { is_admin: true } };
  return card;
}

test('a HAProxy device: its name, its rules and their health, no port it does not tell', () => {
  const card = haproxyCard();
  card._sectionOpen.rules = true;
  card._render();
  const html = card.shadowRoot.innerHTML.split('</style>').slice(1).join('');
  assert.match(html, /<span class="name">HAProxy<\/span>/);
  assert.match(html, /up-badge[^>]*title="Upstream down \(HAProxy uptime monitor\)"/);
  assert.doesNotMatch(html, /<div class="ml">Port</);
  assert.doesNotMatch(html, /data-id="(?:controls|certs|redirects)"|rule-btn/);
  const mini = haproxyCard(ReverseProxyMiniCard)._miniChips();
  assert.match(mini, /v3\.0\.5/);
  assert.doesNotMatch(mini, /Port/);
  assert.match(haproxyCard(ReverseProxyMiniCard, '443')._miniChips(), /Port 443/);
});

test('without a proxy type the entities are taken for Zoraxy, with every feature', () => {
  const card = registryCard();
  assert.equal(card._proxyType(), 'zoraxy');
  for (const f of ['controls', 'certificates', 'toggle_rules', 'redirects', 'access_rules']) assert.ok(card._has(f), f);
  assert.ok(!card._has('middlewares'));
  // The `features` attribute wins over the brand's defaults.
  card._hass.states['binary_sensor.proxy_one_running'].attributes.features = ['redirects'];
  assert.ok(!card._has('controls'));
});

test('every text names the proxy the card shows ({proxy}), the editor says both', () => {
  for (const [lang, texts] of Object.entries(ReverseProxyCard.I18N)) {
    for (const [key, text] of Object.entries(texts)) {
      assert.doesNotMatch(text, /Zoraxy|Traefik/, `${lang}.${key} names a proxy`);
    }
  }
  assert.equal(traefikCard()._t('ed_device'), 'Traefik device');
  const editor = new ReverseProxyCardEditor();
  editor.appendChild = () => {};
  context.document.createElement = () => ({ addEventListener() {} });
  editor._hass = { locale: { language: 'en' } };
  editor.setConfig({});
  assert.equal(editor._form.computeLabel({ name: 'device' }), 'Zoraxy / Traefik / Nginx Proxy Manager / HAProxy device');
});

test('zoraxy_url (up to 1.14.x) still gives the header link; the editor shows and saves it as proxy_url', () => {
  const card = registryCard({ zoraxy_url: 'http://old.local:8000' });
  assert.equal(card._url(), 'http://old.local:8000');
  const editor = new ReverseProxyCardEditor();
  editor.appendChild = () => {};
  context.document.createElement = () => ({ addEventListener() {} });
  editor._hass = { locale: { language: 'en' } };
  editor.setConfig({ zoraxy_url: 'http://old.local:8000' });
  assert.equal(editor._form.data.proxy_url, 'http://old.local:8000');
  assert.equal(editor._form.data.zoraxy_url, undefined);
  let sent;
  editor.dispatchEvent = (ev) => { sent = ev.detail.config; };
  editor._valueChanged({ stopPropagation() {}, detail: { value: { proxy_url: 'http://new.local:8000', zoraxy_url: 'http://old.local:8000' } } });
  assert.deepEqual({ ...sent }, { proxy_url: 'http://new.local:8000' });
});

test('the former card names are aliases of the new cards', () => {
  assert.ok(new ZoraxyCard() instanceof ReverseProxyCard);
  assert.ok(new ZoraxyMiniCard() instanceof ReverseProxyMiniCard);
  assert.match(source, /(?:customElements\.define|pickerDefine)\("reverse-proxy-card", ReverseProxyCard\)/);
  for (const tag of ['zoraxy-card', 'zoraxy-mini-card', 'zoraxy-card-editor', 'zoraxy-mini-card-editor']) {
    assert.match(source, new RegExp(`\\["${tag}", \\w+\\]`), tag);
  }
  // Only the new names are offered in the card picker.
  assert.deepEqual(context.window.customCards.map((c) => c.type), []);
  assert.match(source, /type: "reverse-proxy-card"/);
  assert.doesNotMatch(source, /type: "zoraxy-card"/);
});

// ── Illustrated header ────────────────────────────────────────────────────────

test('illustrated header: the picture and the icon follow the proxy state, the brand badge stays', () => {
  const card = registryCard();
  const states = card._hass.states;
  const set = (id, state) => {
    card._hass = { ...card._hass, states: { ...card._hass.states, [id]: { ...states[id], state } } };
  };
  const html = () => card.shadowRoot.innerHTML.split('</style>')[1];
  card._render();
  // Some routes down: amber icon, red dashed link, the Zoraxy badge on the icon; the expiring certificate turns the padlock red.
  assert.match(html(), /<div class="banner">/);
  assert.match(html(), /<svg class="rp-scene down"/);
  assert.match(html(), /class="rp-link crit"/);
  assert.match(html(), /rp-lock crit/);
  assert.match(html(), /<span class="logo warn"[^>]*>[\s\S]*?<span class="badge"><svg viewBox="0 0 512 512"/);
  // The status pill right after the title, in the icon's colour: the upstreams down while the proxy runs.
  assert.match(html(), /<div class="trow"><span class="name">[^<]*<\/span><span id="status"><span class="chip warn" title="Upstreams down: \d+">/);
  assert.match(html(), /class="rp-ground"/);
  // All routes up: green, packets flowing.
  set('binary_sensor.proxy_one_up_app', 'off');
  card._render();
  assert.match(html(), /<svg class="rp-scene ok"/);
  assert.doesNotMatch(html(), /rp-link crit/);
  assert.match(html(), /class="rp-pk"/);
  assert.match(html(), /<span class="logo ok"/);
  // Stopped: red, no traffic. Unavailable: grey.
  set('binary_sensor.proxy_one_running', 'off');
  card._render();
  assert.match(html(), /<svg class="rp-scene off"/);
  assert.doesNotMatch(html(), /rp-pk/);
  assert.match(html(), /<span class="logo crit"/);
  set('binary_sensor.proxy_one_running', 'unavailable');
  card._render();
  assert.match(html(), /<svg class="rp-scene idle"/);
  assert.match(html(), /<span class="logo idle"/);
});

test('illustrated header: night from illustration_theme, else the dark mode alone; illustration: false keeps the classic header', () => {
  const card = registryCard();
  card._render();
  assert.match(card.shadowRoot.innerHTML, /<div class="banner">/);
  // A light theme keeps the day picture after sunset; a dark theme takes the night one.
  card._hass = { ...card._hass, states: { ...card._hass.states, 'sun.sun': { state: 'below_horizon' } } };
  card._render();
  assert.match(card.shadowRoot.innerHTML, /<div class="banner">/);
  card._hass = { ...card._hass, themes: { darkMode: true } };
  card._render();
  assert.match(card.shadowRoot.innerHTML, /<div class="banner night">/);
  card._hass = { ...card._hass, themes: { darkMode: false } };
  card._config = { illustration_theme: 'day' };
  assert.equal(card._night(), false);
  card._config = { illustration_theme: 'night' };
  assert.equal(card._night(), true);
  card._config = {};
  card._hass = { ...card._hass, states: { ...card._hass.states, 'sun.sun': { state: 'unavailable' } }, themes: { darkMode: true } };
  assert.equal(card._night(), true);
  // The dark theme takes the night picture even while the sun is up; a light theme keeps the day; forced themes win.
  card._hass = { ...card._hass, states: { ...card._hass.states, 'sun.sun': { state: 'above_horizon' } }, themes: { darkMode: true } };
  assert.equal(card._night(), true);
  card._hass = { ...card._hass, themes: { darkMode: false } };
  assert.equal(card._night(), false);
  card._config = { illustration_theme: 'day' };
  card._hass = { ...card._hass, themes: { darkMode: true } };
  assert.equal(card._night(), false);
  card._config = { illustration_theme: 'night' };
  card._hass = { ...card._hass, themes: { darkMode: false } };
  assert.equal(card._night(), true);
  card._config = {};
  const key = card._key();
  card._hass = { ...card._hass, themes: { darkMode: true } };
  assert.notEqual(card._key(), key, 'the theme re-renders');
  card._config = { illustration: false };
  card._render();
  assert.doesNotMatch(card.shadowRoot.innerHTML.split("</style>")[1], /class="banner|rp-scene/);
  assert.match(card.shadowRoot.innerHTML, /<div class="header">/);
  assert.throws(() => card.setConfig({ illustration: 'yes' }), /illustration/);
  assert.throws(() => card.setConfig({ illustration_theme: 'dusk' }), /illustration_theme/);
});

test('illustrated mini card: banner with room for the detail button, the chips under it', () => {
  const mini = registryCard({}, ReverseProxyMiniCard);
  mini._render();
  const html = mini.shadowRoot.innerHTML;
  assert.match(html, /<div class="banner zoomable">/);
  assert.match(html, /<div class="rs-wrap"><div class="rs">/);
  mini._config = { zoom: false };
  mini._render();
  assert.match(mini.shadowRoot.innerHTML, /<div class="banner">/);
  for (const E of [ReverseProxyCardEditor, ReverseProxyMiniCardEditor]) {
    const names = E.schema((k) => k).map((f) => f.name);
    assert.ok(names.includes('illustration') && names.includes('illustration_theme'));
  }
});

// A measured layout stand-in for _fitPill: the title block (.titles) with its row (title + pill) in a banner whose
// ground strip starts at 80 px. Widths in px; `tall` makes the block run past the strip once the pill drops.
const fitLayout = ({ title, pill, row, tall = false, banner = true }) => {
  const rect = (o) => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, ...o });
  const classes = new Set();
  const name = { textContent: "x", width: title, getClientRects: () => [1] };
  const chip = { getBoundingClientRect: () => rect({ width: classes.has("pill-dot") ? 14 : pill }) };
  const trow = { querySelector: (s) => (s.includes(".name") ? name : chip), getBoundingClientRect: () => rect({ width: row }) };
  const ground = { getBoundingClientRect: () => rect({ top: 80 }) };
  const box = { getBoundingClientRect: () => rect({ top: 0, bottom: 90 }), querySelector: () => ground };
  const t = {
    classList: {
      add: (c) => classes.add(c),
      remove: (...c) => {
        for (const x of c) classes.delete(x);
      },
    },
    querySelector: () => trow,
    closest: () => (banner ? box : null),
    getBoundingClientRect: () => rect({ top: 10, bottom: classes.has("below") && tall ? 86 : 70, width: row }),
  };
  return { t, classes };
};

test("the status pill stays beside a whole title, else drops under the subtitle, else keeps its dot (measured)", () => {
  const w = ({ window: context }).window;
  w.getComputedStyle = () => ({ columnGap: "8px" });
  w.document.createRange = () => {
    let el;
    return { selectNodeContents: (e) => (el = e), getBoundingClientRect: () => ({ width: el.width }) };
  };
  const fit = (opts) => {
    const card = makeCard();
    const l = fitLayout(opts);
    card.shadowRoot.querySelectorAll = () => [l.t];
    card._fitPill();
    return [...l.classes].sort().join(" ");
  };
  // Whole title + gap + whole pill fit on the row: the pill stays beside the title.
  assert.equal(fit({ title: 60, pill: 70, row: 140 }), "");
  // One pixel short: never an ellipsised title beside the pill, the pill goes under the subtitle.
  assert.equal(fit({ title: 63, pill: 70, row: 140 }), "below");
  // Long Greek/Cyrillic/German labels: decided by the measure, not by a fixed width.
  assert.equal(fit({ title: 40, pill: 130, row: 160 }), "below");
  assert.equal(fit({ title: 40, pill: 112, row: 160 }), "");
  // Under the subtitle but the block would run into the ground strip, or the label is wider than the line: dot only.
  assert.equal(fit({ title: 90, pill: 70, row: 140, tall: true }), "below pill-dot");
  assert.equal(fit({ title: 90, pill: 150, row: 140 }), "below pill-dot");
  // The classic header (no banner) follows the same rule.
  assert.equal(fit({ title: 90, pill: 70, row: 140, banner: false }), "below");
  delete w.getComputedStyle;
  delete w.document.createRange;
});

test("no fixed width decides the pill's place: only the dot-only rule at 200 px is a width rule", () => {
  const css = ReverseProxyCard.CSS + ReverseProxyMiniCard.CSS;
  assert.doesNotMatch(css, /data-wrap|max-width: 51%/);
  assert.match(css, /\.titles\.below \.trow \{ display: contents; \}/);
  assert.match(css, /\.titles\.pill-dot #status \.ct \{ position: absolute;/);
});

// A tiny DOM for rpPatchChildren: elements with attributes and children, text nodes.
const fakeText = (value) => ({ nodeType: 3, nodeName: '#text', nodeValue: value });
function fakeEl(name, attrs = {}, children = []) {
  const el = {
    nodeType: 1,
    nodeName: name.toUpperCase(),
    _attrs: { ...attrs },
    childNodes: [],
    get id() { return this._attrs.id || ''; },
    get attributes() { return Object.entries(this._attrs).map(([n, value]) => ({ name: n, value })); },
    getAttribute(n) { return n in this._attrs ? this._attrs[n] : null; },
    hasAttribute(n) { return n in this._attrs; },
    setAttribute(n, v) { this._attrs[n] = String(v); el.writes++; },
    removeAttribute(n) { delete this._attrs[n]; el.writes++; },
    get lastChild() { return this.childNodes.at(-1); },
    appendChild(n) { this.childNodes.push(n); return n; },
    removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); return n; },
    replaceChild(n, o) { this.childNodes[this.childNodes.indexOf(o)] = n; return o; },
    writes: 0,
  };
  for (const c of children) el.appendChild(c);
  return el;
}

test('a state update patches the card in place: kept nodes, new text and attributes only', () => {
  const tree = (n, cls) => fakeEl('div', {}, [
    fakeEl('svg', { class: 'rp-scene' }),
    fakeEl('button', { class: `r ${cls}`, 'data-entity': 'sensor.a' }, [fakeText(`${n} rules`)]),
  ]);
  const live = tree(3, 'ok');
  const [svg, chip] = live.childNodes;
  rpPatchChildren(live, tree(4, 'warn'));
  assert.equal(live.childNodes[0], svg, 'the illustration is kept');
  assert.equal(live.childNodes[1], chip, 'the chip is kept');
  assert.equal(chip.getAttribute('class'), 'r warn');
  assert.equal(chip.childNodes[0].nodeValue, '4 rules');
  // Same HTML again: nothing written.
  const writes = chip.writes;
  rpPatchChildren(live, tree(4, 'warn'));
  assert.equal(chip.writes, writes);
  // A node of another role (another first class or id) is replaced, so it never keeps the listener of another role.
  const other = fakeEl('div', {}, [fakeEl('svg', { class: 'rp-scene' }), fakeEl('button', { class: 'zoom' })]);
  rpPatchChildren(live, other);
  assert.notEqual(live.childNodes[1], chip);
  assert.equal(live.childNodes[1].getAttribute('class'), 'zoom');
  assert.equal(live.childNodes.length, 2);
});

test('after the first render the card is patched, never rewritten; an unrelated state draws nothing', () => {
  const states = { [`sensor.${PREFIX}_regles_proxy`]: { state: '2', attributes: { rules: [] } }, 'sensor.other': { state: '1', attributes: {} } };
  for (const Cls of [ReverseProxyCard, ReverseProxyMiniCard]) {
    const card = makeCard(states, Cls, {});
    card._fitPill = () => {};
    card.hass = card._hass;
    // The page now holds the card: the next renders go through a template and _commit.
    let rewrites = 0;
    const root = card.shadowRoot;
    let html = root.innerHTML;
    Object.defineProperty(root, 'innerHTML', { get: () => html, set: (v) => { html = v; rewrites++; } });
    root.firstChild = {};
    const fragment = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
    const createElement = context.document.createElement;
    context.document.createElement = (tag) => (tag === 'template' ? { content: fragment, innerHTML: '' } : createElement(tag));
    const commits = [];
    card._commit = (f) => commits.push(f);
    try {
      card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.other': { state: '2', attributes: {} } } };
      assert.equal(commits.length, 0, `${Cls.name}: an unrelated state does not draw`);
      card.hass = { ...card._hass, states: { ...card._hass.states, [`sensor.${PREFIX}_regles_proxy`]: { state: '3', attributes: { rules: [] } } } };
      assert.deepEqual(commits, [fragment], `${Cls.name}: patched once`);
      assert.equal(rewrites, 0, `${Cls.name}: never rewritten with innerHTML`);
    } finally {
      context.document.createElement = createElement;
    }
  }
});

// Home Assistant's <ha-card> is a Lit element: it lays out its content from its first update only, a microtask after it
// is connected. Measured before, the title and the pill are 0 px wide and the pill lands on the wrong line for a frame:
// the card waits for that update (updateComplete), then measures once.
test("the status pill is measured only once <ha-card> has drawn its content", async () => {
  const card = makeCard();
  const asked = [];
  let drawn;
  const haCard = { hasUpdated: false, updateComplete: new Promise((done) => (drawn = done)) };
  const root = {
    querySelector: (sel) => (sel === "ha-card" ? haCard : (asked.push(sel), null)),
    querySelectorAll: (sel) => (asked.push(sel), []),
  };
  Object.assign(card.shadowRoot, root);
  card._fitPill();
  card._fitPill();
  await null;
  assert.deepEqual(asked, [], "nothing measured before <ha-card>'s first update");
  haCard.hasUpdated = true;
  drawn(true);
  await haCard.updateComplete;
  await null;
  assert.ok(asked.length > 0, "measured once it is drawn");
  const once = asked.length;
  card._fitPill();
  assert.equal(asked.length, once * 2, "then measured right away, with no wait");
});

test('charter: no filled button — an outline on a see-through face, at rest and in the confirmation', () => {
  const css = ReverseProxyCard.CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  // Every rule that styles a button (outside of hover) leaves its face see-through.
  for (const [, sel, body] of css.matchAll(/([^{}]*(?:\.icon-btn|\.modal-actions \.btn)[^{}]*)\{([^}]*)\}/g)) {
    if (/:hover/.test(sel)) continue;
    const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.equal(bg[1].trim(), 'transparent', `${sel.trim()} is filled: ${bg[1]}`);
  }
  for (const sel of ['.icon-btn', '.modal-actions .btn']) {
    assert.match(decl(css, sel, 'border'), /^1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)$/, sel);
    assert.equal(decl(css, sel, 'border-radius'), '18px', sel);
    assert.equal(decl(css, sel, 'font-size'), '13px', sel);
  }
  assert.match(decl(css, '.icon-btn.rule-btn', 'border-color'), /var\(--c\) 60%/);
  assert.match(decl(css, '.modal-actions .btn.primary', 'border-color'), /var\(--c\) 60%/);
  assert.equal(decl(css, '.tile', 'border-radius'), '10px');
});
