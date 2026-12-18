// dsh-weather-canopy — theme override map tests.
//
// Node built-in test runner, ESM, zero dependencies:
//   node --test test/theme.test.mjs
//
// The official inventory below is copied from DSH's client UI theme package
// (dsh-client-ui-theme 0.3.0-rc.1): its src/styles/design-platform.css defines
// 135 `--dsw-alias-*` custom properties, base.css adds 2 and onboarding.css 4
// → 141 alias tokens. ALLOWED_EXTRA_TOKENS are the non-alias color tokens the
// same stylesheets consume for sidebar / menu / bubble / composer surfaces.
//
// `ctx.theme.overrideTokens(source, tokens)` keys are the CSS custom property
// names VERBATIM — with the `--dsw-` prefix — and values are `{ light, dark }`
// pairs of plain CSS colors (a bare string throws "… is a bare string …").

import test from 'node:test'
import assert from 'node:assert/strict'

import {
  SCENES,
  SCENE_PALETTES,
  SKIPPED_SEMANTIC_TOKENS,
  THEME_SOURCE,
  buildThemeOverrides,
  buildThemeOverridesForScheme,
} from '../src/plugin/theme.js'

// ── official token inventory ────────────────────────────────────────────────

const OFFICIAL_ALIAS_TOKENS = [
  "--dsw-alias-appearance-selected-border",
  "--dsw-alias-appearance-selected-fill",
  "--dsw-alias-bg-base",
  "--dsw-alias-bg-document-preview",
  "--dsw-alias-bg-document-selection",
  "--dsw-alias-bg-layer-1",
  "--dsw-alias-bg-layer-2",
  "--dsw-alias-bg-layer-3",
  "--dsw-alias-bg-mask-1",
  "--dsw-alias-bg-mask-2",
  "--dsw-alias-bg-mask-3",
  "--dsw-alias-bg-mask-drop",
  "--dsw-alias-bg-mask-photo",
  "--dsw-alias-bg-module-platform",
  "--dsw-alias-bg-multi-select",
  "--dsw-alias-bg-overlay",
  "--dsw-alias-bg-presentation-stage",
  "--dsw-alias-bg-skeleton",
  "--dsw-alias-border-inverted",
  "--dsw-alias-border-inverted2",
  "--dsw-alias-border-l1",
  "--dsw-alias-border-l2",
  "--dsw-alias-border-l2-darkmode-thin",
  "--dsw-alias-border-l3",
  "--dsw-alias-border-l4",
  "--dsw-alias-border-selected",
  "--dsw-alias-brand-primary",
  "--dsw-alias-brand-primary-invert",
  "--dsw-alias-brand-primary-new-colorprimary-new-color",
  "--dsw-alias-brand-text",
  "--dsw-alias-button-contrast-fill",
  "--dsw-alias-button-elevated-fill",
  "--dsw-alias-button-floating-fill",
  "--dsw-alias-button-floating-hover",
  "--dsw-alias-button-ghost-active-border",
  "--dsw-alias-button-ghost-active-fill",
  "--dsw-alias-button-ghost-active-hover",
  "--dsw-alias-button-info-fill",
  "--dsw-alias-button-info-hover",
  "--dsw-alias-button-primary-dimmed",
  "--dsw-alias-button-primary-fill",
  "--dsw-alias-button-primary-hover",
  "--dsw-alias-button-tool-bar-fill",
  "--dsw-alias-button-tool-bar-fill-invisible",
  "--dsw-alias-button-tool-bar-hover",
  "--dsw-alias-card-fill",
  "--dsw-alias-card-fill-hover",
  "--dsw-alias-card-tile-fill",
  "--dsw-alias-chart-messages",
  "--dsw-alias-chart-system",
  "--dsw-alias-chart-tools",
  "--dsw-alias-code-diff-added",
  "--dsw-alias-code-diff-deleted",
  "--dsw-alias-file-diff-added-bg",
  "--dsw-alias-file-diff-added-gutter",
  "--dsw-alias-file-diff-added-marker",
  "--dsw-alias-file-diff-deleted-bg",
  "--dsw-alias-file-diff-deleted-gutter",
  "--dsw-alias-file-diff-deleted-marker",
  "--dsw-alias-hovercard-bg",
  "--dsw-alias-hovercard-label-primary",
  "--dsw-alias-hovercard-label-secondary",
  "--dsw-alias-hovercard-label-tertiary",
  "--dsw-alias-hovercard-state-done",
  "--dsw-alias-hovercard-state-error",
  "--dsw-alias-illustration-background",
  "--dsw-alias-illustration-backing",
  "--dsw-alias-illustration-detail",
  "--dsw-alias-illustration-inset",
  "--dsw-alias-illustration-shadow",
  "--dsw-alias-illustration-surface",
  "--dsw-alias-interactive-bg-active",
  "--dsw-alias-interactive-bg-hover",
  "--dsw-alias-interactive-bg-hover-accent",
  "--dsw-alias-interactive-bg-hover-danger",
  "--dsw-alias-interactive-bg-hover-solid",
  "--dsw-alias-json-tree-hover",
  "--dsw-alias-json-tree-icon",
  "--dsw-alias-json-tree-keyword",
  "--dsw-alias-json-tree-number",
  "--dsw-alias-json-tree-property",
  "--dsw-alias-json-tree-punctuation",
  "--dsw-alias-json-tree-string",
  "--dsw-alias-label-caption",
  "--dsw-alias-label-deep-diving",
  "--dsw-alias-label-deep-diving-shimmer",
  "--dsw-alias-label-dimmed",
  "--dsw-alias-label-document-preview",
  "--dsw-alias-label-on-color",
  "--dsw-alias-label-primary",
  "--dsw-alias-label-primary-bluish",
  "--dsw-alias-label-primary-dimmed",
  "--dsw-alias-label-primary-foreground",
  "--dsw-alias-label-primary-inverted",
  "--dsw-alias-label-secondary",
  "--dsw-alias-label-shimmer",
  "--dsw-alias-label-tertiary",
  "--dsw-alias-link",
  "--dsw-alias-markdown-citation",
  "--dsw-alias-markdown-code-block",
  "--dsw-alias-markdown-code-block-banner",
  "--dsw-alias-markdown-code-segment-selected",
  "--dsw-alias-markdown-code-segment-unselected",
  "--dsw-alias-markdown-inline-code",
  "--dsw-alias-markdown-placeholder",
  "--dsw-alias-markdown-tag",
  "--dsw-alias-menu-group-header-fill",
  "--dsw-alias-menu-icon",
  "--dsw-alias-onboarding-accent",
  "--dsw-alias-onboarding-card-fill",
  "--dsw-alias-onboarding-checkbox-border",
  "--dsw-alias-onboarding-secondary-fill",
  "--dsw-alias-scrollbar-bg-l1",
  "--dsw-alias-scrollbar-bg-l2",
  "--dsw-alias-scrollbar-hover-l1",
  "--dsw-alias-scrollbar-hover-l2",
  "--dsw-alias-settings-card-fill",
  "--dsw-alias-settings-card-stroke",
  "--dsw-alias-state-business-primary",
  "--dsw-alias-state-business-tertiary",
  "--dsw-alias-state-done-primary",
  "--dsw-alias-state-error-primary",
  "--dsw-alias-state-error-secondary",
  "--dsw-alias-state-idle-primary",
  "--dsw-alias-state-success-primary",
  "--dsw-alias-state-success-secondary",
  "--dsw-alias-state-success-tertiary",
  "--dsw-alias-state-warn-label",
  "--dsw-alias-state-warn-primary",
  "--dsw-alias-state-warn-secondary",
  "--dsw-alias-state-warn-tertiary",
  "--dsw-alias-switch-thumb",
  "--dsw-alias-toast-action",
  "--dsw-alias-toast-bg",
  "--dsw-alias-toast-label",
  "--dsw-alias-tooltip-bg",
  "--dsw-alias-tooltip-key-bg",
  "--dsw-alias-tooltip-label",
  "--dsw-alias-trajectory-accent",
  "--dsw-alias-turn-trigger-bg",
  "--dsw-alias-turn-trigger-bg-hover",
]

const ALLOWED_EXTRA_TOKENS = [
  '--dsw-specific-sidebar-fill',
  '--dsw-specific-sidebar-nav-item-active',
  '--dsw-specific-sidebar-nav-item-active-accent',
  '--dsw-specific-sidebar-right-flash',
  '--dsw-specific-bubble',
  '--dsw-specific-bubble-highlight',
  '--dsw-specific-input-major',
  '--dsw-specific-login-input',
  '--dsw-specific-selector',
  '--dsw-specific-tip',
  '--dsw-specific-guide-hero',
  '--dsw-menu-surface-fill',
  '--dsw-specific-menu',
  '--dsw-specific-file-upload-track',
]

const SCHEMES = ['light', 'dark']
const HEX = /^#[0-9a-f]{6}$/
const RGBA = /^rgba\((\d{1,3}), (\d{1,3}), (\d{1,3}), (0|1|0?\.\d+)\)$/

/** A 125-key override map is expected: 111 alias + 14 surface tokens. */
const EXPECTED_TOKEN_COUNT = 125

// ── color / contrast utilities (WCAG 2.1 relative luminance) ───────────────

/**
 * Parse a color emitted by the theme builder. Only plain `#rrggbb` and
 * `rgba(r, g, b, a)` are allowed — no var(), color-mix(), named colors.
 */
function parseColor(value) {
  if (typeof value !== 'string' || value.trim() !== value || value.length === 0) {
    throw new Error(`not a plain color string: ${JSON.stringify(value)}`)
  }
  if (HEX.test(value)) {
    return {
      r: Number.parseInt(value.slice(1, 3), 16),
      g: Number.parseInt(value.slice(3, 5), 16),
      b: Number.parseInt(value.slice(5, 7), 16),
      a: 1,
    }
  }
  const match = RGBA.exec(value)
  if (match) {
    const [r, g, b, a] = match.slice(1).map(Number)
    if (r > 255 || g > 255 || b > 255 || a < 0 || a > 1) {
      throw new Error(`color channel out of range: ${JSON.stringify(value)}`)
    }
    return { r, g, b, a }
  }
  throw new Error(`invalid CSS color: ${JSON.stringify(value)}`)
}

function isSolid(value) {
  return typeof value === 'string' && HEX.test(value)
}

function channelLuminance(channel) {
  const c = channel / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance({ r, g, b }) {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

/**
 * WCAG contrast ratio of `foreground` over an opaque `background`.
 * An alpha foreground is composited over the background first.
 */
function contrast(foreground, background) {
  const fg = parseColor(foreground)
  const bg = parseColor(background)
  assert.equal(bg.a, 1, `background must be opaque, got ${background}`)
  const solid =
    fg.a === 1
      ? fg
      : {
          r: fg.r * fg.a + bg.r * (1 - fg.a),
          g: fg.g * fg.a + bg.g * (1 - fg.a),
          b: fg.b * fg.a + bg.b * (1 - fg.a),
          a: 1,
        }
  const [hi, lo] = [luminance(solid), luminance(bg)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// ── contrast matrix ─────────────────────────────────────────────────────────
//
// Typical solid surfaces for body text. Alpha overlays (hover fills, masks,
// skeleton, menus with backdrop blur) are intentionally not asserted here:
// their effective contrast depends on what is behind them; the tinted text
// colors in theme.js were picked to pass on the solid beneath (bg → hoverFill
// keeps the same hue, and hover fills are alpha(ink, …) so they only pull a
// surface toward the text color).
const MAIN_SURFACES = [
  '--dsw-alias-bg-base',
  '--dsw-alias-bg-layer-1',
  '--dsw-alias-bg-layer-2',
  '--dsw-alias-bg-layer-3',
  '--dsw-alias-bg-overlay',
  '--dsw-alias-bg-module-platform',
  '--dsw-alias-bg-multi-select',
  '--dsw-alias-card-fill',
  '--dsw-alias-card-fill-hover',
  '--dsw-alias-bg-document-preview',
  '--dsw-alias-settings-card-fill',
  '--dsw-alias-onboarding-card-fill',
  '--dsw-alias-onboarding-secondary-fill',
  '--dsw-alias-markdown-code-block',
  '--dsw-alias-markdown-code-block-banner',
  '--dsw-alias-markdown-code-segment-selected',
  '--dsw-alias-markdown-code-segment-unselected',
  '--dsw-alias-markdown-inline-code',
  '--dsw-alias-markdown-placeholder',
  '--dsw-alias-turn-trigger-bg',
  '--dsw-alias-button-ghost-active-fill',
  '--dsw-alias-appearance-selected-fill',
  '--dsw-specific-selector',
  '--dsw-specific-bubble',
  '--dsw-specific-sidebar-nav-item-active',
  '--dsw-specific-input-major',
]

const PRIMARY_EXTRA_SURFACES = [
  '--dsw-alias-button-primary-dimmed',
  '--dsw-specific-guide-hero',
  '--dsw-specific-tip',
  '--dsw-specific-login-input',
]

/** [foreground tokens, surface tokens, minimum ratio]. */
const TEXT_RULES = [
  [
    ['--dsw-alias-label-primary'],
    [...MAIN_SURFACES, ...PRIMARY_EXTRA_SURFACES],
    4.5,
  ],
  [
    ['--dsw-alias-label-secondary', '--dsw-alias-label-tertiary', '--dsw-alias-label-caption'],
    MAIN_SURFACES,
    4.5,
  ],
  [
    ['--dsw-alias-label-primary-dimmed'],
    ['--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-bg-overlay', '--dsw-alias-card-fill'],
    4.5,
  ],
  [
    ['--dsw-alias-link', '--dsw-alias-state-business-primary'],
    [
      '--dsw-alias-bg-base',
      '--dsw-alias-bg-layer-1',
      '--dsw-alias-bg-layer-2',
      '--dsw-alias-bg-layer-3',
      '--dsw-alias-bg-overlay',
      '--dsw-alias-card-fill',
      '--dsw-alias-bg-module-platform',
      '--dsw-alias-bg-multi-select',
      '--dsw-alias-markdown-code-block',
    ],
    4.5,
  ],
  [
    ['--dsw-alias-label-document-preview'],
    ['--dsw-alias-bg-document-preview', '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1'],
    4.5,
  ],
  [
    [
      '--dsw-alias-label-deep-diving',
      '--dsw-alias-label-deep-diving-shimmer',
      '--dsw-alias-trajectory-accent',
      '--dsw-alias-onboarding-accent',
    ],
    ['--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2'],
    4.5,
  ],
  [
    [
      '--dsw-alias-json-tree-keyword',
      '--dsw-alias-json-tree-string',
      '--dsw-alias-json-tree-property',
      '--dsw-alias-json-tree-number',
      '--dsw-alias-json-tree-punctuation',
      '--dsw-alias-json-tree-icon',
    ],
    ['--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-markdown-code-block'],
    4.5,
  ],
]

/** [foreground token, background token, minimum ratio] — direct pairings. */
const PAIR_RULES = [
  ['--dsw-alias-label-primary-foreground', '--dsw-alias-button-primary-fill', 4.5],
  ['--dsw-alias-label-primary-foreground', '--dsw-alias-button-primary-hover', 4.5],
  ['--dsw-alias-label-primary-inverted', '--dsw-alias-button-contrast-fill', 4.5],
  ['--dsw-alias-label-primary-inverted', '--dsw-alias-label-primary', 4.5],
  ['--dsw-alias-toast-label', '--dsw-alias-toast-bg', 4.5],
  ['--dsw-alias-toast-action', '--dsw-alias-toast-bg', 4.5],
  ['--dsw-alias-tooltip-label', '--dsw-alias-tooltip-bg', 4.5],
  ['--dsw-alias-tooltip-label', '--dsw-alias-tooltip-key-bg', 4.5],
  ['--dsw-alias-hovercard-label-primary', '--dsw-alias-hovercard-bg', 4.5],
  ['--dsw-alias-hovercard-label-secondary', '--dsw-alias-hovercard-bg', 4.5],
  ['--dsw-alias-hovercard-label-tertiary', '--dsw-alias-hovercard-bg', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-button-primary-dimmed', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-button-ghost-active-fill', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-layer-3', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-onboarding-card-fill', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-onboarding-secondary-fill', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-settings-card-fill', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-module-platform', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-multi-select', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-bg-document-preview', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-markdown-code-block', 4.5],
  ['--dsw-alias-label-primary', '--dsw-alias-markdown-inline-code', 4.5],
]

const BORDER_TOKENS = [
  '--dsw-alias-border-l4',
  '--dsw-alias-border-selected',
  '--dsw-alias-appearance-selected-border',
  '--dsw-alias-button-ghost-active-border',
  '--dsw-alias-settings-card-stroke',
  '--dsw-alias-onboarding-checkbox-border',
]

const BORDER_SURFACES = [
  '--dsw-alias-bg-base',
  '--dsw-alias-bg-layer-1',
  '--dsw-alias-bg-layer-2',
  '--dsw-alias-bg-layer-3',
  '--dsw-alias-bg-overlay',
  '--dsw-alias-card-fill',
  '--dsw-alias-bg-document-preview',
]

const BORDER_MIN = 3

/** Overrides of one scene for one scheme: token → string. */
function branch(scene, scheme) {
  const overrides = buildThemeOverrides(scene)
  const flat = {}
  for (const [token, pair] of Object.entries(overrides)) flat[token] = pair[scheme]
  return flat
}

// ── tests ───────────────────────────────────────────────────────────────────

test('official alias inventory: 141 unique alias tokens', () => {
  assert.equal(OFFICIAL_ALIAS_TOKENS.length, 141)
  assert.equal(new Set(OFFICIAL_ALIAS_TOKENS).size, 141)
  for (const token of OFFICIAL_ALIAS_TOKENS) {
    assert.match(token, /^--dsw-alias-[a-z0-9-]+$/)
  }
  assert.equal(new Set(ALLOWED_EXTRA_TOKENS).size, ALLOWED_EXTRA_TOKENS.length)
  for (const token of ALLOWED_EXTRA_TOKENS) {
    assert.match(token, /^--dsw-(?:alias-|specific-|menu-)/)
    assert.ok(!OFFICIAL_ALIAS_TOKENS.includes(token), `${token} must not be in the alias list`)
  }
})

test('module contract: THEME_SOURCE, SCENES and SCENE_PALETTES', () => {
  assert.equal(THEME_SOURCE, 'dsh-weather-canopy')
  assert.deepEqual([...SCENES], ['clear', 'rain', 'snow', 'dusk', 'night'])
  assert.ok(Object.isFrozen(SCENES))

  assert.deepEqual(Object.keys(SCENE_PALETTES), [...SCENES])
  for (const scene of SCENES) {
    const entry = SCENE_PALETTES[scene]
    assert.ok(Object.isFrozen(entry), `${scene} palette entry must be frozen`)
    for (const scheme of SCHEMES) {
      const palette = entry[scheme]
      assert.ok(palette, `${scene}.${scheme} palette missing`)
      assert.deepEqual(
        Object.keys(palette).sort(),
        ['accent', 'active', 'bg', 'ink', 'line', 'muted', 'panel', 'side'],
        `${scene}.${scheme} anchors`,
      )
      for (const [anchor, value] of Object.entries(palette)) {
        assert.match(value, HEX, `${scene}.${scheme}.${anchor}`)
      }
    }
  }
  // Night has one palette for both branches; the others are tinted per scheme.
  assert.deepEqual(SCENE_PALETTES.night.light, SCENE_PALETTES.night.dark)
  for (const scene of ['clear', 'rain', 'snow', 'dusk']) {
    assert.notDeepEqual(SCENE_PALETTES[scene].light, SCENE_PALETTES[scene].dark)
  }
})

test('override map: coverage, shape, plain colors, night forces dark on both branches', () => {
  const allKnown = new Set([...OFFICIAL_ALIAS_TOKENS, ...ALLOWED_EXTRA_TOKENS])

  for (const scene of SCENES) {
    const overrides = buildThemeOverrides(scene)
    const keys = Object.keys(overrides)
    assert.equal(keys.length, EXPECTED_TOKEN_COUNT, `${scene}: token count`)

    for (const key of keys) {
      assert.ok(allKnown.has(key), `${scene}: ${key} is not an official DSH color token`)
      assert.ok(key.startsWith('--dsw-'), `${scene}: ${key} must carry the --dsw- prefix`)
      const pair = overrides[key]
      assert.deepEqual(Object.keys(pair).sort(), ['dark', 'light'], `${scene}: ${key} must be {light, dark}`)
      for (const scheme of SCHEMES) {
        const value = pair[scheme]
        assert.equal(typeof value, 'string', `${scene}.${key}.${scheme}`)
        assert.ok(value.length > 0 && value.trim() === value)
        assert.doesNotThrow(() => parseColor(value), `${scene}.${key}.${scheme} = ${value}`)
        assert.ok(!value.includes('var('), `${scene}.${key}.${scheme} must not reference var()`)
        assert.ok(!value.includes('color-mix('), `${scene}.${key}.${scheme} must not use color-mix()`)
        assert.ok(!value.includes('currentColor'), `${scene}.${key}.${scheme} must not use currentColor`)
      }
    }
  }

  // Every alias token is either overridden or explicitly skipped as fixed semantic color.
  assert.equal(SKIPPED_SEMANTIC_TOKENS.length, 30)
  for (const token of SKIPPED_SEMANTIC_TOKENS) {
    assert.ok(OFFICIAL_ALIAS_TOKENS.includes(token), `${token} must be an official alias token`)
  }
  const clear = buildThemeOverrides('clear')
  for (const token of OFFICIAL_ALIAS_TOKENS) {
    const overridden = Object.hasOwn(clear, token)
    const skipped = SKIPPED_SEMANTIC_TOKENS.includes(token)
    assert.ok(overridden !== skipped, `${token} must be exactly one of overridden / skipped`)
  }
  // Non-alias tokens are exactly the always-overridden surface set.
  const extras = Object.keys(clear).filter(key => !OFFICIAL_ALIAS_TOKENS.includes(key))
  assert.deepEqual(extras.sort(), [...ALLOWED_EXTRA_TOKENS].sort())

  // Night: the client forces dark visuals only for this scene, without touching
  // the user's DSH light/dark preference → BOTH branches carry night's dark palette.
  for (const [token, pair] of Object.entries(buildThemeOverrides('night'))) {
    assert.equal(pair.light, pair.dark, `night: ${token}.light must equal .dark`)
  }
  const nightBg = buildThemeOverrides('night')['--dsw-alias-bg-base']
  assert.equal(nightBg.light, SCENE_PALETTES.night.light.bg)
  assert.equal(nightBg.dark, SCENE_PALETTES.night.dark.bg)

  // The other scenes DO tint both branches differently.
  for (const scene of ['clear', 'rain', 'snow', 'dusk']) {
    const map = buildThemeOverrides(scene)
    assert.notEqual(map['--dsw-alias-bg-base'].light, map['--dsw-alias-bg-base'].dark, `${scene}: light/dark must differ`)
    assert.notEqual(map['--dsw-alias-label-primary'].light, map['--dsw-alias-label-primary'].dark, `${scene}: ink must differ`)
  }
})

test('builders are pure and the flattened helper matches the pair map', () => {
  for (const scene of SCENES) {
    const a = buildThemeOverrides(scene)
    const b = buildThemeOverrides(scene)
    assert.deepEqual(a, b, `${scene}: deterministic`)
    assert.notEqual(a, b, `${scene}: fresh object per call`)
    assert.notEqual(a['--dsw-alias-bg-base'], b['--dsw-alias-bg-base'], `${scene}: fresh pairs per call`)

    // colorScheme is validated but does not change the pair map: the layer
    // always carries both branches so ThemeRuntime picks by active.colorScheme.
    assert.deepEqual(buildThemeOverrides(scene, 'light'), a)
    assert.deepEqual(buildThemeOverrides(scene, 'dark'), a)

    for (const scheme of SCHEMES) {
      const flat = buildThemeOverridesForScheme(scene, scheme)
      assert.deepEqual(Object.keys(flat).sort(), Object.keys(a).sort())
      for (const [token, pair] of Object.entries(flat)) {
        assert.deepEqual(Object.keys(pair).sort(), ['dark', 'light'])
        assert.equal(pair.light, a[token][scheme], `${scene}.${scheme}: ${token}.light flattened`)
        assert.equal(pair.dark, a[token][scheme], `${scene}.${scheme}: ${token}.dark flattened`)
      }
    }
  }

  // Flattening for a light user must not lose night's dark visuals.
  const nightForLight = buildThemeOverridesForScheme('night', 'light')
  assert.equal(nightForLight['--dsw-alias-bg-base'].light, SCENE_PALETTES.night.light.bg)

  assert.throws(() => buildThemeOverrides('monsoon'), RangeError)
  assert.throws(() => buildThemeOverrides('clear', 'midnight'), RangeError)
  assert.throws(() => buildThemeOverridesForScheme('clear', 'auto'), RangeError)
  assert.throws(() => buildThemeOverridesForScheme('monsoon', 'light'), RangeError)
})

test('contrast: text tokens ≥ 4.5:1 over their typical surfaces, borders ≥ 3:1', t => {
  let globalTextMin = Infinity
  let globalTextWhere = ''
  let globalBorderMin = Infinity
  let globalBorderWhere = ''

  for (const scene of SCENES) {
    for (const scheme of SCHEMES) {
      const tokens = branch(scene, scheme)
      const where = `${scene}/${scheme}`

      for (const [foregrounds, surfaces, minimum] of TEXT_RULES) {
        let checked = 0
        for (const foreground of foregrounds) {
          for (const surface of surfaces) {
            const fg = tokens[foreground]
            const bg = tokens[surface]
            assert.ok(fg, `${where}: missing foreground ${foreground}`)
            assert.ok(bg, `${where}: missing surface ${surface}`)
            // Alpha surfaces (hover fills, menu glass, skeleton) depend on the
            // layer beneath; only opaque surfaces can be asserted directly.
            if (!isSolid(bg)) continue
            checked += 1
            const ratio = contrast(fg, bg)
            if (ratio < minimum) {
              assert.fail(
                `${where}: ${foreground} (${fg}) on ${surface} (${bg}) = ${ratio.toFixed(2)}:1 < ${minimum}:1`,
              )
            }
            if (ratio < globalTextMin) {
              globalTextMin = ratio
              globalTextWhere = `${where}: ${foreground} on ${surface}`
            }
          }
        }
        assert.ok(checked >= 3, `${where}: only ${checked} solid surfaces checked for ${foregrounds[0]}`)
      }

      for (const [foreground, background, minimum] of PAIR_RULES) {
        const ratio = contrast(tokens[foreground], tokens[background])
        if (ratio < minimum) {
          assert.fail(
            `${where}: pair ${foreground} on ${background} = ${ratio.toFixed(2)}:1 < ${minimum}:1`,
          )
        }
        if (ratio < globalTextMin) {
          globalTextMin = ratio
          globalTextWhere = `${where}: ${foreground} on ${background}`
        }
      }

      for (const border of BORDER_TOKENS) {
        for (const surface of BORDER_SURFACES) {
          const ratio = contrast(tokens[border], tokens[surface])
          if (ratio < BORDER_MIN) {
            assert.fail(
              `${where}: border ${border} (${tokens[border]}) on ${surface} (${tokens[surface]}) = ${ratio.toFixed(2)}:1 < ${BORDER_MIN}:1`,
            )
          }
          if (ratio < globalBorderMin) {
            globalBorderMin = ratio
            globalBorderWhere = `${where}: ${border} on ${surface}`
          }
        }
      }
    }
  }

  assert.ok(globalTextMin >= 4.5)
  assert.ok(globalBorderMin >= 3)
  t.diagnostic(`minimum text contrast ${globalTextMin.toFixed(2)}:1 (${globalTextWhere})`)
  t.diagnostic(`minimum border contrast ${globalBorderMin.toFixed(2)}:1 (${globalBorderWhere})`)
})
