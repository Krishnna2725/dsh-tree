window.__ModuleLoader__.load({
  id: 'dsh-tree',
  factory(require) {
    const React = require('react')
    const createElement = React.createElement
    // List-style JSX arrays get stable positional keys here; React otherwise logs key warnings.
    const h = (type, props, ...children) => {
      if (children.length === 1 && Array.isArray(children[0])) {
        children = [children[0].map((child, index) => (
          React.isValidElement(child) && child.key == null
            ? React.cloneElement(child, { key: 'wc-' + index })
            : child
        ))]
      }
      return createElement(type, props, ...children)
    }
    const { useEffect, useRef, useState } = React
    const useLayoutEffect = React.useLayoutEffect || React.useEffect

    
  const __theme = (() => {
/**
 * dsh-tree — weather theme override token maps.
 *
 * Pure data + pure functions: no DOM, no DSH import, no I/O. The plugin's
 * client entry hands `buildThemeOverrides(scene)` straight to
 * `ctx.theme.overrideTokens(THEME_SOURCE, tokens)`.
 *
 * ── Contract with ThemeRuntime ──────────────────────────────────────────────
 * `overrideTokens(source, tokens)` takes `Record<tokenName, { light, dark }>`.
 * `tokenName` is the CSS custom property verbatim — WITH the `--dsw-alias-`
 * prefix (ThemeRuntime documents it as the "token name accepted by
 * overrideTokens" and the presenter calls `body.style.setProperty(name, value)`).
 * A bare string value throws; both `light` and `dark` must be present because
 * the active theme picks one per `active.colorScheme`. Unknown names are NOT
 * rejected by the runtime (values are copied into the token dictionary), so
 * the test suite is the gate that keeps our keys honest.
 *
 * The runtime accepts any CSS color; this module only emits plain hex colors
 * and `rgba(r, g, b, a)` strings. No `var(...)`, `color-mix(...)`, or
 * var-to-var chains, so a token can never form a cycle or depend on removal
 * order.
 *
 * ── Palettes ────────────────────────────────────────────────────────────────
 * Each scene's `bg, side, panel, line, ink, muted, accent, active` come from
 * `src/preview.html` (the design source of truth for the canopy preview):
 *   bg      page base          side    sidebar / recessed chrome
 *   panel   cards and surfaces line    quiet separators
 *   ink     primary text       muted   secondary text
 *   accent  warm emphasis      active  selected / user-bubble fill
 *
 * Night is special: the client forces night's dark visuals without touching
 * (or persisting) the user's DSH light/dark preference. Its palette therefore
 * has no light variant, and `night.light === night.dark`; both branches of
 * every night token are produced by the dark-scheme derivation from that one
 * palette, so a user whose saved DSH theme is light still sees the deep-navy
 * night UI while the scene is active.
 *
 * ── Derivation (why tokens are not all `panel`) ────────────────────────────
 * Layer 1 is `panel`; layer 2/3 add a little ink (dark) or white (light) so
 * nested surfaces separate. Overlays, chip/code/markdown fills, inset wells,
 * hover fills and the border ramp are mixed between palette anchors. Every
 * text and control-border token is passed through `ensureContrast()`: if the
 * mixed color misses its floor against the surfaces it is actually used on,
 * it is pushed toward `ink` (darkens in light scenes, lightens in dark
 * scenes) in 1% steps until it passes. `accentText` is the darker/lighter
 * sibling of `accent` used for TEXT and primary-button fills, while
 * `accentBorder` keeps the pure `accent` when it already reaches 3:1 (the
 * preview's selected accent).
 *
 * `onAccent` is the text color on accent fills: light scenes get a warm
 * near-white, dark scenes get a near-black derived from `bg`. Fixed
 * danger/success/warning/blue "information" tokens are deliberately left at
 * DSH's defaults so meaning is preserved; the 30 skipped alias names are
 * listed in `SKIPPED_SEMANTIC_TOKENS`.
 *
 * DSH stays the fallback for tokens we do not override (e.g. the macOS-only
 * sidebar glass/wash tokens, fonts, radii, shadows).
 */

const THEME_SOURCE = 'dsh-tree'

const SCENES = Object.freeze(['clear', 'rain', 'snow', 'dusk', 'night'])

/** Night has one palette, used for both color-scheme branches. */
const NIGHT_PALETTE = Object.freeze({
  bg: '#151a24',
  side: '#10151e',
  panel: '#1c2230',
  line: '#303a4e',
  ink: '#e8eef8',
  muted: '#97a5bd',
  accent: '#96b8ec',
  active: '#253147',
})

/**
 * Reference palettes, straight from `src/preview.html`.
 * `SCENE_PALETTES[scene][scheme]` → the 8 anchors the builder derives from.
 * For `night`, both `light` and `dark` are the same frozen dark palette.
 */
const SCENE_PALETTES = Object.freeze({
  clear: Object.freeze({
    light: Object.freeze({
      bg: '#f6f4f1',
      side: '#eeebe6',
      panel: '#fffdf9',
      line: '#cec6bb',
      ink: '#312923',
      muted: '#645b56',
      accent: '#a14125',
      active: '#f5e3d7',
    }),
    dark: Object.freeze({
      bg: '#24252a',
      side: '#1e1f24',
      panel: '#292b32',
      line: '#45464f',
      ink: '#f0eee9',
      muted: '#b5b2b2',
      accent: '#efad80',
      active: '#483428',
    }),
  }),
  rain: Object.freeze({
    light: Object.freeze({
      bg: '#eef1f4',
      side: '#e5e9ee',
      panel: '#f7f9fb',
      line: '#cad2dc',
      ink: '#282e36',
      muted: '#5c6672',
      accent: '#9e432b',
      active: '#dfe6ee',
    }),
    dark: Object.freeze({
      bg: '#1f232b',
      side: '#191d24',
      panel: '#262b35',
      line: '#3b4352',
      ink: '#eef1f5',
      muted: '#a8b1bf',
      accent: '#df9f7c',
      active: '#353b47',
    }),
  }),
  snow: Object.freeze({
    light: Object.freeze({
      bg: '#eaf0f5',
      side: '#e0e7ef',
      panel: '#f5f8fb',
      line: '#c3ceda',
      ink: '#252c35',
      muted: '#586473',
      accent: '#9c432b',
      active: '#dce5ef',
    }),
    dark: Object.freeze({
      bg: '#1d222b',
      side: '#171b23',
      panel: '#242a35',
      line: '#394353',
      ink: '#f0f4f8',
      muted: '#abb5c4',
      accent: '#e0a484',
      active: '#333c4b',
    }),
  }),
  dusk: Object.freeze({
    light: Object.freeze({
      bg: '#f6eee6',
      side: '#ede3da',
      panel: '#fcf7f2',
      line: '#d6c3b6',
      ink: '#342723',
      muted: '#705c55',
      accent: '#b8522a',
      active: '#f6decb',
    }),
    dark: Object.freeze({
      bg: '#221f27',
      side: '#1c1920',
      panel: '#292530',
      line: '#463e4d',
      ink: '#f5efe8',
      muted: '#baaeb8',
      accent: '#f2a86b',
      active: '#473129',
    }),
  }),
  night: Object.freeze({ light: NIGHT_PALETTE, dark: NIGHT_PALETTE }),
})

/**
 * Fixed-meaning tokens we intentionally leave to DSH: status colors
 * (error/success/warn/done/violet), informational buttons, diffs, chart
 * categories, white-on-saturated `label-on-color`, and media tool-bar
 * overlays. Recoloring these would break their meaning, and their own
 * contrast against our neutral surfaces stays intact because we never move
 * the danger/success bases underneath them.
 */
const SKIPPED_SEMANTIC_TOKENS = Object.freeze([
  '--dsw-alias-button-info-fill',
  '--dsw-alias-button-info-hover',
  '--dsw-alias-button-tool-bar-fill',
  '--dsw-alias-button-tool-bar-fill-invisible',
  '--dsw-alias-button-tool-bar-hover',
  '--dsw-alias-chart-messages',
  '--dsw-alias-chart-system',
  '--dsw-alias-chart-tools',
  '--dsw-alias-code-diff-added',
  '--dsw-alias-code-diff-deleted',
  '--dsw-alias-file-diff-added-bg',
  '--dsw-alias-file-diff-added-gutter',
  '--dsw-alias-file-diff-added-marker',
  '--dsw-alias-file-diff-deleted-bg',
  '--dsw-alias-file-diff-deleted-gutter',
  '--dsw-alias-file-diff-deleted-marker',
  '--dsw-alias-hovercard-state-done',
  '--dsw-alias-hovercard-state-error',
  '--dsw-alias-interactive-bg-hover-danger',
  '--dsw-alias-label-on-color',
  '--dsw-alias-state-done-primary',
  '--dsw-alias-state-error-primary',
  '--dsw-alias-state-error-secondary',
  '--dsw-alias-state-success-primary',
  '--dsw-alias-state-success-secondary',
  '--dsw-alias-state-success-tertiary',
  '--dsw-alias-state-warn-label',
  '--dsw-alias-state-warn-primary',
  '--dsw-alias-state-warn-secondary',
  '--dsw-alias-state-warn-tertiary',
])

// ── color utilities ──────────────────────────────────────────────────────────

/** Parse a 6-digit hex color into [r, g, b]. Only our own hex constants pass. */
function parseHex(color) {
  const hex = color.slice(1)
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ]
}

function toHex(channels) {
  return `#${channels
    .map(channel => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Mix two hex colors: weight 0 → a, 1 → b. */
function mix(a, b, weight) {
  const from = parseHex(a)
  const to = parseHex(b)
  return toHex(from.map((channel, i) => channel + (to[i] - channel) * weight))
}

/** hex + alpha → `rgba(...)` plain color. */
function alpha(color, opacity) {
  const [r, g, b] = parseHex(color)
  return `rgba(${r}, ${g}, ${b}, ${Math.round(opacity * 1000) / 1000})`
}

/** WCAG 2.1 relative luminance of a 6-digit hex color. */
function luminance(color) {
  const [r, g, b] = parseHex(color).map(channel => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two 6-digit hex colors. */
function contrastRatio(a, b) {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * Return `color` if it already reaches `minimum` against every background;
 * otherwise blend it toward `toward` (normally `ink`) in 1% steps until it
 * does. Deterministic and monotonic, so calling it twice is harmless.
 */
function ensureContrast(color, backgrounds, minimum, toward) {
  const passes = candidate => backgrounds.every(bgColor => contrastRatio(candidate, bgColor) >= minimum)
  if (passes(color)) return color
  for (let step = 1; step <= 100; step += 1) {
    const candidate = mix(color, toward, step / 100)
    if (passes(candidate)) return candidate
  }
  return toward
}

// ── one scene × one scheme ──────────────────────────────────────────────────

/**
 * Derive every overridden color token for a single palette + scheme.
 * @param {typeof NIGHT_PALETTE} palette the 8 preview anchors
 * @param {'light' | 'dark'} scheme the branch to derive for
 * @returns {Record<string, string>} token name → plain CSS color
 */
function buildScheme(palette, scheme) {
  const { bg, side, panel, line, ink, muted, accent, active } = palette
  const light = scheme === 'light'
  const WHITE = '#ffffff'
  const BLACK = '#000000'

  // ── surfaces ────────────────────────────────────────────────────────────
  const layer1 = panel
  const layer2 = light ? mix(panel, WHITE, 0.5) : mix(panel, ink, 0.04)
  const layer3 = light ? mix(panel, WHITE, 0.25) : mix(panel, ink, 0.075)
  const overlay = light ? mix(panel, WHITE, 0.25) : mix(panel, ink, 0.075)
  const inset = light ? mix(bg, side, 0.6) : mix(panel, bg, 0.5)
  const hoverFill = alpha(ink, light ? 0.055 : 0.09)
  const activeFill = alpha(ink, light ? 0.09 : 0.14)
  const hoverSolid = light ? mix(panel, ink, 0.045) : mix(panel, ink, 0.085)
  const chipFill = light ? mix(panel, ink, 0.055) : mix(panel, ink, 0.08)
  const accentSoft = light ? mix(panel, accent, 0.16) : mix(panel, accent, 0.1)
  const codeBlock = light ? mix(panel, bg, 0.6) : mix(panel, bg, 0.55)
  const codeBanner = light ? mix(bg, panel, 0.4) : mix(panel, ink, 0.035)
  const codeSegSelected = light ? panel : mix(panel, ink, 0.07)
  const codeSegUnselected = light ? mix(panel, bg, 0.75) : mix(panel, bg, 0.6)
  const inlineCode = light ? mix(panel, bg, 0.75) : mix(panel, ink, 0.055)
  const markdownCitation = light ? mix(panel, accent, 0.1) : mix(panel, ink, 0.07)
  const markdownPlaceholder = light ? mix(bg, panel, 0.5) : mix(panel, ink, 0.035)
  const markdownTag = chipFill
  const modulePlatform = light ? mix(side, panel, 0.5) : mix(panel, ink, 0.055)
  const multiSelect = light ? mix(side, panel, 0.4) : mix(panel, ink, 0.06)
  const bgDocPreview = light ? mix(bg, side, 0.55) : bg
  const bgStage = mix(bg, BLACK, light ? 0.55 : 0.35)
  const skeleton = alpha(ink, light ? 0.06 : 0.09)
  const onboardingSecondary = light ? mix(panel, bg, 0.5) : mix(panel, ink, 0.03)
  const settingsCardFill = light ? mix(panel, bg, 0.4) : panel
  const onboardingCardFill = layer2
  const guideHero = accentSoft
  const cardFill = panel
  const cardHover = light ? mix(panel, ink, 0.03) : mix(panel, ink, 0.06)
  const cardTile = alpha(light ? WHITE : ink, light ? 0.5 : 0.06)

  // ── masks (dim the page behind overlays; dark in both schemes) ──────────
  const maskBase = light ? mix(ink, BLACK, 0.3) : mix(bg, BLACK, 0.5)
  const mask1 = alpha(maskBase, light ? 0.28 : 0.48)
  const mask2 = alpha(maskBase, light ? 0.14 : 0.22)
  const mask3 = alpha(maskBase, 0.5)
  const maskPhoto = alpha(maskBase, 0.88)
  const maskDrop = alpha(overlay, light ? 0.78 : 0.72)

  // ── accent: text/control siblings of the preview accent ─────────────────
  // Every surface link-colored text and the primary button can land on.
  const accentTextSurfaces = [
    bg,
    side,
    panel,
    layer2,
    layer3,
    overlay,
    active,
    inset,
    codeBlock,
    chipFill,
    accentSoft,
    hoverSolid,
    modulePlatform,
    multiSelect,
    bgDocPreview,
    onboardingSecondary,
    settingsCardFill,
    markdownCitation,
    markdownPlaceholder,
  ]
  const accentBorderSurfaces = [bg, panel, active, layer2, layer3, side]
  const accentBorder = ensureContrast(accent, accentBorderSurfaces, 3, ink)
  let accentText = ensureContrast(accent, accentTextSurfaces, 4.5, ink)

  const onAccent = light ? '#fffdf9' : mix(bg, BLACK, 0.4)
  // The primary button label sits on the fill (and its hover); keep both ≥4.5.
  accentText = ensureContrast(accentText, [onAccent], 4.5, light ? BLACK : WHITE)
  const buttonPrimaryHover = ensureContrast(
    mix(accentText, light ? bg : WHITE, 0.14),
    [onAccent],
    4.5,
    light ? BLACK : WHITE,
  )
  const buttonPrimaryFill = accentText
  const buttonPrimaryDimmed = accentSoft

  // ── text ────────────────────────────────────────────────────────────────
  const inkDimmed = ensureContrast(mix(ink, bg, 0.22), [bg, side, panel, active, layer2], 4.5, ink)
  const secondary = muted
  const tertiaryBgs = [bg, side, panel, layer2, layer3, overlay, active]
  const tertiary = ensureContrast(mix(muted, bg, 0.18), tertiaryBgs, 4.5, ink)
  const caption = ensureContrast(mix(muted, bg, 0.3), tertiaryBgs, 4.5, ink)
  const documentLabel = ensureContrast(mix(ink, bg, 0.1), [bgDocPreview, bg, panel], 4.5, ink)
  const labelDimmed = light ? mix(muted, bg, 0.5) : mix(muted, bg, 0.38)
  const labelShimmer = alpha(ink, light ? 0.3 : 0.45)
  const labelDeepDivingShimmer = ensureContrast(
    mix(accentText, bg, 0.2),
    [bg, panel, side, active],
    4.5,
    ink,
  )
  const onInk = light ? '#fffdf9' : mix(bg, BLACK, 0.3)
  const backgroundInvertedText = layer3 // used on `label-primary` fills
  const stateIdle = light ? mix(muted, bg, 0.35) : mix(muted, bg, 0.2)

  // ── dark "lifted" surfaces (hovercard / toast / tooltip stay dark) ──────
  const darkLift = light ? mix(ink, BLACK, 0.28) : mix(panel, ink, 0.05)
  const darkLabelPrimary = '#fbf8f3'
  const darkLabelSecondary = ensureContrast('#d8d2cb', [darkLift], 4.5, WHITE)
  const darkLabelTertiary = ensureContrast('#b6afa8', [darkLift], 4.5, WHITE)
  const toastAction = ensureContrast(
    mix(accent, WHITE, light ? 0.35 : 0.05),
    [darkLift],
    4.5,
    WHITE,
  )
  const tooltipKeyBg = mix(darkLift, WHITE, 0.18)

  // ── borders: quiet separators, then a control-level ramp ────────────────
  const borderL1 = mix(line, bg, 0.6)
  const borderL2 = line
  const borderL2Thin = light ? borderL2 : borderL1
  const borderL3 = mix(line, ink, 0.1)
  const controlBorder = ensureContrast(
    mix(line, ink, 0.4),
    [bg, panel, layer2, side, active],
    3,
    ink,
  )
  const borderInverted = alpha(ink, light ? 0 : 0.07)
  const borderInverted2 = alpha(ink, light ? 0 : 0.09)

  // ── buttons / interactive ───────────────────────────────────────────────
  const buttonElevatedFill = light ? panel : layer2
  const buttonFloatingFill = light ? panel : mix(panel, ink, 0.035)
  const buttonFloatingHover = light ? mix(panel, ink, 0.05) : mix(panel, ink, 0.075)
  const ghostActiveHover = mix(active, ink, light ? 0.05 : 0.07)
  const hoverAccent = alpha(accentText, light ? 0.14 : 0.22)
  const switchThumb = light ? WHITE : mix(panel, ink, 0.7)
  const turnTriggerBg = light ? codeBlock : hoverFill
  const turnTriggerBgHover = light ? hoverFill : activeFill
  const bubbleHighlight = light ? mix(active, accent, 0.16) : mix(active, accent, 0.1)
  const loginInput = light ? mix(panel, bg, 0.55) : mix(bg, panel, 0.35)
  const uploadTrack = alpha(ink, light ? 0.06 : 0.1)
  const menuSurfaceFill = alpha(overlay, light ? 0.86 : 0.84)
  const menuGroupHeaderFill = alpha(overlay, 0.94)
  const specificMenu = alpha(overlay, 0.94)
  const selectionFill = alpha(accentBorder, light ? 0.22 : 0.35)

  // ── scrollbars ──────────────────────────────────────────────────────────
  const scroll1 = light ? mix(line, panel, 0.35) : mix(line, ink, 0.2)
  const scroll2 = light ? mix(line, panel, 0.2) : mix(line, ink, 0.32)
  const scrollHover1 = mix(scroll1, ink, 0.18)
  const scrollHover2 = mix(scroll2, ink, 0.18)

  // ── decorative illustration layers ──────────────────────────────────────
  const illustrationSurface = light ? mix(panel, ink, 0.045) : mix(panel, ink, 0.07)
  const illustrationBackground = light ? mix(panel, accent, 0.1) : mix(panel, accent, 0.08)
  const illustrationBacking = light ? mix(panel, ink, 0.12) : mix(panel, ink, 0.18)
  const illustrationDetail = light ? mix(panel, ink, 0.28) : mix(panel, ink, 0.3)
  const illustrationInset = illustrationSurface
  const illustrationShadow = illustrationSurface

  // ── json-tree syntax (tinted from the accent, still ≥4.5 on code) ───────
  const jsonHover = alpha(ink, light ? 0.04 : 0.06)
  const jsonIcon = muted
  const jsonKeyword = accentText
  const jsonNumber = accentText
  const jsonProperty = mix(accentText, ink, 0.3)
  const jsonPunctuation = ink
  const jsonString = mix(accentText, ink, 0.55)

  return {
    // base + surfaces
    '--dsw-alias-bg-base': bg,
    '--dsw-alias-bg-document-preview': bgDocPreview,
    '--dsw-alias-bg-document-selection': selectionFill,
    '--dsw-alias-bg-layer-1': layer1,
    '--dsw-alias-bg-layer-2': layer2,
    '--dsw-alias-bg-layer-3': layer3,
    '--dsw-alias-bg-mask-1': mask1,
    '--dsw-alias-bg-mask-2': mask2,
    '--dsw-alias-bg-mask-3': mask3,
    '--dsw-alias-bg-mask-drop': maskDrop,
    '--dsw-alias-bg-mask-photo': maskPhoto,
    '--dsw-alias-bg-module-platform': modulePlatform,
    '--dsw-alias-bg-multi-select': multiSelect,
    '--dsw-alias-bg-overlay': overlay,
    '--dsw-alias-bg-presentation-stage': bgStage,
    '--dsw-alias-bg-skeleton': skeleton,

    // borders
    '--dsw-alias-border-inverted': borderInverted,
    '--dsw-alias-border-inverted2': borderInverted2,
    '--dsw-alias-border-l1': borderL1,
    '--dsw-alias-border-l2': borderL2,
    '--dsw-alias-border-l2-darkmode-thin': borderL2Thin,
    '--dsw-alias-border-l3': borderL3,
    '--dsw-alias-border-l4': controlBorder,
    '--dsw-alias-border-selected': accentBorder,
    '--dsw-alias-appearance-selected-border': accentBorder,
    '--dsw-alias-appearance-selected-fill': active,
    '--dsw-alias-settings-card-stroke': controlBorder,
    '--dsw-alias-onboarding-checkbox-border': controlBorder,

    // brand / link / status accents
    '--dsw-alias-brand-primary': ink,
    '--dsw-alias-brand-primary-invert': ink,
    '--dsw-alias-brand-primary-new-colorprimary-new-color': accentText,
    '--dsw-alias-brand-text': ink,
    '--dsw-alias-link': accentText,
    '--dsw-alias-trajectory-accent': accentText,
    '--dsw-alias-state-business-primary': accentText,
    '--dsw-alias-state-business-tertiary': accentSoft,
    '--dsw-alias-state-idle-primary': stateIdle,
    '--dsw-alias-label-deep-diving': accentText,
    '--dsw-alias-label-deep-diving-shimmer': labelDeepDivingShimmer,
    '--dsw-alias-onboarding-accent': accentText,
    '--dsw-alias-onboarding-card-fill': onboardingCardFill,
    '--dsw-alias-onboarding-secondary-fill': onboardingSecondary,

    // text
    '--dsw-alias-label-primary': ink,
    '--dsw-alias-label-primary-bluish': ink,
    '--dsw-alias-label-primary-dimmed': inkDimmed,
    '--dsw-alias-label-primary-foreground': onAccent,
    '--dsw-alias-label-primary-inverted': onInk,
    '--dsw-alias-label-secondary': secondary,
    '--dsw-alias-label-tertiary': tertiary,
    '--dsw-alias-label-caption': caption,
    '--dsw-alias-label-dimmed': labelDimmed,
    '--dsw-alias-label-shimmer': labelShimmer,
    '--dsw-alias-label-document-preview': documentLabel,
    '--dsw-alias-menu-icon': inkDimmed,

    // buttons + interactive fills
    '--dsw-alias-button-primary-fill': buttonPrimaryFill,
    '--dsw-alias-button-primary-hover': buttonPrimaryHover,
    '--dsw-alias-button-primary-dimmed': buttonPrimaryDimmed,
    '--dsw-alias-button-contrast-fill': ink,
    '--dsw-alias-button-elevated-fill': buttonElevatedFill,
    '--dsw-alias-button-floating-fill': buttonFloatingFill,
    '--dsw-alias-button-floating-hover': buttonFloatingHover,
    '--dsw-alias-button-ghost-active-fill': active,
    '--dsw-alias-button-ghost-active-hover': ghostActiveHover,
    '--dsw-alias-button-ghost-active-border': accentBorder,
    '--dsw-alias-interactive-bg-hover': hoverFill,
    '--dsw-alias-interactive-bg-active': activeFill,
    '--dsw-alias-interactive-bg-hover-accent': hoverAccent,
    '--dsw-alias-interactive-bg-hover-solid': hoverSolid,
    '--dsw-alias-switch-thumb': switchThumb,

    // cards + settings
    '--dsw-alias-card-fill': cardFill,
    '--dsw-alias-card-fill-hover': cardHover,
    '--dsw-alias-card-tile-fill': cardTile,
    '--dsw-alias-settings-card-fill': settingsCardFill,

    // code / markdown / tags
    '--dsw-alias-markdown-code-block': codeBlock,
    '--dsw-alias-markdown-code-block-banner': codeBanner,
    '--dsw-alias-markdown-code-segment-selected': codeSegSelected,
    '--dsw-alias-markdown-code-segment-unselected': codeSegUnselected,
    '--dsw-alias-markdown-inline-code': inlineCode,
    '--dsw-alias-markdown-citation': markdownCitation,
    '--dsw-alias-markdown-placeholder': markdownPlaceholder,
    '--dsw-alias-markdown-tag': markdownTag,
    '--dsw-alias-turn-trigger-bg': turnTriggerBg,
    '--dsw-alias-turn-trigger-bg-hover': turnTriggerBgHover,

    // json tree
    '--dsw-alias-json-tree-hover': jsonHover,
    '--dsw-alias-json-tree-icon': jsonIcon,
    '--dsw-alias-json-tree-keyword': jsonKeyword,
    '--dsw-alias-json-tree-number': jsonNumber,
    '--dsw-alias-json-tree-property': jsonProperty,
    '--dsw-alias-json-tree-punctuation': jsonPunctuation,
    '--dsw-alias-json-tree-string': jsonString,

    // hovercard / toast / tooltip (dark lift surfaces in both schemes)
    '--dsw-alias-hovercard-bg': darkLift,
    '--dsw-alias-hovercard-label-primary': darkLabelPrimary,
    '--dsw-alias-hovercard-label-secondary': darkLabelSecondary,
    '--dsw-alias-hovercard-label-tertiary': darkLabelTertiary,
    '--dsw-alias-toast-bg': darkLift,
    '--dsw-alias-toast-label': darkLabelPrimary,
    '--dsw-alias-toast-action': toastAction,
    '--dsw-alias-tooltip-bg': darkLift,
    '--dsw-alias-tooltip-label': darkLabelPrimary,
    '--dsw-alias-tooltip-key-bg': tooltipKeyBg,

    // scrollbars
    '--dsw-alias-scrollbar-bg-l1': scroll1,
    '--dsw-alias-scrollbar-bg-l2': scroll2,
    '--dsw-alias-scrollbar-hover-l1': scrollHover1,
    '--dsw-alias-scrollbar-hover-l2': scrollHover2,

    // illustration fills
    '--dsw-alias-illustration-background': illustrationBackground,
    '--dsw-alias-illustration-backing': illustrationBacking,
    '--dsw-alias-illustration-detail': illustrationDetail,
    '--dsw-alias-illustration-inset': illustrationInset,
    '--dsw-alias-illustration-shadow': illustrationShadow,
    '--dsw-alias-illustration-surface': illustrationSurface,

    // sidebar / overlay surfaces that only exist as `--dsw-specific-*` tokens
    '--dsw-specific-sidebar-fill': side,
    '--dsw-specific-sidebar-nav-item-active': active,
    '--dsw-specific-sidebar-nav-item-active-accent': accentSoft,
    '--dsw-specific-sidebar-right-flash': accentBorder,
    '--dsw-specific-bubble': active,
    '--dsw-specific-bubble-highlight': bubbleHighlight,
    '--dsw-specific-input-major': panel,
    '--dsw-specific-login-input': loginInput,
    '--dsw-specific-selector': active,
    '--dsw-specific-tip': chipFill,
    '--dsw-specific-guide-hero': guideHero,
    '--dsw-alias-menu-group-header-fill': menuGroupHeaderFill,
    '--dsw-menu-surface-fill': menuSurfaceFill,
    '--dsw-specific-menu': specificMenu,
    '--dsw-specific-file-upload-track': uploadTrack,
  }
}

/**
 * Build the full override map for a weather scene.
 *
 * @param {'clear'|'rain'|'snow'|'dusk'|'night'} scene
 * @param {'light'|'dark'} [colorScheme] optional; only validated. The returned
 *   layer always carries BOTH branches, because ThemeRuntime's composeActive()
 *   picks `modes[active.colorScheme]` itself (so the same layer is correct when
 *   the user flips DSH light/dark). Passing the current active.colorScheme is
 *   harmless; use buildThemeOverridesForScheme() when you need flat values.
 * @returns {Record<string, { light: string, dark: string }>} token name → pair.
 *   Token names include the `--dsw-alias-` / `--dsw-specific-` / `--dsw-`
 *   prefix exactly as accepted by `ctx.theme.overrideTokens(source, tokens)`.
 *   For `night`, `light` and `dark` are identical (the night dark palette).
 * @throws {RangeError} for an unknown scene.
 */
function buildThemeOverrides(scene, colorScheme) {
  if (!SCENES.includes(scene)) {
    throw new RangeError(
      `buildThemeOverrides: unknown scene ${JSON.stringify(scene)} (expected one of ${SCENES.join(', ')})`,
    )
  }
  if (colorScheme !== undefined && colorScheme !== 'light' && colorScheme !== 'dark') {
    throw new RangeError(
      `buildThemeOverrides: unknown colorScheme ${JSON.stringify(colorScheme)} (expected 'light' or 'dark')`,
    )
  }
  const palette = SCENE_PALETTES[scene]
  // `night` overrides the visible scheme regardless of the saved DSH preference:
  // derive BOTH branches with the dark algorithm from its only palette.
  const light = buildScheme(palette.light, scene === 'night' ? 'dark' : 'light')
  const dark = buildScheme(palette.dark, 'dark')

  const overrides = {}
  for (const name of Object.keys(light)) {
    overrides[name] = { light: light[name], dark: dark[name] }
  }
  return overrides
}

/**
 * Flattened variant for a caller that explicitly applies the layer for DSH's
 * CURRENT active.colorScheme only: every token's pair has both branches set to
 * the value that belongs to `colorScheme` (so `overrideTokens` picks the same
 * value whichever branch is active). `night` still resolves to the night dark
 * palette for both schemes.
 *
 * IMPORTANT: with this variant the layer is only correct for that scheme. If
 * the user flips DSH light/dark, re-run it and call overrideTokens again (or
 * simply use buildThemeOverrides(scene), whose two branches are always both
 * right and need no re-apply).
 *
 * @param {'clear'|'rain'|'snow'|'dusk'|'night'} scene
 * @param {'light'|'dark'} colorScheme the DSH active.colorScheme to flatten for
 * @returns {Record<string, { light: string, dark: string }>}
 */
function buildThemeOverridesForScheme(scene, colorScheme) {
  if (colorScheme !== 'light' && colorScheme !== 'dark') {
    throw new RangeError(
      `buildThemeOverridesForScheme: unknown colorScheme ${JSON.stringify(colorScheme)} (expected 'light' or 'dark')`,
    )
  }
  const overrides = buildThemeOverrides(scene, colorScheme)
  const flattened = {}
  for (const [name, pair] of Object.entries(overrides)) {
    flattened[name] = { light: pair[colorScheme], dark: pair[colorScheme] }
  }
  return flattened
}

    return { THEME_SOURCE, SCENES, buildThemeOverrides };
  })();
  const { THEME_SOURCE, SCENES, buildThemeOverrides } = __theme;

    function createCanopyEngine(env) {
  const window = env.window;
  const document = env.document;
  const matchMedia = env.matchMedia;
  const Image = env.Image;
  const requestAnimationFrame = env.requestAnimationFrame;
  const cancelAnimationFrame = env.cancelAnimationFrame;
  const __assetBase = env.assetBase || '';
  const __initialTree = env.initialTree || 'maple';
  let disposed = false;

  function handleVisibilityChange() {
    if (disposed) return;
    if (document.hidden) {
      if (request) {
        cancelAnimationFrame(request);
        request = 0;
      }
      lastTime = 0;
      brushLast = 0;
      brushAccumulator = 0;
      brush.clear();
      bambooRig?.clear();
      clearPointerWindState();
      rainWash.clearWakes();
      foregroundLayer.clearBrushLeaves();
    } else if (playing) {
      wake();
    } else if (loaded) {
      paint();
    }
  }

  window.document.addEventListener('visibilitychange', handleVisibilityChange);
  let resolveReady, rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  env.onReady = () => resolveReady();
  env.onError = (error) => rejectReady(error);
// Each ellipse runs along a visible side branch, from its fork into its leaves.
// Coordinates and radii are in the shared 1618 × 972 artwork.
const brushWidth = 1618, brushHeight = 972;
function normalizeBrushBranches(raw) {
  return raw.map(([pivot, crown, radius]) => {
    const dx = crown[0] - pivot[0], dy = crown[1] - pivot[1];
    const length = Math.hypot(dx, dy);
    return { pivot, crown, radius, axis: [dx / length, dy / length] };
  });
}
const mapleBrushBranches = normalizeBrushBranches([
  [[530,467], [262,426], [208,66]],  // Far gold spray
  [[921,220], [640,249], [245,74]],  // Upper gold spray
  [[838,341], [545,421], [257,69]],  // Middle orange spray
  [[680,600], [342,615], [255,67]],  // Left red spray
  [[875,555], [585,700], [251,67]],  // Lower left fork
  [[982,610], [763,738], [196,76]],  // Lowest red spray
  [[1224,372], [1048,548], [214,83]], // Lower right fork
  [[1362,183], [1403,316], [131,83]], // Right red spray
  [[1244,125], [1007,132], [218,83]], // Upper orange spray
]);
const brushMaxBend = .073;

function brushRegion(branch, x, y) {
  const dx=x-branch.crown[0], dy=y-branch.crown[1];
  const [a,b]=branch.axis;
  return Math.hypot((a*dx+b*dy)/branch.radius[0],(a*dy-b*dx)/branch.radius[1]);
}

function branchBrushGLSL(branches = mapleBrushBranches) {
  const vec = ([x,y]) => `vec2(${x.toFixed(5)},${y.toFixed(5)})`;
  const size = vec([brushWidth,brushHeight]);
  const expressions = branches.map(({pivot,crown,radius,axis},i) => `
  moveBranch(point,${vec(pivot)},${vec(crown)},${vec(radius)},${vec(axis)},u_branches[${Math.floor(i/3)}][${i%3}],offset,coverage);`).join('');
  const shedExpressions = branches.map(({crown,radius,axis},i) => `
  accumShed(point,${vec(crown)},${vec(radius)},${vec(axis)},u_snowShed[${Math.floor(i/3)}][${i%3}],shed);`).join('');
  return `
uniform vec3 u_branches[${Math.ceil(branches.length/3)}];
uniform vec3 u_snowShed[${Math.ceil(branches.length/3)}];
uniform float u_brushing;
void moveBranch(vec2 point,vec2 pivot,vec2 crown,vec2 radius,vec2 axis,float angle,inout vec2 offset,inout float coverage){
  if(abs(angle)<.0001)return;
  vec2 p=point-crown;
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))/radius;
  float weight=1.0-smoothstep(.29,1.0,length(q));
  if(weight<=0.0)return;
  vec2 arm=point-pivot;
  float c=cos(angle),s=sin(angle);
  vec2 turn=vec2((1.0-c)*arm.x-s*arm.y,s*arm.x+(1.0-c)*arm.y);
  // Preserve the small rotation at the fork and cap the texture travel at
  // the edge where a spray blends back into the stationary painting.
  vec2 stretch=turn/(.34*radius.y);
  offset+=turn*(weight*inversesqrt(1.0+dot(stretch,stretch)));
  coverage+=weight;
}
void accumShed(vec2 point,vec2 crown,vec2 radius,vec2 axis,float amount,inout float shed){
  if(amount<.002)return;
  vec2 p=point-crown;
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))/(radius*1.08);
  float w=1.0-smoothstep(.22,1.0,length(q));
  shed=max(shed,w*amount);
}
float branchSnowShed(vec2 uv){
  vec2 point=uv*${size};
  float shed=0.;
  ${shedExpressions}
  return clamp(shed,0.,1.);
}
vec2 branchPush(vec2 uv){
  vec2 point=uv*${size};
  vec2 offset=vec2(0.);
  float coverage=0.;
  ${expressions}
  return offset/(${size}*max(1.0,coverage));
}`;
}

function createCanopyBrush(foregroundCount, initialBranches = mapleBrushBranches) {
  let branches = initialBranches;
  let freqScale = 1;
  const springs = Array.from({length:9+foregroundCount},(_,index) => ({
    angle:0, velocity:0, frequency:index<9 ? 6.5+index%4*.38 : 7.2+index%3*.45
  }));
  const angles = new Float32Array(springs.length);
  const paintedAngles = new Float32Array(9);
  const snowShed = new Float32Array(9);
  const snowBursts = [];
  let lastSnowBurst = -Infinity;
  let previous;
  let active = false, painted = false;
  let lastRelease = -Infinity;
  let bendingWork = 0;
  let lastHit = -Infinity;
  let lastBranch = -1;
  let queuedRelease;

  function branchAt(u, v) {
    let best = 1, winner = -1;
    branches.forEach((branch,index) => {
      const distance=brushRegion(branch,u*brushWidth,v*brushHeight);
      if(distance<best){
        best=distance;
        winner=index;
      }
    });
    return winner;
  }

  function move(x, y, time, scene, hit, foregroundHit, recordSnow = false) {
    const old = previous;
    if (old && time-old.time<=150 && Math.hypot(x-old.x,y-old.y)<1.5) return false;
    previous = { x, y, time };
    if (!old || time - old.time > 150) return false;
    const dx = x - old.x, dy = y - old.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 145 || Math.min(y, old.y) > scene.y + scene.height + 14) return false;

    const steps = Math.ceil(distance / 5);
    let contact;
    for (let step = steps; step >= 1; step--) {
      const u = (mix(old.x, x, step / steps) - scene.x) / scene.w;
      const v = (mix(old.y, y, step / steps) - scene.y) / scene.h;
      const sprite=foregroundHit?.(u,v);
      if(sprite){
        contact={u,v,...sprite};
        break;
      }
      const [bx,by]=offset(u,v);
      const tx=u-bx, ty=v-by;
      const index=branchAt(tx,ty);
      if(index>=0 && hit(tx,ty)){
        contact={u:tx,v:ty,index,pivot:branches[index].pivot};
        break;
      }
    }
    if (!contact) return false;

    const {u,v,index,pivot}=contact;
    const armX=u*brushWidth-pivot[0], armY=v*brushHeight-pivot[1];
    const leverage=Math.max(18,Math.hypot(armX,armY));
    // Leaf drag adds a small sideways bend on strokes along the twig.
    const torque=(armX*dy-armY*dx)/(leverage*distance) - .24*dx/distance;
    const speed=distance/Math.max(time-old.time,9);
    const sprite=index>=branches.length;
    const strokeWidth=sprite?Math.max(13,scene.w*.047):Math.max(28,scene.w*.105);
    const sweep=clamp(distance/strokeWidth,0,.86);
    const impulse=2.05*torque*sweep*(.49+.51*smooth(speed/1.1));
    const spring=springs[index];
    spring.velocity=clamp(spring.velocity+impulse,-.79,.79);

    // Record per-branch snow-shedding impulse and burst site when brushing snowy boughs.
    if (recordSnow) {
      const shedIdx=index<branches.length?index:branchAt(u,v);
      const shake=clamp(Math.abs(impulse)*1.55+sweep*.28,0,.92);
      if(shedIdx>=0&&shake>.08){
        snowShed[shedIdx]=clamp(snowShed[shedIdx]+shake*.58,0,.92);
        if(shake>.16&&time-lastSnowBurst>110){
          const dtMs=Math.max(time-old.time,12);
          snowBursts.push({u,v,vx:clamp(dx/dtMs*38,-95,95),vy:clamp(dy/dtMs*32,-55,85),power:shake});
          if(snowBursts.length>12)snowBursts.shift();
          lastSnowBurst=time;
        }
      }
    }

    const elapsed=time-lastHit;
    bendingWork=(index===lastBranch&&elapsed<245 ? bendingWork*Math.exp(-elapsed/480) : 0) +
      sweep*smooth((speed-.32)/.76);
    lastHit=time;
    lastBranch=index;
    if (bendingWork > .89 && time - lastRelease > 2700) {
      queuedRelease = { u, v, index, direction: dx / distance, time: time + 105 };
      lastRelease = time;
      bendingWork = 0;
    }
    active = true;
    return true;
  }

  function step(dt) {
    active = painted = false;
    springs.forEach((spring, index) => {
      const f = spring.frequency;
      spring.velocity -= (spring.angle * f * f + spring.velocity * 1.32 * f) * dt;
      const limit=index<branches.length ? brushMaxBend : .19;
      const next = spring.angle + spring.velocity * dt;
      spring.angle = clamp(next,-limit,limit);
      if (next !== spring.angle) spring.velocity = 0;
      if (Math.abs(spring.angle) < .0001 && Math.abs(spring.velocity) < .0017) {
        spring.angle = spring.velocity = 0;
      }
      if (spring.angle || spring.velocity) active = true;
      if (spring.angle && index<branches.length) painted = true;
      angles[index] = spring.angle;
      if(index<branches.length)paintedAngles[index]=spring.angle;
    });
  }

  function offset(u, v) {
    if (!painted) return [0, 0];
    const px=u*brushWidth, py=v*brushHeight;
    let x=0,y=0,total=0;
    branches.forEach((branch,index)=>{
      const angle=angles[index];
      if(Math.abs(angle)<.0001)return;
      const weight=1-smooth((brushRegion(branch,px,py)-.29)/.71);
      if(weight<=0)return;
      const dx=px-branch.pivot[0],dy=py-branch.pivot[1];
      const c=Math.cos(angle),s=Math.sin(angle);
      const tx=(1-c)*dx-s*dy,ty=s*dx+(1-c)*dy;
      const scale=weight/Math.hypot(1,tx/(.34*branch.radius[1]),ty/(.34*branch.radius[1]));
      x+=tx*scale;
      y+=ty*scale;
      total+=weight;
    });
    const coverage=Math.max(1,total);
    return [x/(brushWidth*coverage),y/(brushHeight*coverage)];
  }

  // Invert the paint lookup for attachments, water outlets and fallen leaves.
  function position(u, v) {
    if (!painted) return [u, v];
    let x = u, y = v;
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = offset(x, y);
      x = u + dx;
      y = v + dy;
    }
    return [x, y];
  }

  function takeRelease(now) {
    if (!queuedRelease || now < queuedRelease.time) return;
    const release = queuedRelease;
    queuedRelease = undefined;
    return release;
  }

  function takeSnowBursts() {
    if (!snowBursts.length) return null;
    return snowBursts.splice(0, snowBursts.length);
  }

  function stepSnow(dt, refillRate = 1) {
    let hasShed = false;
    for (let i = 0; i < branches.length; i++) {
      if (snowShed[i] > 0) {
        snowShed[i] = Math.max(0, snowShed[i] - dt * .022 * refillRate);
        if (snowShed[i] > .002) hasShed = true;
        else snowShed[i] = 0;
      }
    }
    return hasShed;
  }

  function shedAt(u, v) {
    const px = u * brushWidth, py = v * brushHeight;
    let shed = 0;
    for (let i = 0; i < branches.length; i++) {
      const amount = snowShed[i];
      if (amount < .002) continue;
      const dist = brushRegion(branches[i], px, py) / 1.08;
      const w = 1 - smooth((dist - .22) / .78);
      if (w * amount > shed) shed = w * amount;
    }
    return clamp(shed, 0, 1);
  }

  function setTree(nextBranches, nextFreqScale = 1) {
    branches = nextBranches;
    freqScale = nextFreqScale;
    springs.forEach((spring, index) => {
      spring.frequency = (index < branches.length ? 6.5 + index % 4 * .38 : 7.2 + index % 3 * .45) * freqScale;
    });
    clear();
  }

  function clear() {
    for (const spring of springs) spring.angle = spring.velocity = 0;
    angles.fill(0);
    paintedAngles.fill(0);
    snowShed.fill(0);
    snowBursts.length = 0;
    previous = queuedRelease = undefined;
    bendingWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastBranch = -1;
    active = painted = false;
  }

  return {
    move, step, stepSnow, clear, setTree, offset, position, angles, paintedAngles, snowShed, shedAt,
    branchAt, takeRelease, takeSnowBursts,
    get branchCount() { return branches.length; },
    forgetPointer() { previous = undefined; },
    get painted() { return painted; },
    get hasSnowShed() { return snowShed.some(v => v > .002); },
    get active() { return active || Boolean(queuedRelease); },
  };
}

// 4-Level Modular Botanical Bamboo Engine for Qingzhu (青竹).
// Zero mask slicing, zero duplicated plates, zero cardboard-block swinging.
//
// Hierarchy rendered in one unified WebGL pipeline on #tree:
//   Level 0: mist.png       (1618×972) — soft distant misty grove parallax wash
//   Level 1: culms.png      (1618×972) — right-edge culms + bare upper arch + lower cane
//   Level 2: sprigs.png     (1161×820) — 11 placed twigs from 6 unique complete sprigs
//            (2-mode clamped Euler-Bernoulli cantilever + lateral leaf-fan drag & flutter)
//   Level 3: leaves.png     (1192×616) — 10 child sub-clusters + 13 detachable hero lance leaves
//            (lighter livelier petiole springs + inertial whip from parent twigs;
//             brisk flick/gust literally detaches an attached hero leaf at t=0!)

const bambooSourceW = 1618, bambooSourceH = 972;
const bambooSprigsW = 1161, bambooSprigsH = 820;
const bambooLeavesW = 1192, bambooLeavesH = 616;

// Exact measured metadata from scratch/bamboo_modular_meta.json
const bambooSprigDefs = [
  { id: 0, rect: [0, 0, 387, 410],     pivot: [349.2, 64.2],   tip: [85.0, 367.0],  stemLen: 401.9, halfW: 132.0, sockets: [[136.6, 10.3], [225.0, 10.4], [305.4, 14.4]] },
  { id: 1, rect: [387, 0, 387, 410],   pivot: [716.5, 57.8],   tip: [464.0, 374.0], stemLen: 404.6, halfW: 141.2, sockets: [[137.6, 12.0], [226.6, 5.8],  [307.5, 8.4]]  },
  { id: 2, rect: [774, 0, 387, 410],   pivot: [1109.0, 42.3],  tip: [898.0, 373.0], stemLen: 392.3, halfW: 159.0, sockets: [[133.4, 24.0], [219.7, 16.4], [298.1, 17.3]] },
  { id: 3, rect: [0, 410, 387, 410],   pivot: [346.1, 446.9],  tip: [98.0, 785.0],  stemLen: 419.4, halfW: 157.5, sockets: [[142.6, 7.6],  [234.8, 14.8], [318.7, 15.2]] },
  { id: 4, rect: [387, 410, 387, 410], pivot: [716.6, 452.2],  tip: [470.0, 782.0], stemLen: 411.8, halfW: 144.6, sockets: [[140.0, 22.2], [230.6, 7.3],  [313.0, 9.7]]  },
  { id: 5, rect: [774, 410, 387, 410], pivot: [1112.5, 439.7], tip: [864.0, 791.0], stemLen: 430.3, halfW: 114.4, sockets: [[146.3, 3.4],  [241.0, 0.5],  [327.0, 6.9]]  },
];

const bambooSubDefs = [
  { id: 0, rect: [0, 0, 298, 308],   pivot: [273.1, 24.3],  tip: [81.0, 287.0],  stemLen: 325.5, halfW: 113.0 },
  { id: 1, rect: [298, 0, 298, 308], pivot: [551.4, 29.8],  tip: [461.0, 280.0], stemLen: 266.1, halfW: 127.9 },
  { id: 2, rect: [596, 0, 298, 308], pivot: [868.5, 27.1],  tip: [668.0, 282.0], stemLen: 324.4, halfW: 105.8 },
  { id: 3, rect: [894, 0, 298, 308], pivot: [1155.7, 30.2], tip: [926.0, 183.0], stemLen: 275.9, halfW: 118.9 },
];

// Row 1 slender lance bamboo leaves (~6:1 ratio) — shared identically with #foreground-layer!
const bambooLeafDefs = [
  { id: 0, rect: [0, 308, 298, 308],   pivot: [249.0, 339.8],  tip: [43.0, 586.0],  stemLen: 321.0, halfW: 33.3 },
  { id: 1, rect: [298, 308, 298, 308], pivot: [550.0, 342.5],  tip: [337.0, 584.0], stemLen: 322.0, halfW: 31.4 },
  { id: 2, rect: [596, 308, 298, 308], pivot: [849.9, 340.0],  tip: [634.0, 588.0], stemLen: 328.9, halfW: 37.3 },
  { id: 3, rect: [894, 308, 298, 308], pivot: [1143.3, 337.3], tip: [937.0, 589.0], stemLen: 325.4, halfW: 30.0 },
];

// 23 orderly, node-anchored interactive twigs (7 midground soft + 16 foreground crisp).
// Every single twig pivot sits squarely on a painted bamboo node of culms.png.
const bambooTwigPlacements = [
  // Midground (behind culms: 7 soft depth twigs bridging cleanly into the hand-painted mist grove)
  { name: 'arch_bg_right',       sprig: 3, parent: 'arch',  attach: [1014, 196], scale: 0.90, angle: -0.06, behind: true,  alpha: 0.50 }, // 0
  { name: 'culm_bg_upper',       sprig: 3, parent: 'culm',  attach: [1315, 118], scale: 0.88, angle:  0.24, behind: true,  alpha: 0.62 }, // 1
  { name: 'lower_bg_soft',       sprig: 3, parent: 'lower', attach: [1304, 378], scale: 0.74, angle: -0.18, behind: true,  alpha: 0.54 }, // 2
  { name: 'arch_bg_mid',         sprig: 3, parent: 'arch',  attach: [646, 198],  scale: 0.84, angle: -0.18, behind: true,  alpha: 0.46 }, // 3
  { name: 'arch_bg_left',        sprig: 3, parent: 'arch',  attach: [410, 294],  scale: 0.74, angle: -0.14, behind: true,  alpha: 0.48 }, // 4
  { name: 'arch_bg_center',      sprig: 5, parent: 'arch',  attach: [840, 182],  scale: 0.86, angle: -0.16, behind: true,  alpha: 0.48 }, // 5
  { name: 'lower_bg_mid',        sprig: 3, parent: 'lower', attach: [1180, 440], scale: 0.78, angle: -0.10, behind: true,  alpha: 0.50 }, // 6
  // Foreground (16 crisp articulated twigs forming a lush, cohesive, orderly bamboo grove)
  { name: 'arch_far_left_tip',   sprig: 0, parent: 'arch',  attach: [298, 376],  scale: 0.64, angle:  0.14, behind: false, alpha: 0.96 }, // 7
  { name: 'arch_left_crown',     sprig: 1, parent: 'arch',  attach: [396, 304],  scale: 0.68, angle:  0.56, behind: false, alpha: 0.94 }, // 8
  { name: 'arch_left_drop',      sprig: 1, parent: 'arch',  attach: [458, 270],  scale: 0.82, angle: -0.12, behind: false, alpha: 1.00 }, // 9
  { name: 'arch_mid_left_fill',  sprig: 0, parent: 'arch',  attach: [542, 232],  scale: 0.74, angle: -0.18, behind: false, alpha: 0.98 }, // 10
  { name: 'arch_crown_up',       sprig: 0, parent: 'arch',  attach: [646, 198],  scale: 0.74, angle:  0.88, behind: false, alpha: 0.96 }, // 11
  { name: 'arch_mid_hang',       sprig: 2, parent: 'arch',  attach: [736, 188],  scale: 0.88, angle: -0.26, behind: false, alpha: 1.00 }, // 12
  { name: 'arch_center_drop',    sprig: 1, parent: 'arch',  attach: [856, 184],  scale: 0.82, angle: -0.20, behind: false, alpha: 0.98 }, // 13
  { name: 'arch_right_crown',    sprig: 5, parent: 'arch',  attach: [996, 186],  scale: 0.84, angle:  0.98, behind: false, alpha: 0.95 }, // 14
  { name: 'arch_right_accent',   sprig: 4, parent: 'arch',  attach: [1014, 196], scale: 0.80, angle: -0.20, behind: false, alpha: 1.00 }, // 15
  { name: 'arch_right_under',    sprig: 5, parent: 'arch',  attach: [1132, 232], scale: 0.82, angle: -0.14, behind: false, alpha: 0.98 }, // 16
  { name: 'arch_shoulder_crown', sprig: 1, parent: 'arch',  attach: [1180, 248], scale: 0.78, angle:  0.86, behind: false, alpha: 0.95 }, // 17
  { name: 'culm_junction_spray', sprig: 2, parent: 'culm',  attach: [1378, 168], scale: 0.86, angle:  0.14, behind: false, alpha: 0.96 }, // 18
  { name: 'lower_mid_fan',       sprig: 1, parent: 'lower', attach: [1212, 412], scale: 0.84, angle:  0.22, behind: false, alpha: 1.00 }, // 19
  { name: 'lower_mid_accent',    sprig: 4, parent: 'lower', attach: [1144, 470], scale: 0.74, angle: -0.22, behind: false, alpha: 0.98 }, // 20
  { name: 'lower_tip_pendant',   sprig: 5, parent: 'lower', attach: [1072, 540], scale: 0.82, angle:  0.06, behind: false, alpha: 1.00 }, // 21
  { name: 'culm_lower_tuft',     sprig: 0, parent: 'culm',  attach: [1458, 558], scale: 0.60, angle:  0.16, behind: false, alpha: 0.88 }, // 22
];

// 21 child sub-clusters distributed across the foreground twig sockets
const bambooSubPlacements = [
  { twig: 7,  socket: 1, sub: 0, scale: 0.54, angle:  0.28, alpha: 0.96 },
  { twig: 7,  socket: 2, sub: 1, scale: 0.50, angle: -0.20, alpha: 0.94 },
  { twig: 8,  socket: 1, sub: 0, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 9,  socket: 1, sub: 1, scale: 0.58, angle:  0.24, alpha: 1.00 },
  { twig: 9,  socket: 2, sub: 0, scale: 0.52, angle: -0.22, alpha: 0.94 },
  { twig: 10, socket: 1, sub: 0, scale: 0.52, angle:  0.22, alpha: 0.94 },
  { twig: 11, socket: 1, sub: 1, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 12, socket: 1, sub: 2, scale: 0.58, angle:  0.22, alpha: 0.98 },
  { twig: 12, socket: 2, sub: 3, scale: 0.54, angle: -0.24, alpha: 0.98 },
  { twig: 13, socket: 1, sub: 1, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 13, socket: 2, sub: 2, scale: 0.50, angle: -0.20, alpha: 0.94 },
  { twig: 14, socket: 1, sub: 0, scale: 0.50, angle: -0.16, alpha: 0.94 },
  { twig: 15, socket: 1, sub: 3, scale: 0.56, angle:  0.26, alpha: 1.00 },
  { twig: 16, socket: 1, sub: 2, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 16, socket: 2, sub: 1, scale: 0.50, angle: -0.18, alpha: 0.94 },
  { twig: 17, socket: 1, sub: 1, scale: 0.52, angle: -0.18, alpha: 0.94 },
  { twig: 18, socket: 1, sub: 2, scale: 0.52, angle:  0.18, alpha: 0.96 },
  { twig: 19, socket: 1, sub: 0, scale: 0.58, angle:  0.20, alpha: 0.98 },
  { twig: 20, socket: 1, sub: 3, scale: 0.54, angle:  0.20, alpha: 0.96 },
  { twig: 21, socket: 1, sub: 2, scale: 0.56, angle: -0.20, alpha: 0.96 },
  { twig: 21, socket: 2, sub: 1, scale: 0.54, angle:  0.28, alpha: 0.96 },
];

// 18 detachable hero single slender lance leaves
const bambooHeroPlacements = [
  { twig: 7,  la: 0.92, lb:  -6, leaf: 0, scale: 0.36, angle:  0.14 },
  { twig: 7,  la: 0.72, lb:  22, leaf: 1, scale: 0.34, angle: -0.32 },
  { twig: 8,  la: 0.88, lb:   8, leaf: 0, scale: 0.35, angle:  0.12 },
  { twig: 9,  la: 0.94, lb:  -8, leaf: 2, scale: 0.38, angle: -0.10 },
  { twig: 9,  la: 0.76, lb:  28, leaf: 0, scale: 0.35, angle: -0.28 },
  { twig: 10, la: 0.90, lb:   6, leaf: 0, scale: 0.36, angle:  0.10 },
  { twig: 11, la: 0.90, lb:  10, leaf: 0, scale: 0.36, angle:  0.12 },
  { twig: 12, la: 0.95, lb:  -4, leaf: 2, scale: 0.40, angle: -0.06 },
  { twig: 12, la: 0.78, lb:  32, leaf: 1, scale: 0.36, angle: -0.34 },
  { twig: 13, la: 0.92, lb:  -8, leaf: 1, scale: 0.38, angle: -0.10 },
  { twig: 14, la: 0.88, lb: -10, leaf: 1, scale: 0.36, angle:  0.16 },
  { twig: 15, la: 0.80, lb:  -4, leaf: 3, scale: 0.40, angle:  0.08 },
  { twig: 16, la: 0.90, lb:   8, leaf: 2, scale: 0.38, angle: -0.12 },
  { twig: 18, la: 0.88, lb:  -8, leaf: 2, scale: 0.38, angle:  0.14 },
  { twig: 19, la: 0.92, lb: -12, leaf: 0, scale: 0.38, angle:  0.18 },
  { twig: 19, la: 0.76, lb:  26, leaf: 2, scale: 0.36, angle: -0.22 },
  { twig: 21, la: 0.95, lb:  -6, leaf: 1, scale: 0.40, angle:  0.06 },
  { twig: 21, la: 0.74, lb:  24, leaf: 0, scale: 0.36, angle: -0.26 },
];

// Diluted watercolor grove backdrop is now painted directly in assets/bamboo/mist.png
// (3 translucent celadon-sage vertical stalks + orderly arching pale branches) — zero stamp clutter!
const bambooBgSprigPlacements = [];
const bambooBgSubPlacements = [];

// Smooth fishing-rod cantilever kinematics for the bare bamboo canes in culms.png.
// Must match BAMBOO_CULM_VS exactly so twig bases stay 0px locked on flexing bamboo nodes!
function evalCaneDisp(x, y, archBend, lowBend, trunkLean) {
  const freeArch = clamp((1440 - x) / 1180, 0, 1);
  const wLower = smooth((y - 340) / 120) * smooth((1440 - x) / 220);
  const archY = archBend * Math.pow(freeArch, 1.55);
  const archX = -0.00055 * archBend * archBend * Math.pow(freeArch, 1.4);
  const freeLow = clamp((y - 360) / 360, 0, 1);
  const lowX = -lowBend * 0.42 * Math.pow(freeLow, 1.50);
  const lowY = lowBend * 0.62 * Math.pow(freeLow, 1.45);
  const sTrunk = clamp((860 - y) / 860, 0, 1);
  return [
    mix(archX, lowX, wLower) + trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + Math.abs(trunkLean) * 0.06 * sTrunk * sTrunk,
  ];
}

// Local cane slope delta so mounted twigs rotate seamlessly with their flexing bamboo cane.
function evalCaneSlope(x, y, parent, archBend, lowBend, trunkLean) {
  if (parent === 'culm') return trunkLean * -0.0022;
  const h = 42;
  const [x0, y0] = evalCaneDisp(x, y, archBend, lowBend, trunkLean);
  const [x1, y1] = evalCaneDisp(x - h, y, archBend, lowBend, trunkLean);
  return clamp(-Math.atan2(y1 - y0, Math.max(8, h + x0 - x1)), -0.35, 0.35);
}

// Unified weather/lighting fragment shader for mist, culms, sprigs, sub-clusters, and hero leaves.
// All shared uniforms with vertex shaders use explicit `highp` to match GLSL ES precision rules.
const BAMBOO_FS = `
precision mediump float;
varying vec2 v_uv;
varying vec2 v_worldUv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform vec4 u_uvBounds;      // minU, minV, maxU, maxV for strict cell clamping (zero atlas bleed!)
uniform vec2 u_texelStep;     // 1/texW, 1/texH
uniform highp float u_time;
uniform float u_alpha;
uniform float u_isMist;
uniform float u_isBg;
uniform float u_isMid;
uniform float u_bgSoft;
uniform float u_dark;
uniform float u_rain;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_sprayShed;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
uniform highp float u_seed;

vec4 sampleSoft(vec2 uv) {
  vec4 c = texture2D(u_tex, uv);
  if (u_bgSoft < 0.05) return c;
  // Wide velvety wet-on-wet blur for far background washes; gentle defocus for midground.
  float spread = u_isBg > 0.5 ? (3.6 * u_bgSoft) : (1.5 * u_bgSoft);
  vec2 stepPx = u_texelStep * spread;
  vec2 u1 = clamp(uv + vec2(stepPx.x, 0.0), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u2 = clamp(uv - vec2(stepPx.x, 0.0), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u3 = clamp(uv + vec2(0.0, stepPx.y), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u4 = clamp(uv - vec2(0.0, stepPx.y), u_uvBounds.xy, u_uvBounds.zw);
  vec2 u5 = clamp(uv + stepPx * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u6 = clamp(uv - stepPx * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u7 = clamp(uv + vec2(stepPx.x, -stepPx.y) * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  vec2 u8 = clamp(uv + vec2(-stepPx.x, stepPx.y) * 0.72, u_uvBounds.xy, u_uvBounds.zw);
  return c * 0.20 +
    (texture2D(u_tex, u1) + texture2D(u_tex, u2) + texture2D(u_tex, u3) + texture2D(u_tex, u4)) * 0.12 +
    (texture2D(u_tex, u5) + texture2D(u_tex, u6) + texture2D(u_tex, u7) + texture2D(u_tex, u8)) * 0.08;
}

// Monochromatic atmospheric wash color matching each sky & theme so far bamboo
// never reads as muddy gray/dirty stamps (true East-Asian watercolor "远虚无墨").
vec3 skyWashPigment() {
  if (u_dusk > 0.5) {
    return u_dark > 0.5
      ? mix(vec3(0.56, 0.37, 0.28), vec3(0.34, 0.26, 0.30), v_worldUv.x)
      : mix(vec3(0.86, 0.69, 0.58), vec3(0.84, 0.68, 0.58), v_worldUv.x);
  }
  if (u_night > 0.5) {
    return mix(vec3(0.28, 0.40, 0.54), vec3(0.20, 0.30, 0.44), v_worldUv.x);
  }
  if (u_snowMode > 0.5) {
    return u_dark > 0.5 ? vec3(0.36, 0.45, 0.53) : vec3(0.64, 0.72, 0.80);
  }
  if (u_rain > 0.05) {
    return u_dark > 0.5 ? vec3(0.31, 0.40, 0.46) : vec3(0.58, 0.66, 0.72);
  }
  return u_dark > 0.5 ? vec3(0.36, 0.49, 0.42) : vec3(0.60, 0.68, 0.62);
}

void main(){
  vec4 col = sampleSoft(v_uv);
  if (col.a < 0.004) discard;
  // Hand-painted diluted watercolor bamboo grove backdrop (mist.png):
  // Preserve authentic internal watercolor tonal gradation while harmonizing cleanly with each sky!
  if (u_isMist > 0.5) {
    vec3 rgb = col.rgb / col.a;
    vec3 outRgb = rgb;
    float aMul = 1.0;
    if (u_dusk > 0.5) {
      outRgb = u_dark > 0.5
        ? mix(vec3(rgb.r * 0.72 + 0.12, rgb.g * 0.50 + 0.04, rgb.b * 0.42 + 0.05), vec3(0.54, 0.34, 0.26), 0.36)
        : mix(vec3(rgb.r * 0.90 + 0.14, rgb.g * 0.78 + 0.10, rgb.b * 0.68 + 0.08), vec3(0.86, 0.70, 0.58), 0.46);
      aMul = u_dark > 0.5 ? 1.02 : 1.02;
    } else if (u_night > 0.5) {
      outRgb = mix(vec3(rgb.r * 0.42 + 0.08, rgb.g * 0.55 + 0.12, rgb.b * 0.72 + 0.18), vec3(0.28, 0.40, 0.54), 0.36);
      aMul = 1.24;
    } else if (u_snowMode > 0.5) {
      outRgb = mix(rgb, u_dark > 0.5 ? vec3(0.38, 0.48, 0.56) : vec3(0.66, 0.74, 0.82), 0.48);
      aMul = mix(1.06, 0.82, u_snowCover);
    } else if (u_rain > 0.05) {
      outRgb = mix(rgb, u_dark > 0.5 ? vec3(0.32, 0.42, 0.48) : vec3(0.58, 0.67, 0.73), 0.42);
      aMul = u_dark > 0.5 ? 1.12 : 1.02;
    } else {
      outRgb = u_dark > 0.5
        ? mix(rgb * 0.86 + vec3(0.10, 0.17, 0.13), vec3(0.40, 0.54, 0.46), 0.46)
        : mix(rgb, vec3(0.62, 0.72, 0.64), 0.14);
      aMul = u_dark > 0.5 ? 1.38 : 1.16;
    }
    float outA = clamp(col.a * aMul * u_alpha, 0.0, 1.0);
    gl_FragColor = vec4(clamp(outRgb, 0.0, 1.0) * outA, outA);
    return;
  }
  if (u_isBg > 0.5) {
    float washA = pow(clamp(col.a, 0.0, 1.0), 0.76);
    vec3 pigment = skyWashPigment();
    float modeFade = u_snowMode > 0.5 ? mix(0.95, 0.74, u_snowCover) : (u_dusk > 0.5 ? 0.88 : 1.0);
    gl_FragColor = vec4(pigment * washA, washA) * u_alpha * modeFade;
    return;
  }
  // Midground behind-culms twigs: soften internal ink contrast & gently blend toward sky pigment ("中淡柔边")
  if (u_isMid > 0.5) {
    vec3 rgb = col.rgb / col.a;
    vec3 wash = skyWashPigment();
    float midMix = u_dusk > 0.5 ? (u_dark > 0.5 ? 0.46 : 0.54) : (u_night > 0.5 ? 0.48 : (u_dark > 0.5 ? 0.38 : 0.44));
    rgb = mix(rgb, wash, midMix);
    col.rgb = rgb * col.a;
  }
  if (u_snowMode > 0.5) {
    vec4 dryCol = texture2D(u_dryTex, v_uv);
    // Cool spring yellow-green bamboo tips into frosty winter ink-jade / pine-teal under snow!
    vec3 coolDry = vec3(dryCol.r * 0.68, dryCol.g * 0.82, min(dryCol.a, dryCol.b * 1.14 + 0.030 * dryCol.a));
    float dLum = dot(dryCol.rgb, vec3(0.299, 0.587, 0.114));
    float sLum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
    float whiteness = clamp((sLum - dLum) * 2.2 + clamp(col.a - dryCol.a, 0.0, 1.0) * 1.1, 0.0, 1.0);
    float effCover = clamp(u_snowCover * (1.0 - u_sprayShed * 0.92), 0.0, 1.0);
    float ridge = smoothstep(0.10, 0.82, whiteness);
    float isSnow = smoothstep(0.06, 0.24, whiteness);
    float snowAmt = smoothstep(0.0, 0.95, effCover * (0.72 + 0.44 * ridge)) * smoothstep(0.0, 0.14, effCover);
    float settle = mix(0.32 + 0.68 * effCover, snowAmt, isSnow);
    vec4 snowCol = mix(vec4(coolDry, dryCol.a), col, settle);
    if (u_isMid > 0.5) {
      vec3 mRgb = snowCol.rgb / max(snowCol.a, 1e-4);
      snowCol.rgb = mix(mRgb, skyWashPigment(), 0.36) * snowCol.a;
    }
    col = snowCol;
  } else if (u_rain > 0.01 && col.a > 0.015) {
    // Cool wet overcast ink-jade sheen + dynamic sky rim highlights (clamped strictly inside cell!)
    vec3 rgb = col.rgb / col.a;
    vec3 wetRgb = u_dark > 0.5
      ? vec3(rgb.r * 0.78 + 0.04, rgb.g * 0.90 + 0.05, min(1.0, rgb.b * 0.98 + 0.04))
      : vec3(rgb.r * 0.76, rgb.g * 0.86, min(1.0, rgb.b * 0.96 + 0.02));
    rgb = mix(rgb, wetRgb, u_rain * (u_isMid > 0.5 ? 0.30 : 0.42));
    if (u_isMid < 0.5) {
      vec2 upUv = clamp(v_uv - vec2(0.0, u_texelStep.y * 3.0), u_uvBounds.xy, u_uvBounds.zw);
      float aboveA = texture2D(u_tex, upUv).a;
      float topRim = clamp(col.a - aboveA, 0.0, 1.0);
      float wave = sin(v_worldUv.x * 13.0 - u_time * 1.3 + v_worldUv.y * 8.0 + u_seed);
      float tilt = smoothstep(-0.35, 0.85, wave);
      float sheen = u_rain * (topRim * (0.17 + 0.14 * tilt) + 0.026 * tilt);
      rgb = min(vec3(1.0), rgb + vec3(0.74, 0.86, 0.96) * sheen);
    }
    col.rgb = rgb * col.a;
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    vec2 sunUv = clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.0), u_uvBounds.xy, u_uvBounds.zw);
    float sunEdge = u_isMid > 0.5 ? 0.0 : clamp(col.a - texture2D(u_tex, sunUv).a, 0.0, 1.0);
    float sunExposure = smoothstep(0.95, 0.08, v_worldUv.x * 0.74 + v_worldUv.y * 0.26);
    float shimmer = 0.55 + 0.45 * sin(u_time * 1.3 + v_worldUv.x * 5.0 + u_seed);
    vec3 shadowTone = vec3(rgb.r * 0.80 + 0.04, rgb.g * 0.72 + 0.01, rgb.b * 0.76 + 0.05);
    vec3 litTone = mix(shadowTone, vec3(min(1.0, rgb.r * 1.18 + 0.06), min(1.0, rgb.g * 0.98 + 0.02), rgb.b * 0.68), sunExposure * 0.78);
    vec3 rimGlow = vec3(1.0, 0.74, 0.40) * (sunEdge * (0.28 + 0.16 * shimmer) + 0.055 * shimmer) * sunExposure;
    vec3 subsurface = vec3(0.94, 0.56, 0.22) * (0.10 * sunExposure * shimmer);
    vec3 sunTone = u_isMid > 0.5
      ? mix(rgb, skyWashPigment(), 0.22 + 0.20 * u_lightOn * sunExposure)
      : mix(shadowTone, litTone + rimGlow + subsurface, u_lightOn);
    col.rgb = clamp(sunTone, 0.0, 1.0) * col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    vec3 rgb = col.rgb / col.a;
    vec2 moonUv = clamp(v_uv + vec2(-u_texelStep.x * 3.5, -u_texelStep.y * 2.5), u_uvBounds.xy, u_uvBounds.zw);
    float moonEdge = u_isMid > 0.5 ? 0.0 : clamp(col.a - texture2D(u_tex, moonUv).a, 0.0, 1.0);
    float moonExposure = smoothstep(1.02, 0.06, v_worldUv.x * 0.54 + v_worldUv.y * 0.36);
    float glint = 0.55 + 0.45 * sin(u_time * 1.0 + v_worldUv.x * 4.5 + u_seed);
    vec3 nightBase = vec3(rgb.r * 0.50 + 0.05, rgb.g * 0.60 + 0.07, rgb.b * 0.76 + 0.11);
    vec3 nightShadow = mix(nightBase, vec3(0.09, 0.15, 0.26), 0.24 * (1.0 - moonExposure));
    vec3 silverRim = vec3(0.78, 0.90, 1.0) * (moonEdge * (0.38 + 0.20 * glint) + 0.065 * glint) * moonExposure;
    vec3 coolSheen = vec3(0.50, 0.72, 0.90) * (0.08 * moonExposure);
    vec3 outRgb = u_isMid > 0.5 ? mix(nightShadow, nightBase * 0.86 + coolSheen * 0.35, u_lightOn) : mix(nightShadow, nightShadow + silverRim + coolSheen, u_lightOn);
    col.rgb = clamp(outRgb, 0.0, 1.0) * col.a;
  } else if (col.a > 0.01) {
    // Subtle canopy-wide sunlit tonal coherence: outer-left tips gently catch warm olive light,
    // right-side culm canopy rests in serene bamboo-jade shadow (one cohesive living plant!).
    vec3 rgb = col.rgb / col.a;
    float sunGrad = smoothstep(0.76, 0.12, v_worldUv.x);
    vec3 warmTip = vec3(min(1.0, rgb.r * 1.07 + 0.025), min(1.0, rgb.g * 1.04 + 0.018), rgb.b * 0.90);
    vec3 coolShade = vec3(rgb.r * 0.94, rgb.g * 0.99, min(1.0, rgb.b * 1.03 + 0.012));
    col.rgb = mix(coolShade, warmTip, sunGrad) * col.a;
  }
  gl_FragColor = col * u_alpha;
}`;

const BAMBOO_MIST_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform float u_sway;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  v_uv = a_uv;
  v_worldUv = a_uv;
  float free = clamp(1.0 - a_uv.x, 0.0, 1.0);
  vec2 disp = vec2(u_sway * free * 0.012, u_sway * free * 0.018);
  vec2 screen = u_rect.xy + (a_uv + disp) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

const BAMBOO_CULM_VS = `
attribute vec2 a_uv;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform float u_archBend;
uniform float u_lowBend;
uniform float u_trunkLean;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  v_uv = a_uv;
  vec2 p = a_uv * u_srcSize;
  float freeArch = clamp((1440.0 - p.x) / 1180.0, 0.0, 1.0);
  float wLower = smoothstep(340.0, 460.0, p.y) * smoothstep(1440.0, 1220.0, p.x);
  float archY = u_archBend * pow(freeArch, 1.55);
  float archX = -0.00055 * u_archBend * u_archBend * pow(freeArch, 1.4);
  float freeLow = clamp((p.y - 360.0) / 360.0, 0.0, 1.0);
  float lowX = -u_lowBend * 0.42 * pow(freeLow, 1.50);
  float lowY = u_lowBend * 0.62 * pow(freeLow, 1.45);
  float sTrunk = clamp((860.0 - p.y) / 860.0, 0.0, 1.0);
  vec2 disp = vec2(
    mix(archX, lowX, wLower) + u_trunkLean * sTrunk * sTrunk,
    mix(archY, lowY, wLower) + abs(u_trunkLean) * 0.06 * sTrunk * sTrunk
  );
  vec2 worldSrc = p + disp;
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + v_worldUv * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

// Level 2 Twig shader: exact 2-mode clamped Euler-Bernoulli cantilever bending
// PLUS arc-length-preserving lateral aerodynamic leaf-fan drag & tip flutter
// so left/right & proximal/distal leaves trail, fan, and shimmer instead of swinging as a slab!
const BAMBOO_SPRIG_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform vec4 u_cellPx;        // x, y, w, h in atlas px
uniform vec2 u_atlasSize;
uniform vec2 u_pivot;         // stem base in atlas px
uniform vec2 u_attach;        // live world bamboo node in source px
uniform vec2 u_stemDir;       // unit tangent T in atlas space (pivot -> tip)
uniform float u_stemLen;
uniform float u_halfW;
uniform float u_scale;
uniform float u_flipX;
uniform float u_parentAngle;  // rest angle + cane slope delta (rad)
uniform float u_angle;        // fundamental cantilever tip slope (rad)
uniform float u_angle2;       // 2nd-mode inertia follow-through slope (rad)
uniform float u_vel;          // angular velocity for aerodynamic leaf-fan lag
uniform float u_flutter;      // live flutter amplitude (0..1)
uniform highp float u_time;
uniform float u_seed;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  vec2 px = u_cellPx.xy + a_local * u_cellPx.zw;
  v_uv = px / u_atlasSize;
  vec2 d = px - u_pivot;
  vec2 T = u_stemDir;
  vec2 N = vec2(-T.y, T.x);
  float a = dot(d, T);
  float b = dot(d, N);
  float s = clamp(a / max(u_stemLen, 1.0), 0.0, 1.0);
  // Clamped Euler-Bernoulli beam: y(0)=0, y'(0)=0 (seamless bamboo node joint!)
  float alpha = u_angle * (1.5 * s - 0.5 * s * s) + u_angle2 * s * (s - 0.55);
  float yc = u_stemLen * (u_angle * (0.75 * s * s - 0.16667 * s * s * s) + u_angle2 * (0.33333 * s * s * s - 0.275 * s * s));
  float xc = a - 0.28 * u_stemLen * u_angle * u_angle * pow(s, 2.2);
  // Arc-length-preserving lateral leaf-fan drag + delicate per-leaf tip flutter!
  float r = clamp(abs(b) / max(u_halfW, 1.0), 0.0, 1.0);
  float side = b >= 0.0 ? 1.0 : -1.0;
  float dragLag = -u_vel * 0.052 * pow(r, 1.25) * (0.40 + 0.60 * s);
  float fanWave = u_flutter * (
    0.068 * sin(u_time * 4.6 + s * 5.4 + side * 1.45 + u_seed) +
    0.036 * sin(u_time * 7.4 - s * 6.8 + u_seed * 1.7)
  ) * pow(r, 1.2) * (0.32 + 0.68 * s);
  float localAng = alpha + clamp(dragLag + fanWave, -0.28, 0.28);
  vec2 localOut = (T * (xc - b * sin(localAng)) + N * (yc + b * cos(localAng))) * u_scale;
  if (u_flipX > 0.5) localOut.x = -localOut.x;
  float cp = cos(u_parentAngle), sp = sin(u_parentAngle);
  vec2 worldSrc = u_attach + vec2(cp * localOut.x - sp * localOut.y, sp * localOut.x + cp * localOut.y);
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

// Level 3 Child Sub-Cluster & Hero Single Lance Leaf shader:
// Light curved-blade cantilever bending rooted flush at parent twig's live socket.
const BAMBOO_LEAF_VS = `
attribute vec2 a_local;
uniform vec4 u_rect;
uniform vec2 u_size;
uniform vec2 u_srcSize;
uniform vec4 u_cellPx;
uniform vec2 u_atlasSize;
uniform vec2 u_pivot;
uniform vec2 u_attach;
uniform vec2 u_stemDir;
uniform float u_stemLen;
uniform float u_halfW;
uniform float u_scale;
uniform float u_parentAngle;
uniform float u_angle;
uniform float u_flutter;
uniform highp float u_time;
uniform float u_seed;
varying vec2 v_uv;
varying vec2 v_worldUv;
void main(){
  vec2 px = u_cellPx.xy + a_local * u_cellPx.zw;
  v_uv = px / u_atlasSize;
  vec2 d = px - u_pivot;
  vec2 T = u_stemDir;
  vec2 N = vec2(-T.y, T.x);
  float a = dot(d, T);
  float b = dot(d, N);
  float s = clamp(a / max(u_stemLen, 1.0), 0.0, 1.0);
  float r = clamp(abs(b) / max(u_halfW, 1.0), 0.0, 1.0);
  float bend = u_angle * (1.35 * s - 0.35 * s * s);
  float flutter = u_flutter * 0.055 * sin(u_time * 6.2 + s * 4.5 + u_seed) * s * (0.4 + 0.6 * r);
  float ang = bend + flutter;
  float yc = u_stemLen * u_angle * (0.675 * s * s - 0.1167 * s * s * s);
  float xc = a - 0.22 * u_stemLen * u_angle * u_angle * s * s;
  vec2 localOut = (T * (xc - b * sin(ang)) + N * (yc + b * cos(ang))) * u_scale;
  float cp = cos(u_parentAngle), sp = sin(u_parentAngle);
  vec2 worldSrc = u_attach + vec2(cp * localOut.x - sp * localOut.y, sp * localOut.x + cp * localOut.y);
  v_worldUv = clamp(worldSrc / u_srcSize, 0.0, 1.0);
  vec2 screen = u_rect.xy + (worldSrc / u_srcSize) * u_rect.zw;
  gl_Position = vec4(screen.x / u_size.x * 2.0 - 1.0, 1.0 - screen.y / u_size.y * 2.0, 0.0, 1.0);
}`;

function computeDir(def) {
  const dx = def.tip[0] - def.pivot[0];
  const dy = def.tip[1] - def.pivot[1];
  const len = Math.max(1, Math.hypot(dx, dy));
  const Tx = dx / len, Ty = dy / len;
  return { Tx, Ty, Nx: -Ty, Ny: Tx, len };
}

function createBambooRig(gl) {
  // Non-interactive atmospheric background bamboo items (gentle slow wind sway only)
  const bgSprigs = bambooBgSprigPlacements.map((p, index) => {
    const def = bambooSprigDefs[p.sprig];
    return { ...p, index, def, ...computeDir(def), phase: index * 1.71 + 0.4 };
  });
  const bgSubs = bambooBgSubPlacements.map((p, index) => {
    const def = bambooSubDefs[p.sub];
    return { ...p, index, def, ...computeDir(def), phase: index * 2.13 + 1.1 };
  });

  // Build Level 2 Twig objects
  const twigs = bambooTwigPlacements.map((p, index) => {
    const def = bambooSprigDefs[p.sprig];
    const dir = computeDir(def);
    return {
      ...p,
      index,
      def,
      ...dir,
      freeX: clamp(1 - p.attach[0] / 1440, 0, 1),
      w1: 2.9 + (index % 4) * 0.26,
      z1: 0.65 + (index % 3) * 0.032,
      w2: 5.6 + (index % 4) * 0.36,
      z2: 0.66 + (index % 3) * 0.025,
      phase: index * 1.93,
      angleDyn: 0, vel: 0, prevVel: 0, acc: 0,
      angle2: 0, vel2: 0,
      windAngle: 0,
      parentAngle: p.angle,
      worldAngle: p.angle,
      flutter: 0.14,
      snowShed: 0,
      rainLoad: 0,     // 0..1 gathering droplet load at tip
      snowLoadEq: 0,   // equilibrium downward sag angle from snow + rain droplet load
      liveX: p.attach[0], liveY: p.attach[1],
      tipX: p.attach[0], tipY: p.attach[1],
      tipVx: 0, tipVy: 0,
    };
  });

  // Build Level 3 Child Sub-Clusters
  const subs = bambooSubPlacements.map((p, index) => {
    const def = bambooSubDefs[p.sub];
    const dir = computeDir(def);
    const parent = twigs[p.twig];
    const sock = parent.def.sockets[p.socket];
    return {
      ...p,
      index,
      def,
      ...dir,
      la: sock[0], lb: sock[1],
      w: 4.3 + (index % 4) * 0.34,
      z: 0.56 + (index % 3) * 0.032,
      phase: index * 2.41 + 0.7,
      angleDyn: 0, vel: 0,
      windAngle: 0,
      parentAngle: parent.angle + p.angle,
      flutter: 0.18,
      snowShed: 0,
      snowLoadEq: 0,
      liveX: parent.liveX, liveY: parent.liveY,
      tipX: parent.tipX, tipY: parent.tipY,
    };
  });

  // Build Level 3 Detachable Hero Single Lance Leaves
  const heroLeaves = bambooHeroPlacements.map((p, index) => {
    const def = bambooLeafDefs[p.leaf];
    const dir = computeDir(def);
    const parent = twigs[p.twig];
    return {
      ...p,
      index,
      def,
      ...dir,
      la: p.la * parent.len,
      lb: p.lb,
      w: 5.4 + (index % 4) * 0.42,
      z: 0.50 + (index % 3) * 0.034,
      phase: index * 1.67 + 1.3,
      angleDyn: 0, vel: 0,
      windAngle: 0,
      parentAngle: parent.angle + p.angle,
      worldAngle: parent.angle + p.angle,
      flutter: 0.22,
      snowShed: 0,
      rainLoad: 0,
      snowLoadEq: 0,
      detachedAt: -Infinity, // ms timestamp (performance.now()) when leaf physically detached
      liveX: parent.liveX, liveY: parent.liveY,
      tipX: parent.tipX, tipY: parent.tipY,
      tipVx: 0, tipVy: 0,
    };
  });

  // Cane dynamic reaction springs + live weather load equilibrium (snow sag & elastic shake-off rebound!)
  let reactArch = 0, reactArchV = 0, snowArchEq = 0;
  let reactLow = 0, reactLowV = 0, snowLowEq = 0;
  let reactTrunk = 0, reactTrunkV = 0;
  let curArchBend = 0, curLowBend = 0, curTrunkLean = 0;
  let rainTapDebt = 0;
  let loadModeSnow = 0;

  let active = false;
  let previous = null;
  let lastSnowBurst = -Infinity;
  const snowBursts = [];
  let queuedRelease = null;
  let lastRelease = -Infinity;
  let swipeWork = 0, lastHit = -Infinity, lastTwig = -1;

  // Evaluate any point (a, b) in a twig's local atlas frame -> live source pixel + local tangent angle
  function evalTwigLocal(tw, a, b, includeScale = true) {
    const s = clamp(a / tw.len, 0, 1);
    const totalAng = tw.angleDyn + tw.windAngle;
    const alpha = totalAng * (1.5 * s - 0.5 * s * s) + tw.angle2 * s * (s - 0.55);
    const yc = tw.len * (totalAng * (0.75 * s * s - 0.16667 * s * s * s) + tw.angle2 * (0.33333 * s * s * s - 0.275 * s * s));
    const xc = a - 0.28 * tw.len * totalAng * totalAng * Math.pow(s, 2.2);
    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    const sc = includeScale ? tw.scale : 1;
    const lx = (tw.Tx * (xc - b * sa) + tw.Nx * (yc + b * ca)) * sc;
    const ly = (tw.Ty * (xc - b * sa) + tw.Ny * (yc + b * ca)) * sc;
    const cp = Math.cos(tw.parentAngle), sp = Math.sin(tw.parentAngle);
    return {
      x: tw.liveX + cp * lx - sp * ly,
      y: tw.liveY + sp * lx + cp * ly,
      slope: alpha,
    };
  }

  function evalLeafTip(item) {
    const totalAng = item.angleDyn + item.windAngle;
    const yc = item.len * totalAng * (0.675 - 0.1167);
    const xc = item.len * (1 - 0.22 * totalAng * totalAng);
    const lx = (item.Tx * xc + item.Nx * yc) * item.scale;
    const ly = (item.Ty * xc + item.Ny * yc) * item.scale;
    const cp = Math.cos(item.parentAngle), sp = Math.sin(item.parentAngle);
    return [item.liveX + cp * lx - sp * ly, item.liveY + sp * lx + cp * ly];
  }

  function updateHierarchy(elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion) {
    const weight = reduceMotion ? 0.29 : 1;
    // Level 2 Twigs
    for (const tw of twigs) {
      const prevTx = tw.tipX, prevTy = tw.tipY;
      const [bdx, bdy] = evalCaneDisp(tw.attach[0], tw.attach[1], curArchBend, curLowBend, curTrunkLean);
      tw.liveX = tw.attach[0] + bdx;
      tw.liveY = tw.attach[1] + bdy;
      const caneSlope = evalCaneSlope(tw.attach[0], tw.attach[1], tw.parent, curArchBend, curLowBend, curTrunkLean);
      tw.parentAngle = tw.angle + caneSlope;

      const lag = tw.parent === 'arch' ? 0.04 + tw.freeX * 0.06 : 0.10;
      const xNorm = tw.attach[0] / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - lag, 2, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - lag, xNorm) : 0;
      const force = wForce + pForce;
      const droop = weatherFn ? clamp(weatherFn(elapsed - lag), 0, 1) * 0.048 * intensity : 0;
      const sign = tw.parent === 'culm' ? 0.45 : (tw.Ny >= 0 ? 1 : -1);
      const rustle = (0.008 + 0.014 * tw.freeX) * Math.sin(elapsed * (2.1 + (tw.index % 4) * 0.4) + tw.phase) * clamp(Math.abs(force) * 2.2, 0, 1) * leafAmt;
      tw.windAngle = ((force * 0.16 * (0.55 + 0.55 * tw.freeX) * intensity + droop) * sign + rustle) * weight;
      tw.worldAngle = tw.parentAngle + tw.angleDyn + tw.windAngle;

      // Live flutter activates purely from real wind force & twig motion so untouched calm stays crisp.
      const motion = Math.abs(tw.vel) * 0.55 + Math.abs(tw.vel2) * 0.45 + Math.abs(force) * 1.6;
      tw.flutter = clamp(motion * 0.72 * leafAmt, 0, 1.35) * weight;

      const tip = evalTwigLocal(tw, tw.len, 0);
      tw.tipX = tip.x;
      tw.tipY = tip.y;
      tw.tipVx = clamp((tw.tipX - prevTx) * 30, -90, 90);
      tw.tipVy = clamp((tw.tipY - prevTy) * 30, -90, 90);
    }

    // Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const tw = twigs[sb.twig];
      const pt = evalTwigLocal(tw, sb.la, sb.lb);
      sb.liveX = pt.x;
      sb.liveY = pt.y;
      sb.parentAngle = tw.parentAngle + pt.slope + sb.angle;
      const lag = 0.08 + sb.index * 0.01;
      const xNorm = sb.liveX / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - lag, 3, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - lag, xNorm) : 0;
      const force = wForce + pForce;
      sb.windAngle = (force * 0.10 * intensity + Math.sin(elapsed * 3.1 + sb.phase) * 0.025 * Math.abs(force) * leafAmt) * weight;
      sb.flutter = clamp((tw.flutter * 1.15 + Math.abs(sb.vel) * 0.50 * leafAmt), 0, 1.45) * weight;
      [sb.tipX, sb.tipY] = evalLeafTip(sb);
    }

    // Level 3 Detachable Hero Single Lance Leaves
    for (const hl of heroLeaves) {
      const tw = twigs[hl.twig];
      const prevX = hl.tipX, prevY = hl.tipY;
      const pt = evalTwigLocal(tw, hl.la, hl.lb);
      hl.liveX = pt.x;
      hl.liveY = pt.y;
      hl.parentAngle = tw.parentAngle + pt.slope + hl.angle;
      const xNorm = hl.liveX / bambooSourceW;
      const wForce = windFn ? windFn(elapsed - 0.10, 3, xNorm) : 0;
      const pForce = pointerWindFn ? pointerWindFn(elapsed - 0.10, xNorm) : 0;
      const force = wForce + pForce;
      hl.windAngle = (force * 0.12 * intensity + Math.sin(elapsed * 3.9 + hl.phase) * 0.038 * Math.abs(force) * leafAmt) * weight;
      hl.worldAngle = hl.parentAngle + hl.angleDyn + hl.windAngle;
      hl.flutter = clamp((tw.flutter * 1.25 + Math.abs(hl.vel) * 0.55 * leafAmt), 0, 1.50) * weight;
      [hl.tipX, hl.tipY] = evalLeafTip(hl);
      hl.tipVx = clamp((hl.tipX - prevX) * 30, -100, 100);
      hl.tipVy = clamp((hl.tipY - prevY) * 30, -100, 100);
    }
  }

  // Initialize exact rest-pose tip positions immediately for drip sites & hit testing
  updateHierarchy(0, null, null, null, 0, 1, false);

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return [Math.hypot(px - (x1 + s * dx), py - (y1 + s * dy)), s];
  }

  function isLeafAttached(hl, nowMs) {
    const ageSec = (nowMs - hl.detachedAt) / 1000;
    return !Number.isFinite(ageSec) || ageSec >= 5.15;
  }

  function leafRegrowthScale(hl, nowMs) {
    const ageSec = (nowMs - hl.detachedAt) / 1000;
    if (!Number.isFinite(ageSec) || ageSec >= 5.15 + 2.4) return 1;
    if (ageSec < 5.15) return 0;
    return smooth((ageSec - 5.15) / 2.4);
  }

  function move(clientX, clientY, time, scene, _hitFn, recordSnow = false) {
    const old = previous;
    if (old && time - old.time <= 150 && Math.hypot(clientX - old.x, clientY - old.y) < 1.5) return false;
    previous = { x: clientX, y: clientY, time };
    if (!old || time - old.time > 150 || !scene) return false;
    const dx = clientX - old.x, dy = clientY - old.y;
    const distance = Math.hypot(dx, dy);
    const sy = scene.y || 0;
    if (distance > 180 || Math.min(clientY, old.y) > sy + scene.height + 24) return false;

    const u = (clientX - scene.x) / scene.w * bambooSourceW;
    const v = (clientY - sy) / scene.h * bambooSourceH;
    const ou = (old.x - scene.x) / scene.w * bambooSourceW;
    const ov = (old.y - sy) / scene.h * bambooSourceH;
    if (Math.max(u, ou) < -20 || Math.min(u, ou) > bambooSourceW + 20 || Math.max(v, ov) < -20 || Math.min(v, ov) > bambooSourceH + 20) return false;

    const midX = (u + ou) * 0.5, midY = (v + ov) * 0.5;
    const dux = u - ou, duy = v - ov;
    const duLen = Math.max(1, Math.hypot(dux, duy));
    const dtMs = Math.max(time - old.time, 9);
    const speed = distance / dtMs;
    const swipeGain = clamp(distance / 28, 0.28, 1.0) * (0.60 + 0.65 * smooth(speed / 0.80));

    let anyHit = false;
    const nowMs = performance.now();

    // 1. Direct crisp local brush on Level 3 Hero Tip Leaves
    for (const hl of heroLeaves) {
      if (!isLeafAttached(hl, nowMs)) continue;
      const [dist, sHit] = distToSegment(midX, midY, hl.liveX, hl.liveY, hl.tipX, hl.tipY);
      if (dist > 46) continue;
      const w = (1 - dist / 46) * (0.45 + 0.55 * sHit);
      const nx = -Math.sin(hl.worldAngle), ny = Math.cos(hl.worldAngle);
      const dirDot = (dux * nx + duy * ny) / duLen;
      const imp = clamp((Math.abs(dirDot) > 0.15 ? dirDot : (dux >= 0 ? -0.35 : 0.35)) * swipeGain * 3.8 * w, -3.2, 3.2);
      hl.vel = clamp(hl.vel + imp, -4.5, 4.5);
      anyHit = true;
    }

    // 2. Direct lively brush on Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const [dist, sHit] = distToSegment(midX, midY, sb.liveX, sb.liveY, sb.tipX, sb.tipY);
      if (dist > 64) continue;
      const w = (1 - dist / 64) * (0.40 + 0.60 * sHit);
      const cp = Math.cos(sb.parentAngle), sp = Math.sin(sb.parentAngle);
      const wNx = cp * sb.Nx - sp * sb.Ny;
      const wNy = sp * sb.Nx + cp * sb.Ny;
      const nDot = (dux * wNx + duy * wNy) / duLen;
      const imp = clamp((Math.abs(nDot) > 0.16 ? nDot : (dux >= 0 ? -0.30 : 0.30)) * swipeGain * 3.1 * w, -2.6, 2.6);
      sb.vel = clamp(sb.vel + imp, -3.8, 3.8);
      if (recordSnow && Math.abs(imp) > 0.25) {
        sb.snowShed = clamp(sb.snowShed + Math.abs(imp) * 0.35, 0, 0.94);
      }
      anyHit = true;
    }

    // 3. Lever-arm Euler-Bernoulli brush on Level 2 Twigs (strongest on the closest brushed twig)
    let bestTwig = null, bestScore = 0;
    const twigHits = [];
    for (const tw of twigs) {
      const [dist, sHit] = distToSegment(midX, midY, tw.liveX, tw.liveY, tw.tipX, tw.tipY);
      const radius = 84 + Math.min(28, tw.len * tw.scale * 0.12);
      if (dist > radius) continue;
      const score = (1 - dist / radius) * (0.40 + 0.60 * sHit);
      twigHits.push({ tw, sHit, score });
      if (score > bestScore) { bestScore = score; bestTwig = tw; }
    }
    if (twigHits.length && bestTwig) {
      anyHit = true;
      for (const h of twigHits) {
        const { tw, sHit, score } = h;
        const w = tw === bestTwig ? 1.0 : Math.min(0.45, score / Math.max(0.01, bestScore) * 0.40);
        const cp = Math.cos(tw.parentAngle), sp = Math.sin(tw.parentAngle);
        const wTx = cp * tw.Tx - sp * tw.Ty;
        const wTy = sp * tw.Tx + cp * tw.Ty;
        const wNx = cp * tw.Nx - sp * tw.Ny;
        const wNy = sp * tw.Nx + cp * tw.Ny;
        let driveN = (dux * wNx + duy * wNy) / duLen;
        if (Math.abs(driveN) < 0.22) {
          const side = (midX - tw.liveX) * wTy - (midY - tw.liveY) * wTx;
          driveN += (side >= 0 ? -1 : 1) * (0.22 - Math.abs(driveN)) * 1.15;
        }
        const lever = 0.35 + 0.65 * Math.max(0.18, sHit);
        const imp = clamp(driveN * swipeGain * lever * 2.35 * w, -1.75, 1.75);
        tw.vel = clamp(tw.vel + imp, -2.6, 2.6);
        const mode2Factor = sHit < 0.65 ? -0.62 : 0.36;
        tw.vel2 = clamp(tw.vel2 + imp * mode2Factor, -1.45, 1.45);

        // Proportional fishing-rod cane reaction on parent bamboo cane
        if (tw === bestTwig) {
          if (tw.parent === 'arch') reactArchV = clamp(reactArchV + duy / duLen * swipeGain * 9.5, -24, 24);
          else if (tw.parent === 'lower') reactLowV = clamp(reactLowV + dux / duLen * swipeGain * 7.5, -20, 20);
          reactTrunkV = clamp(reactTrunkV + dux / duLen * swipeGain * 2.5, -6, 6);
        }

        if (recordSnow) {
          const shake = clamp(Math.abs(imp) * 0.62 + swipeGain * 0.26 * w, 0, 0.94);
          if (shake > 0.14) {
            tw.snowShed = clamp(tw.snowShed + shake * 0.65, 0, 0.94);
            if (tw === bestTwig && shake > 0.20 && time - lastSnowBurst > 95) {
              snowBursts.push({
                u: clamp(mix(tw.liveX, tw.tipX, 0.68) / bambooSourceW, 0, 1),
                v: clamp(mix(tw.liveY, tw.tipY, 0.68) / bambooSourceH, 0, 1),
                vx: clamp(dx / dtMs * 42, -95, 95),
                vy: clamp(dy / dtMs * 32, -45, 82),
                power: shake,
              });
              if (snowBursts.length > 16) snowBursts.shift();
              lastSnowBurst = time;
            }
          }
        }
      }

      // Queue real physical leaf detachment from closest attached Hero Tip Leaf on brisk flick
      const dtHit = time - lastHit;
      swipeWork = (bestTwig.index === lastTwig && dtHit < 280 ? swipeWork * Math.exp(-dtHit / 420) : 0) + swipeGain * smooth((speed - 0.30) / 0.72);
      lastHit = time;
      lastTwig = bestTwig.index;
      if (swipeWork > 1.05 && time - lastRelease > 2200) {
        queuedRelease = { twigIdx: bestTwig.index, direction: dx >= 0 ? 1 : -1, time: time + 45 };
        lastRelease = time;
        swipeWork = 0;
      }
    }

    if (anyHit) active = true;
    return anyHit;
  }

  // Raindrop impact micro-taps: light organic tapping scaled by rainfall intensity & density.
  function stepRainImpacts(dt, rainFlow, densityVal) {
    if (dt <= 0 || rainFlow <= 0.05 || densityVal <= 0.02) return;
    // Calm, natural cadence (~0.4–1.0 gentle leaf taps/sec across the whole bamboo canopy)
    const rate = (0.30 + 1.10 * rainFlow) * (0.35 + 0.65 * densityVal);
    rainTapDebt += rate * dt;
    let guard = 0;
    while (rainTapDebt >= 1 && guard++ < 4) {
      rainTapDebt -= 1;
      const frontTwigs = twigs.filter((t) => !t.behind);
      const tw = frontTwigs[Math.floor(Math.random() * frontTwigs.length)];
      if (!tw) continue;
      // Downward normal sign: pushes leaf lightly DOWN like a raindrop landing on it!
      const downSign = tw.Ny >= 0 ? 1 : -1;
      const hitHero = Math.random() < 0.55;
      const power = (0.45 + 0.55 * Math.random()) * (0.55 + 0.65 * rainFlow);
      if (hitHero) {
        const pool = heroLeaves.filter((h) => h.twig === tw.index);
        if (pool.length) {
          const hl = pool[Math.floor(Math.random() * pool.length)];
          const hSign = Math.cos(hl.worldAngle) >= 0 ? 1 : -1;
          hl.vel = clamp(hl.vel + hSign * power * 0.80, -4.5, 4.5);
        }
      }
      // Gentle crisp twig tap + slight 2nd-mode tip quiver
      tw.vel = clamp(tw.vel + downSign * power * 0.15, -2.6, 2.6);
      tw.vel2 = clamp(tw.vel2 - downSign * power * 0.13, -1.45, 1.45);
      active = true;
    }
  }

  // Exact moment a hanging raindrop detaches from a leaf tip -> snap upward cleanly with elastic overshoot!
  function onRainDropRelease(site, power = 1) {
    if (!site) return;
    const p = clamp(power, 0.5, 1.5);
    if (site.kind === 'hero' && heroLeaves[site.idx]) {
      const hl = heroLeaves[site.idx];
      const downSign = Math.cos(hl.worldAngle) >= 0 ? 1 : -1;
      hl.rainLoad = 0;
      hl.vel = clamp(hl.vel - downSign * 1.35 * p, -4.5, 4.5);
      const tw = twigs[hl.twig];
      if (tw) {
        const tSign = tw.Ny >= 0 ? 1 : -1;
        tw.vel = clamp(tw.vel - tSign * 0.36 * p, -2.6, 2.6);
        tw.vel2 = clamp(tw.vel2 + tSign * 0.24 * p, -1.45, 1.45);
      }
      active = true;
    } else if (site.kind === 'twig' && twigs[site.idx]) {
      const tw = twigs[site.idx];
      const tSign = tw.Ny >= 0 ? 1 : -1;
      tw.rainLoad = 0;
      // Crisp elastic snap upward when water drop lets go!
      tw.vel = clamp(tw.vel - tSign * 0.48 * p, -2.6, 2.6);
      tw.vel2 = clamp(tw.vel2 + tSign * 0.28 * p, -1.45, 1.45);
      active = true;
    }
  }

  function setRainTipLoads(loads) {
    for (const tw of twigs) tw.rainLoad = 0;
    for (const hl of heroLeaves) hl.rainLoad = 0;
    if (!loads) return;
    for (const item of loads) {
      if (item.site?.kind === 'twig' && twigs[item.site.idx]) {
        twigs[item.site.idx].rainLoad = clamp(item.load, 0, 1);
      } else if (item.site?.kind === 'hero' && heroLeaves[item.site.idx]) {
        heroLeaves[item.site.idx].rainLoad = clamp(item.load, 0, 1);
      }
    }
  }

  function updateWeatherLoads(snowCover, isRainMode, isSnowMode) {
    loadModeSnow = isSnowMode ? clamp(snowCover, 0, 1) : 0;
    if (isSnowMode) {
      let archLoadSum = 0, archCnt = 0, lowLoadSum = 0, lowCnt = 0;
      for (const tw of twigs) {
        const effLoad = loadModeSnow * (1 - tw.snowShed * 0.92);
        const downSign = tw.Ny >= 0 ? 1 : -1;
        // Gradual realistic bamboo bow under accumulated snow (up to ~14° on outer flexible twigs!)
        tw.snowLoadEq = downSign * effLoad * (0.11 + 0.14 * tw.freeX) * (tw.behind ? 0.65 : 1.0);
        if (tw.parent === 'arch') { archLoadSum += effLoad; archCnt++; }
        else if (tw.parent === 'lower') { lowLoadSum += effLoad; lowCnt++; }
      }
      for (const sb of subs) {
        const tw = twigs[sb.twig];
        const effLoad = loadModeSnow * (1 - Math.max(sb.snowShed, tw.snowShed * 0.85) * 0.92);
        const downSign = Math.cos(sb.parentAngle) >= 0 ? 1 : -1;
        sb.snowLoadEq = downSign * effLoad * 0.14;
      }
      for (const hl of heroLeaves) {
        const tw = twigs[hl.twig];
        const effLoad = loadModeSnow * (1 - tw.snowShed * 0.90);
        const downSign = Math.cos(hl.parentAngle) >= 0 ? 1 : -1;
        hl.snowLoadEq = downSign * effLoad * 0.16;
      }
      // Cane static sag proportional to average snow load (rebounds smoothly when snow is shaken off!)
      snowArchEq = (archCnt ? archLoadSum / archCnt : 0) * 44;
      snowLowEq = (lowCnt ? lowLoadSum / lowCnt : 0) * 32;
    } else if (isRainMode) {
      for (const tw of twigs) {
        const downSign = tw.Ny >= 0 ? 1 : -1;
        // Tiny delicate downward sag as a heavy water drop forms on the leaf tip
        tw.snowLoadEq = downSign * tw.rainLoad * 0.024;
      }
      for (const sb of subs) sb.snowLoadEq = 0;
      for (const hl of heroLeaves) {
        const downSign = Math.cos(hl.parentAngle) >= 0 ? 1 : -1;
        hl.snowLoadEq = downSign * hl.rainLoad * 0.052;
      }
      snowArchEq = 0;
      snowLowEq = 0;
    } else {
      for (const tw of twigs) tw.snowLoadEq = 0;
      for (const sb of subs) sb.snowLoadEq = 0;
      for (const hl of heroLeaves) hl.snowLoadEq = 0;
      snowArchEq = 0;
      snowLowEq = 0;
    }
  }

  function step(dt) {
    active = false;
    // Level 1 Cane reaction springs (Hooke's law equilibrium shifts with snowArchEq / snowLowEq!)
    const archDisp = reactArch - snowArchEq;
    reactArchV -= (archDisp * 2.4 * 2.4 + reactArchV * 2 * 0.72 * 2.4) * dt;
    reactArch = clamp(reactArch + reactArchV * dt, -14.0, 56.0);
    if (Math.abs(archDisp) < 0.03 && Math.abs(reactArchV) < 0.1) { reactArch = snowArchEq; reactArchV = 0; }

    const lowDisp = reactLow - snowLowEq;
    reactLowV -= (lowDisp * 2.6 * 2.6 + reactLowV * 2 * 0.72 * 2.6) * dt;
    reactLow = clamp(reactLow + reactLowV * dt, -10.0, 42.0);
    if (Math.abs(lowDisp) < 0.03 && Math.abs(reactLowV) < 0.1) { reactLow = snowLowEq; reactLowV = 0; }

    reactTrunkV -= (reactTrunk * 2.0 * 2.0 + reactTrunkV * 2 * 0.82 * 2.0) * dt;
    reactTrunk = clamp(reactTrunk + reactTrunkV * dt, -2.5, 2.5);
    if (Math.abs(reactTrunk) < 0.01 && Math.abs(reactTrunkV) < 0.05) reactTrunk = reactTrunkV = 0;
    if (Math.abs(archDisp) > 0.03 || Math.abs(reactArchV) > 0.05 || Math.abs(lowDisp) > 0.03 || Math.abs(reactLowV) > 0.05 || reactTrunk || reactTrunkV) active = true;

    // Level 2 Twigs (shifting equilibrium naturally creates slow snow sag AND elastic shake-off rebound!)
    for (const tw of twigs) {
      tw.prevVel = tw.vel;
      const disp = tw.angleDyn - tw.snowLoadEq;
      tw.vel -= (disp * tw.w1 * tw.w1 + tw.vel * 2 * tw.z1 * tw.w1) * dt;
      tw.acc = (tw.vel - tw.prevVel) / Math.max(dt, 1e-4);
      tw.angleDyn = clamp(tw.angleDyn + tw.vel * dt, -0.44, 0.44);
      if (Math.abs(disp) < 0.0004 && Math.abs(tw.vel) < 0.003) { tw.angleDyn = tw.snowLoadEq; tw.vel = tw.acc = 0; }

      tw.vel2 -= (tw.angle2 * tw.w2 * tw.w2 + tw.vel2 * 2 * tw.z2 * tw.w2) * dt;
      tw.angle2 = clamp(tw.angle2 + tw.vel2 * dt, -0.22, 0.22);
      if (Math.abs(tw.angle2) < 0.0004 && Math.abs(tw.vel2) < 0.003) tw.angle2 = tw.vel2 = 0;

      if (Math.abs(tw.angleDyn - tw.snowLoadEq) > 0.0004 || Math.abs(tw.vel) > 0.003 || tw.angle2 || tw.vel2) active = true;
    }

    // Level 3 Child Sub-Clusters
    for (const sb of subs) {
      const tw = twigs[sb.twig];
      const inertia = -tw.acc * 0.20;
      const disp = sb.angleDyn - sb.snowLoadEq;
      sb.vel += (inertia - (disp * sb.w * sb.w + sb.vel * 2 * sb.z * sb.w)) * dt;
      sb.angleDyn = clamp(sb.angleDyn + sb.vel * dt, -0.50, 0.50);
      if (Math.abs(disp) < 0.0005 && Math.abs(sb.vel) < 0.004) { sb.angleDyn = sb.snowLoadEq; sb.vel = 0; }
      if (Math.abs(sb.angleDyn - sb.snowLoadEq) > 0.0005 || Math.abs(sb.vel) > 0.004) active = true;
    }

    // Level 3 Hero Single Lance Leaves
    const nowMs = performance.now();
    for (const hl of heroLeaves) {
      const tw = twigs[hl.twig];
      const inertia = -tw.acc * 0.24;
      const disp = hl.angleDyn - hl.snowLoadEq;
      hl.vel += (inertia - (disp * hl.w * hl.w + hl.vel * 2 * hl.z * hl.w)) * dt;
      hl.angleDyn = clamp(hl.angleDyn + hl.vel * dt, -0.56, 0.56);
      if (Math.abs(disp) < 0.0005 && Math.abs(hl.vel) < 0.004) { hl.angleDyn = hl.snowLoadEq; hl.vel = 0; }
      if (Math.abs(hl.angleDyn - hl.snowLoadEq) > 0.0005 || Math.abs(hl.vel) > 0.004) active = true;
      if (Number.isFinite(hl.detachedAt)) {
        const ageSec = (nowMs - hl.detachedAt) / 1000;
        if (ageSec >= 5.15 + 2.4) hl.detachedAt = -Infinity;
        else active = true;
      }
    }
  }

  function stepSnow(dt, refillRate = 1) {
    let any = false;
    for (const list of [twigs, subs]) {
      for (const it of list) {
        if (it.snowShed > 0) {
          it.snowShed = Math.max(0, it.snowShed - dt * 0.024 * refillRate);
          if (it.snowShed > 0.002) any = true;
          else it.snowShed = 0;
        }
      }
    }
    return any;
  }

  // Physically detach an attached Hero Single Lance Leaf at t=0 (hides it on #tree immediately
  // and returns its exact live world pose so #foreground-layer continues seamlessly!).
  function detachHeroLeaf(nowMs, preferTwigIdx = -1, preferHeroIdx = -1) {
    let pool = heroLeaves.filter((hl) => isLeafAttached(hl, nowMs));
    if (!pool.length) return null;
    let chosen = null;
    if (preferHeroIdx >= 0) {
      chosen = pool.find((hl) => hl.index === preferHeroIdx) || null;
    }
    if (!chosen && preferTwigIdx >= 0) {
      chosen = pool.find((hl) => hl.twig === preferTwigIdx) || null;
    }
    if (!chosen) {
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }
    chosen.detachedAt = nowMs;
    active = true;
    const def = chosen.def;
    // Note: in leaves.png row 1, blade points bottom-left from top-right pivot.
    // Match exact visual scale & angle on #foreground-layer (artworkWidth=1000).
    const toArt = 1000 / bambooSourceW;
    return {
      heroIdx: chosen.index,
      leafIdx: chosen.leaf,
      sprite: [def.rect[0], def.rect[1], def.rect[2], def.rect[3], def.pivot[0], def.pivot[1]],
      sx: chosen.scale * toArt,
      sy: chosen.scale * toArt,
      x: chosen.liveX * toArt,
      y: chosen.liveY * toArt,
      angle: chosen.worldAngle,
      vx: chosen.tipVx * toArt * 0.45,
      vy: chosen.tipVy * toArt * 0.45,
      phase: chosen.phase,
      attached: true,
    };
  }

  function takeRelease(nowMs) {
    if (!queuedRelease || nowMs < queuedRelease.time) return null;
    const rel = queuedRelease;
    queuedRelease = null;
    const detached = detachHeroLeaf(nowMs, rel.twigIdx);
    return detached ? { ...detached, direction: rel.direction } : null;
  }

  function takeSnowBursts() {
    if (!snowBursts.length) return null;
    return snowBursts.splice(0, snowBursts.length);
  }

  function clear() {
    reactArch = reactArchV = snowArchEq = reactLow = reactLowV = snowLowEq = reactTrunk = reactTrunkV = 0;
    rainTapDebt = 0;
    loadModeSnow = 0;
    for (const tw of twigs) {
      tw.angleDyn = tw.vel = tw.prevVel = tw.acc = tw.angle2 = tw.vel2 = tw.windAngle = tw.snowShed = tw.rainLoad = tw.snowLoadEq = 0;
    }
    for (const sb of subs) { sb.angleDyn = sb.vel = sb.windAngle = sb.snowShed = sb.snowLoadEq = 0; }
    for (const hl of heroLeaves) { hl.angleDyn = hl.vel = hl.windAngle = hl.snowShed = hl.rainLoad = hl.snowLoadEq = 0; hl.detachedAt = -Infinity; }
    snowBursts.length = 0;
    previous = queuedRelease = null;
    swipeWork = 0;
    lastHit = lastRelease = lastSnowBurst = -Infinity;
    lastTwig = -1;
    active = false;
  }

  let glState = null;
  function ensureGL() {
    if (!gl || glState) return glState;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const makeProg = (vs, fs, attr, uniforms) => {
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      const U = {};
      for (const n of uniforms) U[n] = gl.getUniformLocation(prog, n);
      return { prog, attr: gl.getAttribLocation(prog, attr), U };
    };
    const fsU = [
      'u_rect', 'u_size', 'u_tex', 'u_dryTex', 'u_uvBounds', 'u_texelStep',
      'u_time', 'u_alpha', 'u_isMist', 'u_isBg', 'u_isMid', 'u_bgSoft', 'u_dark',
      'u_rain', 'u_snowMode', 'u_snowCover',
      'u_sprayShed', 'u_dusk', 'u_night', 'u_lightOn', 'u_seed',
    ];
    const mist = makeProg(BAMBOO_MIST_VS, BAMBOO_FS, 'a_uv', [...fsU, 'u_sway']);
    const culm = makeProg(BAMBOO_CULM_VS, BAMBOO_FS, 'a_uv', [...fsU, 'u_srcSize', 'u_archBend', 'u_lowBend', 'u_trunkLean']);
    const sprig = makeProg(BAMBOO_SPRIG_VS, BAMBOO_FS, 'a_local', [
      ...fsU, 'u_srcSize', 'u_cellPx', 'u_atlasSize', 'u_pivot', 'u_attach',
      'u_stemDir', 'u_stemLen', 'u_halfW', 'u_scale', 'u_flipX', 'u_parentAngle',
      'u_angle', 'u_angle2', 'u_vel', 'u_flutter',
    ]);
    const leaf = makeProg(BAMBOO_LEAF_VS, BAMBOO_FS, 'a_local', [
      ...fsU, 'u_srcSize', 'u_cellPx', 'u_atlasSize', 'u_pivot', 'u_attach',
      'u_stemDir', 'u_stemLen', 'u_halfW', 'u_scale', 'u_parentAngle',
      'u_angle', 'u_flutter',
    ]);

    const buildGrid = (nx, ny) => {
      const verts = [];
      for (let j = 0; j < ny; j++) {
        const y0 = j / ny, y1 = (j + 1) / ny;
        for (let i = 0; i < nx; i++) {
          const x0 = i / nx, x1 = (i + 1) / nx;
          verts.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1);
        }
      }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      return { buf, count: verts.length / 2 };
    };
    glState = {
      mist, culm, sprig, leaf,
      mistGrid: buildGrid(12, 8),
      culmGrid: buildGrid(28, 16),
      sprigGrid: buildGrid(14, 10),
      leafGrid: buildGrid(6, 4),
    };
    return glState;
  }

  function bindCommonFS(P, U, tex, dryTex, texW, texH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, dryTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U.u_tex, 0);
    gl.uniform1i(U.u_dryTex, 1);
    gl.uniform2f(U.u_texelStep, 1 / texW, 1 / texH);
    gl.uniform1f(U.u_time, elapsed);
    gl.uniform1f(U.u_dark, darkFlag);
    gl.uniform1f(U.u_isBg, 0);
    gl.uniform1f(U.u_isMid, 0);
    gl.uniform1f(U.u_bgSoft, 0);
    gl.uniform1f(U.u_rain, rainWet);
    gl.uniform1f(U.u_snowMode, snowMode);
    gl.uniform1f(U.u_snowCover, snowCover);
    gl.uniform1f(U.u_dusk, duskMode);
    gl.uniform1f(U.u_night, nightMode);
    gl.uniform1f(U.u_lightOn, lightFlag);
  }

  function drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, behindFlag) {
    const P = G.sprig, U = P.U;
    gl.useProgram(P.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.sprigGrid.buf);
    gl.enableVertexAttribArray(P.attr);
    gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
    bindCommonFS(P, U, artwork.sprigsTex || dryArtwork.sprigsTex, dryArtwork.sprigsTex, bambooSprigsW, bambooSprigsH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
    gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
    gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
    gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
    gl.uniform2f(U.u_atlasSize, bambooSprigsW, bambooSprigsH);
    gl.uniform1f(U.u_isMist, 0);
    gl.uniform1f(U.u_isMid, behindFlag ? 1 : 0);
    gl.uniform1f(U.u_bgSoft, behindFlag ? 0.65 : 0);
    gl.uniform1f(U.u_flipX, 0);
    for (const tw of twigs) {
      if (tw.behind !== behindFlag) continue;
      const [rx, ry, rw, rh] = tw.def.rect;
      gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
      gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooSprigsW, (ry + 2) / bambooSprigsH, (rx + rw - 2) / bambooSprigsW, (ry + rh - 2) / bambooSprigsH);
      gl.uniform2f(U.u_pivot, tw.def.pivot[0], tw.def.pivot[1]);
      gl.uniform2f(U.u_attach, tw.liveX, tw.liveY);
      gl.uniform2f(U.u_stemDir, tw.Tx, tw.Ty);
      gl.uniform1f(U.u_stemLen, tw.len);
      gl.uniform1f(U.u_halfW, tw.def.halfW);
      gl.uniform1f(U.u_scale, tw.scale);
      gl.uniform1f(U.u_parentAngle, tw.parentAngle);
      gl.uniform1f(U.u_angle, tw.angleDyn + tw.windAngle);
      gl.uniform1f(U.u_angle2, tw.angle2);
      gl.uniform1f(U.u_vel, tw.vel);
      gl.uniform1f(U.u_flutter, tw.flutter);
      gl.uniform1f(U.u_alpha, behindFlag ? tw.alpha * 0.85 : tw.alpha);
      gl.uniform1f(U.u_sprayShed, tw.snowShed);
      gl.uniform1f(U.u_seed, tw.phase);
      gl.drawArrays(gl.TRIANGLES, 0, G.sprigGrid.count);
    }
  }

  function drawBgGrove(G, rectArgs, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, bgSway) {
    // 1. Background bamboo sprigs (non-interactive, soft depth tint, gentle slow breeze)
    {
      const P = G.sprig, U = P.U;
      gl.useProgram(P.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.sprigGrid.buf);
      gl.enableVertexAttribArray(P.attr);
      gl.vertexAttribPointer(P.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(P, U, dryArtwork.sprigsTex, dryArtwork.sprigsTex, bambooSprigsW, bambooSprigsH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooSprigsW, bambooSprigsH);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_isBg, 1);
      gl.uniform1f(U.u_angle2, 0);
      gl.uniform1f(U.u_vel, 0);
      gl.uniform1f(U.u_sprayShed, 0);
      for (const bs of bgSprigs) {
        const [rx, ry, rw, rh] = bs.def.rect;
        const sway = bgSway * (0.45 + 0.55 * bs.depth) + (Math.abs(bgSway) > 0.002 ? Math.sin(elapsed * 0.9 + bs.phase) * 0.012 * bs.depth : 0);
        const alphaScale = darkFlag > 0.5 ? 1.08 : 0.96;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooSprigsW, (ry + 2) / bambooSprigsH, (rx + rw - 2) / bambooSprigsW, (ry + rh - 2) / bambooSprigsH);
        gl.uniform2f(U.u_pivot, bs.def.pivot[0], bs.def.pivot[1]);
        gl.uniform2f(U.u_attach, bs.attach[0], bs.attach[1]);
        gl.uniform2f(U.u_stemDir, bs.Tx, bs.Ty);
        gl.uniform1f(U.u_stemLen, bs.len);
        gl.uniform1f(U.u_halfW, bs.def.halfW);
        gl.uniform1f(U.u_scale, bs.scale);
        gl.uniform1f(U.u_flipX, bs.flip ? 1 : 0);
        gl.uniform1f(U.u_parentAngle, bs.angle + sway * 0.35);
        gl.uniform1f(U.u_angle, sway * 0.55);
        gl.uniform1f(U.u_flutter, clamp(Math.abs(bgSway) * 1.1, 0, 0.45));
        gl.uniform1f(U.u_bgSoft, bs.soft);
        gl.uniform1f(U.u_alpha, clamp(bs.alpha * alphaScale, 0, 0.85));
        gl.uniform1f(U.u_seed, bs.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.sprigGrid.count);
      }
    }
    // 2. Background bamboo sub-clusters (soft accents peeking between foreground twigs)
    {
      const L = G.leaf, U = L.U;
      gl.useProgram(L.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.leafGrid.buf);
      gl.enableVertexAttribArray(L.attr);
      gl.vertexAttribPointer(L.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(L, U, dryArtwork.leavesTex, dryArtwork.leavesTex, bambooLeavesW, bambooLeavesH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooLeavesW, bambooLeavesH);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_isBg, 1);
      gl.uniform1f(U.u_sprayShed, 0);
      for (const bs of bgSubs) {
        const [rx, ry, rw, rh] = bs.def.rect;
        const sway = bgSway * (0.55 + 0.55 * bs.depth);
        const alphaScale = darkFlag > 0.5 ? 1.06 : 0.94;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, bs.def.pivot[0], bs.def.pivot[1]);
        gl.uniform2f(U.u_attach, bs.attach[0], bs.attach[1]);
        gl.uniform2f(U.u_stemDir, bs.Tx, bs.Ty);
        gl.uniform1f(U.u_stemLen, bs.len);
        gl.uniform1f(U.u_halfW, bs.def.halfW);
        gl.uniform1f(U.u_scale, bs.scale);
        gl.uniform1f(U.u_parentAngle, bs.angle + sway * 0.4);
        gl.uniform1f(U.u_angle, sway * 0.65);
        gl.uniform1f(U.u_flutter, clamp(Math.abs(bgSway) * 1.2, 0, 0.50));
        gl.uniform1f(U.u_bgSoft, bs.soft);
        gl.uniform1f(U.u_alpha, clamp(bs.alpha * alphaScale, 0, 0.85));
        gl.uniform1f(U.u_seed, bs.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }
    }
  }

  function renderGL(scene, artwork, dryArtwork, state) {
    const G = ensureGL();
    if (!G || !dryArtwork?.culmsTex || !dryArtwork?.sprigsTex || !dryArtwork?.leavesTex) return;
    const { x, y, w, h, dpr } = scene;
    const { bends, elapsed, mode, snowCover, rainWet, lightOn, dark, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion } = state;

    const weight = reduceMotion ? 0.29 : 1;
    const wArch = windFn ? windFn(elapsed - 0.05, 2, 0.45) : 0;
    const pArch = pointerWindFn ? pointerWindFn(elapsed - 0.05, 0.45) : 0;
    const droop = weatherFn ? clamp(weatherFn(elapsed - 0.06), 0, 1) * 22 * intensity : 0;

    curArchBend = (bends[2] * 265 + (wArch + pArch) * 20 * intensity + droop) * weight + reactArch;
    curLowBend = (bends[1] * 205 + (wArch + pArch) * 14 * intensity + droop * 0.65) * weight + reactLow;
    curTrunkLean = (-bends[2] * 18) * weight + reactTrunk;

    const snowMode = Number(mode === 'snow' && Boolean(artwork.snowTex));
    const rainMode = mode === 'rain';
    updateWeatherLoads(snowCover, rainMode, Boolean(snowMode));
    updateHierarchy(elapsed, windFn, weatherFn, pointerWindFn, intensity, leafAmt, reduceMotion);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const duskMode = Number(mode === 'dusk');
    const nightMode = Number(mode === 'night');
    const lightFlag = Number(lightOn);
    const darkFlag = Number(dark !== false);
    const rectArgs = [x * dpr, (y || 0) * dpr, w * dpr, h * dpr];
    const nowMs = performance.now();
    const bgSway = ((wArch + pArch) * 0.075 * intensity + bends[0] * 0.35) * weight;

    let shedSum = 0;
    for (const tw of twigs) shedSum += tw.snowShed;
    const culmShed = clamp(shedSum / twigs.length * 1.15, 0, 0.72);

    // 0. Level 0: Hand-painted diluted watercolor bamboo grove backdrop (mist.png)
    if (dryArtwork.mistTex) {
      const M = G.mist, U = M.U;
      gl.useProgram(M.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.mistGrid.buf);
      gl.enableVertexAttribArray(M.attr);
      gl.vertexAttribPointer(M.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(M, U, dryArtwork.mistTex, dryArtwork.mistTex, bambooSourceW, bambooSourceH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform4f(U.u_uvBounds, 0, 0, 1, 1);
      gl.uniform1f(U.u_sway, bends[0] * 1.15);
      gl.uniform1f(U.u_alpha, 1.0);
      gl.uniform1f(U.u_isMist, 1);
      gl.uniform1f(U.u_isBg, 0);
      gl.uniform1f(U.u_bgSoft, 0.0);
      gl.uniform1f(U.u_sprayShed, 0);
      gl.uniform1f(U.u_seed, 0);
      gl.drawArrays(gl.TRIANGLES, 0, G.mistGrid.count);
    }

    // 1. Level 2 (behind culms): 4 soft midground twigs bridging into the mist grove
    drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, true);

    // 2. Level 1: Structural bare bamboo culms & arching cane
    {
      const C = G.culm, U = C.U;
      gl.useProgram(C.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.culmGrid.buf);
      gl.enableVertexAttribArray(C.attr);
      gl.vertexAttribPointer(C.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(C, U, artwork.culmsTex || dryArtwork.culmsTex, dryArtwork.culmsTex, bambooSourceW, bambooSourceH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform4f(U.u_uvBounds, 0, 0, 1, 1);
      gl.uniform1f(U.u_archBend, curArchBend);
      gl.uniform1f(U.u_lowBend, curLowBend);
      gl.uniform1f(U.u_trunkLean, curTrunkLean);
      gl.uniform1f(U.u_alpha, 1.0);
      gl.uniform1f(U.u_isMist, 0);
      gl.uniform1f(U.u_sprayShed, culmShed);
      gl.uniform1f(U.u_seed, 1.1);
      gl.drawArrays(gl.TRIANGLES, 0, G.culmGrid.count);
    }

    // 3. Level 2 (front): primary articulated bamboo twigs
    drawSprigBatch(G, rectArgs, artwork, dryArtwork, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag, false);

    // 4. Level 3: child sub-clusters + detachable hero single lance leaves
    {
      const L = G.leaf, U = L.U;
      gl.useProgram(L.prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, G.leafGrid.buf);
      gl.enableVertexAttribArray(L.attr);
      gl.vertexAttribPointer(L.attr, 2, gl.FLOAT, false, 0, 0);
      bindCommonFS(L, U, artwork.leavesTex || dryArtwork.leavesTex, dryArtwork.leavesTex, bambooLeavesW, bambooLeavesH, elapsed, snowMode, snowCover, rainWet, duskMode, nightMode, lightFlag, darkFlag);
      gl.uniform4f(U.u_rect, rectArgs[0], rectArgs[1], rectArgs[2], rectArgs[3]);
      gl.uniform2f(U.u_size, gl.canvas.width, gl.canvas.height);
      gl.uniform2f(U.u_srcSize, bambooSourceW, bambooSourceH);
      gl.uniform2f(U.u_atlasSize, bambooLeavesW, bambooLeavesH);
      gl.uniform1f(U.u_isMist, 0);

      for (const sb of subs) {
        const [rx, ry, rw, rh] = sb.def.rect;
        const shed = clamp(Math.max(sb.snowShed, twigs[sb.twig].snowShed * 0.85), 0, 0.94);
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, sb.def.pivot[0], sb.def.pivot[1]);
        gl.uniform2f(U.u_attach, sb.liveX, sb.liveY);
        gl.uniform2f(U.u_stemDir, sb.Tx, sb.Ty);
        gl.uniform1f(U.u_stemLen, sb.len);
        gl.uniform1f(U.u_halfW, sb.def.halfW);
        gl.uniform1f(U.u_scale, sb.scale);
        gl.uniform1f(U.u_parentAngle, sb.parentAngle);
        gl.uniform1f(U.u_angle, sb.angleDyn + sb.windAngle);
        gl.uniform1f(U.u_flutter, sb.flutter);
        gl.uniform1f(U.u_alpha, sb.alpha);
        gl.uniform1f(U.u_sprayShed, shed);
        gl.uniform1f(U.u_seed, sb.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }

      for (const hl of heroLeaves) {
        const grow = leafRegrowthScale(hl, nowMs);
        if (grow <= 0.005) continue;
        const [rx, ry, rw, rh] = hl.def.rect;
        const shed = twigs[hl.twig].snowShed * 0.9;
        gl.uniform4f(U.u_cellPx, rx, ry, rw, rh);
        gl.uniform4f(U.u_uvBounds, (rx + 2) / bambooLeavesW, (ry + 2) / bambooLeavesH, (rx + rw - 2) / bambooLeavesW, (ry + rh - 2) / bambooLeavesH);
        gl.uniform2f(U.u_pivot, hl.def.pivot[0], hl.def.pivot[1]);
        gl.uniform2f(U.u_attach, hl.liveX, hl.liveY);
        gl.uniform2f(U.u_stemDir, hl.Tx, hl.Ty);
        gl.uniform1f(U.u_stemLen, hl.len);
        gl.uniform1f(U.u_halfW, hl.def.halfW);
        gl.uniform1f(U.u_scale, hl.scale * (0.72 + 0.28 * grow));
        gl.uniform1f(U.u_parentAngle, hl.parentAngle);
        gl.uniform1f(U.u_angle, hl.angleDyn + hl.windAngle);
        gl.uniform1f(U.u_flutter, hl.flutter);
        gl.uniform1f(U.u_alpha, grow);
        gl.uniform1f(U.u_sprayShed, shed);
        gl.uniform1f(U.u_seed, hl.phase);
        gl.drawArrays(gl.TRIANGLES, 0, G.leafGrid.count);
      }
    }
  }

  // Real live drip sites bound directly to 6 well-spaced lowest-hanging foreground twigs & hero tips!
  function getDripSites() {
    const dripTwigs = [7, 12, 16, 21];
    const tips = dripTwigs.map((idx, i) => {
      const tw = twigs[idx];
      return { px: tw.tipX, py: tw.tipY, layer: 2, score: 1.5 - i * 0.05, kind: 'twig', idx };
    });
    [3, 16].forEach((hi, i) => {
      const hl = heroLeaves[hi];
      if (!hl) return;
      tips.push({ px: hl.tipX, py: hl.tipY, layer: 2, score: 1.1 - i * 0.05, kind: 'hero', idx: hi });
    });
    const hit = (u, v) => {
      const x = u * bambooSourceW, y = v * bambooSourceH;
      const [dCulm] = distToSegment(x, y, 1560, 0, 1500, 920);
      if (dCulm < 70) return true;
      const [dArch] = distToSegment(x, y, 1380, 170, 320, 355);
      if (dArch < 70) return true;
      for (const tw of twigs) {
        if (tw.behind) continue;
        const [d] = distToSegment(x, y, tw.liveX, tw.liveY, tw.tipX, tw.tipY);
        if (d < 85) return true;
      }
      return false;
    };
    return { tips, hit };
  }

  function weatherPosition(site, scene) {
    if (!site || !scene) return [0, 0];
    let ox = site.px, oy = site.py;
    if (site.kind === 'twig' && twigs[site.idx]) {
      ox = twigs[site.idx].tipX;
      oy = twigs[site.idx].tipY;
    } else if (site.kind === 'hero' && heroLeaves[site.idx]) {
      ox = heroLeaves[site.idx].tipX;
      oy = heroLeaves[site.idx].tipY;
    } else {
      let best = twigs[3], bestD = Infinity;
      for (const tw of twigs) {
        const [d] = distToSegment(site.px, site.py, tw.attach[0], tw.attach[1], tw.tipX, tw.tipY);
        if (d < bestD) { bestD = d; best = tw; }
      }
      ox = best.tipX;
      oy = best.tipY;
    }
    return [scene.x + ox / bambooSourceW * scene.w, (scene.y || 0) + oy / bambooSourceH * scene.h];
  }

  function getLiveSites() {
    return heroLeaves.map((hl) => ({
      heroIdx: hl.index,
      sprayIdx: hl.twig,
      leafIdx: hl.leaf,
      sprite: [hl.def.rect[0], hl.def.rect[1], hl.def.rect[2], hl.def.rect[3], hl.def.pivot[0], hl.def.pivot[1]],
      sx: hl.scale * 1000 / bambooSourceW,
      sy: hl.scale * 1000 / bambooSourceW,
      phase: hl.phase,
      px: hl.tipX, py: hl.tipY,
      x: hl.tipX / bambooSourceW,
      y: hl.tipY / bambooSourceH,
    }));
  }

  return {
    sprays: twigs,
    subs,
    heroLeaves,
    tipSites: twigs,
    canopySites: heroLeaves,
    leafSprites: bambooLeafDefs,
    getLiveSites,
    getDripSites,
    detachHeroLeaf,
    move, step, stepSnow, stepRainImpacts, setRainTipLoads, onRainDropRelease, updateWeatherLoads,
    takeSnowBursts, takeRelease, clear,
    renderGL, weatherPosition,
    evalTwigLocal,
    forgetPointer() { previous = null; },
    get active() { return active || Boolean(queuedRelease); },
    get hasSnowShed() { return twigs.some((t) => t.snowShed > 0.002) || subs.some((s) => s.snowShed > 0.002); },
  };
}

function scanCanopyWeather(images, width, height, artDepth, flexibility, collectTips = false, maxOutlets = 5) {
  const scale = 3;
  const probe = document.createElement('canvas');
  probe.width = Math.ceil(width / scale);
  probe.height = Math.ceil(height / scale);
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = probe;
  const layers = images.map((img) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  });
  const alpha = (data, x, y) => data[(y * w + x) * 4 + 3];
  const tips = new Map();
  for (let layer = 0; collectTips && layer < layers.length; layer++) {
    const pixels = layers[layer];
    for (let y = 5; y < Math.min(h - 5, artDepth / scale); y++) {
      for (let x = 4; x < w - 4; x++) {
        const index = (y * w + x) * 4;
        const [red, green, blue, opacity] = pixels.subarray(index, index + 4);
        if (opacity < 143 || Math.max(red, green) - blue < 23) continue;
        // Ignore edges buried by a higher layer, but allow painted gaps.
        if (layers.slice(layer + 1).some((front) => alpha(front, x, y) > 75)) continue;
        if (alpha(pixels, x, y + 2) < 48 && flexibility(x / w, y / h, layer) >= .72) {
          const openness = 1 - Math.max(alpha(pixels, x - 2, y + 3), alpha(pixels, x + 2, y + 3)) / 255;
          // Keep release points on the exposed underside of a whole spray.
          // A lobe hidden above the next leaf is not a separate outlet.
          let clearBelow = true;
          for (let fall = 3; fall < 17 && y + fall < h; fall += 3) {
            if (layers.some(data => alpha(data, x, y + fall) > 75)) {
              clearBelow = false;
              break;
            }
          }
          if (!clearBelow) continue;
          const score = openness * 1.35 + opacity / 255 + y / h * .52 + layer * .06;
          const key = Math.floor(x / 50) + ':' + Math.floor(y / 35);
          if (score > (tips.get(key)?.score ?? 0)) {
            tips.set(key, { px: (x + .5) / w * width, py: (y + 1.16) / h * height, layer, score });
          }
        }

      }
    }
  }

  function hit(u, v) {
    const x = Math.round(u * w);
    const y = Math.round(v * h);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return false;
    return layers.some((data, layer) => alpha(data, x, y) > 85 && flexibility(u, v, layer) > .48);
  }

  const outlets = [];
  const ranked = [...tips.values()].sort((a, b) => b.score - a.score);
  const zones = maxOutlets > 5
    ? [[.08,.19],[.19,.29],[.29,.39],[.39,.48],[.48,.57],[.57,.66],[.66,.75],[.75,.83],[.83,.90],[.90,.97]]
    : [[.08,.29],[.29,.45],[.45,.61],[.61,.84],[.84,.97]];
  const minDist = maxOutlets > 5 ? 92 : 170;
  for (const [left, right] of zones) {
    const site = ranked.find(point => point.px >= left * width && point.px < right * width &&
      outlets.every(other => Math.hypot(other.px - point.px, other.py - point.py) > minDist));
    if (site) outlets.push(site);
  }
  outlets.sort((a, b) => b.score - a.score);
  return { tips: outlets, hit };
}

const rainTestDuration = 13;
const rainSeekWindow = 180;
const snowTestDuration = 21;

// Legacy finite 13s rain envelope (kept for rainLegacy comparison mode).
function rainfallAt(time) {
  return smooth(time / 1.35) * (1 - smooth((time - 8.6) / 2.8));
}

function rainSupply(time) {
  const ramp = 1.35;
  const taper = 2.8;
  const rise = clamp(time / ramp);
  const fall = clamp((time - 8.6) / taper);
  return ramp * (rise ** 3 - .5 * rise ** 4) + clamp(time - ramp, 0, 8.6 - ramp)
    + taper * (fall - fall ** 3 + .5 * fall ** 4);
}

function rainTime(supply) {
  let min = 0;
  let max = rainTestDuration;
  for (let i = 0; i < 16; i++) {
    const middle = (min + max) / 2;
    if (rainSupply(middle) < supply) min = middle;
    else max = middle;
  }
  return (min + max) / 2;
}

// Slow, natural continuous rain evolution (~90–230s organic waves) breathing
// gradually between 微雨 (~0.24), 小雨 (~0.44), 中雨 (~0.62), and 大雨 (~0.94).
// Initial phase starts around pleasant 小雨/中雨 (~0.56) and drifts organically over minutes.
function continuousRainfallAt(time, seed = 0) {
  if (time <= 0) return 0;
  const enter = smooth(time / 2.2);
  const s = (seed % 1) * .9 - .45;
  const wave = .55
    + .21 * Math.sin(time * .044 + s + .15)
    + .15 * Math.sin(time * .027 + s * 1.3 + .42)
    + .08 * Math.sin(time * .068 - s * .8 - .25);
  return enter * clamp(wave, .20, 1);
}

// Exact analytical integral of the slow rain curve so droplet accumulation scales
// naturally with rainfall volume (sparse slow drips in 微雨, steady frequent drips in 大雨).
function continuousRainSupply(time, seed = 0) {
  if (time <= 0) return 0;
  const s = (seed % 1) * .9 - .45;
  const p1 = s + .15;
  const p2 = s * 1.3 + .42;
  const p3 = -s * .8 - .25;
  const integral = .55 * time
    - (.21 / .044) * (Math.cos(time * .044 + p1) - Math.cos(p1))
    - (.15 / .027) * (Math.cos(time * .027 + p2) - Math.cos(p2))
    - (.08 / .068) * (Math.cos(time * .068 + p3) - Math.cos(p3));
  return Math.max(0, integral * (1 - .42 * Math.exp(-time * .75)));
}

function continuousRainTime(targetSupply, seed, hintTime) {
  let lo = Math.max(0, hintTime - 18);
  let hi = hintTime;
  while (lo > 0 && continuousRainSupply(lo, seed) > targetSupply) {
    hi = lo;
    lo = Math.max(0, lo - 18);
  }
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * .5;
    if (continuousRainSupply(mid, seed) < targetSupply) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * .5;
}

const snowSeekWindow = 180;

// Slow, unhurried continuous winter snowfall (~110–250s waves) breathing
// between 小雪 (~0.24), 瑞雪 (~0.56), and 风雪渐紧 (~0.94).
function continuousSnowfallAt(time, seed = 0) {
  if (time <= 0) return 0;
  const enter = smooth(time / 2.6);
  const s = (seed % 1) * .9 - .45;
  const wave = .54
    + .22 * Math.sin(time * .038 + s + .20)
    + .15 * Math.sin(time * .023 + s * 1.3 + .48)
    + .08 * Math.sin(time * .061 - s * .8 - .22);
  return enter * clamp(wave, .20, 1);
}

function continuousSnowSupply(time, seed = 0) {
  if (time <= 0) return 0;
  const s = (seed % 1) * .9 - .45;
  const p1 = s + .20;
  const p2 = s * 1.3 + .48;
  const p3 = -s * .8 - .22;
  const integral = .54 * time
    - (.22 / .038) * (Math.cos(time * .038 + p1) - Math.cos(p1))
    - (.15 / .023) * (Math.cos(time * .023 + p2) - Math.cos(p2))
    - (.08 / .061) * (Math.cos(time * .061 + p3) - Math.cos(p3));
  return Math.max(0, integral * (1 - .45 * Math.exp(-time * .65)));
}

// Physical snow cover accumulating gradually from light early frost (0.16)
// along upper bark ridges to full lush初雪 snow cushions (1.0) over ~55–65s.
function snowCoverAt(time, seed = 0) {
  if (time <= 0) return .16;
  const supply = continuousSnowSupply(time, seed);
  return clamp(.16 + .84 * (1 - Math.exp(-supply * .058)), .16, 1);
}

// Hybrid WebGL watercolor rain-mist renderer:
// Cycles 3 phase-offset, gently UV-warped layers of the hand-painted watercolor wash
// texture (wash.png) with per-cycle randomized pose + subtle diagonal rain-curtain veil
// + wet-foliage warm color bleed + IGN dithering (zero 8-bit banding, zero Perlin curds,
// zero rigid single-plate repetition).
const WASH_VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos.x * 2.0 - 1.0, 1.0 - a_pos.y * 2.0, 0.0, 1.0);
}`;

const WASH_FS = `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;   // hand-painted watercolor wash plate (wash.png)
uniform float u_hasTex;
uniform vec4 u_canopy;     // x, y, w, h of canopy in normalized wash-canvas UV
uniform float u_rail;      // normalized x of left sidebar edge
uniform float u_aspect;    // wash canvas width / height
uniform float u_time;
uniform float u_seed;      // per-session random layout seed
uniform float u_flow;      // live shower intensity 0..1
uniform float u_wind;      // current rain/winter breeze bend
uniform float u_dark;      // 1.0 dark theme, 0.0 light theme
uniform float u_snow;      // 1.0 winter frost-haze sky, 0.0 rain-mist sky
uniform float u_dusk;      // 1.0 autumn sunset twilight sky wash
uniform float u_night;     // 1.0 moonlit indigo night sky wash
uniform vec4 u_wakes[8];   // (uvX, uvY, strength, radius)
uniform vec2 u_wakeDir[8]; // (dirX, dirY) gentle air draft

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float snoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float lobe(vec2 p, vec2 c, vec2 r, float angle) {
  vec2 d = p - c;
  float cs = cos(angle), sn = sin(angle);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) / r;
  float k = clamp(1.0 - length(q), 0.0, 1.0);
  return k * k * (3.0 - 2.0 * k);
}

// Sample the hand-painted watercolor wash texture with soft optical defocus on dark theme
// so sharp subtractive backrun lines become velvety twilight mist instead of chalky lines.
vec4 sampleWatercolor(vec2 uv, float softness) {
  if (uv.x <= 0.01 || uv.x >= 0.99 || uv.y <= 0.01 || uv.y >= 0.99) return vec4(0.0);
  float edgeFade = smoothstep(0.01, 0.10, uv.x) * smoothstep(0.99, 0.90, uv.x)
    * smoothstep(0.01, 0.10, uv.y) * smoothstep(0.99, 0.90, uv.y);
  vec4 c0 = texture2D(u_tex, uv);
  if (softness < 0.001) return c0 * edgeFade;
  vec2 ox = vec2(softness, softness * 0.6);
  vec2 oy = vec2(-softness * 0.6, softness);
  vec4 acc = c0 * 0.36
    + texture2D(u_tex, clamp(uv + ox, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv - ox, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv + oy, 0.005, 0.995)) * 0.16
    + texture2D(u_tex, clamp(uv - oy, 0.005, 0.995)) * 0.16;
  return acc * edgeFade;
}

// Evaluate one endless cyclic drifting watercolor brush wash layer.
// Returns vec2(alphaCoverage, celadonToIndigoHue).
vec2 evalWashCycle(vec2 c, vec2 warp, float slotOffset, float rate, vec2 anchorCenter, vec2 baseScale, float softness) {
  float rawPhase = u_time * rate + slotOffset + u_seed * 0.37;
  float cycleId = floor(rawPhase);
  float ph = fract(rawPhase);
  // Smooth bell envelope: sin^2(pi * ph) sums to 1.5 across 3 staggered layers (zero flicker!).
  float bell = sin(ph * 3.14159265);
  bell *= bell;

  float r1 = hash(vec2(cycleId, slotOffset * 19.3 + u_seed));
  float r2 = hash(vec2(cycleId + 7.1, slotOffset * 31.7));
  float r3 = hash(vec2(cycleId + 13.7, slotOffset * 47.1));

  // Gentle slow drift along the rain wind across the layer's ~45s life.
  vec2 drift = vec2(-0.22 - u_wind * 0.35, 0.07) * (ph - 0.45);
  vec2 center = anchorCenter + vec2((r1 - 0.5) * 0.28, (r2 - 0.5) * 0.14) + drift;
  float angle = (r3 - 0.5) * 0.34 - 0.06;
  vec2 scale = baseScale * (0.94 + 0.18 * r2) * (0.96 + 0.10 * ph);

  vec2 d = (c - center + warp) / scale;
  float cs = cos(angle), sn = sin(angle);
  vec2 q = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
  // Flip horizontally on half the cycles for extra brushstroke variety.
  if (r1 > 0.52) q.x = -q.x;
  vec2 tuv = q + vec2(0.52, 0.50);

  vec4 tex = sampleWatercolor(tuv, softness);
  // Recover unpremultiplied blue-vs-red coolness hint from wash.png pigment.
  float hue = tex.a > 0.02 ? clamp((tex.b - tex.r) * 3.2 + 0.45, 0.0, 1.0) : 0.5;
  return vec2(tex.a * bell, hue);
}

void main() {
  float workX = (v_uv.x - u_rail) / max(1.0 - u_rail, 0.001);
  if (workX <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float spanAspect = max(u_aspect * (1.0 - u_rail), 1.4);
  vec2 p = vec2(workX * spanAspect, v_uv.y);
  float t = u_time * 0.024;
  vec2 seedOff = vec2(u_seed * 5.17, u_seed * 3.41);

  // Soft volumetric fog clearing when cursor drifts through the mist (no ripple distortion).
  vec2 fogDraft = vec2(0.0);
  float fogThin = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 wk = u_wakes[i];
    if (wk.z <= 0.004) continue;
    vec2 wPos = vec2((wk.x - u_rail) / max(1.0 - u_rail, 0.001) * spanAspect, wk.y);
    vec2 d = p - wPos;
    float r = max(wk.w, 0.18);
    float dist2 = dot(d, d) / (r * r);
    if (dist2 > 5.0) continue;
    float softG = exp(-dist2 * 0.75) * wk.z;
    fogDraft += u_wakeDir[i] * (0.045 * softG);
    fogThin = clamp(fogThin + softG * 0.54, 0.0, 0.72);
  }

  vec2 pf = p - fogDraft;
  vec2 c = (v_uv - u_canopy.xy) / max(u_canopy.zw, vec2(0.001));
  c -= vec2(fogDraft.x / max(u_canopy.z * spanAspect, 0.2), fogDraft.y / max(u_canopy.w, 0.2)) * 0.65;

  float leftSafety = smoothstep(0.02, 0.24, workX);
  float bottomSafety = smoothstep(0.96, 0.30, v_uv.y);
  float rightSafety = smoothstep(1.02, 0.94, v_uv.x);
  float safety = leftSafety * bottomSafety * rightSafety;
  if (safety < 0.003) {
    gl_FragColor = vec4(0.0);
    return;
  }

  // Gentle large-scale fluid breathing so the painted brushstrokes subtly flex in humid air.
  vec2 fluidWarp = vec2(
    snoise(pf * 1.15 + vec2(-t * 0.45, t * 0.18) + seedOff) - 0.5,
    snoise(pf * 1.15 + vec2(3.7, 7.1) + vec2(-t * 0.35, -t * 0.22)) - 0.5
  ) * 0.075;

  // 1. Three staggered, slowly drifting hand-painted watercolor brush layers:
  //    - Layer A cradles the main upper-right / center maple canopy
  //    - Layer B drifts further out across the left-upper sky beyond the gold tips
  //    - Layer C trails softly along the lower-right / mid canopy gaps
  float softness = mix(0.003, 0.011, u_dark);
  float brushSum = 0.0;
  float hueAcc = 0.5;
  if (u_hasTex > 0.5) {
    vec2 wA = evalWashCycle(c, fluidWarp, 0.000, 0.019, vec2(0.56, 0.44), vec2(1.18, 1.06), softness);
    vec2 wB = evalWashCycle(c, fluidWarp * 1.15, 0.333, 0.016, vec2(0.16, 0.38), vec2(1.26, 0.96), softness * 1.2);
    vec2 wC = evalWashCycle(c, -fluidWarp * 0.85, 0.667, 0.022, vec2(0.66, 0.56), vec2(1.04, 0.98), softness);
    brushSum = wA.x * 0.92 + wB.x * 0.72 + wC.x * 0.80;
    float wTot = max(wA.x + wB.x + wC.x, 0.001);
    hueAcc = (wA.y * wA.x + wB.y * wB.x + wC.y * wC.x) / wTot;
  } else {
    brushSum = lobe(c, vec2(0.54, 0.44), vec2(0.68, 0.56), -0.24) * 0.55;
  }
  // On dark theme, compress bright backrun peaks slightly so clouds read as soft rain-vapor.
  float paintedMist = mix(
    clamp(brushSum * 1.15, 0.0, 1.0),
    pow(clamp(brushSum * 1.02, 0.0, 1.0), 0.88) * 0.90,
    u_dark
  );

  // 2. Quiet wet-paper window sky undertone + diagonal slanted rain-curtain veils (rain only).
  float windowBase = lobe(vec2(workX, v_uv.y), vec2(0.76, 0.22), vec2(0.68, 0.68), -0.16);
  float slantX = pf.x + pf.y * 0.11 * spanAspect;
  float curtain = snoise(vec2(slantX * 2.3 + t * 0.85 + u_wind * 0.8, pf.y * 0.42 - t * 1.05) + seedOff * 2.1);
  float rainVeil = (1.0 - u_snow) * (1.0 - u_dusk) * (1.0 - u_night) * smoothstep(0.35, 0.85, curtain) * windowBase * (0.20 + 0.80 * u_flow);

  float showerSwell = 0.74 + 0.36 * u_flow;
  float rawAlpha = safety * (paintedMist * 0.76 + windowBase * mix(0.18, 0.26, u_snow) + rainVeil * 0.18) * showerSwell;
  rawAlpha *= (1.0 - fogThin);

  // 3. Subtle wet-on-wet warm maple pigment bleed right behind the dense foliage core.
  float leafBleed = lobe(c, vec2(0.60, 0.42), vec2(0.40, 0.34), -0.28) * 0.38
    + lobe(c, vec2(0.28, 0.46), vec2(0.26, 0.22), -0.18) * 0.22;

  // Color harmony (Rain vs Winter Frost-Mist):
  vec3 darkCeladon = mix(vec3(0.34, 0.44, 0.53), vec3(0.35, 0.44, 0.57), u_snow);
  vec3 darkIndigo  = mix(vec3(0.38, 0.49, 0.63), vec3(0.43, 0.53, 0.68), u_snow);
  vec3 darkWarm    = mix(vec3(0.47, 0.35, 0.37), vec3(0.44, 0.36, 0.41), u_snow);
  vec3 colDark = mix(darkCeladon, darkIndigo, clamp(hueAcc * 0.75 + rainVeil * 0.35, 0.0, 1.0));
  colDark = mix(colDark, darkWarm, clamp(leafBleed * mix(0.40, 0.26, u_snow), 0.0, 0.22));

  // On Light Winter Paper (#eaf0f5), a cool Kawase-Hasui cerulean-slate winter sky wash
  // in the upper-right window corner lets white snowflakes and snow ridges glow clearly.
  vec3 lightCeladon = mix(vec3(0.46, 0.57, 0.62), vec3(0.50, 0.62, 0.75), u_snow);
  vec3 lightIndigo  = mix(vec3(0.31, 0.42, 0.56), vec3(0.38, 0.51, 0.66), u_snow);
  vec3 lightWarm    = mix(vec3(0.62, 0.45, 0.42), vec3(0.58, 0.48, 0.50), u_snow);
  vec3 colLight = mix(lightCeladon, lightIndigo, clamp(hueAcc * 0.80 + workX * 0.25, 0.0, 1.0));
  colLight = mix(colLight, lightWarm, clamp(leafBleed * mix(0.42, 0.24, u_snow), 0.0, 0.24));

  if (u_dusk > 0.5) {
    // Soft sunset watercolor wash from upper-left (apricot-gold -> rose-tea -> warm twilight)
    float horizon = lobe(vec2(workX, v_uv.y), vec2(0.34, 0.24), vec2(0.56, 0.50), 0.10);
    float duskGrad = clamp(horizon * 1.12 + (1.0 - workX) * 0.24 + (1.0 - v_uv.y) * 0.16, 0.0, 1.0);
    vec3 duskViolet = mix(vec3(0.76, 0.59, 0.54), vec3(0.36, 0.27, 0.44), u_dark);
    vec3 duskRose   = mix(vec3(0.86, 0.58, 0.50), vec3(0.74, 0.42, 0.45), u_dark);
    vec3 duskGold   = mix(vec3(0.96, 0.68, 0.44), vec3(0.96, 0.65, 0.40), u_dark);
    vec3 duskCol = mix(duskViolet, duskRose, smoothstep(0.15, 0.64, duskGrad));
    duskCol = mix(duskCol, duskGold, smoothstep(0.54, 1.0, duskGrad));
    colDark = duskCol;
    colLight = duskCol;
    rawAlpha = safety * (paintedMist * 0.72 + horizon * 0.34 + windowBase * 0.14) * (1.0 - fogThin);
  } else if (u_night > 0.5) {
    // Moonlit halo bloom from upper-left (pale celadon-silver -> Prussian-indigo mist)
    float moonHalo = lobe(vec2(workX, v_uv.y), vec2(0.24, 0.18), vec2(0.60, 0.68), 0.22);
    vec3 nightDeep = vec3(0.18, 0.27, 0.44);
    vec3 nightMid  = vec3(0.30, 0.43, 0.64);
    vec3 nightGlow = vec3(0.58, 0.73, 0.90);
    vec3 nightCol = mix(nightDeep, nightMid, clamp(hueAcc * 0.7 + moonHalo * 0.45, 0.0, 1.0));
    nightCol = mix(nightCol, nightGlow, smoothstep(0.42, 0.95, moonHalo));
    colDark = nightCol;
    colLight = nightCol;
    rawAlpha = safety * (paintedMist * 0.70 + moonHalo * 0.32 + windowBase * 0.14) * (1.0 - fogThin);
  }

  vec3 rgb = mix(colLight, colDark, u_dark);
  float themeGain = mix(mix(0.36, 0.34, u_snow), mix(0.47, 0.38, u_snow), u_dark);
  themeGain = mix(themeGain, mix(0.40, 0.52, u_dark), u_dusk);
  themeGain = mix(themeGain, 0.46, u_night);
  float alpha = clamp(rawAlpha * themeGain, 0.0, 0.50);

  // Interleaved Gradient Noise (IGN) dithering completely eliminates 8-bit concentric banding.
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  alpha = clamp(alpha + ign * (1.8 / 255.0) * step(0.002, alpha), 0.0, 1.0);
  vec3 outRgb = clamp(rgb * alpha + ign * (1.5 / 255.0) * step(0.002, alpha), 0.0, alpha);

  gl_FragColor = vec4(outRgb, alpha);
}`;

function createProceduralWashGL() {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  try {
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, WASH_VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, WASH_FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const U = {};
    for (const name of ['u_tex', 'u_hasTex', 'u_canopy', 'u_rail', 'u_aspect', 'u_time', 'u_seed',
      'u_flow', 'u_wind', 'u_dark', 'u_snow', 'u_dusk', 'u_night', 'u_wakes[0]', 'u_wakeDir[0]']) {
      U[name] = gl.getUniformLocation(prog, name);
    }
    return { surface, gl, prog, tex, uploadedImage: null, U };
  } catch (error) {
    console.warn('Procedural ink wash WebGL unavailable, falling back to plate', error);
    return null;
  }
}

function createRainWash(canvas) {
  const ctx = canvas.getContext('2d');
  const procedural = createProceduralWashGL();
  let previousKey = '';
  const maxWakes = 8;
  const wakes = [];
  const wakeData = new Float32Array(maxWakes * 4);
  const wakeDirData = new Float32Array(maxWakes * 2);
  let lastPointer = null;
  let lastStepTime = 0;

  function washHeightFor(scene) {
    return Math.round(scene.height + Math.min(130, innerHeight * .15));
  }

  function stepWakes(now) {
    if (!wakes.length) { lastStepTime = now; return false; }
    const dt = lastStepTime ? clamp((now - lastStepTime) / 1000, 0, .06) : 1 / 60;
    lastStepTime = now;
    for (let i = wakes.length - 1; i >= 0; i--) {
      const wk = wakes[i];
      wk.age += dt;
      // Gently drift each fog-clearing pocket along the soft breeze as it diffuses closed.
      wk.x += (wk.vx * .09 - .008) * dt * Math.exp(-wk.age * .9);
      wk.y += wk.vy * .09 * dt * Math.exp(-wk.age * .9);
      if (wk.age >= 5.2) wakes.splice(i, 1);
    }
    return wakes.length > 0;
  }

  function pointerMove(clientX, clientY, now, scene) {
    if (!scene || !procedural) return false;
    const wh = washHeightFor(scene);
    if (clientY < 0 || clientY > wh + 24) {
      lastPointer = null;
      return false;
    }
    const prev = lastPointer;
    lastPointer = { x: clientX, y: clientY, t: now };
    if (!prev) return false;
    const dx = clientX - prev.x;
    const dy = clientY - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return false;
    const dt = Math.max(.016, (now - prev.t) / 1000);
    const speed = clamp(dist / dt / 820, .15, 1.0);
    const ux = clientX / Math.max(1, scene.width);
    const uy = clientY / Math.max(1, wh);
    const nx = dx / dist;
    const ny = dy / dist;
    const recent = wakes[wakes.length - 1];
    if (recent && recent.age < .14 && Math.hypot((recent.x - ux) * scene.width, (recent.y - uy) * wh) < 52) {
      recent.x = recent.x * .4 + ux * .6;
      recent.y = recent.y * .4 + uy * .6;
      recent.vx = recent.vx * .65 + nx * speed * .35;
      recent.vy = recent.vy * .65 + ny * speed * .35;
      recent.power = Math.min(.92, Math.max(recent.power, .36 + speed * .44));
      recent.age = Math.min(recent.age, .06);
    } else {
      if (wakes.length >= maxWakes) wakes.shift();
      wakes.push({
        x: ux, y: uy,
        vx: nx * speed, vy: ny * speed,
        power: clamp(.32 + speed * .46, .30, .88),
        age: 0,
      });
    }
    lastStepTime = now;
    return true;
  }

  function clearWakes() {
    wakes.length = 0;
    lastPointer = null;
  }

  function paint(image, scene, dark, opts = {}) {
    const { mode = 'calm', elapsed = 0, active = false, wind = 0, seed = 0, flow = .5 } = opts;
    const isProcedural = (mode === 'rain' || mode === 'snow' || mode === 'dusk' || mode === 'night') && Boolean(procedural);
    const isLegacy = mode === 'rainLegacy' || (mode === 'rain' && !procedural);
    const show = isProcedural || (isLegacy && Boolean(image));
    const now = performance.now();
    const hasWakes = isProcedural ? stepWakes(now) : false;
    const phase = isProcedural
      ? (active || hasWakes ? Math.round((elapsed * 30) + (hasWakes ? now * .06 : 0)) : -1)
      : 0;
    const key = show
      ? `${mode}:${dark ? 1 : 0}:${scene.width}x${scene.height}:${scene.x.toFixed(1)}:${phase}:${seed.toFixed(2)}:${image ? 1 : 0}`
      : 'empty';
    if (key === previousKey) return;
    previousKey = key;

    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!show) return;

    const { width, height, dpr, x, w, depth } = scene;
    const wh = isProcedural ? washHeightFor(scene) : height;
    const cw = Math.round(width * dpr);
    const ch = Math.round(wh * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.style.height = wh + 'px';
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isProcedural) {
      const { surface, gl, prog, tex, U } = procedural;
      if (image && image.naturalWidth && procedural.uploadedImage !== image) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        procedural.uploadedImage = image;
      }
      const hasTex = Boolean(procedural.uploadedImage);
      const gw = Math.max(420, Math.min(1100, Math.round(width * .82)));
      const gh = Math.max(160, Math.round(gw * wh / Math.max(1, width)));
      if (surface.width !== gw || surface.height !== gh) {
        surface.width = gw;
        surface.height = gh;
      }
      wakeData.fill(0);
      wakeDirData.fill(0);
      for (let i = 0; i < wakes.length; i++) {
        const wk = wakes[i];
        const fade = smooth(wk.age / .22) * (1 - smooth((wk.age - .30) / 4.9));
        const radius = .23 + wk.age * .052;
        wakeData[i * 4] = wk.x;
        wakeData[i * 4 + 1] = wk.y;
        wakeData[i * 4 + 2] = wk.power * fade;
        wakeData[i * 4 + 3] = radius;
        wakeDirData[i * 2] = wk.vx;
        wakeDirData[i * 2 + 1] = wk.vy;
      }
      const rail = document.querySelector('.rail');
      const railEdge = rail ? rail.getBoundingClientRect().right / Math.max(1, width) : 0;

      gl.viewport(0, 0, gw, gh);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(U.u_tex, 0);
      gl.uniform1f(U.u_hasTex, hasTex ? 1 : 0);
      gl.uniform4f(U.u_canopy, x / width, 0, w / width, depth / wh);
      gl.uniform1f(U.u_rail, railEdge);
      gl.uniform1f(U.u_aspect, width / Math.max(1, wh));
      gl.uniform1f(U.u_time, 2.5 + elapsed);
      gl.uniform1f(U.u_seed, seed);
      gl.uniform1f(U.u_flow, flow);
      gl.uniform1f(U.u_wind, wind);
      gl.uniform1f(U.u_dark, dark ? 1 : 0);
      gl.uniform1f(U.u_snow, mode === 'snow' ? 1 : 0);
      gl.uniform1f(U.u_dusk, mode === 'dusk' ? 1 : 0);
      gl.uniform1f(U.u_night, mode === 'night' ? 1 : 0);
      gl.uniform4fv(U['u_wakes[0]'], wakeData);
      gl.uniform2fv(U['u_wakeDir[0]'], wakeDirData);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(surface, 0, 0, width, wh);
      return;
    }

    // Legacy static wash plate (and non-WebGL fallback).
    ctx.globalAlpha = dark ? .16 : .19;
    ctx.filter = dark ? 'brightness(1.26)' : 'none';
    ctx.drawImage(image, x - w * .09, 0, w * 1.11, depth * 1.05);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
  }

  return {
    paint,
    pointerMove,
    clearWakes,
    get hasWakes() { return wakes.length > 0; },
  };
}

function createCanopyWeather(canvas, sites, legacy = false, onDripEvent = null, cadenceScale = 1) {
  const ctx = canvas.getContext('2d');
  let drawn = false;
  const pots = sites.tips.map((site, i) => {
    const start = (.45 + (i * 1.15) % 3.60) * cadenceScale;
    // More exposed top-ranked tips fill slightly faster; secondary tips join as rain intensifies.
    const capacity = legacy
      ? (3.55 + (i * .59) % 1.65)
      : (2.35 + (i * .47) % 1.25 + i * .16) * cadenceScale;
    const threshold = legacy ? 0 : Math.max(0, (i - 2) * .095);
    const releases = [];
    if (legacy) {
      for (let supply = start + capacity; supply < rainSupply(rainTestDuration) - .06; supply += capacity) {
        releases.push(rainTime(supply));
      }
    }
    return { site, start, capacity, threshold, releases, lastCycle: -1 };
  });

  // Deterministic near-plane rain threads: each drop has a CONSTANT terminal velocity
  // based purely on its size z (so rain NEVER reverses or warps when rainfall changes).
  // Heavier drops (higher z) fade in smoothly as rain intensifies from 微雨 → 大雨.
  const nearThreads = Array.from({ length: 40 }, (_, i) => {
    const z = ((i * .7548776662) % 1);
    const gate = Math.max(0, z * .78 + (i / 40) * .22 - .12);
    return {
      x: ((i * .6180339887 + .13) % 1),
      y: ((i * .3819660113 + .27) % 1),
      z,
      gate,
    };
  });
  const splashes = [];
  if (!legacy) {
    for (let i = 0; i < 56 && splashes.length < 18; i++) {
      const u = .14 + ((i * .6180339887) % 1) * .80;
      const v = .08 + ((i * .3247179572) % 1) * .72;
      if (!sites.hit(u, v)) continue;
      const layer = u < .38 && v < .44 ? 0 : (i % 3 === 0 ? 1 : 2);
      splashes.push({
        site: { px: u * 1618, py: v * 972, layer },
        offset: (splashes.length * .83 + .45) % 3.2,
        period: 2.30 + (splashes.length % 4) * .55,
        gate: .22 + (splashes.length / 18) * .56,
      });
    }
  }

  function paint(scene, { mode, elapsed, density, dark, reduced, position, seed = 0 }) {
    const active = !reduced && density > 0 && (mode === 'rain' || mode === 'rainLegacy');
    if (!active && !drawn) return;
    const { dpr, width, height } = scene;
    const weatherHeight = Math.ceil(height + Math.min(66, innerHeight * .065));
    const w = Math.round(width * dpr);
    const h = Math.round(weatherHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.style.height = weatherHeight + 'px';
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, weatherHeight);
    drawn = active;
    if (!active) return;
    rain(scene, elapsed, density, dark, height, weatherHeight, position, seed);
    ctx.globalAlpha = 1;
  }

  function rain(scene, time, density, dark, height, limit, position, seed) {
    const supply = legacy ? rainSupply(time) : continuousRainSupply(time, seed);
    const fall = legacy ? rainfallAt(time) : continuousRainfallAt(time, seed);
    const strength = legacy
      ? smooth(time / 1.2) * (1 - .6 * smooth((time - 10.4) / 2.6))
      : smooth(time / 1.8);
    ctx.lineCap = 'round';

    if (!legacy) {
      // 1. Near-plane rain threads: constant per-drop terminal fall speed (strictly downward!).
      // Rain intensity smoothly gates larger/denser drops in and out without accelerating existing drops.
      const { airLeft, airRight } = scene;
      const rail = document.querySelector('.rail');
      const railEdge = rail ? rail.getBoundingClientRect().right : 0;
      const left = Math.min(airLeft, railEdge + 36);
      const span = airRight - left;
      const maxThreads = Math.round(nearThreads.length * density);
      if (fall > .01 && maxThreads > 0) {
        const pigment = dark ? '186,208,234' : '66,88,116';
        for (let i = 0; i < maxThreads; i++) {
          const { x: sx, y: sy, z, gate } = nearThreads[i];
          const presence = smooth((fall - gate) / .22);
          if (presence < .01) continue;
          // Fixed terminal velocity per drop size z: smaller drizzle drops drift gentler, larger drops fall brisker.
          const vy = 235 + 205 * z;
          const spanH = height + 36;
          const yy = ((sy + time * vy / spanH) % 1) * spanH - 24;
          const xx = left + span * (((sx - .11 * yy / Math.max(1, span)) % 1 + 1) % 1);
          const fade = smooth((height - yy) / (height * .34)) * smooth((yy + 12) / (height * .14));
          const spread = smooth((xx - left) / Math.min(span * .20, 64)) *
            smooth((airRight - xx) / Math.min(span * .18, 57));
          const baseVis = dark ? (.20 + z * .26) : (.28 + z * .34);
          const alpha = presence * fade * spread * baseVis;
          if (alpha < .01) continue;
          const length = 12 + 24 * z;
          const endX = xx - length * .11;
          const endY = yy + length;
          const stroke = ctx.createLinearGradient(xx, yy, endX, endY);
          stroke.addColorStop(0, `rgba(${pigment},0)`);
          stroke.addColorStop(.44, `rgba(${pigment},${(alpha * .96).toFixed(3)})`);
          stroke.addColorStop(.78, `rgba(${pigment},${(alpha * .54).toFixed(3)})`);
          stroke.addColorStop(1, `rgba(${pigment},0)`);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = .44 + .48 * z;
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      }

      // 2. Subtle raindrop-on-leaf micro-mist ripples gated by rainfall intensity.
      if (fall > .24) {
        const mistRgb = dark ? '194,214,238' : '74,98,128';
        for (let i = 0; i < splashes.length; i++) {
          const item = splashes[i];
          const presence = smooth((fall - item.gate) / .20) * density;
          if (presence < .02 || time < item.offset) continue;
          const age = (time - item.offset) % item.period;
          if (age > .32) continue;
          const k = age / .32;
          const [x, y] = position(item.site, time, true);
          const alpha = presence * Math.sin(k * Math.PI) * (1 - k * .45) * (dark ? .26 : .28);
          const r = 1.2 + k * 4.0;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = `rgb(${mistRgb})`;
          ctx.lineWidth = .68 * (1 - k * .45);
          ctx.beginPath();
          ctx.ellipse(x, y, r, r * .58, -.15, 0, Math.PI * 2);
          ctx.stroke();
          if (k < .45) {
            ctx.globalAlpha = alpha * (1 - k / .45) * 1.1;
            ctx.fillStyle = dark ? '#dce9fa' : '#96b0ce';
            ctx.beginPath();
            ctx.arc(x, y - k * 1.3, .70 + (1 - k) * .42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // 3. Hanging & detaching leaf-tip droplets: active tip count & fullness couple directly to rain volume.
    const count = Math.ceil(pots.length * (.35 + .65 * density));
    const liveLoads = onDripEvent ? [] : null;
    for (let i = 0; i < count; i++) {
      const pot = pots[i];
      const { site, start, capacity, threshold, releases } = pot;
      if (supply <= start) { pot.lastCycle = 0; continue; }
      const tipActive = legacy ? 1 : smooth((fall - threshold) / .22);
      if (tipActive < .02) continue;
      const filled = (supply - start) / capacity;
      const cycle = Math.floor(filled);
      const mass = filled - cycle;
      const dropScale = legacy ? 1 : (.82 + .32 * fall);
      if (onDripEvent) {
        if (pot.lastCycle >= 0 && cycle > pot.lastCycle) {
          onDripEvent({ type: 'release', site, power: dropScale });
        }
        pot.lastCycle = cycle;
        if (mass > .58 && strength > .01) {
          liveLoads.push({ site, load: clamp((mass - .58) / .42, 0, 1) * tipActive });
        }
      }
      let previousRelease = NaN;
      if (legacy) {
        previousRelease = releases.findLast(release => release <= time);
      } else if (cycle >= 1) {
        previousRelease = continuousRainTime(start + cycle * capacity, seed, time);
      }
      if (mass > .44 && strength > .01) {
        const [x, y] = position(site, time, true);
        const radius = Math.cbrt((mass - .44) / .56) * dropScale;
        const stretch = smooth((mass - .65) / .35);
        const rx = (legacy ? .35 : .40) + radius * (legacy ? .59 : .64);
        const ry = (legacy ? .55 : .60) + radius * ((legacy ? 1.05 : 1.10) + stretch * (legacy ? .59 : .64));
        const cy = y + radius * (1.1 + stretch * .5);
        const dropAlpha = smooth((mass - .44) / .35) * ((legacy ? .24 : .32) + mass * (legacy ? .26 : .34)) * strength * tipActive;
        ctx.globalAlpha = dropAlpha;
        ctx.fillStyle = legacy ? (dark ? '#c4cbd7' : '#7489a4') : (dark ? '#b6cae2' : '#4f6b8c');
        ctx.beginPath();
        ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        if (!legacy) {
          ctx.globalAlpha = dropAlpha * (dark ? .76 : .62);
          ctx.fillStyle = dark ? '#ebf3ff' : '#dce8f6';
          ctx.beginPath();
          ctx.arc(x - rx * .24, cy - ry * .18, Math.max(.30, rx * .35), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const age = time - previousRelease;
      if (!Number.isFinite(age) || age < 0 || age > .76) continue;
      const [fromX, fromY] = position(site, previousRelease, false);
      const [beforeX, beforeY] = position(site, previousRelease - .045, false);
      const vx = clamp((fromX - beforeX) / .045, -19, 19);
      const vy = clamp((fromY - beforeY) / .045, -16, 24);
      const y = fromY + 2 + (9 + vy) * age + 182 * age * age;
      const x = fromX + vx * age - (4.7 + i % 4) * age * age;
      ctx.globalAlpha = (1 - smooth((y - height) / (limit - height))) * (1 - smooth((age - .34) / .42)) * strength * tipActive;
      ctx.strokeStyle = legacy ? (dark ? '#c4cbd7' : '#7489a4') : (dark ? '#c8daf0' : '#4e6a8b');
      ctx.lineWidth = legacy ? .85 : (.78 + .26 * fall);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * .031, y - (2.4 + age * 9.5));
      ctx.stroke();
    }
    if (onDripEvent) onDripEvent({ type: 'loads', loads: liveLoads });
  }

  return { paint };
}

function createCanopySnow(canvas, sites) {
  const ctx = canvas.getContext('2d');
  let drawn = false;
  let lastFrameNow = 0;
  let nextGustPuffAt = 8;
  const puffs = [];

  // Pre-render soft watercolor snow-pearl & frost-puff stamps for silky 60fps Canvas2D blitting.
  function makeFlakeStamp(outerRgb, coreRgb) {
    const s = 32;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s * .5, s * .5, s * .04, s * .5, s * .5, s * .48);
    grad.addColorStop(0, `rgba(${coreRgb},1)`);
    grad.addColorStop(.38, `rgba(${coreRgb},.88)`);
    grad.addColorStop(.72, `rgba(${outerRgb},.34)`);
    grad.addColorStop(1, `rgba(${outerRgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return c;
  }
  const stampDark  = makeFlakeStamp('198,216,240', '246,250,255');
  const stampLight = makeFlakeStamp('124,148,178', '255,255,255');

  // Near-plane snowflakes with constant per-flake terminal fall speed (strictly downward!).
  const nearFlakes = Array.from({ length: 44 }, (_, i) => {
    const z = ((i * .7548776662) % 1);
    const gate = Math.max(0, z * .68 + (i / 44) * .26 - .14);
    return {
      x: ((i * .6180339887 + .19) % 1),
      y: ((i * .3819660113 + .41) % 1),
      z,
      gate,
      phase: (i * 2.39996) % (Math.PI * 2),
      sway: .65 + ((i * .47) % .75),
    };
  });

  // Upper-canopy landing sites where individual flakes softly alight and melt into the snow ridge.
  const landings = [];
  for (let i = 0; i < 64 && landings.length < 16; i++) {
    const u = .12 + ((i * .6180339887) % 1) * .82;
    const v = .06 + ((i * .3247179572) % 1) * .58;
    if (!sites.hit(u, v)) continue;
    const layer = u < .38 && v < .44 ? 0 : (i % 3 === 0 ? 1 : 2);
    landings.push({
      site: { px: u * 1618, py: v * 972, layer },
      offset: (landings.length * .91 + .35) % 3.8,
      period: 2.9 + (landings.length % 4) * .65,
      gate: .20 + (landings.length / 16) * .52,
    });
  }

  function spawnBurst(originX, originY, vx, vy, power, cover) {
    const strength = power * (.28 + .72 * cover);
    if (strength < .08) return;
    const count = Math.round(8 + 14 * strength);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (12 + Math.random() * 44) * (.5 + .7 * strength);
      const isMist = i < count * .35;
      puffs.push({
        x: originX + (Math.random() - .5) * 28,
        y: originY + (Math.random() - .5) * 16,
        vx: vx * (.35 + Math.random() * .45) + Math.cos(ang) * spd - 8,
        vy: vy * (.25 + Math.random() * .35) + Math.sin(ang) * spd * .65 + (isMist ? 6 : 18),
        r: isMist ? (6.5 + Math.random() * 9.5) : (1.5 + Math.random() * 2.6),
        isMist,
        age: 0,
        life: isMist ? (1.15 + Math.random() * .75) : (1.85 + Math.random() * 1.25),
        phase: Math.random() * Math.PI * 2,
        alpha: isMist ? (.22 + .18 * strength) : (.58 + .34 * strength),
      });
    }
    if (puffs.length > 160) puffs.splice(0, puffs.length - 160);
  }

  function stepPuffs(dt, wind) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      const drag = p.isMist ? 2.6 : 1.65;
      const targetVx = -14 - wind * 90 + Math.sin(p.age * 3.1 + p.phase) * (p.isMist ? 10 : 18);
      const targetVy = p.isMist ? 16 : (34 + p.r * 7);
      p.vx += (targetVx - p.vx) * Math.min(1, drag * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.isMist) p.r += dt * 5.2;
    }
  }

  function paint(scene, { mode, elapsed, density, dark, reduced, position, seed = 0, cover = .5, wind = 0, bursts = null, playing = false }) {
    const active = !reduced && mode === 'snow' && (density > 0 || puffs.length > 0 || Boolean(bursts));
    if (!active && !drawn) return;
    const { dpr, width, height, x: cx, w: cw, h: ch } = scene;
    const weatherHeight = Math.ceil(height + Math.min(130, innerHeight * .14));
    const pw = Math.round(width * dpr);
    const ph = Math.round(weatherHeight * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.style.height = weatherHeight + 'px';
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, weatherHeight);
    drawn = active;
    if (!active) return;

    const now = performance.now();
    const dt = lastFrameNow ? clamp((now - lastFrameNow) / 1000, 1 / 120, .06) : 1 / 60;
    lastFrameNow = now;

    if (bursts) {
      for (const b of bursts) {
        spawnBurst(cx + b.u * cw, b.v * ch, b.vx, b.vy, b.power, cover);
      }
    }

    const fall = continuousSnowfallAt(elapsed, seed);
    // Occasional gentle wind-blown snow dust shaking off an outer snow-heavy bough.
    if (playing && cover > .58 && fall > .64 && elapsed > nextGustPuffAt) {
      nextGustPuffAt = elapsed + 7.5 + ((elapsed * 3.7) % 6.5);
      if (landings.length) {
        const pick = landings[Math.floor((elapsed * 7.3) % landings.length)];
        const [gx, gy] = position(pick.site, elapsed, true);
        spawnBurst(gx, gy, -24 - wind * 80, 8, .38, cover);
      }
    }
    if (elapsed < 1) nextGustPuffAt = 8;

    stepPuffs(dt, wind);

    const stamp = dark ? stampDark : stampLight;
    const { airLeft, airRight } = scene;
    const rail = document.querySelector('.rail');
    const railEdge = rail ? rail.getBoundingClientRect().right : 0;
    const left = Math.min(airLeft, railEdge + 32);
    const span = airRight - left;

    // 1. Near-plane drifting watercolor snowflakes (constant terminal fall velocity per flake).
    const maxFlakes = Math.round(nearFlakes.length * density);
    if (fall > .01 && maxFlakes > 0) {
      for (let i = 0; i < maxFlakes; i++) {
        const { x: sx, y: sy, z, gate, phase, sway } = nearFlakes[i];
        const presence = smooth((fall - gate) / .24);
        if (presence < .01) continue;
        const vy = 22 + 32 * z;
        const spanH = weatherHeight + 28;
        const yy = ((sy + elapsed * vy / spanH) % 1) * spanH - 16;
        const drift = -.045 * yy / Math.max(1, span) + Math.sin(elapsed * (1.05 + .55 * sway) + phase) * (.013 + z * .022);
        const xx = left + span * (((sx + drift) % 1 + 1) % 1);
        const fade = smooth((weatherHeight - yy) / (weatherHeight * .28)) * smooth((yy + 10) / (height * .14));
        const spread = smooth((xx - left) / Math.min(span * .20, 64)) *
          smooth((airRight - xx) / Math.min(span * .18, 57));
        const alpha = presence * fade * spread * (dark ? (.46 + z * .44) : (.62 + z * .34));
        if (alpha < .015) continue;
        const r = 1.6 + 3.0 * z;
        const tumble = .82 + .18 * Math.cos(elapsed * 2.3 + phase);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(xx, yy);
        ctx.rotate(Math.sin(elapsed * 1.4 + phase) * .35);
        ctx.scale(1, tumble);
        ctx.drawImage(stamp, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }

    // 2. Snowflakes softly alighting and melting into upper canopy ridges.
    if (fall > .18 && density > 0) {
      for (let i = 0; i < landings.length; i++) {
        const item = landings[i];
        const presence = smooth((fall - item.gate) / .22) * density;
        if (presence < .02 || elapsed < item.offset) continue;
        const age = (elapsed - item.offset) % item.period;
        if (age > .55) continue;
        const k = age / .55;
        const [lx, ly] = position(item.site, elapsed, true);
        const alpha = presence * smooth(k / .18) * (1 - smooth((k - .35) / .65)) * (dark ? .65 : .75);
        const r = (2.1 - k * .65);
        ctx.globalAlpha = alpha;
        ctx.drawImage(stamp, lx - r, ly - r - (1 - smooth(k / .25)) * 3.5, r * 2, r * 2);
      }
    }

    // 3. Interactive brushed-off snow powder & tumbling crystal puffs (拂枝落雪).
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const k = p.age / p.life;
      const env = smooth(k / .08) * (1 - smooth((k - .25) / .75));
      const fadeBottom = 1 - smooth((p.y - height * .92) / Math.max(24, weatherHeight - height * .92));
      const alpha = p.alpha * env * fadeBottom;
      if (alpha < .01) continue;
      ctx.globalAlpha = alpha;
      ctx.drawImage(stamp, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    ctx.globalAlpha = 1;
  }

  return {
    paint,
    clear() { puffs.length = 0; lastFrameNow = 0; },
    get hasPuffs() { return puffs.length > 0; },
  };
}

// Coordinates are measured in canopy widths so the lighting follows the artwork
// at every preview scale. Positive x points away from the light source.
const canopyLighting = {
  dusk: {
    origin: [-.22, .06], slope: .16,
    color: [255, 194, 118], farColor: [238, 134, 108],
    surfaceColor: [255, 206, 128],
    air: .36, leaves: .52,
    shafts: [
      [-.04, .054, .68, .02, 1.04],
      [.05, .078, .94, -.04, 1.16],
      [.14, .092, 1.05, .02, 1.24],
      [.24, .068, .78, .08, 1.05],
      [.34, .052, .52, .14, .90],
    ],
  },
  night: {
    origin: [-.16, -.08], slope: .42,
    color: [192, 220, 252], farColor: [122, 156, 218], surfaceColor: [196, 224, 255],
    air: .28, leaves: .44,
    shafts: [
      [-.14, .055, .58, .06, 1.04],
      [-.06, .084, .88, -.03, 1.16],
      [.02, .095, .96, .02, 1.20],
      [.10, .068, .72, .07, .98],
      [.19, .050, .48, .12, .82],
    ],
  },
};

function createCanopyLight(airCanvas, leafCanvas, treeCanvas, foregroundCanvas) {
  const air = airCanvas.getContext('2d');
  const leaves = leafCanvas.getContext('2d');
  const mask = document.createElement('canvas');
  const airMap = document.createElement('canvas');
  const leafMap = document.createElement('canvas');
  const maskContext = mask.getContext('2d', { willReadFrequently: true });
  const airContext = airMap.getContext('2d');
  const leafContext = leafMap.getContext('2d');
  let lastScene, lastMode, lastDark, lastForeground;
  let lastDraw = 0;
  let wasMoving = false;

  function paint(scene, mode, dark, foreground, moving, elapsed = 0) {
    const light = canopyLighting[mode];
    if (!light) {
      if (lastMode) {
        air.clearRect(0, 0, airCanvas.width, airCanvas.height);
        leaves.clearRect(0, 0, leafCanvas.width, leafCanvas.height);
        lastMode = undefined;
      }
      return;
    }

    const now = performance.now();
    const same = scene === lastScene && mode === lastMode && dark === lastDark && foreground === lastForeground;
    if (same && (moving ? now - lastDraw < 33 : !wasMoving)) return;
    lastScene = scene;
    lastMode = mode;
    lastDark = dark;
    lastForeground = foreground;
    lastDraw = now;
    wasMoving = moving;

    const { width, height, w, x, y, dpr } = scene;
    const controls = width > 740 ? 120 : 85;
    const from = Math.max(0, Math.floor(x - w * .37));
    const to = Math.min(width - controls, Math.ceil(x + w * 1.04));
    const span = to - from;
    if (span <= 0 || height <= 0) return;
    const columns = Math.min(350, Math.ceil(span));
    const rows = Math.ceil(columns * height / span);
    const pxW = columns / span;
    const pxH = rows / height;

    for (const canvas of [airCanvas, leafCanvas]) {
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
    }
    for (const bitmap of [mask, airMap, leafMap]) {
      if (bitmap.width !== columns || bitmap.height !== rows) {
        bitmap.width = columns;
        bitmap.height = rows;
      }
    }

    // Measure the composed moving tree, including the independently rigged foreground.
    // Keeping the capture local and low resolution makes the soft shadows cheap to update.
    maskContext.clearRect(0, 0, columns, rows);
    maskContext.drawImage(treeCanvas, from * dpr, 0, span * dpr, height * dpr, 0, 0, columns, rows);
    if (foreground) {
      maskContext.drawImage(foregroundCanvas, from * dpr, 0, span * dpr, height * dpr, 0, 0, columns, rows);
    }
    const coverage = maskContext.getImageData(0, 0, columns, rows).data;
    const airData = airContext.createImageData(columns, rows);
    const leafData = leafContext.createImageData(columns, rows);
    renderCanopyLight(light, dark, coverage, airData, leafData, {
      columns, rows, stepX: 1 / (pxW * w), stepY: 1 / (pxH * w), offsetX: (from - x) / w, offsetY: -y / w,
    }, elapsed);
    airContext.putImageData(airData, 0, 0);
    leafContext.putImageData(leafData, 0, 0);
    for (const [context, bitmap] of [[air, airMap], [leaves, leafMap]]) {
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
      context.drawImage(bitmap, from * dpr, 0, span * dpr, height * dpr);
    }
  }

  return { paint };
}

function renderCanopyLight(light, dark, coverage, air, leaves, area, elapsed = 0) {
  const { columns, rows, stepX, stepY, offsetX, offsetY = 0 } = area;
  const [ox, oy] = light.origin;
  const { slope } = light;
  const color = light.color;
  const farColor = light.farColor || color;
  const leafColor = light.surfaceColor;
  const smoothed = new Float32Array(columns * rows);
  const airStrength = light.air * (dark ? 1 : .46);
  const leafStrength = light.leaves * (dark ? 1 : .77);
  const distances = [.019, .042, .076, .119, .177, .25];
  const offsets = distances.map(distance => [Math.round(distance / stepX), Math.round(distance * slope / stepY)]);
  const airPixels = air.data;
  const leafPixels = leaves.data;

  function alpha(col, row) {
    return col < 0 || col >= columns || row < 0 || row >= rows ? 0 : coverage[(row * columns + col) * 4 + 3] / 255;
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      smoothed[row * columns + col] = (alpha(col, row) * 2 + alpha(col - 1, row) + alpha(col + 1, row) +
        alpha(col, row - 1) + alpha(col, row + 1)) / 6;
    }
  }

  function opacity(col, row) {
    return col < 0 || col >= columns || row < 0 || row >= rows ? 0 : smoothed[row * columns + col];
  }

  for (let row = 0; row < rows; row++) {
    const y = (row + .5) * stepY + offsetY;
    const bottomFade = 1 - smooth((row / rows - .77) / .22);
    for (let col = 0; col < columns; col++) {
      const x = (col + .5) * stepX + offsetX;
      const travel = x - ox;
      const along = smooth((travel + .14) / .32) * (1 - .68 * smooth((travel - .28) / .94));
      const border = smooth((x - offsetX) / .13) * (1 - smooth((col / columns - .94) / .06));
      if (along * border < .003) continue;

      const across = y - oy - travel * slope;
      const spread = .86 + Math.max(0, travel) * .36;
      let ray = 0;
      for (let idx = 0; idx < light.shafts.length; idx++) {
        const [baseCenter, width, baseStrength, start, end] = light.shafts[idx];
        const center = baseCenter + Math.sin(elapsed * .28 + idx * 1.9) * .012;
        const strength = baseStrength * (.82 + .18 * Math.sin(elapsed * .42 + idx * 2.3));
        const distance = (across - center) / (width * spread);
        if (Math.abs(distance) >= 2.7) continue;
        const fade = smooth((travel - start) / .24) * (1 - smooth((travel - end + .22) / .34));
        ray += Math.exp(-distance * distance * 1.15) * strength * fade;
      }
      const haze = .24 * Math.exp(-Math.pow(across / .30, 2));
      const incident = along * border * (haze + ray * .72);
      if (incident < .003) continue;

      let obstruction = 0;
      for (const [dx, dy] of offsets) obstruction += opacity(col - dx, row - dy);
      const transmission = Math.exp(-obstruction * .62);
      const i = (row * columns + col) * 4;
      const paint = coverage[i + 3] / 255;
      const near = opacity(col - offsets[0][0], row - offsets[0][1]);
      const relief = Math.max(0, paint - near);
      const bounce = .18 + .82 * transmission;
      const illumination = incident * bounce * paint * (.36 + relief * .82) * leafStrength;
      const scattering = incident * (.20 + transmission * .80) * bottomFade *
        (.80 + .20 * (1 - paint)) * airStrength;
      const tCol = clamp(travel / 1.05);
      airPixels[i] = Math.round(mix(color[0], farColor[0], tCol));
      airPixels[i + 1] = Math.round(mix(color[1], farColor[1], tCol));
      airPixels[i + 2] = Math.round(mix(color[2], farColor[2], tCol));
      airPixels[i + 3] = Math.round(255 * clamp(scattering, 0, 1));
      leafPixels[i] = leafColor[0]; leafPixels[i + 1] = leafColor[1]; leafPixels[i + 2] = leafColor[2];
      leafPixels[i + 3] = Math.round(255 * clamp(illumination, 0, 1));
    }
  }
}

'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), tree = $('tree'), air = $('air');
// The canopy needs a displacement field, which Canvas2D cannot express (it can only
// stretch whole columns of a bitmap). WebGL is used for the tree; particles stay 2D.
const gl = tree.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:true});
const canopy = gl ? null : tree.getContext('2d'), sky = air.getContext('2d');
const lighting = createCanopyLight($('canopy-light-air'), $('canopy-light-leaves'), tree, $('foreground-layer'));
const rainWash = createRainWash($('rain-wash'));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const modes = {clear: '晴朗', calm: '静止', wind: '阵风', rain: '下雨', rainLegacy: '旧版雨', snow: '下雪', snowLegacy: '旧版雪', dusk: '晚霞', night: '月夜'};
const duration = {clear: 180, wind: 4.5, rain: rainSeekWindow, rainLegacy: rainTestDuration, snow: snowSeekWindow, snowLegacy: snowTestDuration, dusk: 180, night: 180};
const endlessModes = new Set(['clear', 'rain', 'snow', 'dusk', 'night']);
const rows = [
  {name:'back', gain:.49, lag:.20, speed:.88},
  {name:'middle', gain:.74, lag:.12, speed:1.15},
  {name:'front', gain:1, lag:0, speed:1}
];
const trees = {"maple":{"layers":{"back":"back.webp","middle":"middle.webp","front":"front.webp"},"atlas":"atlas.webp","weather":{"rain":{"back":"weather/rain/back.webp","middle":"weather/rain/middle.webp","front":"weather/rain/front.webp","atlas":"weather/rain/atlas.webp","wash":"weather/rain/wash.webp"},"snow":{"back":"weather/snow/back.webp","middle":"weather/snow/middle.webp","front":"weather/snow/front.webp","atlas":"weather/snow/atlas.webp"},"dusk":{"back":"weather/dusk/back.webp","middle":"weather/dusk/middle.webp","front":"weather/dusk/front.webp","atlas":"weather/dusk/atlas.webp"},"night":{"back":"weather/night/back.webp","middle":"weather/night/middle.webp","front":"weather/night/front.webp","atlas":"weather/night/atlas.webp"}}},"bamboo":{"modular":true,"mist":"bamboo/mist.webp","culms":"bamboo/culms.webp","sprigs":"bamboo/sprigs.webp","leaves":"bamboo/leaves.webp","atlas":"bamboo/leaves.webp","weather":{"rain":{"shaderOnly":true},"snow":{"culms":"bamboo/weather/snow/culms.webp","sprigs":"bamboo/weather/snow/sprigs.webp","leaves":"bamboo/weather/snow/leaves.webp"}}}};
const sharedWashSrc = "weather/rain/wash.webp";
const sharedWashImage = new Image();
sharedWashImage.src = __assetBase + sharedWashSrc;
const weatherCache = new Map();
const baseCache = new Map();
let currentTree = trees[__initialTree] ? __initialTree : 'maple';
let weatherArt = trees[currentTree].weather;
let activeArtwork, defaultArtwork;
let selection=0, pendingMode=null, artworkError='';
const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v));
const smooth = v => {const k=clamp(v);return k*k*(3-2*k);};
const random = () => Math.random();
const mix = (a,b,t) => a+(b-a)*t;
const frac = x => x-Math.floor(x);
let scene, loaded=false, dark=true, repeat=$('repeat').checked;
let detail=true;
let intensity=.64, density=.58, leaf=1.4, mode='calm', elapsed=0, playing=false, paused=false;
let sizeScale=2;let lastTime=0, request=0, timer=0, airDrawn=false, particles=[];
let previousBend=[NaN,NaN,NaN];
let previousArtwork, previousBrush=false;
let brushLast=0, brushAccumulator=0;
// User placement, saved by the plugin. nx/ny are normalised so the tree stays inside
// the main conversation column (or the viewport when no host column is known) when
// the window or a sidebar changes size. null means the default canopy spot.
let treeLayoutScale=1, treeLayoutNX=null, treeLayoutNY=null;
// Horizontal bounds of the DSH main conversation column, in viewport pixels.
// null in the standalone preview, where the whole viewport is the stage.
let treeArea=null;
const brush=createCanopyBrush(7);
const bambooRig=gl?createBambooRig(gl):null;
let mapleQuadBuf=null;
const sourceW=1618, sourceH=972, artDepth=836;

function applyTreeArea(next){
  if(next && Number.isFinite(next.left) && Number.isFinite(next.right) && next.right>next.left){
    treeArea={left:next.left,right:next.right};
  }else{
    treeArea=null;
  }
}

function resize(){
  const width=document.documentElement.clientWidth;
  const viewportHeight=innerHeight;
  const reserve=width>740 ? 140 : width>440 ? 92 : 86;
  const areaLeft=treeArea ? clamp(treeArea.left,0,width) : 0;
  const areaRight=treeArea ? clamp(treeArea.right,areaLeft,width) : width;
  const areaWidth=areaRight-areaLeft;
  // Keep clear of the window controls only when the main column reaches the
  // window edge; with a right sidebar open the tree hugs the column instead.
  const rightGap=currentTree==='bamboo'
    ? 0
    : (treeArea ? Math.max(12,reserve-(width-areaRight)) : reserve);
  const treeDepth=currentTree==='bamboo' ? 915 : artDepth;
  const widthBudget=Math.max(80,areaWidth-rightGap-(currentTree==='bamboo'?0:16));
  const baseScale=Math.min(viewportHeight*.2*.755*sizeScale/artDepth,widthBudget/sourceW);
  // Never let an enlarged or moved tree leave the main conversation area.
  const fitScale=Math.max(.04,Math.min(Math.max(80,areaWidth-12)/sourceW,(viewportHeight-12)/sourceH));
  const layoutScale=clamp(treeLayoutScale,.45,Math.max(1,fitScale/Math.max(.0001,baseScale)));
  // The band grows with the artwork instead of clipping it, so the canopy always shows whole.
  const scale=baseScale*layoutScale;
  const w=sourceW*scale, h=sourceH*scale, depth=treeDepth*scale;
  const defaultHeight=Math.round(treeDepth*baseScale*1.07)+6;
  const naturalX=areaRight-rightGap-w;
  const maxX=Math.max(0,areaWidth-w), maxY=Math.max(0,viewportHeight-h);
  const x=treeLayoutNX===null
    ? clamp(naturalX,areaLeft,areaLeft+maxX)
    : clamp(areaLeft+treeLayoutNX*maxX,areaLeft,areaLeft+maxX);
  const y=treeLayoutNY===null ? 0 : clamp(treeLayoutNY*maxY,0,maxY);
  const height=Math.max(defaultHeight,Math.round(y+treeDepth*scale*1.07)+6);
  stage.style.height=height+'px';
  document.documentElement.style.setProperty('--stage-h',height+'px');
  stage.dataset.label='顶部 '+Math.round(100*treeDepth*scale/viewportHeight)+'%';
  const dpr=Math.min(devicePixelRatio||1,2);
  tree.width=Math.round(width*dpr); tree.height=Math.round(height*dpr);
  air.width=Math.round(width*dpr); air.height=Math.round(height*dpr);
  sky.setTransform(dpr,0,0,dpr,0,0);
  if(gl)gl.viewport(0,0,tree.width,tree.height);
  scene={width,height,dpr,w,h,x,y,depth,layoutScale:scale/baseScale,areaLeft,areaWidth,airLeft:Math.max(0,x-w*.24),airRight:Math.min(width-reserve+12,x+w*1.02)};
  previousBend=[NaN,NaN,NaN];
  brush.clear();
  bambooRig?.clear();
  if(loaded) paint();
}

function applyTreeLayout(next){
  if(next && Number.isFinite(next.scale))treeLayoutScale=clamp(next.scale,.45,2.4);
  if(next && Number.isFinite(next.nx) && Number.isFinite(next.ny)){
    treeLayoutNX=clamp(next.nx,0,1);
    treeLayoutNY=clamp(next.ny,0,1);
  }else if(next===null){
    treeLayoutScale=1; treeLayoutNX=null; treeLayoutNY=null;
  }
  resize();
}

function treeFrame(){
  if(!scene)return null;
  return {
    x:scene.x,y:scene.y,width:scene.w,height:scene.h,
    areaLeft:scene.areaLeft,areaWidth:scene.areaWidth,
    viewportWidth:scene.width,viewportHeight:innerHeight,scale:scene.layoutScale,
  };
}

// One shared wind field travels across the canopy. Spring responses are sampled
// ahead of time so playback, pause, and the seek slider all use the same poses.
const windStep = 1/90;
const windChannels = [
  {frequency:3.1,damping:.88,lag:.13},
  {frequency:3.6,damping:.82,lag:.07},
  {frequency:4.1,damping:.77,lag:0},
  {frequency:6.4,damping:.76,lag:0}
];
const flightTime = 5.15, regrowthTime = 1.65;
const leafStep = .08;
// Expected loose leaves per sampled unit of (wind force × leaf exposure).
// The scheduler samples the wind integral, so leaf count follows wind strength linearly.
const windLeafFlux = .055;
const horizontalLeafMotion = .84;

function gustShape(t,front){
  const age=t-front.start;
  return smooth(age/front.rise)*(1-smooth((age-front.rise-front.hold)/front.fall));
}

function localWind(wind,t,x){
  const localTime=t-(1-x)*.40;
  const envelope=smooth(localTime/.94)*(1-smooth((localTime-wind.fadeStart)/1.25));
  const texture=wind.knots;
  const k=clamp(localTime*1.4,0,texture.length-1.001);
  const i=Math.floor(k);
  const softWind=(wind.breeze??.095)+(wind.texture??.10)*mix(texture[i],texture[i+1],smooth(k-i));
  let load=softWind;
  for(const front of wind.fronts)load+=front.amp*gustShape(localTime,front);
  return envelope*clamp(load,0,1.2);
}

function leafFactor(){
  return (treeConfigs[currentTree].looseLeafScale??1)*density/.58*intensity/.64;
}
// Outer, higher sprays face the breeze first; the exposure term only reweights
// where a leaf lets go, it does not change the linear wind → leaf relationship.
function leafExposure(x,y){
  return (.45+.55*clamp(x))*(1-.22*clamp(y));
}

function looseLeafSchedule(wind,windEnd){
  if(reduce.matches)return [];
  const slots=[], sites=foregroundLayer.sites;
  let total=0;
  for(let t=.2;t<windEnd;t+=leafStep){
    for(let site=0;site<sites.length;site++){
      const {x,y}=sites[site];
      const lag=.07+.10*(1-y);
      const force=Math.max(0,localWind(wind,t-lag,x));
      const weight=force*leafExposure(x,y);
      if(weight===0)continue;
      total+=weight;
      slots.push({t,site,weight,total});
    }
  }
  const count=Math.round(windLeafFlux*leafFactor()*total);
  if(!count)return [];
  let slot=0;
  return Array.from({length:count},(_,i)=>{
    const mark=(i+random())/count*total;
    while(slots[slot].total<mark)slot++;
    const s=slots[slot];
    const release=s.t+(1-(s.total-mark)/s.weight)*leafStep;
    return {release,source:s.site,phase:i*2.39+random(),glide:2*random()-1,
      turn:.75+.65*random(),sail:.70+.51*random(),terminal:69+44*random(),depth:.55+.42*random(),size:.78+.56*random(),
      dx:(random()-.5)*18,dy:(random()-.5)*16};
  }).sort((a,b)=>a.release-b.release);
}

// Each cell describes one natural air movement. Calm cells keep a barely-there
// breath, breeze cells carry only a shallow swell, and strong cells are the rare
// gusts whose larger forcing both bends the crown and releases a real leaf-fall.
function makeWind(withLeaves=true,role='gust'){
  let fronts=[], breeze, texture;
  if(role==='calm'){
    breeze=.003+random()*.003;
    texture=0;
  }else if(role==='breeze'){
    breeze=.009+random()*.006;
    texture=.010;
    fronts.push({start:.38+random()*.4,rise:1+random()*.6,hold:.08+random()*.25,fall:1.5+random()*.7,amp:.045+random()*.05});
  }else{
    let peakAmp,followerAmp,thirdAmp=0;
    if(role==='moderate'){
      breeze=.014+random()*.01;
      texture=.025;
      peakAmp=.22+random()*.10;
      followerAmp=.06+random()*.06;
    }else if(role==='strong'){
      breeze=.035+random()*.02;
      texture=.045;
      peakAmp=.92+random()*.10;
      followerAmp=.24+random()*.12;
      if(random()<.7)thirdAmp=.05+random()*.05;
    }else{
      breeze=.085+random()*.04;
      texture=.09;
      peakAmp=.53+random()*.38;
      followerAmp=.18+random()*.32;
      if(random()<.4)thirdAmp=.13+random()*.14;
    }
    const peak={start:.41+random()*.26,rise:1.07+random()*.57,hold:.08+random()*.35,fall:1.57+random()*.67,amp:peakAmp};
    const follower={start:peak.start+peak.rise+.36+random()*.72,rise:.85+random()*.51,hold:.10,fall:1.34+random()*.82,amp:followerAmp};
    fronts.push(peak,follower);
    if(thirdAmp)fronts.push({start:3.55+random()*.95,rise:.72,hold:.07,fall:1.46,amp:thirdAmp});
  }
  const fadeStart=fronts.length?Math.max(...fronts.map(f=>f.start+f.rise+f.hold+f.fall))-.25:1.1+random()*.7;
  const wind={fronts,breeze,texture,fadeStart,knots:Array.from({length:24},random),samples:[],flights:new Map()};
  const windEnd=fadeStart+1.65;
  wind.looseLeaves=withLeaves ? looseLeafSchedule(wind,windEnd) : [];
  const looseEnd=wind.looseLeaves.length ? wind.looseLeaves.at(-1).release+flightTime : 0;
  wind.duration=Math.max(windEnd+2.35,looseEnd);
  const length=Math.ceil(wind.duration/windStep)+2;
  for(const {frequency,damping,lag} of windChannels){
    const track=[];
    for(let x=0;x<=4;x++){
      const data=new Float32Array(length);
      let angle=0, speed=0;
      for(let i=1;i<length;i++){
        const force=localWind(wind,i*windStep-lag,x/4);
        speed+=(frequency*frequency*(force-angle)-2*frequency*damping*speed)*windStep;
        angle+=speed*windStep;
        data[i]=angle;
      }
      track.push(data);
    }
    wind.samples.push(track);
  }
  return {kind:'wind',wind,pulses:[]};
}

// A long ambient loop: mostly calm or light air, a couple of smaller swells, and
// one real gust whose random position keeps the big leaf-fall from feeling timed.
// Every cell runs the same leaf-flux sampler; nothing suppresses leaves per cell.
function makeAmbientWind(withLeaves=true){
  const count=15+Math.floor(random()*4);
  const strongAt=4+Math.floor(random()*Math.max(1,count-8));
  const moderateAt=(strongAt+3+Math.floor(random()*(count-6)))%count;
  const roles=Array.from({length:count},(_,i)=>i===strongAt?'strong':i===moderateAt?'moderate':
    (random()<.36?'breeze':'calm'));
  const parts=roles.map(role=>makeWind(withLeaves,role).wind);
  let seconds=0;
  const offsets=parts.map(part=>{const at=seconds;seconds+=part.duration;return at;});
  const frames=Math.ceil(seconds/windStep)+2;
  const samples=parts[0].samples.map((channel,row)=>channel.map((_,column)=>{
    const data=new Float32Array(frames);
    parts.forEach((part,i)=>{
      const at=Math.round(offsets[i]/windStep);
      const source=part.samples[row][column];
      data.set(source.subarray(0,Math.min(source.length,frames-at)),at);
    });
    return data;
  }));
  const looseLeaves=[];
  parts.forEach((part,i)=>{
    for(const leaf of part.looseLeaves){
      looseLeaves.push({...leaf,release:leaf.release+offsets[i]});
    }
  });
  looseLeaves.sort((a,b)=>a.release-b.release);
  return {...parts[0],samples,looseLeaves,flights:new Map(),loopLength:seconds,duration:seconds,
    strongAt,moderateAt};
}

const pointerWind={fronts:[],leafDebt:0,lastTime:0,lastX:0,lastY:0,lastMoveTime:0,
  strokeDir:0,strokeDistance:0,strokeTime:0,legSpeed:0,reversals:[],lastTrigger:-Infinity};
// Agent activity shares this wind path: a short gust when a run opens, then
// a steady breeze scaled to how much the model is thinking. Wind-driven bend
// and leaf flux already carry through to rain and snow.
const agentWind={target:0,level:0,fronts:[]};

// A very light air current never fully leaves the crown. It sits far below a
// real gust, rises gently after a scene starts, and keeps drifting through the
// leaves after the last strong front is gone, so wind fades into a living breeze
// instead of a freeze. The spatial phase lets the tips breathe a beat behind the
// trunk while the three slow waves keep the result from ticking like a metronome.
function restWindAt(t,x){
  if(t<=0)return 0;
  const local=t-(1-clamp(x))*.32;
  const rise=smooth(local/3.4);
  if(rise<=0)return 0;
  const drift=.026+.011*Math.sin(local*.11+x*1.1+.9);
  const swell=.62*Math.sin(local*.37+x*2.1+.35)
    +.26*Math.sin(local*.61-x*3.0+1.3)
    +.12*Math.sin(local*1.04+x*1.2+.8);
  return rise*drift*(.44+.56*(.5+.5*swell));
}

function liveWindAt(t,x){
  if(t<=0)return 0;
  const localTime=t-(1-clamp(x))*.28;
  let force=restWindAt(t,x);
  for(const front of pointerWind.fronts)force+=front.amp*gustShape(localTime,front);
  for(const front of agentWind.fronts)force+=front.amp*gustShape(localTime,front);
  if(agentWind.level>0){
    const breathe=.86+.09*Math.sin(localTime*1.9+x*1.5)+.05*Math.sin(localTime*3.3-x*2.2);
    force+=agentWind.level*Math.max(0,breathe);
  }
  return clamp(force,0,1.25);
}

function setAgentWind(level){
  const value=Number.isFinite(level)?clamp(level,0,1.25):0;
  if(value===agentWind.target)return;
  agentWind.target=value;
  if(playing)wake();
}

function triggerAgentGust(strength){
  const amp=Number.isFinite(strength)?clamp(strength,0,1.2):0;
  if(amp<=0)return;
  agentWind.fronts.push({start:elapsed+.04,rise:.26,hold:.30,fall:1.85,amp});
  if(agentWind.fronts.length>4)agentWind.fronts.shift();
  if(playing)wake();
}

function resetStroke(state=pointerWind){
  state.strokeDir=0;
  state.strokeDistance=0;
  state.strokeTime=0;
  state.legSpeed=0;
  state.reversals.length=0;
  state.lastMoveTime=0;
}

function pointerWindForget(){
  pointerWind.lastTime=0;
  resetStroke();
}

function clearPointerWindState(){
  pointerWind.fronts.length=0;
  pointerWind.leafDebt=0;
  pointerWind.lastTrigger=-Infinity;
  agentWind.level=0;
  agentWind.fronts.length=0;
  pointerWindForget();
}

function pointerPathHitsCanopy(x0,y0,x1,y1){
  if(!scene||!activeArtwork?.hit)return false;
  const steps=Math.max(1,Math.min(8,Math.ceil(Math.hypot(x1-x0,y1-y0)/24)));
  for(let i=0;i<=steps;i++){
    const u=(mix(x0,x1,i/steps)-scene.x)/scene.w;
    const v=(mix(y0,y1,i/steps)-scene.y)/scene.h;
    if(u>=0&&u<=1&&v>=0&&v<=1&&activeArtwork.hit(u,v))return true;
  }
  return false;
}

function triggerPointerWind(time,pace){
  const start=elapsed+.03;
  pointerWind.fronts.push({start,rise:.22,hold:.42,fall:2.15,amp:.98+.22*pace});
  pointerWind.fronts.push({start:start+.82,rise:.55,hold:.22,fall:2.05,amp:.30+.12*pace});
  pointerWind.lastTrigger=time;
}

// A gust is a hand-driven reversal: quick enough, mostly sideways, touching the
// crown itself, and turning back within the same short pass. A slow drag across
// the leaves still moves them through the brush spring, it just is not a gust.
function pointerWindMove(x,y,time){
  if(!loaded||!playing||paused||reduce.matches||document.hidden||!activeArtwork||!scene)return false;
  const state=pointerWind;
  const dt=time-state.lastTime,prevX=state.lastX,prevY=state.lastY;
  state.lastX=x;
  state.lastY=y;
  state.lastTime=time;
  if(!Number.isFinite(dt)||dt<=0||dt>180){resetStroke(state);return false;}
  const dx=x-prevX,dy=y-prevY,dist=Math.hypot(dx,dy);
  if(dist<2)return false;
  if(time-state.lastMoveTime>220)resetStroke(state);
  state.lastMoveTime=time;
  if(!pointerPathHitsCanopy(prevX,prevY,x,y))return false;
  const speed=dist/dt;
  if(speed<.30||Math.abs(dx)<Math.abs(dy)*1.15)return false;
  const direction=dx>0?1:-1;
  if(direction!==state.strokeDir){
    const reversal=state.strokeDir!==0&&state.strokeDistance>=18&&time-state.strokeTime<200;
    if(reversal)state.reversals.push({time,speed:Math.max(speed,state.legSpeed)});
    state.strokeDir=direction;
    state.strokeDistance=dist;
    state.strokeTime=time;
    state.legSpeed=speed;
    if(time-state.lastTrigger>1150){
      state.reversals=state.reversals.filter(r=>time-r.time<=1050);
      if(state.reversals.length>=2){
        const speeds=state.reversals.map(r=>r.speed);
        const pace=clamp((speeds.reduce((a,b)=>a+b,0)/speeds.length-.30)/.80);
        triggerPointerWind(time,pace);
        state.reversals.length=0;
        state.strokeDir=0;
        state.strokeDistance=0;
        state.legSpeed=0;
        return true;
      }
    }
  }else{
    state.strokeDistance+=dist;
    state.strokeTime=time;
    state.legSpeed=speed;
  }
  return pointerWind.fronts.length>0;
}

function windResponse(t,index,x){
  if(!plan?.wind || t<=0)return 0;
  if(plan.wind.loopLength)t=t%plan.wind.loopLength;
  const track=plan.wind.samples[index];
  const v=clamp(x*4,0,3.999999), column=Math.floor(v);
  const frame=clamp(t/windStep,0,track[0].length-1.000001), row=Math.floor(frame);
  const a=mix(track[column][row],track[column][row+1],frame-row);
  const b=mix(track[column+1][row],track[column+1][row+1],frame-row);
  return mix(a,b,v-column);
}

function leafPressure(t,index){
  const {lag,speed}=rows[index];
  let base=Math.abs(weatherPressure((t-lag*1.5)*speed));
  // In heavier rain, raindrops striking foliage add subtle organic wet leaf-shiver.
  if(plan?.continuousRain){
    const fall=continuousRainfallAt(t,plan.seed);
    const impact=smooth((fall-.28)/.55)*(.022+.032*fall)*(.55+.45*Math.sin(t*3.1+index*2.1));
    base+=impact;
  }
  if(plan?.wind)base+=Math.max(0,windResponse(t-.055,index,.57))*.91;
  base+=Math.max(0,liveWindAt(t,.57))*.91;
  return clamp(base,0,1.3);
}

let plan=null;
function makePlan(kind){
  if(kind==='wind')return makeWind();
  if(kind==='rain'){
    // Rain moves leaves through drops and weight, not through a wind-gust loop.
    return {continuousRain:true,seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='snow'){
    // Snow settles and slowly weighs leaves down; gusts have no place in this loop.
    return {continuousSnow:true,seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='dusk'){
    return {continuousDusk:true,wind:makeAmbientWind(),seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  if(kind==='night'){
    return {continuousNight:true,wind:makeAmbientWind(),seed:random()*24,pulses:[],drift:random()*Math.PI*2};
  }
  const pulses=[];
  if(kind==='rainLegacy'){
    for(let i=0;i<3;i++)pulses.push({t0:i*2.15+random()*1.3,rise:.9+random()*.8,fall:1.05+random()*.9,over:.05+random()*.1,amp:.13+random()*.09});
  }else if(kind==='snowLegacy'){
    pulses.push({t0:.35+random()*.8,rise:1.2+random()*.9,fall:1.3+random()*.9,over:.03+random()*.05,amp:.085+random()*.06});
    if(random()<.4)pulses.push({t0:4.2+random()*2.4,rise:1.1+random()*.8,fall:1.2+random()*.8,over:.02,amp:.06+random()*.05});
  }
  return {pulses,drift:random()*Math.PI*2,...(kind==='clear'?{wind:makeAmbientWind()}:{})};
}
function pulseAt(t,q){
  const d=t-q.t0;
  if(d<=0)return 0;
  const {rise,fall,over}=q;
  if(d<rise)return smooth(d/rise);
  if(d<rise+fall)return mix(1,-over,smooth((d-rise)/fall));
  if(d<rise+fall+.36)return mix(-over,over*.22,smooth((d-rise-fall)/.36));
  if(d<rise+fall+.94)return over*.22*(1-smooth((d-rise-fall-.36)/.58));
  return 0;
}
function weatherPressure(t){
  if(t<=0||!plan)return 0;
  if(plan.kind==='wind')return 0;
  if(plan.continuousRain){
    const fall=continuousRainfallAt(t,plan.seed);
    // Water-weight sag: heavier rain gently weighs down soaked flexible tips.
    const wetSag=(.018+.062*fall)*smooth(t/2.6);
    // Slow, unhurried damp breeze swells coupled to shower intensity.
    const breezeAmp=.022+.090*fall;
    const wave=.58*Math.sin(t*.36+plan.drift)+.27*Math.sin(t*.68+plan.drift*1.7)+.15*Math.sin(t*1.18-plan.drift*.6);
    const gust=smooth(Math.sin(t*.11+plan.drift*.8)*.75+.25);
    const sway=smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.50+.50*wave);
    const tremor=.010*(.3+.7*fall)*Math.sin(t*3.2+plan.drift)*Math.sin(t*1.1+plan.drift*1.3);
    return wetSag+sway+tremor;
  }
  if(plan.continuousSnow){
    const fall=continuousSnowfallAt(t,plan.seed);
    const cover=snowCoverAt(t,plan.seed);
    // Settled snow weight gently lowers flexible boughs as snow accumulates.
    const snowSag=(.012+.054*cover)*smooth(t/2.4);
    const breezeAmp=.016+.056*fall;
    const wave=.60*Math.sin(t*.28+plan.drift)+.26*Math.sin(t*.53+plan.drift*1.6)+.14*Math.sin(t*.94-plan.drift*.5);
    const gust=smooth(Math.sin(t*.09+plan.drift*.7)*.75+.25);
    const sway=smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
    return snowSag+sway;
  }
  if(plan.continuousDusk){
    const breezeAmp=.035+.060*(.5+.5*Math.sin(t*.09+plan.drift));
    const wave=.58*Math.sin(t*.34+plan.drift)+.28*Math.sin(t*.62+plan.drift*1.5)+.14*Math.sin(t*1.08-plan.drift*.7);
    const gust=smooth(Math.sin(t*.12+plan.drift*.8)*.7+.3);
    return smooth(t/2.2)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
  }
  if(plan.continuousNight){
    const breezeAmp=.020+.035*(.5+.5*Math.sin(t*.07+plan.drift));
    const wave=.62*Math.sin(t*.26+plan.drift)+.25*Math.sin(t*.49+plan.drift*1.4)+.13*Math.sin(t*.86-plan.drift*.6);
    const gust=smooth(Math.sin(t*.08+plan.drift*.6)*.7+.3);
    return smooth(t/2.4)*breezeAmp*(.35+.65*gust)*(.48+.52*wave);
  }
  let value=0;
  for(const pulse of plan.pulses)value+=pulse.amp*pulseAt(t,pulse);
  // A small wobble scaled by the current travel keeps two equal gusts from reading identical,
  // while rest stays perfectly still.
  const wobble=.03*Math.sin(t*6.3+plan.drift)*Math.sin(t*2.1+plan.drift*1.7);
  return value+Math.min(1,Math.abs(value)*4)*wobble;
}
function bendAt(t,index){
  const {lag,speed,gain}=rows[index];
  let value=weatherPressure((t-lag)*speed);
  if(plan?.wind)value+=windResponse(t,index,.52);
  value+=liveWindAt(t,.52);
  return value*gain*intensity*(reduce.matches?.29:1)*.17;
}
function stretch(u,bend){return 1+(.50+.72*Math.pow(1-u,1.55))*bend;}

// ---------------------------------------------------------------------------
// Canopy renderer. Canvas2D can only slide and stretch whole vertical columns, so
// any finer motion it adds lands on the column grid and reads as jelly. WebGL
// samples the same three bitmaps through a smooth 2D displacement field instead:
// the sag and the swing keep their silhouette, and a second, smaller field travels
// through the leaf clusters, so the mass moves like foliage rather than a sheet.
// ---------------------------------------------------------------------------
const VS=`
attribute vec2 a_pos;
uniform vec4 u_rect;      // x,y,w,h of the layer in device pixels, top-left origin
uniform vec2 u_size;      // canvas size in device pixels
varying vec2 v_uv;
void main(){
  v_uv=a_pos;
  vec2 p=u_rect.xy+a_pos*u_rect.zw;
  gl_Position=vec4(p.x/u_size.x*2.0-1.0,1.0-p.y/u_size.y*2.0,0.0,1.0);
}`;
// Per-tree geometry, wood protection paths, brush ellipses, and foreground rigging.
const treeConfigs = {
  maple: {
    label: '秋枫',
    looseLeafScale: 1,
    freqScale: 1,
    woodPaths: [
      [
        [[1618,0,25],[1530,34,20],[1440,58,15],[1355,87,12],[1250,118,10],[1160,151,7]],
        [[1467,53,14],[1385,28,11],[1314,65,9],[1230,89,6]]
      ],
      [
        [[1602,-18,30],[1537,33,27],[1470,87,22],[1410,109,17],[1344,132,15],[1230,145,12],[1159,172,9]],
        [[1525,50,21],[1460,113,18],[1410,177,13],[1365,218,12],[1320,270,10],[1280,315,8]],
        [[1230,145,12],[1175,181,10],[1125,239,8],[1060,308,7]]
      ],
      [
        [[1632,-10,32],[1564,42,31],[1502,73,29],[1446,105,27],[1405,132,24],
          [1361,170,23],[1324,222,23],[1281,275,20],[1244,322,17],[1195,367,14]],
        [[1347,192,19],[1303,225,15],[1250,256,11],[1213,291,10],[1167,330,8],[1115,373,7]],
        [[1448,108,20],[1426,154,11],[1400,191,9],[1368,216,8],[1353,267,7],[1325,312,6]]
      ]
    ],
    brushBranches: mapleBrushBranches,
    sprites: {
      fork:  [420,0,421,429,793,83],
      twig:  [841,0,420,429,1221,80],
      gold:  [0,429,420,387,393,491],
      amber: [420,429,421,387,799,497],
      red:   [841,429,420,387,1234,490],
      leafRed:   [0,816,420,431,336,892],
      leafGold:  [420,816,421,431,754,892],
      leafAmber: [841,816,420,431,1187,888]
    },
    twigRows: [
      ['fork',[620,611],.52,.23,.16,1.1,[
        ['amber',741,136,-.04],['red',664,208,.04],
        ['red',574,280,.23],['red',501,309,.26]]],
      ['twig',[803,706],.45,.24,.07,1.02,[
        ['amber',1162,123,.08],['red',1091,167,.12],
        ['red',1017,217,.18],['red',950,262,.11]]],
      ['fork',[1083,514],.48,.25,.10,.95,[
        ['red',745,127,.07],['amber',673,197,.08],
        ['red',604,249,.15],['red',539,298,.21]]],
      ['twig',[1301,306],.38,.26,-.20,.94,[
        ['amber',1168,114,-.12],['red',1099,155,.02],
        ['red',1042,191,.12],['red',972,248,.05]]],
      ['twig',[963,391],.41,.19,.09,.84,[
        ['amber',1163,122,.1],['amber',1090,164,.06],
        ['gold',1020,213,.15],['amber',957,258,.17]]]
    ],
    leafSockets: {gold:[[79,660],[158,699]],amber:[[498,651],[561,703]],red:[[928,664],[1015,714]]},
    clusterScale: {gold:.185, amber:.176, red:.169},
    leafScale: {gold:.061, amber:.060, red:.063},
    neighborhoodScale: [1.07, 1.04, 1, .94, .96],
    canopySites: [
      [[160,445,'gold'],[406,378,'gold'],[625,280,'gold'],[770,223,'gold'],
        [953,177,'amber'],[1108,119,'amber'],[1285,88,'amber'],[1448,52,'red']],
      [[196,617,'red'],[330,502,'amber'],[445,460,'amber'],[720,444,'amber'],
        [1155,343,'amber'],[1280,315,'red'],[1427,274,'red']],
      [[170,620,'red'],[295,602,'amber'],[389,748,'red'],[521,768,'red'],
        [688,797,'red'],[900,725,'red'],[1015,650,'amber'],[1160,549,'red'],
        [1396,332,'red'],[1480,312,'red']]
    ],
  },
  bamboo: {
    label: '青竹',
    looseLeafScale: .42,
    freqScale: 1.18,
    woodPaths: [[[[1580,0,20],[1400,200,15]]],[[[1580,0,20],[1400,200,15]]],[[[1580,0,20],[1400,200,15]]]],
    brushBranches: normalizeBrushBranches([[[580,250],[310,395],[220,78]]]),
    sprites: {
      fork:      [0,0,298,308,273,24],
      twig:      [298,0,298,308,551,30],
      gold:      [0,0,298,308,273,24],
      amber:     [298,0,298,308,551,30],
      red:       [596,0,298,308,869,27],
      leafGold:  [0,308,298,308,249,340],
      leafSage:  [298,308,298,308,550,343],
      leafAmber: [596,308,298,308,850,340],
      leafRed:   [894,308,298,308,1143,337]
    },
    twigRows: [],
    leafSockets: {gold:[[100,100]],amber:[[100,100]],red:[[100,100]]},
    clusterScale: {gold:.22, amber:.22, red:.22},
    leafScale: {gold:.22, amber:.22, red:.22},
    neighborhoodScale: [1],
    canopySites: [
      [[300,380,'gold'],[480,310,'gold'],[730,240,'amber'],[1010,220,'red'],[1070,540,'amber']]
    ],
  }
};
for (const cfg of Object.values(treeConfigs)) {
  cfg.woodSegments = cfg.woodPaths.map(paths => paths.flatMap(path => path.slice(1).map((p, i) => [path[i], p])));
}
// Legacy photographed rain plate has its own painted forks.
const legacyRainWoodPaths = [
  [[1615,0,25],[1571,35,24],[1496,88,22],[1441,124,20],[1388,160,18],
    [1321,228,17],[1266,289,15],[1211,338,13],[1146,385,10],[1082,431,7]],
  [[1504,83,12],[1406,116,10],[1332,138,9],[1241,145,8],[1179,173,7],[1048,236,6]],
  [[1178,167,8],[1115,228,7],[1073,279,6],[1022,323,5],[981,341,5],[903,331,4]]
];
const legacyRainWood = legacyRainWoodPaths.flatMap(path=>path.slice(1).map((p,i)=>[path[i],p]));

function foliageFlex(u,v,index,legacyRain=false,treeId=currentTree){
  if(u<(legacyRain?.52:.63) || v>.46)return 1;
  const x=u*sourceW, y=v*sourceH;
  let flexibility=1;
  const segs = legacyRain ? legacyRainWood : treeConfigs[treeId].woodSegments[index];
  for (const [[ax,ay,ar],[bx,by,br]] of segs){
    const dx=bx-ax, dy=by-ay;
    const t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));
    const distance=Math.hypot(x-ax-t*dx,y-ay-t*dy);
    flexibility=Math.min(flexibility,smooth((distance-mix(ar,br,t))/32));
  }
  return flexibility;
}

function woodMaskGLSL(woodSegs){
  // Work in units of the source height to stay within fragment float precision.
  const vec=point=>'vec3('+point.map(n=>(n/sourceH).toFixed(7)).join(',')+')';
  const body=segments=>segments.map(([a,b])=>`    flex=min(flex,woodFalloff(p,${vec(a)},${vec(b)}));`).join('\n');
  return `
float woodFalloff(vec2 p,vec3 a,vec3 b){
  vec2 v=b.xy-a.xy;
  float t=clamp(dot(p-a.xy,v)/dot(v,v),0.0,1.0);
  float r=mix(a.z,b.z,t);
  return smoothstep(r,r+${(32/sourceH).toFixed(7)},length(p-a.xy-v*t));
}
float foliageFlex(vec2 uv,float layer){
  if(uv.x<(u_legacy>0.5?0.52:0.63) || uv.y>0.46)return 1.0;
  vec2 p=vec2(uv.x*${(sourceW/sourceH).toFixed(7)},uv.y);
  float flex=1.0;
  if(u_legacy>0.5){
${body(legacyRainWood)}
  }else if(layer<1.0){
${body(woodSegs[0])}
  }else if(layer<4.0){
${body(woodSegs[1])}
  }else{
${body(woodSegs[2])}
  }
  return flex;
}`;
}


function buildCanopyFS(treeId) {
  const cfg = treeConfigs[treeId];
  return `
precision mediump float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform sampler2D u_dryTex;
uniform float u_bend;    // the same bend value the column renderer used
uniform float u_amp;     // leaf-cluster wobble, in layer-relative units
uniform float u_time;
uniform float u_seed;
uniform float u_detail;
uniform float u_rain;
uniform float u_legacy;
uniform float u_snowMode;
uniform float u_snowCover;
uniform float u_dusk;
uniform float u_night;
uniform float u_lightOn;
${branchBrushGLSL(cfg.brushBranches)}
${woodMaskGLSL(cfg.woodSegments)}
// Feathered local patches keep each selected cluster moving around its own
// attachment point while blending it back into the original painted layer.
vec2 patchTurn(vec2 uv, vec2 center, vec2 radius, vec2 pivot, float angle){
  vec2 q=(uv-center)/radius;
  float mask=1.0-smoothstep(.55,1.0,length(q));
  vec2 d=uv-pivot;
  d.x*=1.6646;
  float c=cos(angle), sn=sin(angle);
  vec2 r=vec2(c*d.x-sn*d.y,sn*d.x+c*d.y);
  r.x/=1.6646;
  return (r-(uv-pivot))*mask;
}
void main(){
  vec2 uv=v_uv;
  // Move the weather-deformed crown with one shared branch displacement.
  // Applying it before the texture lookup keeps overlapping plates together.
  if (u_brushing > .5) uv-=branchPush(uv);
  // Bend around the rooted upper-right end. Moving the image vertically,
  // instead of stretching each column, keeps the painted leaves in shape.
  float free=clamp(1.0-uv.x,0.0,1.0);
  vec2 src=uv;
  src.y-=u_bend*0.55*pow(free,1.4);
  // Very small, varied secondary motion keeps foliage from moving in lockstep.
  // This is deliberately subtle because branches and leaves share the bitmap.
  float flex=foliageFlex(src,u_seed);
  float amp=u_amp*pow(free,1.2)*flex;
  float w1=sin(uv.y*11.0+u_time*2.2+uv.x*6.0+u_seed);
  float w2=sin(uv.y*19.0-u_time*2.9+uv.x*10.0+u_seed*1.7);
  float w3=cos(uv.y*12.0+u_time*1.7-uv.x*9.0+u_seed*0.6);
  src.x+=(w1*0.65+w2*0.35)*amp*${horizontalLeafMotion};
  src.y+=w3*0.3*amp;
  // Small leaf-cluster regions distributed across all three existing layers.
  // Each region has its own phase and pivots; the branch root remains restrained.
  vec2 cellSize=vec2(.095,.125);
  vec2 cell=floor(src/cellSize);
  vec2 center=(cell+0.5)*cellSize;
  float seed=fract(sin(dot(cell+u_seed*7.0,vec2(127.1,311.7)))*43758.5453);
  float phase=seed*6.28318+u_seed;
  float gust=u_detail*clamp(u_amp/0.0032,0.0,1.6)*pow(free,.65)*flex;
  float pulse=sin(u_time*(3.8+seed*1.3)+phase);
  float flutter=sin(u_time*(7.0+seed*2.0)+phase*1.7);
  float angle=gust*(.12*pulse+.025*flutter);
  vec2 pivot=center+vec2(.025,-.018);
  src+=patchTurn(src,center,cellSize*.72,pivot,angle)*vec2(${horizontalLeafMotion},1.0);
  // A slight local shift adds a second, softer movement to the leaf clusters.
  vec2 q=(src-center)/(cellSize*.72);
  float mask=1.0-smoothstep(.45,1.0,length(q));
  src+=mask*gust*vec2(.0025*flutter*${horizontalLeafMotion},.0015*pulse);
  src=clamp(src,0.0,1.0);
  vec4 col=texture2D(u_tex,src);
  if (u_snowMode > 0.5) {
    // Gradual physical snow accumulation + per-branch interactive snow shedding (拂枝抖雪).
    // Thick snow ridges settle slightly earlier; brushing sheds snow cleanly down to cool winter leaves.
    vec4 dryCol=texture2D(u_dryTex,src);
    vec3 coolDry=vec3(dryCol.r*0.94,dryCol.g*0.91,min(dryCol.a,dryCol.b*1.09+0.025*dryCol.a));
    float whiteness=clamp((min(col.r,min(col.g,col.b))-coolDry.b)*1.65+clamp(col.a-dryCol.a,0.0,1.0)*0.75,0.0,1.0);
    float shed=branchSnowShed(src);
    float effCover=clamp(u_snowCover*(1.0-shed*0.90),0.0,1.0);
    float ridge=smoothstep(0.15,0.95,whiteness);
    float isSnow=smoothstep(0.08,0.30,whiteness);
    float snowAmt=smoothstep(0.0,0.96,effCover*(0.72+0.42*ridge))*smoothstep(0.0,0.14,effCover);
    float settle=mix(0.35+0.65*effCover,snowAmt,isSnow);
    col=mix(vec4(coolDry,dryCol.a),col,settle);
  } else if (u_rain > 0.01 && col.a > 0.02) {
    // Restrained dynamic overcast sky-sheen on rain-facing upper rims and moving leaf planes.
    // Paper-grained and motion-coupled so dampness breathes without harsh static gloss.
    float aboveA=texture2D(u_tex,clamp(src-vec2(0.0,0.0042),0.0,1.0)).a;
    float topRim=clamp(col.a-aboveA,0.0,1.0);
    float breezeWave=sin(src.x*15.0-u_time*1.35+src.y*8.5+u_seed);
    float tiltCatch=smoothstep(-0.35,0.85,breezeWave*0.55+pulse*0.45*clamp(gust*2.2,0.2,1.0));
    float grain=0.65+0.35*fract(sin(dot(floor(src*vec2(260.0,156.0)),vec2(12.9898,78.233)))*43758.5453);
    float depthScale=u_seed<1.0?0.42:(u_seed<4.0?0.78:1.0);
    float sheen=u_rain*depthScale*grain*(topRim*(0.11+0.13*tiltCatch)+0.028*tiltCatch*flex);
    vec3 skyTint=vec3(0.74,0.83,0.95);
    col.rgb=min(vec3(col.a),col.rgb+skyTint*sheen*col.a);
  } else if (u_dusk > 0.5 && col.a > 0.01) {
    // Low-angle sunset lighting from upper-left: warm translucent amber/coral rim light
    // and plum-sepia shadows matching the dusk concept painting.
    vec3 rgb=col.rgb/col.a;
    float sunAboveA=texture2D(u_tex,clamp(src+vec2(-0.0048,-0.0024),0.0,1.0)).a;
    float sunEdge=clamp(col.a-sunAboveA,0.0,1.0);
    float sunExposure=smoothstep(0.95,0.10,src.x*0.78+src.y*0.26);
    float breezeWave=sin(src.x*13.0-u_time*1.2+src.y*7.0+u_seed);
    float shimmer=smoothstep(-0.35,0.90,breezeWave*0.55+pulse*0.45*clamp(gust*2.0,0.2,1.0));
    float depthScale=u_seed<1.0?0.55:(u_seed<4.0?0.82:1.0);
    vec3 shadowTone=vec3(rgb.r*0.84+0.04,rgb.g*0.64+0.01,rgb.b*0.74+0.05);
    vec3 litTone=mix(shadowTone,vec3(min(1.0,rgb.r*1.12+0.06),min(1.0,rgb.g*0.95+0.03),rgb.b*0.74),sunExposure);
    vec3 rimGlow=vec3(1.0,0.72,0.40)*(sunEdge*(0.24+0.18*shimmer)+0.065*shimmer*flex)*sunExposure*depthScale;
    vec3 subsurface=vec3(0.96,0.48,0.24)*(0.12*flex*sunExposure*(0.65+0.35*shimmer));
    vec3 outRgb=mix(shadowTone,litTone+rimGlow+subsurface,u_lightOn);
    col.rgb=clamp(outRgb,0.0,1.0)*col.a;
  } else if (u_night > 0.5 && col.a > 0.01) {
    // Moonlit autumn night from upper-left: hushed wine-crimson & bronze foliage
    // with cool pale silver-celadon rim highlights on upper-left edges and bark ridges.
    vec3 rgb=col.rgb/col.a;
    float moonAboveA=texture2D(u_tex,clamp(src+vec2(-0.0048,-0.0030),0.0,1.0)).a;
    float moonEdge=clamp(col.a-moonAboveA,0.0,1.0);
    float moonExposure=smoothstep(0.96,0.08,src.x*0.72+src.y*0.42);
    float breezeWave=sin(src.x*14.0-u_time*1.05+src.y*8.0+u_seed);
    float glint=smoothstep(-0.30,0.88,breezeWave*0.50+pulse*0.50*clamp(gust*2.0,0.2,1.0));
    float depthScale=u_seed<1.0?0.48:(u_seed<4.0?0.78:1.0);
    vec3 nightBase=vec3(rgb.r*0.54+0.02,rgb.g*0.48+0.03,rgb.b*0.64+0.08);
    vec3 nightShadow=mix(nightBase,vec3(0.08,0.12,0.22),0.36*(1.0-moonExposure));
    vec3 silverRim=vec3(0.74,0.86,0.98)*(moonEdge*(0.28+0.20*glint)+0.055*glint*flex)*moonExposure*depthScale;
    vec3 coolSheen=vec3(0.46,0.62,0.84)*(0.06*flex*moonExposure);
    vec3 outRgb=mix(nightShadow,nightShadow+silverRim+coolSheen,u_lightOn);
    col.rgb=clamp(outRgb,0.0,1.0)*col.a;
  }
  gl_FragColor=col;
}`;
}
const gpuPrograms={};
let gpu=null;
function compileCanopyProgram(treeId){
  if(gpuPrograms[treeId])return gpuPrograms[treeId];
  const compile=(type,source)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,VS));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,buildCanopyFS(treeId)));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const corner=gl.getAttribLocation(program,'a_pos');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  const U={};
  for(const name of ['u_rect','u_size','u_tex','u_dryTex','u_bend','u_amp','u_time','u_seed','u_detail',
    'u_branches[0]','u_snowShed[0]','u_brushing','u_rain','u_legacy','u_snowMode','u_snowCover','u_dusk','u_night','u_lightOn'])U[name]=gl.getUniformLocation(program,name);
  gpuPrograms[treeId]={program,U};
  return gpuPrograms[treeId];
}
function useCanopyProgram(treeId){
  if(!gl)return;
  gpu=compileCanopyProgram(treeId);
  gl.useProgram(gpu.program);
  if(mapleQuadBuf){
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    const corner=gl.getAttribLocation(gpu.program,'a_pos');
    if(corner>=0){gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);}
  }
}
if(gl){
  try{
    mapleQuadBuf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);   // matches premultiplied output
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    useCanopyProgram(currentTree);
  }catch(error){console.warn('WebGL canopy unavailable',error);gpu=null;}
}
stage.dataset.renderer=gpu?'webgl':'canvas2d';

function uploadCanopyTextures(images){
  if(!gpu)return [];
  return images.map(img=>{
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return texture;
  });
}

function uploadNearestTexture(img){
  if(!gl)return null;
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  return texture;
}

function loadImageAsset(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('素材图层读取失败'));
    image.src=__assetBase + src;
  });
}

function loadBaseArtwork(treeId){
  if(baseCache.has(treeId))return baseCache.get(treeId);
  const cfg=trees[treeId];
  if(cfg.modular){
    const promise=Promise.all([
      loadImageAsset(cfg.mist),
      loadImageAsset(cfg.culms),
      loadImageAsset(cfg.sprigs),
      loadImageAsset(cfg.leaves),
    ]).then(([mistImg,culmsImg,sprigsImg,leavesImg])=>{
      if(culmsImg.naturalWidth!==sourceW||culmsImg.naturalHeight!==sourceH)throw new Error('竹竿底图尺寸不一致');
      const [mistTex,culmsTex,sprigsTex,leavesTex]=uploadCanopyTextures([mistImg,culmsImg,sprigsImg,leavesImg]);
      const sites=bambooRig?bambooRig.getDripSites():scanCanopyWeather([culmsImg],sourceW,sourceH,915,()=>1,false,10);
      return {
        modular:true,
        images:[culmsImg],
        textures:[culmsTex],
        mistTex,culmsTex,sprigsTex,leavesTex,
        hit:sites.hit,snowSites:sites,
      };
    });
    baseCache.set(treeId,promise);
    promise.catch(()=>baseCache.delete(treeId));
    return promise;
  }
  if(cfg.canopy){
    const promise=Promise.all([
      loadImageAsset(cfg.canopy),
      cfg.twigMasks?loadImageAsset(cfg.twigMasks):Promise.resolve(null),
    ]).then(([img,maskImg])=>{
      if(img.naturalWidth!==sourceW||img.naturalHeight!==sourceH)throw new Error('树冠底图尺寸不一致');
      const sites=scanCanopyWeather([img],sourceW,sourceH,915,()=>1,false,10);
      const [canopyTex]=uploadCanopyTextures([img]);
      return {
        images:[img],textures:[canopyTex],canopyTex,
        twigMaskTex:maskImg?uploadNearestTexture(maskImg):null,
        hit:sites.hit,snowSites:sites,
      };
    });
    baseCache.set(treeId,promise);
    promise.catch(()=>baseCache.delete(treeId));
    return promise;
  }
  const paths=cfg.layers;
  const promise=Promise.all(rows.map(row=>loadImageAsset(paths[row.name]))).then(images=>{
    if(images.some(image=>image.naturalWidth!==sourceW||image.naturalHeight!==sourceH)){
      throw new Error('树冠底图尺寸不一致');
    }
    const sites=scanCanopyWeather(images,sourceW,sourceH,artDepth,(u,v,layer)=>foliageFlex(u,v,layer,false,treeId));
    return {
      images,
      textures:uploadCanopyTextures(images),
      hit:sites.hit,
      snowSites:sites,
    };
  });
  baseCache.set(treeId,promise);
  promise.catch(()=>baseCache.delete(treeId));
  return promise;
}

function loadWeatherArtwork(treeId,kind){
  const cacheKey=`${treeId}:${kind}`;
  if(weatherCache.has(cacheKey))return weatherCache.get(cacheKey);
  const paths=trees[treeId].weather[kind];
  const rain=kind==='rain'||kind==='rainLegacy';
  const snow=kind==='snow';
  const legacy=kind==='rainLegacy';
  if(paths.shaderOnly){
    const promise=loadBaseArtwork(treeId).then(base=>{
      const sites=bambooRig?bambooRig.getDripSites():base.snowSites;
      const dripCb=bambooRig?(ev)=>{
        if(ev.type==='release')bambooRig.onRainDropRelease(ev.site,ev.power);
        else if(ev.type==='loads')bambooRig.setRainTipLoads(ev.loads);
      }:null;
      return {
        ...base,
        atlas:null,
        wash:rain?sharedWashImage:null,
        snowTex:false,
        rain:rain?createCanopyWeather($('weather-layer'),sites,false,dripCb,2.8):null,
        snow:null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  if(paths.culms&&paths.sprigs&&paths.leaves){
    const promise=Promise.all([
      loadImageAsset(paths.culms),
      loadImageAsset(paths.sprigs),
      loadImageAsset(paths.leaves),
    ]).then(([culmsImg,sprigsImg,leavesImg])=>{
      const [culmsTex,sprigsTex,leavesTex]=uploadCanopyTextures([culmsImg,sprigsImg,leavesImg]);
      const sites=bambooRig?bambooRig.getDripSites():scanCanopyWeather([culmsImg],sourceW,sourceH,915,()=>1,false,10);
      return {
        modular:true,
        images:[culmsImg],
        atlas:null,
        wash:sharedWashImage,
        textures:[culmsTex],
        culmsTex,sprigsTex,leavesTex,
        snowTex:snow,
        hit:sites.hit,
        rain:null,
        snow:snow?createCanopySnow($('weather-layer'),sites):null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  if(paths.canopy){
    const promise=Promise.all([
      loadImageAsset(paths.canopy),
      loadImageAsset(paths.atlas),
    ]).then(([img,atlas])=>{
      if(img.naturalWidth!==sourceW||img.naturalHeight!==sourceH||
        atlas.naturalWidth!==1261||atlas.naturalHeight!==1247){
        throw new Error('天气图层尺寸与原画坐标不一致');
      }
      const sites=scanCanopyWeather([img],sourceW,sourceH,915,()=>1,rain,10);
      const [canopyTex]=uploadCanopyTextures([img]);
      return {
        images:[img],atlas,wash:rain?sharedWashImage:null,textures:[canopyTex],canopyTex,snowTex:snow,hit:sites.hit,
        rain:rain?createCanopyWeather($('weather-layer'),sites,legacy):null,
        snow:snow?createCanopySnow($('weather-layer'),sites):null,
      };
    });
    weatherCache.set(cacheKey,promise);
    promise.catch(()=>weatherCache.delete(cacheKey));
    return promise;
  }
  const promise=Promise.all([
    Promise.all(rows.map(row=>loadImageAsset(paths[row.name]))),
    loadImageAsset(paths.atlas),
  ]).then(([pieces,atlas])=>{
    if(pieces.some(image=>image.naturalWidth!==sourceW||image.naturalHeight!==sourceH)||
      atlas.naturalWidth!==1261||atlas.naturalHeight!==1247){
      throw new Error('天气图层尺寸与原画坐标不一致');
    }
    const sites=scanCanopyWeather(pieces,sourceW,sourceH,artDepth,(u,v,layer)=>foliageFlex(u,v,layer,legacy,treeId),rain,legacy?5:10);
    return {
      images:pieces,atlas,wash:rain?sharedWashImage:null,textures:uploadCanopyTextures(pieces),snowTex:snow,hit:sites.hit,
      rain:rain?createCanopyWeather($('weather-layer'),sites,legacy):null,
      snow:snow?createCanopySnow($('weather-layer'),sites):null,
    };
  });
  weatherCache.set(cacheKey,promise);
  promise.catch(()=>weatherCache.delete(cacheKey));
  return promise;
}

function drawCanopyGL(bends,press){
  if(currentTree==='bamboo'&&bambooRig&&defaultArtwork?.modular){
    const rainFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):0;
    const rainWet=mode==='rain'?((playing||paused)?(.28+.72*rainFlow):.30):0;
    const snowCover=mode==='snow'?snowCoverAt(elapsed,plan?.seed||0):0;
    bambooRig.renderGL(scene,activeArtwork,defaultArtwork,{
      bends,press,elapsed,mode,snowCover,rainWet,
      lightOn:$('light').checked,dark,
      windFn:plan?.wind?windResponse:null,
      weatherFn:plan?weatherPressure:null,
      pointerWindFn:liveWindAt,
      intensity,leafAmt:leaf,reduceMotion:reduce.matches,
    });
    return;
  }
  const {x,y,w,h,dpr}=scene, U=gpu.U;
  gl.useProgram(gpu.program);
  if(mapleQuadBuf){
    gl.bindBuffer(gl.ARRAY_BUFFER,mapleQuadBuf);
    const corner=gl.getAttribLocation(gpu.program,'a_pos');
    if(corner>=0){gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);}
  }
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.u_size,tree.width,tree.height);
  gl.uniform1i(U.u_tex,0);
  gl.uniform1i(U.u_dryTex,1);
  const legacyRain=mode==='rainLegacy';
  const rainFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):0;
  const rainWet=mode==='rain'?((playing||paused)?(.26+.74*rainFlow):.28):0;
  const isNewSnow=mode==='snow';
  const snowCover=isNewSnow?snowCoverAt(elapsed,plan?.seed||0):0;
  gl.uniform1f(U.u_rain,rainWet);
  gl.uniform1f(U.u_legacy,Number(legacyRain));
  gl.uniform1f(U.u_snowMode,Number(isNewSnow));
  gl.uniform1f(U.u_snowCover,snowCover);
  gl.uniform1f(U.u_dusk,Number(mode==='dusk'));
  gl.uniform1f(U.u_night,Number(mode==='night'));
  gl.uniform1f(U.u_lightOn,Number($('light').checked));
  gl.uniform1f(U.u_brushing,Number(brush.painted));
  gl.uniform3fv(U['u_branches[0]'],brush.paintedAngles);
  gl.uniform3fv(U['u_snowShed[0]'],brush.snowShed);
  activeArtwork.textures.forEach((texture,index)=>{
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,defaultArtwork.textures[index]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform4f(U.u_rect,x*dpr,y*dpr,w*dpr,h*dpr);
    gl.uniform1f(U.u_bend,bends[index]);
    gl.uniform1f(U.u_amp,0.0032*press[index]*leaf);
    gl.uniform1f(U.u_time,elapsed);
    gl.uniform1f(U.u_seed,legacyRain?5.4:index*2.7);
    gl.uniform1f(U.u_detail,detail?1:0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  });
}

function drawCanopy(bends,press){
  const isBamboo=currentTree==='bamboo'&&bambooRig&&defaultArtwork?.modular;
  const brushActive=isBamboo?bambooRig.active:brush.painted;
  const snowShed=isBamboo?bambooRig.hasSnowShed:brush.hasSnowShed;
  const still=bends.every((value,i)=>Math.abs(value-previousBend[i])<.00018);
  const sameArtwork=activeArtwork===previousArtwork;
  const weatherLive=(mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')&&(playing||paused||snowShed);
  if(still&&sameArtwork&&!weatherLive&&!brushActive&&!previousBrush&&(!gpu||press.every(value=>value<.005)))return;
  previousBend=bends;
  previousArtwork=activeArtwork;
  previousBrush=brushActive;
  if(gpu){drawCanopyGL(bends,press);return;}
  if(!canopy)return;   // WebGL context exists but its program failed: nothing to fall back to
  const {x,y,w,h,width,height,dpr}=scene;
  canopy.setTransform(dpr,0,0,dpr,0,0);
  canopy.clearRect(0,0,width,height);
  function drawLayer(img,bend){
    if(Math.abs(bend)<.00018){canopy.drawImage(img,x,y,w,h);return;}
    // Vertical bands keep their own x and their top edge, then stretch downward: the
    // canopy hangs from the trunk instead of shearing flat.
    const from=Math.round(x*dpr), to=Math.round((x+w)*dpr), step=Math.round(2*dpr);
    for(let p=from;p<to;p+=step){
      const end=Math.min(p+step,to), u=(p-from)/(to-from), span=(end-p)/(to-from);
      const iw=img.width, ih=img.height;
      canopy.drawImage(img,iw*u,0,iw*span,ih,p/dpr,y,(end-p)/dpr+.7,h*stretch(u+span*.5,bend));
    }
  }
  activeArtwork.images.forEach((img,index)=>drawLayer(img,bends[index]));
}
function count(){
  const max=mode==='rain'?96:mode==='rainLegacy'?70:mode==='snow'?92:mode==='snowLegacy'?84:mode==='dusk'?36:mode==='night'?24:0;
  return Math.round(max*density*(reduce.matches?.45:1));
}
function makeParticles(){
  return Array.from({length:110},()=>({x:random(),y:random(),z:random(),phase:random()*Math.PI*2}));
}
function drawAir(){
  const {width,height,airLeft,airRight}=scene;
  const n=count(), show=(playing||paused)&&n>0&&mode!=='calm';
  if(!show&&!airDrawn)return;
  sky.clearRect(0,0,width,height);
  airDrawn=show;
  if(!show)return;
  const isRain=mode==='rain'||mode==='rainLegacy';
  const legacyRain=mode==='rainLegacy';
  const isNewSnow=mode==='snow';
  const isDusk=mode==='dusk', isNight=mode==='night';
  const weatherFlow=mode==='rain'?continuousRainfallAt(elapsed,plan?.seed||0):
    isNewSnow?continuousSnowfallAt(elapsed,plan?.seed||0):
    (isDusk||isNight)?smooth(elapsed/1.4):
    legacyRain?rainfallAt(elapsed):smooth(elapsed/.75)*smooth((duration[mode]-elapsed)/1.55);
  const rail=document.querySelector('.rail');
  const railEdge=rail?rail.getBoundingClientRect().right:0;
  const left=(mode==='rain'||isNewSnow||isDusk||isNight)?Math.min(airLeft,railEdge+28):airLeft;
  const span=airRight-left;
  const duskLeft=Math.max(railEdge+24,scene.x-scene.w*.14);
  const duskSpan=Math.max(120,Math.min(airRight-duskLeft,scene.w*.92));
  const activeLeft=isDusk?duskLeft:left;
  const activeSpan=isDusk?duskSpan:span;
  const activeRight=activeLeft+activeSpan;
  for(let i=0;i<n;i++){
    const {x:sx,y:sy,z,phase}=particles[i];
    const rain=isRain, motion=reduce.matches?.54:1;
    let presence=weatherFlow;
    if(mode==='rain'||isNewSnow){
      const gate=Math.max(0,z*.70+(i/Math.max(1,n))*.28-.14);
      presence=smooth((weatherFlow-gate)/.22);
      if(presence<.01)continue;
    }
    const vy=(rain?(legacyRain?(210+180*z):(175+195*z)):isNewSnow?(17+24*z):isDusk?-(4+7*z):isNight?(3+5*z):(23+27*z))*motion;
    const spanH=height+25;
    const yy=isDusk
      ?(height*.06+frac(sy+elapsed*vy/(height*.80))*(height*.80))
      :(frac(sy+elapsed*vy/spanH)*spanH-19);
    const xx=activeLeft+activeSpan*frac(sx+(rain?-.11*yy/Math.max(1,activeSpan):
      isNewSnow?(-.038*yy/Math.max(1,activeSpan)+Math.sin(elapsed*(1.1+.4*z)+phase)*(.011+z*.020)):
      isDusk?(elapsed*(.007+.005*z)+Math.sin(elapsed*(.75+.35*z)+phase)*(.016+z*.022)):
      isNight?(Math.sin(elapsed*(.65+.30*z)+phase)*(.014+z*.020)):
      Math.sin(elapsed*1.6+phase)*(.012+z*.025)));
    const fade=isDusk
      ?(smooth((height*.88-yy)/(height*.26))*smooth((yy-height*.04)/(height*.12)))
      :(smooth((height-yy)/(height*.31))*smooth((yy+9)/(height*.12)));
    const spread=smooth((xx-activeLeft)/Math.min(activeSpan*.22,64))*smooth((activeRight-xx)/Math.min(activeSpan*.19,57));
    const twinkle=(isDusk||isNight)?(.52+.48*Math.sin(elapsed*(1.2+.9*z)+phase*1.7)):1;
    const baseVis=rain?(legacyRain?.17+z*.28:(dark?.19+z*.27:.26+z*.34)):
      isNewSnow?(dark?.38+z*.46:.54+z*.40):
      isDusk?(dark?.44+z*.42:.42+z*.38):
      isNight?(.30+z*.40):
      .48+z*.48;
    sky.globalAlpha=presence*fade*spread*baseVis*twinkle;
    if(rain){
      const length=legacyRain?(10+32*z):(11+26*z);
      const endX=xx-length*.11;
      const endY=yy+length;
      const pigment=legacyRain?(dark?'195,205,223':'118,136,165'):(dark?'168,192,222':'70,92,122');
      const stroke=sky.createLinearGradient(xx,yy,endX,endY);
      stroke.addColorStop(0,`rgba(${pigment},0)`);
      stroke.addColorStop(.42,`rgba(${pigment},${legacyRain?.83:.86})`);
      stroke.addColorStop(.73,`rgba(${pigment},${legacyRain?.54:.52})`);
      stroke.addColorStop(1,`rgba(${pigment},0)`);
      sky.strokeStyle=stroke;sky.lineWidth=legacyRain?(.50+.64*z):(.42+.52*z);sky.lineCap='round';
      sky.beginPath();sky.moveTo(xx,yy);sky.lineTo(endX,endY);sky.stroke();
    }else if(isNewSnow){
      // Soft radially-feathered watercolor snow pearl with subtle cool halo on light paper.
      const r=1.2+2.3*z;
      const grad=sky.createRadialGradient(xx,yy,r*.08,xx,yy,r);
      if(dark){
        grad.addColorStop(0,'rgba(245,250,255,.96)');
        grad.addColorStop(.45,'rgba(222,235,252,.62)');
        grad.addColorStop(1,'rgba(195,215,240,0)');
      }else{
        grad.addColorStop(0,'rgba(255,255,255,1)');
        grad.addColorStop(.46,'rgba(244,248,254,.85)');
        grad.addColorStop(.78,'rgba(132,156,186,.32)');
        grad.addColorStop(1,'rgba(132,156,186,0)');
      }
      sky.fillStyle=grad;
      sky.beginPath();sky.arc(xx,yy,r,0,2*Math.PI);sky.fill();
    }else if(isDusk||isNight){
      const r=isDusk?(1.3+2.3*z):(1.4+2.6*z);
      const grad=sky.createRadialGradient(xx,yy,r*.06,xx,yy,r);
      if(isDusk){
        grad.addColorStop(0,'rgba(255,238,198,.96)');
        grad.addColorStop(.45,'rgba(255,184,114,.58)');
        grad.addColorStop(1,'rgba(240,134,96,0)');
      }else{
        grad.addColorStop(0,'rgba(234,244,255,.95)');
        grad.addColorStop(.46,'rgba(176,208,248,.52)');
        grad.addColorStop(1,'rgba(130,168,224,0)');
      }
      sky.fillStyle=grad;
      sky.beginPath();sky.arc(xx,yy,r,0,2*Math.PI);sky.fill();
    }else{
      sky.fillStyle=dark?'#eef6ff':'#8295ab';
      sky.beginPath();sky.arc(xx,yy,.7+1.8*z,0,2*Math.PI);sky.fill();
    }
  }
  sky.globalAlpha=1;
}
function canAnimateBrush(){
  if(currentTree==='bamboo'&&bambooRig)return bambooRig.active||foregroundLayer.hasBrushLeaves;
  return brush.active||foregroundLayer.hasBrushLeaves;
}
function canAnimateAmbient(){
  const snowActive=currentTree==='bamboo'&&bambooRig
    ?(Boolean(activeArtwork?.snow?.hasPuffs)||bambooRig.hasSnowShed)
    :(Boolean(activeArtwork?.snow?.hasPuffs)||brush.hasSnowShed);
  return canAnimateBrush()||
    ((mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')&&rainWash.hasWakes)||
    (mode==='snow'&&snowActive);
}

function rainStatusText(){
  const flow=continuousRainfallAt(elapsed,plan?.seed||0);
  return flow<.32?'微雨':flow<.52?'小雨':flow<.76?'中雨':'大雨';
}

function snowStatusText(){
  const flow=continuousSnowfallAt(elapsed,plan?.seed||0);
  const cover=snowCoverAt(elapsed,plan?.seed||0);
  const stage=flow<.34?'小雪':flow<.70?'瑞雪':'风雪渐紧';
  const coat=cover<.38?'薄霜初凝':cover<.78?'积雪渐厚':'积雪盈枝';
  return `${stage} · ${coat}`;
}

function weatherLiveStatus(){
  return mode==='rain'?rainStatusText():mode==='snow'?snowStatusText():mode==='dusk'?'余晖微风':mode==='night'?'月色微风':'播放中';
}

function paint(){
  if(!loaded||!activeArtwork)return;
  const live=(playing||paused)&&plan;
  const legacyRain=mode==='rainLegacy';
  const weatherSeed=plan?.seed||0;
  const weatherFlow=mode==='rain'?continuousRainfallAt(elapsed,weatherSeed):
    mode==='snow'?continuousSnowfallAt(elapsed,weatherSeed):rainfallAt(elapsed);
  const snowCover=mode==='snow'?snowCoverAt(elapsed,weatherSeed):0;
  const bends=rows.map((_,i)=>live?bendAt(elapsed,legacyRain?2:i):0);
  const press=rows.map((_,i)=>live?leafPressure(elapsed,legacyRain?2:i):0);
  const washImg=activeArtwork.wash||((mode==='snow'||mode==='dusk'||mode==='night')&&sharedWashImage.complete?sharedWashImage:null);
  rainWash.paint(washImg,scene,dark,{
    mode,elapsed,active:Boolean(live),wind:bends[2],seed:weatherSeed,flow:weatherFlow,
  });
  drawAir();
  stage.dataset.motion=bends.map(v=>v.toFixed(3)).join(',');
  drawCanopy(bends,press);
  foregroundLayer.paint(bends,press,snowCover);
  lighting.paint(scene,$('light').checked?mode:null,dark,$('foreground').checked,Boolean(live)||canAnimateBrush(),elapsed);
  const isBamboo=currentTree==='bamboo'&&bambooRig;
  const posFn=isBamboo?(site)=>bambooRig.weatherPosition(site,scene):foregroundLayer.weatherPosition;
  activeArtwork.rain?.paint(scene,{
    mode,elapsed,density,dark,reduced:reduce.matches,position:posFn,seed:weatherSeed,
  });
  activeArtwork.snow?.paint(scene,{
    mode,elapsed,density,dark,reduced:reduce.matches,position:posFn,
    seed:weatherSeed,cover:snowCover,wind:bends[2],
    bursts:mode==='snow'?(isBamboo?bambooRig.takeSnowBursts():brush.takeSnowBursts()):null,playing,
  });
}
function showProgress(){
  const max=duration[mode]||5;
  $('seek').value=endlessModes.has(mode)?(elapsed%max):elapsed;
  const label=elapsed.toFixed(1)+'s';
  if($('seek-value').value!==label)$('seek-value').value=label;
  if(endlessModes.has(mode)&&playing&&!pendingMode&&!artworkError){
    const text=`${modes[mode]} · ${weatherLiveStatus()}`;
    if($('status').textContent!==text)$('status').textContent=text;
  }
}
function updateControls(){
  $('seek').disabled=!loaded||!duration[mode];
  $('seek').max=duration[mode]||5;
  showProgress();
  document.querySelectorAll('[data-tree]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tree===currentTree));
  document.querySelectorAll('[data-mode]').forEach(b=>{
    b.setAttribute('aria-pressed',b.dataset.mode===mode);
    if(b.dataset.mode==='rainLegacy'||b.dataset.mode==='snowLegacy')b.hidden=!weatherArt[b.dataset.mode];
  });
  $('replay').disabled=!loaded||!duration[mode];
  $('pause').disabled=!playing&&!paused;
  $('pause').textContent=paused?'继续':'暂停';
  $('theme').setAttribute('aria-pressed',!dark);
  $('light-option').hidden=!canopyLighting[mode];
  const h1=document.querySelector('.workspace h1');
  if(h1)h1.textContent=`${treeConfigs[currentTree].label}风动预览`;
  $('status').textContent=!loaded?'正在载入枝叶素材…':pendingMode?'正在载入'+modes[pendingMode]+'图层…':
    artworkError||(!duration[mode]?modes[mode]+' · 原画':
      `${modes[mode]} · ${paused?'已暂停':playing?weatherLiveStatus():repeat?'等待下次播放':'播放完毕'}`);
}
function scheduleNext(){
  clearTimeout(timer);timer=0;
  if(repeat&&duration[mode]&&!playing&&!paused&&!pendingMode){
    const next=mode;
    timer=setTimeout(()=>start(next),20000+random()*20000);
  }
}
async function start(next){
  if(!loaded)return;
  const wanted=++selection;
  clearTimeout(timer);
  timer=0;
  artworkError='';
  let artwork=defaultArtwork;
  if(weatherArt[next]){
    pendingMode=next;
    updateControls();
    try{
      artwork=await loadWeatherArtwork(currentTree,next);
    }catch(error){
      if(wanted!==selection)return;
      pendingMode=null;
      artworkError=modes[next]+'素材读取失败';
      updateControls();
      console.error(error);
      return;
    }
  }else if(next==='snow'){
    defaultArtwork.snow||=createCanopySnow($('weather-layer'),defaultArtwork.snowSites);
  }
  if(wanted!==selection)return;
  pendingMode=null;
  if(activeArtwork!==artwork){
    const overlays=$('weather-layer');
    overlays.getContext('2d').clearRect(0,0,overlays.width,overlays.height);
    activeArtwork?.snow?.clear();
    brush.clear();
    bambooRig?.clear();
    rainWash.clearWakes();
    foregroundLayer.clearBrushLeaves();
  }
  activeArtwork=artwork;
  mode=next;
  previousBend=[NaN,NaN,NaN];
  foregroundLayer.clearWindLeaves();
  clearPointerWindState();
  document.documentElement.dataset.weather=(mode==='rain'||mode==='snow'||mode==='dusk'||mode==='night')?mode:'';
  elapsed=0;
  lastTime=0;
  paused=false;
  playing=Boolean(duration[mode]);
  plan=playing?makePlan(mode):null;
  if(plan?.wind)duration.wind=plan.wind.duration;
  if(playing)particles=makeParticles();
  if(mode==='night'&&!dark)setTheme(true);
  paint();
  updateControls();
  if(playing||canAnimateAmbient())wake();
}
async function selectTree(treeId,targetMode=mode){
  if(!loaded||treeId===currentTree||!trees[treeId])return;
  const wanted=++selection;
  clearTimeout(timer);timer=0;
  artworkError='';
  pendingMode=targetMode;
  updateControls();
  let nextBase;
  try{
    nextBase=await loadBaseArtwork(treeId);
  }catch(error){
    if(wanted!==selection)return;
    pendingMode=null;
    artworkError=treeConfigs[treeId].label+'素材读取失败';
    updateControls();
    console.error(error);
    return;
  }
  if(wanted!==selection)return;
  pendingMode=null;
  currentTree=treeId;
  weatherArt=trees[treeId].weather;
  defaultArtwork=nextBase;
  activeArtwork=null;
  const cfg=treeConfigs[treeId];
  useCanopyProgram(treeId);
  brush.setTree(cfg.brushBranches,cfg.freqScale);
  bambooRig?.clear();
  foregroundLayer.setTree(cfg,trees[treeId].atlas);
  let nextMode=targetMode;
  if((nextMode==='rainLegacy'||nextMode==='snowLegacy')&&!weatherArt[nextMode]){
    nextMode=nextMode==='rainLegacy'?'rain':'snow';
  }
  await start(nextMode);
  resize();
}
function wake(){
  if(!request&&!document.hidden)request=requestAnimationFrame(tick);
}
function tick(now){
  request=0;
  const bambooWeatherLive=currentTree==='bamboo'&&bambooRig&&(mode==='rain'||mode==='snow')&&playing;
  if(canAnimateBrush()||bambooWeatherLive){
    brushAccumulator+=brushLast?Math.min(.06,(now-brushLast)/1000):1/120;
    brushLast=now;
    while(brushAccumulator>=1/120){
      if(currentTree==='bamboo'&&bambooRig){
        if(mode==='rain'&&playing)bambooRig.stepRainImpacts(1/120,continuousRainfallAt(elapsed,plan?.seed||0),density);
        if(mode==='snow')bambooRig.updateWeatherLoads(snowCoverAt(elapsed,plan?.seed||0),false,true);
        bambooRig.step(1/120);
      }else brush.step(1/120);
      brushAccumulator-=1/120;
    }
  }
  if(!canAnimateBrush()&&!bambooWeatherLive){brushLast=0;brushAccumulator=0;}
  if(playing){
    const dt=lastTime?Math.min(.05,(now-lastTime)/1000):0;
    if(lastTime)elapsed+=dt;
    lastTime=now;
    if(dt>0)foregroundLayer.stepWind(dt);
    if(mode==='snow'&&dt>0){
      if(currentTree==='bamboo'&&bambooRig&&bambooRig.hasSnowShed)bambooRig.stepSnow(dt,.45+continuousSnowfallAt(elapsed,plan?.seed||0));
      else if(brush.hasSnowShed)brush.stepSnow(dt,.45+continuousSnowfallAt(elapsed,plan?.seed||0));
    }
    if(!endlessModes.has(mode)&&elapsed>=duration[mode]){
      elapsed=duration[mode];playing=false;
      foregroundLayer.clearWindLeaves();
      clearPointerWindState();
      updateControls();scheduleNext();
    }
    else showProgress();
  }
  paint();
  if(playing||canAnimateAmbient())wake();
}
const foregroundLayer = (() => {
  const canvas = $('foreground-layer');
  const ctx = canvas.getContext('2d');
  const art = new Image();
  const artworkWidth = 1000;
  const artworkHeight = artworkWidth*sourceH/sourceW;
  const originalScale = artworkWidth/sourceW;
  const root = {x:artworkWidth,y:0};
  const trunk = root;
  const leafNames = {gold:'leafGold',amber:'leafAmber',red:'leafRed'};
  let sprites, nodes = [], renderOrder = [], legacyRainForeground = [], canopySites = [];

  function node(kind, parent, sprite, attach, sx, sy, rest = 0, flex = 1, brushSlot){
    const result = {kind,parent,sprite:sprites[sprite],attach,sx,sy,rest,flex,
      brushIndex:parent===trunk?brush.branchCount+brushSlot:parent.brushIndex,
      brushRoot:parent===trunk?null:parent.brushRoot??parent,
      x:0,y:0,worldAngle:0,phase:nodes.length*2.37,windX:parent===trunk?attach[0]/sourceW:parent.windX};
    nodes.push(result);
    return result;
  }

  function buildTreeRig(cfg) {
    sprites = cfg.sprites;
    nodes = [];
    renderOrder = [];
    cfg.twigRows.forEach(([sprite,attach,sx,sy,rest,flex,clusters], row) => {
      const twig = node('twig',trunk,sprite,attach,sx,sy,rest,flex,row);
      renderOrder.push(twig);
      clusters.forEach(([name,x,y,angle], index) => {
        const size = cfg.clusterScale[name]*cfg.neighborhoodScale[row];
        const cluster = node('cluster',twig,name,[x,y],size,size,angle,.70 + ((row*3+index*5)%7)*.09);
        renderOrder.push(cluster);
        if (index < 1 || (row+index)%3 === 0) return;
        const leafSize = cfg.leafScale[name]*cfg.neighborhoodScale[row];
        const leaf = node('leaf',cluster,leafNames[name],cfg.leafSockets[name][(row+index)%2],leafSize,leafSize,(row%3-1)*.32);
        renderOrder.push(leaf);
      });
    });
    legacyRainForeground = [
      ['cluster','amber',[599,297],.092,.07],
      ['cluster','red',[1204,422],.094,-.08],
      ['leaf','leafGold',[283,412],.048,-.08],
      ['leaf','leafAmber',[582,452],.052,.12],
      ['leaf','leafRed',[816,602],.051,-.16],
      ['leaf','leafRed',[1168,567],.054,.10],
      ['leaf','leafRed',[1449,353],.046,.06]
    ].map(([kind,name,attach,size,angle],index)=>node(kind,trunk,name,attach,size,size,angle,.78,index));
    canopySites = cfg.canopySites.flatMap((points,layer)=>points.map(([px,py,color])=>{
      const size=cfg.leafScale[color]*(.78+.11*layer);
      return {px,py,layer,sprite:sprites[leafNames[color]],sx:size,sy:size};
    }));
  }
  buildTreeRig(treeConfigs[currentTree]);





  const fract = x => x-Math.floor(x);
  const edge = (a,b,x) => smooth((x-a)/(b-a));

  // The original fragment shader maps the screen position back to the texture.
  // Solve that map in reverse to attach the new twigs to the moving painting.
  function anchor(px,py,bend,pressure,time,layer=2,includeBrush=true){
    const tx=px/sourceW, ty=py/sourceH;
    const legacyRain=mode==='rainLegacy';
    if (!gpu){
      const y=ty*stretch(tx,bend);
      const [x,v]=includeBrush?brush.position(tx,y):[tx,y];
      return [x*artworkWidth,v*artworkHeight];
    }
    const layerSeed=legacyRain?5.4:layer*2.7, layerAmp=.0032*pressure*leaf;
    let x=tx, y=ty;
    for(let i=0;i<4;i++){
      const free=clamp(1-x);
      const baseY=y-bend*.55*Math.pow(free,1.4);
      const flex=foliageFlex(x,baseY,layer,legacyRain);
      const amp=layerAmp*Math.pow(free,1.2)*flex;
      let u=x+(Math.sin(y*11+time*2.2+x*6+layerSeed)*.65+
        Math.sin(y*19-time*2.9+x*10+layerSeed*1.7)*.35)*amp*horizontalLeafMotion;
      let v=baseY+Math.cos(y*12+time*1.7-x*9+layerSeed*.6)*.3*amp;
      if(detail && amp>0){
        const col=Math.floor(u/.095), row=Math.floor(v/.125);
        const cx=(col+.5)*.095, cy=(row+.5)*.125;
        const salt=fract(Math.sin((col+layerSeed*7)*127.1+(row+layerSeed*7)*311.7)*43758.5453);
        const phase=salt*6.28318+layerSeed;
        const gust=clamp(layerAmp/.0032,0,1.6)*Math.pow(free,.65)*flex;
        const pulse=Math.sin(time*(3.8+salt*1.3)+phase);
        const flutter=Math.sin(time*(7+salt*2)+phase*1.7);
        const angle=gust*(.12*pulse+.025*flutter);
        const dx=(u-cx-.025)*1.6646, dy=v-cy+.018;
        const radius=()=>Math.hypot((u-cx)/(.095*.72),(v-cy)/(.125*.72));
        const mask=1-edge(.55,1,radius());
        const c=Math.cos(angle), s=Math.sin(angle);
        u+=((c*dx-s*dy-dx)/1.6646)*mask*horizontalLeafMotion;
        v+=(s*dx+c*dy-dy)*mask;
        const shift=(1-edge(.45,1,radius()))*gust;
        u+=shift*.0025*flutter*horizontalLeafMotion;
        v+=shift*.0015*pulse;
      }
      x+=tx-u;
      y+=ty-v;
    }
    if(includeBrush&&brush.painted)[x,y]=brush.position(x,y);
    return [x*artworkWidth,y*artworkHeight];
  }

  function pose(n,time,bend,pressure,includeBrush=true){
    const p=n.parent;
    const lag=n.kind==='twig'?.15:n.kind==='cluster'?.21:.24;
    const gust=plan?.wind ? windResponse(time-lag,n.kind==='twig'?2:3,n.windX) : 0;
    const force=(plan?.wind ? 0 : weatherPressure(time-lag))+gust+liveWindAt(time-lag,n.windX);
    const weight=reduce.matches?.29:1;
    const fine=n.kind==='leaf'?.043:n.kind==='cluster'?.022:.012;
    const flutter=plan?.wind ? Math.max(0,gust+liveWindAt(time-lag,n.windX)) : pressure;
    const local=-.083*force*n.flex*intensity*weight+fine*Math.sin(time*7+n.phase)*flutter*leaf*weight;
    if(p===trunk){
      const [px,py]=n.attach;
      [n.x,n.y]=anchor(px,py,bend,pressure,time,2,includeBrush);
      const [ax,ay]=anchor(px-24,py+7,bend,pressure,time,2,includeBrush);
      const tilt=Math.atan2(n.y-ay,n.x-ax)-Math.atan2(-7,24);
      const direct=includeBrush?brush.angles[n.brushIndex]:0;
      n.worldAngle=n.rest+clamp(tilt,-.19,.19)+local+direct;
      return;
    }
    const dx=(n.attach[0]-p.sprite[4])*p.sx, dy=(n.attach[1]-p.sprite[5])*p.sy;
    const c=Math.cos(p.worldAngle), s=Math.sin(p.worldAngle);
    n.x=p.x+c*dx-s*dy;
    n.y=p.y+s*dx+c*dy;
    n.worldAngle=p.worldAngle+n.rest+local;
  }

  let currentSnowCover=0;
  function draw(n,x,y,angle,opacity=1,fold=1,size=1){
    const [sx,sy,w,h,px,py]=n.sprite;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(n.sx*fold*size,n.sy*size);
    const weatherOpacity=activeArtwork.atlas && n.kind==='cluster' ? .82 : 1;
    const baseAlpha=opacity*weatherOpacity;
    if(mode==='snow'&&activeArtwork.atlas&&art.naturalWidth){
      const shed=brush.shedAt(clamp(x/artworkWidth),clamp(y/artworkHeight));
      const cover=clamp(currentSnowCover*(1-shed*.90),0,1);
      if(cover<.98){
        ctx.globalAlpha=baseAlpha;
        ctx.drawImage(art,sx,sy,w,h,sx-px,sy-py,w,h);
      }
      if(cover>.02){
        ctx.globalAlpha=baseAlpha*cover;
        ctx.drawImage(activeArtwork.atlas,sx,sy,w,h,sx-px,sy-py,w,h);
      }
    }else{
      ctx.globalAlpha=baseAlpha;
      const spriteImg=mode==='dusk'&&tintedAtlas.dusk?tintedAtlas.dusk:
        mode==='night'&&tintedAtlas.night?tintedAtlas.night:(activeArtwork.atlas||art);
      ctx.drawImage(spriteImg,sx,sy,w,h,sx-px,sy-py,w,h);
    }
    ctx.restore();
  }

  function poseAtRelease(n,time){
    const bend=bendAt(time,2), pressure=leafPressure(time,2);
    pose(n.parent.parent,time,bend,pressure,false);
    pose(n.parent,time,bend,pressure,false);
    pose(n,time,bend,pressure,false);
    return {x:n.x,y:n.y,angle:n.worldAngle};
  }

  const airStep=1/45;
  function launchPose(n,time,profile){
    if(!profile)return poseAtRelease(n,time);
    const {px,py,layer}=n;
    const [x,y]=anchor(px,py,bendAt(time,layer),leafPressure(time,layer),time,layer,false);
    return {x,y,angle:Math.sin(profile.phase)*.85};
  }

  function bambooLeafTrajectory(start,velocity,profile,leafPhase,airflow){
    const phase=profile?.phase??leafPhase;
    const glidePeriod=2.3+1.0*Math.abs(Math.sin(phase*1.3));
    const glideFreq=2*Math.PI/glidePeriod;
    const sail=profile?.sail??.85;
    const terminal=profile?.terminal??(52+14*Math.abs(Math.cos(phase)));
    const swayAmp=profile?.swayAmp??(42+20*Math.abs(Math.sin(phase*.7)));
    let x=start.x, y=start.y, angle=start.angle;
    let [vx,vy]=velocity;
    const flight=[[x,y,angle,1]];
    for(let i=1;i<=Math.ceil(flightTime/airStep);i++){
      const age=i*airStep;
      const depth=clamp((y-380)/500);
      const {force:gust,direction}=airflow(x,y,age,depth);
      const sway=Math.sin(age*glideFreq+phase);
      const swayVel=Math.cos(age*glideFreq+phase);
      // Graceful low-frequency "之"字形 bamboo leaf slip: glides sideways, slows & banks at each apex.
      const airX=direction*(22+64*sail*gust)+swayAmp*sway;
      const airY=terminal*(.76+.34*Math.abs(swayVel))-22*sail*gust;
      vx+=(airX-vx)*Math.min(1,2.2*airStep);
      vy+=(airY-vy)*Math.min(1,2.0*airStep);
      x+=vx*airStep;
      y+=vy*airStep;
      // Align slender blade gently along its glide bank + slow rocking pendulum
      const bank=Math.atan2(vy,Math.max(18,Math.abs(vx)))*(vx>=0?-.32:.32);
      const targetAngle=clamp(bank,-.70,.70)+.34*sway;
      angle+=(targetAngle-angle)*Math.min(1,2.2*airStep);
      // Smooth 3D roll while never flattening to a jittery sliver
      const fold=.72+.28*Math.cos(age*glideFreq*.8+phase);
      flight.push([x,y,angle,fold]);
    }
    return flight;
  }

  function makeFlight(wind,n,release,profile){
    if(currentTree==='bamboo'&&bambooRig){
      const detached=bambooRig.detachHeroLeaf(performance.now(),n.sprayIdx??-1,n.heroIdx??-1);
      if(detached){
        const bp=bambooLeafProfile(detached.phase);
        if(profile){
          Object.assign(profile,bp,{
            attached:true,
            detachedSite:{sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'},
          });
        }
        const start={x:detached.x,y:detached.y,angle:detached.angle};
        const vel=[detached.vx-12,Math.max(10,detached.vy+10)];
        return bambooLeafTrajectory(start,vel,profile??bp,detached.phase,(x,y,age,depth)=>{
          const time=release+age-depth*.18;
          return {force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.4)*(1-.25*depth),direction:-1,time};
        });
      }
      const s=bambooRig.sprays[n.sprayIdx??0];
      const start=s?{x:s.tipX/sourceW*artworkWidth,y:s.tipY/sourceH*artworkHeight,angle:s.worldAngle}:launchPose(n,release,profile);
      const vel=s?[s.tipVx*.45,Math.max(10,s.tipVy*.45+12)]:[-18,16];
      return bambooLeafTrajectory(start,vel,profile,n.phase??(profile?.phase||0),(x,y,age,depth)=>{
        const time=release+age-depth*.18;
        return {force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.4)*(1-.25*depth),direction:-1,time};
      });
    }
    const start=launchPose(n,release,profile);
    const before=launchPose(n,release-windStep,profile);
    const velocity=[(start.x-before.x)/windStep,(start.y-before.y)/windStep];
    return leafTrajectory(start,velocity,profile, n.phase,(x,y,age,depth)=>{
      const time=release+age-depth*.18;
      return { force:localWind(wind,time,clamp(x/artworkWidth))*clamp(intensity/.64,0,1.5)*(1-.30*depth), direction:-1, time };
    });
  }

  function leafTrajectory(start,velocity,profile,leafPhase,airflow){
    const phase=profile?.phase??leafPhase;
    const sail=profile?.sail??(1+.13*Math.cos(phase));
    const terminal=profile?.terminal??(93+15*Math.sin(phase));
    const glide=profile?.glide??Math.sin(phase);
    let x=start.x+(profile?.dx??0), y=start.y+(profile?.dy??0), angle=start.angle;
    let [vx,vy]=velocity;
    let turnSpeed=0;
    const flight=[[x,y,angle,1]];
    for(let i=1;i<=Math.ceil(flightTime/airStep);i++){
      const age=i*airStep;
      const depth=clamp((y-400)/480);
      const { force:gust,direction,time }=airflow(x,y,age,depth);
      const flutter=Math.sin(age*(profile?.turn??1)*4.5+phase);
      // Drag follows the wind at the leaf's current position. Lift eases as the
      // gust passes, so the same leaves slow sideways and resume falling.
      const wake=.62*Math.sin(x*.011+y*.008-time*1.6)+.38*Math.sin(x*.007-y*.012+time*1.1);
      const airX=direction*108*sail*gust+(84+46*depth)*gust*wake+glide*(20+23*gust)+flutter*(12+12*gust);
      const airY=terminal*(.93+.13*Math.abs(flutter))-68*sail*gust+18*wake*gust+15*flutter;
      vx+=(airX-vx)*Math.min(1,4.3*airStep);
      vy+=(airY-vy)*Math.min(1,3.4*airStep);
      turnSpeed+=((.42+.66*gust+.68*flutter)*Math.cos(phase)-turnSpeed)*5*airStep;
      x+=vx*airStep;
      y+=vy*airStep;
      angle+=turnSpeed*airStep;
      const fold=1-edge(0,.42,age)*.61*Math.abs(flutter);
      flight.push([x,y,angle,fold]);
    }
    return flight;
  }

  function drawFlight(wind,n,release,scale,profile,now=elapsed){
    const age=now-release;
    if(age<0 || age>=flightTime)return;
    const key=profile??n;
    if(!wind.flights.has(key))wind.flights.set(key,makeFlight(wind,n,release,profile));
    paintFlight(wind.flights.get(key),profile?.detachedSite||n,age,scale,profile);
  }

  function paintFlight(path,n,age,scale,profile){
    const frame=age/airStep, i=Math.floor(frame), phase=frame-i;
    const [x,y,a,fold]=path[i].map((value,k)=>mix(value,path[i+1][k],phase));
    const fade=(1-edge(.46,.68,y*scale/innerHeight))*(1-edge(3.8,flightTime,age));
    const enter=profile?.attached?1:edge(0,.18,age);
    const opacity=(profile?profile.depth:1)*enter*fade;
    const size=(profile?.size??1)*(profile?.attached?1:(1+.20*edge(0,.41,age)));
    if(opacity>0)draw(n,x,y,a,opacity,fold,size);
  }

  const brushLeaves=new Map();
  const gustLeaves=[];
  const velocities=new Map();
  let previousPoseTime;
  let weatherLeafDebt=0;

  // One leaf shape language; only the weather-bound properties differ.
  // Wet leaves are heavier and fall more steeply, snow-loaded leaves slip slowly.
  function leafProfile(phase){
    if(mode==='rain')return {phase,sail:.30,terminal:132+26*random(),glide:(random()-.5)*.22,turn:.40,depth:.94,size:.90+.18*random()};
    if(mode==='snow')return {phase,sail:.20,terminal:86+18*random(),glide:(random()-.5)*.22,turn:.32,depth:.95,size:.90+.20*random()};
    return {phase,sail:.70+.51*random(),terminal:69+44*random(),glide:2*random()-1,turn:.75+.65*random(),depth:.55+.42*random(),size:.78+.56*random()};
  }

  function bambooLeafProfile(phase){
    if(mode==='rain')return {phase,sail:.42,terminal:88+18*random(),swayAmp:20+8*Math.abs(Math.sin(phase)),depth:.94,size:1};
    if(mode==='snow')return {phase,sail:.28,terminal:42+12*random(),swayAmp:16+6*Math.abs(Math.sin(phase)),depth:.95,size:1};
    return {phase,sail:.85,terminal:52+14*random(),swayAmp:42+20*Math.abs(Math.sin(phase*.7)),depth:.96,size:1};
  }

  function leafWeatherSusceptibility(){
    if(mode==='rain')return .40+.24*continuousRainfallAt(elapsed,plan?.seed||0);
    if(mode==='snow')return .20+.34*snowCoverAt(elapsed,plan?.seed||0)+.08*continuousSnowfallAt(elapsed,plan?.seed||0);
    return 1;
  }

  function weatherLeafRate(){
    if(mode!=='rain'&&mode!=='snow')return 0;
    const seed=plan?.seed||0,factor=leafFactor();
    if(mode==='rain')return factor*.09*continuousRainfallAt(elapsed,seed);
    return factor*.045*(.75*snowCoverAt(elapsed,seed)+.25*continuousSnowfallAt(elapsed,seed));
  }

  function releasePointerLeaf(weight){
    if(currentTree==='bamboo'&&bambooRig){
      const bSites=bambooRig.getLiveSites();
      let mark=random()*weight, site=bSites[bSites.length-1];
      for(const c of bSites){
        const w=Math.max(0,liveWindAt(elapsed-(.06+.09*(1-c.y)),c.x))*leafExposure(c.x,c.y);
        if((mark-=w)<=0){site=c;break;}
      }
      const detached=bambooRig.detachHeroLeaf(performance.now(),site.sprayIdx,site.heroIdx);
      const profile={...bambooLeafProfile((detached?.phase??site.phase)+random()*.8),attached:Boolean(detached)};
      const start=detached?{x:detached.x,y:detached.y,angle:detached.angle}:{x:site.px/sourceW*artworkWidth,y:site.py/sourceH*artworkHeight,angle:0};
      const vel=detached?[detached.vx-16,Math.max(10,detached.vy+12)]:[-18,14];
      const leafSite=detached?{sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'}:site;
      const path=bambooLeafTrajectory(start,vel,profile,profile.phase,(x,y,age,depth)=>{
        const time=elapsed+age-depth*.16,u=clamp(x/artworkWidth);
        let force=liveWindAt(time,u);
        if(plan?.wind){
          const local=plan.wind.loopLength?time%plan.wind.loopLength:time;
          force+=localWind(plan.wind,local,u)*clamp(intensity/.64,0,1.4)*(1-.25*depth);
        }
        return {force,direction:-1,time};
      });
      gustLeaves.push({path,start:elapsed,site:leafSite,profile});
      return;
    }
    let mark=random()*weight;
    let site=canopySites[canopySites.length-1];
    for(const candidate of canopySites){
      const x=candidate.px/sourceW,y=candidate.py/sourceH;
      const w=Math.max(0,liveWindAt(elapsed-(.07+.10*(1-y)),x))*leafExposure(x,y);
      if((mark-=w)<=0){site=candidate;break;}
    }
    const profile=leafProfile(site.px*.028+random()*6.28);
    const start=launchPose(site,elapsed,profile);
    const before=launchPose(site,elapsed-windStep,profile);
    const velocity=[(start.x-before.x)/windStep,(start.y-before.y)/windStep];
    const path=leafTrajectory(start,velocity,profile,profile.phase,(x,y,age,depth)=>{
      const time=elapsed+age-depth*.18,u=clamp(x/artworkWidth);
      let force=liveWindAt(time,u);
      if(plan?.wind){
        const local=plan.wind.loopLength?time%plan.wind.loopLength:time;
        force+=localWind(plan.wind,local,u)*clamp(intensity/.64,0,1.5)*(1-.30*depth);
      }
      return {force,direction:-1,time};
    });
    gustLeaves.push({path,start:elapsed,site,profile});
  }

  function releaseWeatherLeaf(){
    const rain=mode==='rain',seed=plan?.seed||0;
    const fall=rain?continuousRainfallAt(elapsed,seed):continuousSnowfallAt(elapsed,seed);
    if(currentTree==='bamboo'&&bambooRig){
      const detached=bambooRig.detachHeroLeaf(performance.now());
      if(!detached)return;
      const profile={...bambooLeafProfile(detached.phase),attached:true};
      const start={x:detached.x,y:detached.y,angle:detached.angle};
      const velocity=rain?[-6-fall*10,22+random()*8]:[(random()-.5)*8,8+random()*4];
      const airflow=rain
        ?(x,y,age)=>{const force=(.06+.10*fall)*Math.exp(-age/1.8)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.45;return {force,direction:-1,time:elapsed+age};}
        :(x,y,age)=>{const force=.02*Math.exp(-age/2.2)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.32;return {force,direction:-1,time:elapsed+age};};
      const leafSite={sprite:detached.sprite,sx:detached.sx,sy:detached.sy,kind:'leaf'};
      gustLeaves.push({path:bambooLeafTrajectory(start,velocity,profile,detached.phase,airflow),start:elapsed,site:leafSite,profile});
      return;
    }
    const site=canopySites[Math.floor(random()*canopySites.length)];
    const phase=site.px*.028+random()*6.28,profile=leafProfile(phase);
    const {px,py,layer}=site;
    const [x,y]=anchor(px,py,bendAt(elapsed,layer),leafPressure(elapsed,layer),elapsed,layer,false);
    const start={x,y,angle:(random()-.5)*.36};
    const velocity=rain?[-6-fall*10,28+random()*10]:[(random()-.5)*10,8+random()*4];
    const airflow=rain
      ?(x,y,age)=>{const force=(.06+.10*fall)*Math.exp(-age/1.8)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.45;return {force,direction:-1,time:elapsed+age};}
      :(x,y,age)=>{const force=.02*Math.exp(-age/2.2)+liveWindAt(elapsed+age,clamp(x/artworkWidth))*.32;return {force,direction:-1,time:elapsed+age};};
    gustLeaves.push({path:leafTrajectory(start,velocity,profile,phase,airflow),start:elapsed,site,profile});
  }

  // All loose leaves are issued by a flux over time, never by a wall-clock timer.
  // In dry weather wind alone sets the flux; in rain/snow rainfall/snow load add
  // a background flux and change how readily a gust can take a leaf.
  function stepWind(dt){
    if(dt<=0||!playing||paused)return;
    // Engage eagerly, let go slowly. A longer release time constant gives the
    // final swell time to travel through the crown instead of collapsing at the
    // moment the thought (or session) stops driving the wind.
    const follow=1-Math.exp(-dt*(agentWind.target>agentWind.level?7:.55));
    agentWind.level+=(agentWind.target-agentWind.level)*follow;
    if(Math.abs(agentWind.target-agentWind.level)<.0002)agentWind.level=agentWind.target;
    if(reduce.matches||!plan)return;
    pointerWind.fronts=pointerWind.fronts.filter(front=>elapsed<front.start+front.rise+front.hold+front.fall+.16);
    agentWind.fronts=agentWind.fronts.filter(front=>elapsed<front.start+front.rise+front.hold+front.fall+.16);
    const hasWind=pointerWind.fronts.length>0||agentWind.fronts.length>0||agentWind.level>0;
    if(!hasWind)pointerWind.leafDebt=0;
    if(!$('foreground').checked)return;
    if(mode==='rain'||mode==='snow'){
      weatherLeafDebt+=weatherLeafRate()*dt;
      let emitted=0;
      while(weatherLeafDebt>=1&&emitted++<6){weatherLeafDebt-=1;releaseWeatherLeaf();}
    }else weatherLeafDebt=0;
    if(!hasWind)return;
    let weight=0;
    const activeSites=(currentTree==='bamboo'&&bambooRig)?bambooRig.getLiveSites():canopySites;
    for(const site of activeSites){
      const x=site.px/sourceW,y=site.py/sourceH;
      weight+=Math.max(0,liveWindAt(elapsed-(.07+.10*(1-y)),x))*leafExposure(x,y);
    }
    if(weight<=0)return;
    pointerWind.leafDebt+=windLeafFlux*leafFactor()*leafWeatherSusceptibility()*weight/leafStep*dt;
    let emitted=0;
    while(pointerWind.leafDebt>=1&&emitted++<8){pointerWind.leafDebt-=1;releasePointerLeaf(weight);}
  }

  function recordBrushRelease(now, bends, press, foreground) {
    const release=brush.takeRelease(now);
    if(!release)return;
    const {u,v,index,direction}=release;
    const distance=point=>Math.hypot(point[0]-u,(point[1]-v)*.9);
    let attached, nearest=.16;
    if($('foreground').checked && !plan?.wind){
      for(const n of foreground){
        if(n.kind!=='leaf'||brushLeaves.has(n))continue;
        const position=[n.x/artworkWidth,n.y/artworkHeight];
        if(index>=brush.branchCount ? n.brushIndex!==index : brush.branchAt(...position)!==index)continue;
        const d=distance(position);
        if(d<nearest){attached=n;nearest=d;}
      }
    }
    const position=n=>[n.px/sourceW,n.py/sourceH];
    const nearestSite=canopySites.reduce((best,site)=>
      distance(position(site))<distance(position(best))?site:best);
    const source=attached??{...nearestSite,px:u*sourceW,py:v*sourceH};

    let start, velocity;
    if(attached){
      start={x:attached.x,y:attached.y,angle:attached.worldAngle};
      velocity=velocities.get(attached)??[0,0];
    }else{
      const {px,py,layer}=source;
      const depth=mode==='rainLegacy'?2:layer;
      const [x,y]=anchor(px,py,bends[depth],press[depth],elapsed,depth);
      start={x,y,angle:Math.PI*.14*direction};
      velocity=[0,0];
    }
    const phase=attached?.phase??source.px*.028;
    const wet=mode==='rain';
    const profile=wet?{phase,sail:.52,terminal:122,glide:direction*.25,turn:.65}:null;
    const path=leafTrajectory(start,[clamp(velocity[0],-76,76)+direction*(wet?22:34),clamp(velocity[1],-55,55)+(wet?8:0)],profile,phase,
      (_x,_y,age)=>({force:(wet?.22:.35)*Math.exp(-age/1.2),direction,time:age}));
    brushLeaves.set(source,{path,started:now,attached:Boolean(attached)});
  }

  const atlasCoverage=new WeakMap();
  function foregroundHit(u,v){
    if(!$('foreground').checked)return;
    const image=activeArtwork.atlas||art;
    if(!image.naturalWidth)return;
    let coverage=atlasCoverage.get(image);
    if(!coverage){
      const surface=document.createElement('canvas');
      const width=surface.width=Math.ceil(image.naturalWidth/3);
      const height=surface.height=Math.ceil(image.naturalHeight/3);
      const probe=surface.getContext('2d',{willReadFrequently:true});
      probe.drawImage(image,0,0,width,height);
      const rgba=probe.getImageData(0,0,width,height).data;
      const alpha=new Uint8Array(width*height);
      for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
      coverage={alpha,width,height};
      atlasCoverage.set(image,coverage);
    }

    const group=mode==='rainLegacy'?legacyRainForeground:renderOrder;
    for(let i=group.length-1;i>=0;i--){
      const n=group[i];
      if(brushLeaves.has(n))continue;
      const [sx,sy,w,h,px,py]=n.sprite;
      const dx=u*artworkWidth-n.x,dy=v*artworkHeight-n.y;
      const c=Math.cos(n.worldAngle),s=Math.sin(n.worldAngle);
      const x=px+(c*dx+s*dy)/n.sx, y=py+(c*dy-s*dx)/n.sy;
      if(x<sx||x>=sx+w||y<sy||y>=sy+h)continue;
      const a=Math.floor(x*coverage.width/image.naturalWidth);
      const b=Math.floor(y*coverage.height/image.naturalHeight);
      if(coverage.alpha[b*coverage.width+a]<97)continue;
      const root=n.brushRoot??n;
      return {index:n.brushIndex,pivot:[root.x*sourceW/artworkWidth,root.y*sourceH/artworkHeight]};
    }
  }

  function paintForeground(bends,press,snowCover=0){
    currentSnowCover=snowCover;
    const {x,y,w,dpr,width}=scene;
    const height=Math.max(1,Math.ceil(innerHeight));
    if(canvas.width!==Math.round(width*dpr) || canvas.height!==Math.round(height*dpr)){
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
    }
    canvas.style.height=height+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(!(activeArtwork.atlas||art).naturalWidth)return;
    const showForeground=$('foreground').checked;
    const now=performance.now();
    const dt=previousPoseTime?clamp((now-previousPoseTime)/1000,1/120,.16):.016;
    previousPoseTime=now;
    const scale=w/artworkWidth;
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    const wind=plan?.wind;
    if(currentTree==='bamboo'&&bambooRig){
      // Modular bamboo renders on #tree with 4-level WebGL hierarchy and lighting.
      // #foreground-layer renders ONLY seamlessly detached slender lance leaves gliding in the air.
      const rel=bambooRig.takeRelease(now);
      if(rel){
        const leafNode={sprite:rel.sprite,sx:rel.sx,sy:rel.sy,phase:rel.phase,kind:'leaf'};
        const profile={phase:rel.phase,terminal:54,depth:1,size:1,attached:true};
        const path=bambooLeafTrajectory({x:rel.x,y:rel.y,angle:rel.angle},[rel.direction*24+rel.vx,12+rel.vy],
          profile,rel.phase,
          (_x,_y,age)=>({force:.30*Math.exp(-age/1.6),direction:rel.direction,time:age}));
        brushLeaves.set(leafNode,{path,started:now,attached:true,profile});
      }
      for(const [n,flight] of brushLeaves){
        const age=(now-flight.started)/1000;
        if(age>=flightTime){brushLeaves.delete(n);continue;}
        paintFlight(flight.path,n,age,scale,flight.profile);
      }
      for(let i=gustLeaves.length-1;i>=0;i--){
        const flight=gustLeaves[i],age=elapsed-flight.start;
        if(age>=flightTime){gustLeaves.splice(i,1);continue;}
        if(age>=0&&showForeground)paintFlight(flight.path,flight.site,age,scale,flight.profile);
      }
      if(!wind||!showForeground)return;
      const bSites=bambooRig.getLiveSites();
      const leafTime=wind.loopLength?elapsed%wind.loopLength:elapsed;
      for(const lf of wind.looseLeaves){
        if(lf.release>leafTime)break;
        const site=bSites[lf.source%bSites.length];
        drawFlight(wind,site,lf.release,scale,lf,leafTime);
      }
      return;
    }
    const foreground=mode==='rainLegacy'?legacyRainForeground:renderOrder;
    for (const n of foreground){
      const x=n.x,y=n.y;
      pose(n,elapsed,bends[2],press[2]);
      if(n.kind==='leaf')velocities.set(n,[(n.x-x)/dt,(n.y-y)/dt]);
    }
    recordBrushRelease(now,bends,press,foreground);
    for (const n of showForeground?foreground:[]){
      const detached=brushLeaves.get(n);
      if(detached){
        const age=(now-detached.started)/1000;
        const regrowth=smooth((age-flightTime)/regrowthTime);
        if(regrowth>0)draw(n,n.x,n.y,n.worldAngle,regrowth,1,.78+.22*regrowth);
        continue;
      }
      draw(n,n.x,n.y,n.worldAngle);
    }
    for(const [n,flight] of brushLeaves){
      const age=(now-flight.started)/1000;
      if(age>=flightTime+(flight.attached?regrowthTime:0)){brushLeaves.delete(n);continue;}
      if(age<flightTime&&(!flight.attached||showForeground))paintFlight(flight.path,n,age,scale);
    }
    for(let i=gustLeaves.length-1;i>=0;i--){
      const flight=gustLeaves[i],age=elapsed-flight.start;
      if(age>=flightTime){gustLeaves.splice(i,1);continue;}
      if(age>=0&&showForeground)paintFlight(flight.path,flight.site,age,scale,flight.profile);
    }
    if(!wind||!showForeground)return;
    const leafTime=wind.loopLength?elapsed%wind.loopLength:elapsed;
    for(const leaf of wind.looseLeaves){
      if(leaf.release>leafTime)break;
      drawFlight(wind,canopySites[leaf.source],leaf.release,scale,leaf,leafTime);
    }
  }
  function weatherPosition({px,py,layer},time,includeBrush){
    if(mode==='rainLegacy')layer=2;
    const [x,y]=anchor(px,py,bendAt(time,layer),leafPressure(time,layer),time,layer,includeBrush);
    const scale=scene.w/artworkWidth;
    return [scene.x+x*scale,scene.y+y*scale];
  }
  const tintedAtlas = { dusk: null, night: null };
  function buildTintedAtlas(img, filter) {
    const surface = document.createElement('canvas');
    surface.width = img.naturalWidth;
    surface.height = img.naturalHeight;
    const tctx = surface.getContext('2d');
    tctx.filter = filter;
    tctx.drawImage(img, 0, 0);
    tctx.filter = 'none';
    return surface;
  }
  art.onload=()=>{
    tintedAtlas.dusk = buildTintedAtlas(art, 'brightness(0.92) saturate(1.08) contrast(1.06) sepia(0.14)');
    tintedAtlas.night = buildTintedAtlas(art, 'brightness(0.56) saturate(0.72) contrast(1.12) hue-rotate(-14deg)');
    if(loaded)paint();
  };
  art.src=__assetBase + trees[currentTree].atlas;
  function setTree(cfg, atlasSrc) {
    brushLeaves.clear();
    gustLeaves.length=0;
    weatherLeafDebt=0;
    velocities.clear();
    buildTreeRig(cfg);
    if (art.src !== atlasSrc) {
      tintedAtlas.dusk = tintedAtlas.night = null;
      art.src = __assetBase + atlasSrc;
    }
  }
  function clearWindLeaves(){gustLeaves.length=0;weatherLeafDebt=0;}
  return {paint:paintForeground,weatherPosition,foregroundHit,setTree,stepWind,
    get hasBrushLeaves(){return brushLeaves.size>0||gustLeaves.length>0;},
    get windLeaves(){return gustLeaves;},
    get weatherLeafDebt(){return weatherLeafDebt;},
    clearWindLeaves,clearBrushLeaves(){brushLeaves.clear();clearWindLeaves();},
    get sites(){
      if(currentTree==='bamboo'&&bambooRig)return bambooRig.getLiveSites().map(s=>({x:s.x,y:s.y}));
      return canopySites.map(site=>({x:site.px/sourceW,y:site.py/sourceH}));
    }};
})();

function setTheme(value){ dark = Boolean(value); }
resize();
loadBaseArtwork(currentTree).then(base => {
  if (disposed) return;
  if (gl && !gpu) throw new Error('树枝绘制初始化失败');
  defaultArtwork = base;
  activeArtwork = base;
  brush.setTree(treeConfigs[currentTree].brushBranches, treeConfigs[currentTree].freqScale);
  foregroundLayer.setTree(treeConfigs[currentTree], trees[currentTree].atlas);
  loaded = true;
  paint();
  updateControls();
  env.onReady();
}).catch(error => {
  if (disposed) return;
  console.error('[dsh-tree] artwork failed', error);
  env.onError(error);
});

  function canopyHitTest(clientX, clientY) {
    if (!loaded || !scene || !activeArtwork) return false;
    const u = (clientX - scene.x) / scene.w;
    const v = (clientY - scene.y) / scene.h;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    if (foregroundLayer.foregroundHit(u, v)) return true;
    return Boolean(activeArtwork.hit && activeArtwork.hit(u, v));
  }

  return {
    ready,
    start: async (kind) => {
      if (disposed) return;
      await ready;
      if (disposed) return;
      await start(kind);
    },
    setTree: async (treeId, targetScene) => {
      if (disposed) return;
      await ready;
      if (disposed) return;
      await selectTree(treeId, targetScene ?? mode);
    },
    setDark(value) {
      if (disposed) return;
      setTheme(Boolean(value));
      if (loaded) paint();
    },
    setSize(next) {
      if (disposed) return;
      if (!Number.isFinite(next)) return;
      sizeScale = clamp(next, 1.3, 3);
      resize();
    },
    resize() {
      if (disposed) return;
      resize();
    },
    setTreeLayout(next) {
      if (disposed) return;
      applyTreeLayout(next);
    },
    setTreeArea(next) {
      if (disposed) return;
      applyTreeArea(next);
    },
    treeFrame() {
      if (disposed || !loaded) return null;
      return treeFrame();
    },
    pointerMove(x, y, timeStamp) {
      if (disposed) return false;
      if (!loaded || !scene || !activeArtwork || reduce.matches || document.hidden) return false;
      let awake = pointerWindMove(x, y, timeStamp);
      if (currentTree === 'bamboo' && bambooRig) {
        if (bambooRig.move(x, y, timeStamp, scene, activeArtwork.hit, mode === 'snow')) awake = true;
      } else if (brush.move(x, y, timeStamp, scene, activeArtwork.hit, foregroundLayer.foregroundHit, mode === 'snow')) awake = true;
      if ((mode === 'rain' || mode === 'snow' || mode === 'dusk' || mode === 'night') &&
          rainWash.pointerMove(x, y, timeStamp, scene)) awake = true;
      if (awake) wake();
      return awake;
    },
    pointerLeave() {
      if (disposed) return;
      brush.forgetPointer();
      bambooRig?.forgetPointer();
      pointerWindForget();
      rainWash.clearWakes();
    },
    setAgentWind(level) {
      if (disposed) return;
      setAgentWind(level);
    },
    triggerAgentGust(strength) {
      if (disposed) return;
      triggerAgentGust(strength);
    },
    hitTest: (clientX, clientY) => !disposed && canopyHitTest(clientX, clientY),
    destroy() {
      if (disposed) return;
      disposed = true;
      selection += 1;
      window.document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (request) {
        cancelAnimationFrame(request);
        request = 0;
      }
      clearTimeout(timer);
      timer = 0;
      env.cleanup();
    },
  };
}

    const CSS = "/* dsh-tree — the canvas stage sits in the shell overlay; only the\r\n   context menu is interactive. Everything is scoped beneath .wc-layer. */\r\n\r\nhtml[data-dsh-tree-font] body,\r\nhtml[data-dsh-tree-font] button,\r\nhtml[data-dsh-tree-font] input,\r\nhtml[data-dsh-tree-font] textarea,\r\nhtml[data-dsh-tree-font] select {\r\n  font-family: var(--dsh-tree-font) !important;\r\n}\r\n\r\nhtml[data-dsh-tree-font] :is(code, pre, kbd, samp, tt),\r\nhtml[data-dsh-tree-font] :is(code, pre, kbd, samp, tt) *,\r\nhtml[data-dsh-tree-font] :is(.cm-editor, .cm-scroller, .monaco-editor, [class*=\"monospace\"], [class*=\"font-mono\"]) {\r\n  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, \"Liberation Mono\", \"Courier New\", monospace !important;\r\n}\r\n\r\n.wc-layer {\r\n  position: fixed;\r\n  inset: 0;\r\n  z-index: 20;\r\n  overflow: hidden;\r\n  pointer-events: none;\r\n  color-scheme: inherit;\r\n}\r\n\r\n.wc-layer .wc-canvas {\r\n  display: block;\r\n  pointer-events: none;\r\n}\r\n\r\n.wc-layer .wc-stage {\r\n  position: absolute;\r\n  inset: 0 0 auto;\r\n  height: 20dvh;\r\n  z-index: 2;\r\n  overflow: hidden;\r\n  pointer-events: none;\r\n}\r\n\r\n.wc-layer .wc-stage-canvas {\r\n  position: absolute;\r\n  inset: 0;\r\n  width: 100%;\r\n  height: 100%;\r\n}\r\n\r\n.wc-layer .wc-rain-wash,\r\n.wc-layer .wc-weather-layer,\r\n.wc-layer .wc-foreground-layer,\r\n.wc-layer .wc-canopy-light-leaves {\r\n  position: absolute;\r\n  inset: 0 0 auto;\r\n  width: 100%;\r\n  height: 70vh;\r\n  z-index: 2;\r\n  pointer-events: none;\r\n}\r\n\r\n.wc-layer .wc-rain-wash {\r\n  height: calc(var(--stage-h, 20dvh) + 120px);\r\n}\r\n\r\n.wc-layer .wc-weather-layer {\r\n  height: 0;\r\n}\r\n\r\n.wc-layer .wc-canopy-light-leaves {\r\n  height: var(--stage-h, 20dvh);\r\n  mix-blend-mode: screen;\r\n}\r\n\r\n/* ── settings section ─────────────────────────────────────────────────────── */\r\n\r\n.wc-settings {\r\n  box-sizing: border-box;\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 12px;\r\n  width: 100%;\r\n  max-width: 720px;\r\n  margin: 0 auto;\r\n  padding: 4px 0 28px;\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 13px;\r\n  line-height: 20px;\r\n}\r\n\r\n.wc-settings *,\r\n.wc-menu * {\r\n  box-sizing: border-box;\r\n}\r\n\r\n.wc-settings .wc-head {\r\n  display: flex;\r\n  align-items: center;\r\n  justify-content: space-between;\r\n  gap: 16px;\r\n  min-height: 28px;\r\n}\r\n\r\n.wc-settings .wc-title {\r\n  margin: 0;\r\n  color: var(--dsw-alias-label-primary);\r\n  font-size: 16px;\r\n  line-height: 24px;\r\n  font-weight: 600;\r\n}\r\n\r\n.wc-layer .wc-scene-badge {\r\n  flex: none;\r\n  padding: 2px 10px;\r\n  border: 1px solid var(--dsw-alias-border-l1);\r\n  border-radius: 999px;\r\n  background: var(--dsw-alias-bg-layer-2);\r\n  color: var(--dsw-alias-label-secondary);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n}\r\n\r\n.wc-settings .wc-card {\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 12px;\r\n  padding: 14px 16px;\r\n  border: 1px solid var(--dsw-alias-border-l1);\r\n  border-radius: 12px;\r\n  background: var(--dsw-alias-bg-layer-1);\r\n}\r\n\r\n.wc-settings .wc-status-card {\r\n  flex-direction: row;\r\n  align-items: center;\r\n  justify-content: space-between;\r\n  gap: 14px;\r\n}\r\n\r\n.wc-settings .wc-status-text {\r\n  min-width: 0;\r\n}\r\n\r\n.wc-settings .wc-headline {\r\n  overflow-wrap: anywhere;\r\n  color: var(--dsw-alias-label-primary);\r\n  font-weight: 600;\r\n}\r\n\r\n.wc-settings .wc-note,\r\n.wc-menu .wc-note {\r\n  margin: 0;\r\n  color: var(--dsw-alias-label-tertiary);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  font-weight: 400;\r\n}\r\n\r\n.wc-settings .wc-card-footnote {\r\n  margin-top: -4px;\r\n}\r\n\r\n.wc-settings .wc-busy-text {\r\n  color: var(--dsw-alias-label-secondary);\r\n}\r\n\r\n.wc-settings .wc-row,\r\n.wc-menu .wc-menu-row {\r\n  display: flex;\r\n  align-items: flex-start;\r\n  justify-content: space-between;\r\n  gap: 16px;\r\n}\r\n\r\n.wc-settings .wc-row-text,\r\n.wc-menu .wc-row-text {\r\n  min-width: 0;\r\n}\r\n\r\n.wc-settings .wc-label,\r\n.wc-menu .wc-label {\r\n  display: block;\r\n  color: var(--dsw-alias-label-primary);\r\n  font-weight: 500;\r\n}\r\n\r\n.wc-settings .wc-divider,\r\n.wc-menu .wc-divider {\r\n  height: 1px;\r\n  margin: 0;\r\n  background: var(--dsw-alias-border-l1);\r\n}\r\n\r\n.wc-settings .wc-between,\r\n.wc-menu .wc-between {\r\n  display: flex;\r\n  align-items: baseline;\r\n  justify-content: space-between;\r\n  gap: 12px;\r\n}\r\n\r\n.wc-settings .wc-scenes,\r\n.wc-menu .wc-scenes {\r\n  display: grid;\r\n  grid-template-columns: repeat(auto-fit, minmax(62px, 1fr));\r\n  gap: 6px;\r\n}\r\n\r\n.wc-settings .wc-scene,\r\n.wc-menu .wc-scene {\r\n  appearance: none;\r\n  min-width: 0;\r\n  height: 32px;\r\n  padding: 0 6px;\r\n  border: 1px solid var(--dsw-alias-border-l1);\r\n  border-radius: 8px;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-secondary);\r\n  font: inherit;\r\n  font-size: 12px;\r\n  line-height: 16px;\r\n  white-space: nowrap;\r\n  cursor: pointer;\r\n  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;\r\n}\r\n\r\n.wc-settings .wc-scene:hover:not(:disabled),\r\n.wc-menu .wc-scene:hover:not(:disabled) {\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n  color: var(--dsw-alias-label-primary);\r\n}\r\n\r\n.wc-settings .wc-scene.is-active,\r\n.wc-menu .wc-scene.is-active {\r\n  border-color: var(--dsw-alias-brand-primary);\r\n  background: var(--dsw-alias-button-ghost-active-fill);\r\n  color: var(--dsw-alias-label-primary);\r\n  font-weight: 600;\r\n}\r\n\r\n.wc-settings .wc-scene:disabled,\r\n.wc-menu .wc-scene:disabled {\r\n  cursor: not-allowed;\r\n  opacity: 0.5;\r\n}\r\n\r\n.wc-settings .wc-scene.is-active:disabled,\r\n.wc-menu .wc-scene.is-active:disabled {\r\n  opacity: 0.82;\r\n}\r\n\r\n.wc-settings .wc-scenes:has(.wc-scene:disabled) .wc-scene:not(.is-active),\r\n.wc-menu .wc-scenes:has(.wc-scene:disabled) .wc-scene:not(.is-active) {\r\n  opacity: 0.42;\r\n}\r\n\r\n.wc-settings .wc-btn {\r\n  appearance: none;\r\n  flex: none;\r\n  min-height: 32px;\r\n  padding: 0 12px;\r\n  border: 1px solid var(--dsw-alias-border-l2);\r\n  border-radius: 8px;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 12px;\r\n  line-height: 16px;\r\n  white-space: nowrap;\r\n  cursor: pointer;\r\n  transition: background-color 0.15s ease, border-color 0.15s ease;\r\n}\r\n\r\n.wc-settings .wc-btn:hover:not(:disabled) {\r\n  border-color: var(--dsw-alias-border-l3);\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n}\r\n\r\n.wc-settings .wc-btn-primary {\r\n  border-color: transparent;\r\n  background: var(--dsw-alias-button-primary-fill);\r\n  color: var(--dsw-alias-label-on-color, #fffdf9);\r\n  font-weight: 500;\r\n}\r\n\r\n.wc-settings .wc-btn-primary:hover:not(:disabled) {\r\n  border-color: transparent;\r\n  background: var(--dsw-alias-button-primary-hover);\r\n}\r\n\r\n.wc-settings .wc-btn-small {\r\n  padding: 0 10px;\r\n}\r\n\r\n.wc-settings .wc-btn:disabled {\r\n  cursor: not-allowed;\r\n  opacity: 0.5;\r\n}\r\n\r\n.wc-toggle {\r\n  appearance: none;\r\n  position: relative;\r\n  flex: none;\r\n  width: 38px;\r\n  height: 22px;\r\n  margin: 0;\r\n  padding: 0;\r\n  border: 0;\r\n  border-radius: 999px;\r\n  background: rgba(127, 127, 127, 0.35);\r\n  background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 32%, transparent);\r\n  cursor: pointer;\r\n  transition: background-color 0.15s ease;\r\n}\r\n\r\n.wc-toggle.is-on {\r\n  background: var(--dsw-alias-button-primary-fill);\r\n}\r\n\r\n.wc-toggle:hover:not(:disabled) {\r\n  filter: brightness(1.06);\r\n}\r\n\r\n.wc-toggle:disabled {\r\n  cursor: not-allowed;\r\n  opacity: 0.5;\r\n}\r\n\r\n.wc-toggle-thumb {\r\n  position: absolute;\r\n  top: 2px;\r\n  left: 2px;\r\n  width: 18px;\r\n  height: 18px;\r\n  border-radius: 50%;\r\n  background: var(--dsw-alias-switch-thumb, #fffdf9);\r\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);\r\n  transition: transform 0.15s ease;\r\n}\r\n\r\n.wc-toggle.is-on .wc-toggle-thumb {\r\n  transform: translateX(16px);\r\n}\r\n\r\n.wc-settings .wc-alert {\r\n  display: flex;\r\n  align-items: center;\r\n  justify-content: space-between;\r\n  gap: 12px;\r\n  padding: 9px 12px;\r\n  border: 1px solid var(--dsw-alias-state-error-primary);\r\n  border-radius: 10px;\r\n  background: rgba(200, 80, 60, 0.08);\r\n  color: var(--dsw-alias-state-error-primary);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n}\r\n\r\n.wc-settings .wc-alert-text {\r\n  min-width: 0;\r\n  overflow-wrap: anywhere;\r\n}\r\n\r\n.wc-settings .wc-inline-error,\r\n.wc-settings .wc-error-note {\r\n  margin: 0;\r\n  color: var(--dsw-alias-state-error-primary);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  overflow-wrap: anywhere;\r\n}\r\n\r\n.wc-settings .wc-card-title {\r\n  margin: 0;\r\n}\r\n\r\n.wc-settings .wc-location-line {\r\n  margin: -2px 0 0;\r\n  color: var(--dsw-alias-label-secondary);\r\n  font-size: 13px;\r\n  line-height: 20px;\r\n}\r\n\r\n.wc-settings .wc-search {\r\n  display: flex;\r\n  flex-wrap: wrap;\r\n  align-items: center;\r\n  gap: 6px;\r\n}\r\n\r\n.wc-settings .wc-input {\r\n  flex: 1 1 142px;\r\n  min-width: 0;\r\n  height: 32px;\r\n  padding: 0 10px;\r\n  border: 1px solid var(--dsw-alias-border-l2);\r\n  border-radius: 8px;\r\n  outline: none;\r\n  background: var(--dsw-alias-bg-base);\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 13px;\r\n  line-height: 20px;\r\n}\r\n\r\n.wc-settings .wc-input::placeholder {\r\n  color: var(--dsw-alias-label-tertiary);\r\n  opacity: 1;\r\n}\r\n\r\n.wc-settings .wc-input:hover:not(:disabled) {\r\n  border-color: var(--dsw-alias-border-l3);\r\n}\r\n\r\n.wc-settings .wc-input:focus {\r\n  border-color: var(--dsw-alias-brand-primary);\r\n}\r\n\r\n.wc-settings .wc-input:disabled {\r\n  opacity: 0.55;\r\n}\r\n\r\n.wc-settings .wc-results {\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 2px;\r\n  max-height: 208px;\r\n  overflow: auto;\r\n  padding: 4px;\r\n  border: 1px solid var(--dsw-alias-border-l1);\r\n  border-radius: 8px;\r\n  background: var(--dsw-alias-bg-base);\r\n}\r\n\r\n.wc-settings .wc-result {\r\n  appearance: none;\r\n  flex: none;\r\n  width: 100%;\r\n  padding: 7px 9px;\r\n  border: 0;\r\n  border-radius: 6px;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  text-align: left;\r\n  cursor: pointer;\r\n}\r\n\r\n.wc-settings .wc-result:hover:not(:disabled),\r\n.wc-settings .wc-result:focus-visible {\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n}\r\n\r\n.wc-settings .wc-result:disabled {\r\n  cursor: not-allowed;\r\n  opacity: 0.5;\r\n}\r\n\r\n.wc-settings .wc-results-note {\r\n  padding: 2px 0;\r\n}\r\n\r\n/* ── context menu ─────────────────────────────────────────────────────────── */\r\n\r\n.wc-layer .wc-menu {\r\n  position: fixed;\r\n  z-index: 100;\r\n  box-sizing: border-box;\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 10px;\r\n  width: 252px;\r\n  max-width: calc(100vw - 16px);\r\n  max-height: calc(100vh - 16px);\r\n  overflow: auto;\r\n  padding: 12px;\r\n  border: 1px solid var(--dsw-alias-border-l2);\r\n  border-radius: 12px;\r\n  background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-overlay, #fffdf9));\r\n  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.22);\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 13px;\r\n  line-height: 20px;\r\n  pointer-events: auto;\r\n  outline: none;\r\n  -webkit-backdrop-filter: blur(18px);\r\n  backdrop-filter: blur(18px);\r\n}\r\n\r\n.wc-menu .wc-menu-head {\r\n  display: flex;\r\n  align-items: center;\r\n  justify-content: space-between;\r\n  gap: 8px;\r\n}\r\n\r\n.wc-menu .wc-menu-title {\r\n  font-size: 13px;\r\n  line-height: 18px;\r\n  font-weight: 600;\r\n}\r\n\r\n.wc-menu .wc-menu-x {\r\n  appearance: none;\r\n  display: grid;\r\n  flex: none;\r\n  place-items: center;\r\n  width: 24px;\r\n  height: 24px;\r\n  padding: 0;\r\n  border: 0;\r\n  border-radius: 6px;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-secondary);\r\n  font: inherit;\r\n  font-size: 18px;\r\n  line-height: 1;\r\n  cursor: pointer;\r\n}\r\n\r\n.wc-menu .wc-menu-x:hover {\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n  color: var(--dsw-alias-label-primary);\r\n}\r\n\r\n.wc-menu .wc-menu-follow-line {\r\n  display: flex;\r\n  align-items: center;\r\n  gap: 4px;\r\n}\r\n\r\n.wc-menu .wc-help {\r\n  appearance: none;\r\n  display: inline-grid;\r\n  flex: none;\r\n  place-items: center;\r\n  width: 16px;\r\n  height: 16px;\r\n  margin: 0;\r\n  padding: 0;\r\n  border: 1px solid var(--dsw-alias-border-l2);\r\n  border-radius: 50%;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-tertiary);\r\n  font: inherit;\r\n  font-size: 10px;\r\n  line-height: 1;\r\n  cursor: pointer;\r\n  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;\r\n}\r\n\r\n.wc-menu .wc-help:hover {\r\n  border-color: var(--dsw-alias-border-l3);\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n  color: var(--dsw-alias-label-primary);\r\n}\r\n\r\n.wc-menu .wc-menu-weather {\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 3px;\r\n  margin-top: -4px;\r\n  padding: 7px 9px;\r\n  border: 1px solid var(--dsw-alias-border-l1);\r\n  border-radius: 8px;\r\n  background: var(--dsw-alias-bg-layer-1);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n}\r\n\r\n.wc-menu .wc-menu-weather-main {\r\n  display: flex;\r\n  flex-wrap: wrap;\r\n  align-items: baseline;\r\n  gap: 2px 6px;\r\n  min-width: 0;\r\n}\r\n\r\n.wc-menu .wc-menu-weather-place {\r\n  color: var(--dsw-alias-label-primary);\r\n  font-weight: 500;\r\n  overflow-wrap: anywhere;\r\n}\r\n\r\n.wc-menu .wc-menu-weather-value {\r\n  color: var(--dsw-alias-label-secondary);\r\n}\r\n\r\n.wc-menu .wc-menu-weather-sun {\r\n  display: flex;\r\n  flex-wrap: wrap;\r\n  gap: 1px 10px;\r\n  color: var(--dsw-alias-label-tertiary);\r\n  font-size: 11px;\r\n  line-height: 16px;\r\n}\r\n\r\n.wc-layer .wc-menu-tooltip {\r\n  position: fixed;\r\n  z-index: 110;\r\n  box-sizing: border-box;\r\n  width: min(288px, calc(100vw - 16px));\r\n  padding: 8px 11px;\r\n  border: 1px solid var(--dsw-alias-border-l3);\r\n  border-radius: 10px;\r\n  background: var(--dsw-alias-toast-bg, rgba(28, 30, 36, 0.94));\r\n  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);\r\n  color: var(--dsw-alias-toast-label, #fffdf9);\r\n  font: inherit;\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  overflow-wrap: anywhere;\r\n  pointer-events: none;\r\n}\r\n\r\n.wc-layer .wc-menu-tooltip.is-above {\r\n  transform: translateY(-100%);\r\n}\r\n\r\n.wc-menu .wc-menu-error {\r\n  margin: 0;\r\n  color: var(--dsw-alias-state-error-primary);\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  overflow-wrap: anywhere;\r\n}\r\n\r\n.wc-menu .wc-actions {\r\n  display: flex;\r\n  flex-direction: column;\r\n  gap: 2px;\r\n}\r\n\r\n.wc-menu .wc-action {\r\n  appearance: none;\r\n  width: 100%;\r\n  padding: 7px 8px;\r\n  border: 0;\r\n  border-radius: 6px;\r\n  background: transparent;\r\n  color: var(--dsw-alias-label-primary);\r\n  font: inherit;\r\n  font-size: 13px;\r\n  line-height: 18px;\r\n  text-align: left;\r\n  cursor: pointer;\r\n}\r\n\r\n.wc-menu .wc-action:hover:not(:disabled) {\r\n  background: var(--dsw-alias-interactive-bg-hover);\r\n}\r\n\r\n.wc-menu .wc-action:disabled {\r\n  cursor: not-allowed;\r\n  opacity: 0.5;\r\n}\r\n\r\n/* ── tree placement frame ─────────────────────────────────────────────────── */\r\n\r\n.wc-layer .wc-adjust-box {\r\n  position: absolute;\r\n  z-index: 90;\r\n  box-sizing: border-box;\r\n  border: 1.5px solid var(--dsw-alias-button-primary-fill, #4c8dff);\r\n  background: rgba(76, 141, 255, 0.04);\r\n  cursor: move;\r\n  pointer-events: auto;\r\n  touch-action: none;\r\n  user-select: none;\r\n}\r\n\r\n.wc-layer .wc-adjust-label {\r\n  position: absolute;\r\n  top: -30px;\r\n  left: 0;\r\n  max-width: 100%;\r\n  padding: 3px 8px;\r\n  border-radius: 6px;\r\n  background: rgba(18, 22, 30, 0.78);\r\n  color: #fff;\r\n  font-size: 12px;\r\n  line-height: 18px;\r\n  white-space: nowrap;\r\n  overflow: hidden;\r\n  text-overflow: ellipsis;\r\n  pointer-events: none;\r\n}\r\n\r\n.wc-layer .wc-adjust-label.is-below {\r\n  top: auto;\r\n  bottom: -30px;\r\n}\r\n\r\n.wc-layer .wc-adjust-handle {\r\n  position: absolute;\r\n  box-sizing: border-box;\r\n  width: 14px;\r\n  height: 14px;\r\n  border: 2px solid var(--dsw-alias-button-primary-fill, #4c8dff);\r\n  border-radius: 3px;\r\n  background: #fff;\r\n  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.28);\r\n  touch-action: none;\r\n}\r\n\r\n.wc-layer .wc-adjust-nw {\r\n  top: 0;\r\n  left: 0;\r\n  transform: translate(-50%, -50%);\r\n  cursor: nwse-resize;\r\n}\r\n\r\n.wc-layer .wc-adjust-ne {\r\n  top: 0;\r\n  right: 0;\r\n  transform: translate(50%, -50%);\r\n  cursor: nesw-resize;\r\n}\r\n\r\n.wc-layer .wc-adjust-sw {\r\n  bottom: 0;\r\n  left: 0;\r\n  transform: translate(-50%, 50%);\r\n  cursor: nesw-resize;\r\n}\r\n\r\n.wc-layer .wc-adjust-se {\r\n  right: 0;\r\n  bottom: 0;\r\n  transform: translate(50%, 50%);\r\n  cursor: nwse-resize;\r\n}\r\n\r\n/* keyboard focus: only on keyboard-style interaction, never on pointer clicks */\r\n.wc-settings button:focus-visible,\r\n.wc-menu button:focus-visible,\r\n.wc-settings .wc-result:focus-visible {\r\n  outline: 2px solid var(--dsw-alias-button-primary-fill);\r\n  outline-offset: 2px;\r\n}\r\n\r\n.wc-menu:focus-visible {\r\n  outline: none;\r\n}\r\n\r\n@media (max-width: 420px) {\r\n  .wc-settings .wc-status-card {\r\n    align-items: flex-start;\r\n  }\r\n\r\n  .wc-settings .wc-card {\r\n    padding: 12px;\r\n  }\r\n\r\n  .wc-settings .wc-scenes {\r\n    grid-template-columns: repeat(3, minmax(0, 1fr));\r\n  }\r\n}\r\n\r\n@media (prefers-reduced-motion: reduce) {\r\n  .wc-layer *,\r\n  .wc-settings * {\r\n    transition-duration: 0.01ms !important;\r\n  }\r\n}\r\n";

    const NS = 'dsh-tree'
    const PLUGIN_ID = 'dsh-tree'
    const STYLE_ID = 'dsh-tree-style'

    function resolveRootUrl() {
      const url = new URL(document.baseURI)
      if (!url.pathname.endsWith('/')) url.pathname = url.pathname.replace(/[^/]*$/, '')
      url.search = ''
      url.hash = ''
      return new URL('dsh-tree/', url)
    }

    const ROOT_URL = resolveRootUrl()
    const API_ROOT = new URL('api/', ROOT_URL).href
    const ASSET_BASE = new URL('assets/', ROOT_URL).href
    const REQUEST_TIMEOUT_MS = 45_000
    let requestTimeoutMessage = 'The request timed out. Please try again.'
    const NOTICE_KEYS = new Map([
      ['天气更新失败，正在显示上次缓存的数据', 'noticeStale'],
      ['自动定位失败，稍后会自动重试', 'noticeAutoLocation'],
      ['天气暂时无法获取，稍后会自动重试', 'noticeWeather'],
    ])

    const STRINGS = {
      zh: {
        'nav': '一棵树',
        'loading': '正在读取天气…',
        'loadFailed': '天气数据读取失败',
        'requestTimeout': '请求超时，请稍后重试',
        'noticeStale': '天气更新失败，正在显示上次缓存的数据',
        'noticeAutoLocation': '自动定位失败，稍后会自动重试',
        'noticeWeather': '天气暂时无法获取，稍后会自动重试',
        'retry': '重试',
        'refresh': '刷新',
        'refreshing': '刷新中…',
        'updatedAt': '更新于 {time}',
        'notUpdated': '尚未取得天气',
        'stale': '暂时显示上一次的天气数据。',
        'noWeatherData': '暂无实况天气',
        'noLocationShort': '未选择城市',
        'scene': '场景',
        'sceneAuto': '由实况决定',
        'scene.clear': '晴朗',
        'scene.rain': '下雨',
        'scene.snow': '下雪',
        'scene.dusk': '晚霞',
        'scene.night': '月夜',
        'appearance': '外观模式',
        'appearanceLight': '浅色',
        'appearanceDark': '深色',
        'appearanceNight': '月夜固定为深色',
        'tree': '树种',
        'tree.maple': '秋枫',
        'tree.bamboo': '青竹',
        'follow': '跟随实况',
        'followNote': '按实况天气和当地昼夜自动切景；关闭后可手动选景。',
        'followHelp': '跟随实况说明',
        'sunriseAt': '日出 {time}',
        'sunsetAt': '日落 {time}',
        'sunTimesUnavailable': '暂无日出日落时间',
        'showTree': '显示一棵树',
        'showTreeNote': '仅隐藏树，界面配色不受影响。',
        'font': '界面字体',
        'font.default': '默认',
        'font.serif': '宋体',
        'font.kai': '楷体',
        'font.custom': '自定义',
        'customFontPlaceholder': '输入本机字体名，如 思源宋体',
        'apply': '应用',
        'city': '城市与天气',
        'searchPlaceholder': '输入城市名',
        'search': '搜索',
        'searching': '搜索中…',
        'autoLocate': '自动定位',
        'locating': '定位中…',
        'noLocation': '还没有位置。请搜索城市，或使用自动定位。',
        'chooseCity': '选择城市',
        'noResults': '没有找到匹配的城市。',
        'autoLocateNote': '自动定位根据网络 IP 估算，可能不够精确。',
        'saving': '保存中…',
        'savingCity': '正在切换城市…',
        'treeUnavailable': '树暂时未能显示，天气与配色仍可使用。',
        'close': '关闭',
        'adjustTree': '调整位置和大小',
        'finishAdjust': '完成调整',
        'resetTreeLayout': '恢复默认位置和大小',
        'adjustHint': '拖动移动 · 拖四角缩放 · Esc 完成',
      },
      en: {
        'nav': 'dsh-tree',
        'loading': 'Reading the weather…',
        'loadFailed': 'Weather data is unavailable',
        'requestTimeout': 'The request timed out. Please try again.',
        'noticeStale': 'Weather update failed; showing the cached weather.',
        'noticeAutoLocation': 'Automatic location failed; it will retry automatically.',
        'noticeWeather': 'Weather is temporarily unavailable; it will retry automatically.',
        'retry': 'Retry',
        'refresh': 'Refresh',
        'refreshing': 'Refreshing…',
        'updatedAt': 'Updated {time}',
        'notUpdated': 'No weather fetched yet',
        'stale': 'Showing the previous weather for now.',
        'noWeatherData': 'No live weather',
        'noLocationShort': 'No city selected',
        'scene': 'Scene',
        'sceneAuto': 'Follows live conditions',
        'scene.clear': 'Clear',
        'scene.rain': 'Rain',
        'scene.snow': 'Snow',
        'scene.dusk': 'Dusk',
        'scene.night': 'Moonlit night',
        'appearance': 'Appearance',
        'appearanceLight': 'Light',
        'appearanceDark': 'Dark',
        'appearanceNight': 'Moonlit night stays dark',
        'tree': 'Tree',
        'tree.maple': 'Maple',
        'tree.bamboo': 'Bamboo',
        'follow': 'Follow live weather',
        'followNote': 'Switch scenes automatically from live weather and local daylight. Turn it off to choose a scene yourself.',
        'followHelp': 'About following live weather',
        'sunriseAt': 'Sunrise {time}',
        'sunsetAt': 'Sunset {time}',
        'sunTimesUnavailable': 'Sunrise and sunset unavailable',
        'showTree': 'Show tree',
        'showTreeNote': 'Hides the tree only; interface colors stay the same.',
        'font': 'Interface font',
        'font.default': 'Default',
        'font.serif': 'Serif',
        'font.kai': 'Kai',
        'font.custom': 'Custom',
        'customFontPlaceholder': 'Local font name, e.g. Songti SC',
        'apply': 'Apply',
        'city': 'City & weather',
        'searchPlaceholder': 'Type a city name',
        'search': 'Search',
        'searching': 'Searching…',
        'autoLocate': 'Locate me',
        'locating': 'Locating…',
        'noLocation': 'No location yet. Search for a city or use automatic location.',
        'chooseCity': 'Choose a city',
        'noResults': 'No matching city found.',
        'autoLocateNote': 'Automatic location uses your network IP and may be approximate.',
        'saving': 'Saving…',
        'savingCity': 'Switching city…',
        'treeUnavailable': 'The tree could not be displayed; weather and colors still work.',
        'close': 'Close',
        'adjustTree': 'Adjust position & size',
        'finishAdjust': 'Done adjusting',
        'resetTreeLayout': 'Reset position & size',
        'adjustHint': 'Drag to move · corners to resize · Esc to finish',
      },
    }

    // v2 stores nx against the main conversation column instead of the whole
    // viewport, so an older saved position would land in the wrong place.
    const TREE_LAYOUT_KEY = 'dsh-tree:tree-layout:v2'
    function clampNumber(value, min, max) {
      return Math.max(min, Math.min(max, value))
    }
    function readTreeLayout() {
      try {
        const raw = window.localStorage.getItem(TREE_LAYOUT_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object') return null
        const scale = Number(parsed.scale)
        const nx = Number(parsed.nx)
        const ny = Number(parsed.ny)
        if (!Number.isFinite(scale) || !Number.isFinite(nx) || !Number.isFinite(ny)) return null
        return {
          scale: clampNumber(scale, 0.45, 2.4),
          nx: clampNumber(nx, 0, 1),
          ny: clampNumber(ny, 0, 1),
        }
      } catch (error) {
        return null
      }
    }
    function writeTreeLayout(layout) {
      try { window.localStorage.setItem(TREE_LAYOUT_KEY, JSON.stringify(layout)) } catch (error) { /* storage unavailable */ }
    }
    function clearTreeLayout() {
      try { window.localStorage.removeItem(TREE_LAYOUT_KEY) } catch (error) { /* storage unavailable */ }
    }
    function layoutFromFrame(frame) {
      const areaLeft = Number.isFinite(frame.areaLeft) ? frame.areaLeft : 0
      const areaWidth = Number.isFinite(frame.areaWidth) ? frame.areaWidth : frame.viewportWidth
      const maxX = areaWidth - frame.width
      const maxY = frame.viewportHeight - frame.height
      return {
        scale: frame.scale,
        nx: maxX > 0 ? clampNumber((frame.x - areaLeft) / maxX, 0, 1) : 0,
        ny: maxY > 0 ? clampNumber(frame.y / maxY, 0, 1) : 0,
      }
    }
    // The tree belongs to the main conversation column, not the window: find
    // that column from the host layout (rightbar's previous sibling).
    function findMainColumn(host) {
      if (!host || typeof host.closest !== 'function') return null
      const overlay = host.closest('[data-shell-overlay]')
      const frame = overlay && overlay.parentElement
      if (!frame) return null
      const rightbar = frame.querySelector(':scope > [data-rightbar-col]')
      return rightbar ? rightbar.previousElementSibling : null
    }

    function errorMessage(error) {
      if (error && typeof error.message === 'string' && error.message) return error.message
      return String(error)
    }

    async function requestApi(pathname, options) {
      const settings = options || {}
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      const init = {
        method: settings.method || 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
      if (settings.body !== undefined) {
        init.headers['Content-Type'] = 'application/json'
        init.body = JSON.stringify(settings.body)
      }
      let response
      let text
      try {
        response = await fetch(new URL(pathname, API_ROOT).href, init)
        text = await response.text()
      } catch (error) {
        if (error && error.name === 'AbortError') throw new Error(requestTimeoutMessage)
        throw new Error(errorMessage(error))
      } finally {
        clearTimeout(timeout)
      }
      let payload = null
      if (text) {
        try { payload = JSON.parse(text) } catch (error) { payload = null }
      }
      if (!response.ok) {
        const message = payload && payload.error && payload.error.message
          ? payload.error.message
          : 'HTTP ' + response.status
        const failure = new Error(message)
        failure.status = response.status
        throw failure
      }
      return payload
    }

    async function searchCities(query) {
      const payload = await requestApi('search?q=' + encodeURIComponent(query))
      return payload && Array.isArray(payload.results) ? payload.results : []
    }

    function createStore() {
      let snapshot = Object.freeze({
        state: null,
        loading: true,
        busy: null,
        error: null,
        treeError: null,
      })
      let disposed = false
      let queue = Promise.resolve()
      const listeners = new Set()

      function set(patch) {
        if (disposed) return
        snapshot = Object.freeze(Object.assign({}, snapshot, patch))
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (error) { console.error('[dsh-tree] subscriber failed', error) }
        }
      }

      function subscribe(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      }

      function enqueue(task) {
        const next = queue.then(task, task)
        queue = next.catch(() => {})
        return next
      }

      async function runMutation(busy, run) {
        return enqueue(async () => {
          set({ busy, error: null })
          try {
            const state = await run()
            set({ state, busy: null })
            return state
          } catch (error) {
            set({ busy: null, error: errorMessage(error) })
            return null
          }
        })
      }

      function load() {
        return enqueue(async () => {
          set({ loading: true, error: null })
          try {
            const state = await requestApi('state')
            set({ state, loading: false })
            return state
          } catch (error) {
            set({ loading: false, error: errorMessage(error) })
            return null
          }
        })
      }

      function reload() {
        return enqueue(async () => {
          try {
            const state = await requestApi('state')
            set({ state, error: null })
            return state
          } catch (error) {
            set({ error: errorMessage(error) })
            return null
          }
        })
      }

      return {
        getSnapshot() { return snapshot },
        subscribe,
        load,
        reload,
        retry: load,
        setPreferences(patch) {
          return runMutation('preferences', () => requestApi('preferences', { method: 'POST', body: patch }))
        },
        chooseCity(city) {
          return runMutation('city', () => requestApi('city', { method: 'POST', body: { city } }))
        },
        useAutoLocation() {
          return runMutation('auto', () => requestApi('city', { method: 'POST', body: { auto: true } }))
        },
        refresh() {
          return runMutation('refresh', () => requestApi('refresh', { method: 'POST', body: {} }))
        },
        setTreeError(message) {
          if (snapshot.treeError === message) return
          set({ treeError: message })
        },
        poke() { set({}) },
        dispose() {
          disposed = true
          listeners.clear()
        },
      }
    }

    function formatClock(timestamp, timeZone) {
      try {
        const options = { hour: '2-digit', minute: '2-digit' }
        if (timeZone) options.timeZone = timeZone
        return new Intl.DateTimeFormat(undefined, options).format(new Date(timestamp))
      } catch (error) {
        const date = new Date(timestamp)
        return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
      }
    }

    function locationLabel(location, t) {
      if (!location || !location.name) return t('noLocation')
      const region = location.region && location.region !== location.name ? location.region : ''
      return region ? location.name + ' · ' + region : location.name
    }

    function busyLabel(busy, t) {
      if (busy === 'city') return t('savingCity')
      if (busy === 'auto') return t('locating')
      if (busy === 'refresh') return t('refreshing')
      if (busy === 'preferences') return t('saving')
      return ''
    }

    const TREES = ['maple', 'bamboo']
    const FONTS = ['default', 'serif', 'kai', 'custom']
    const FONT_STACKS = {
      serif: "'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif CJK SC', 'Songti SC', 'STSong', 'SimSun', 'NSimSun', Georgia, serif",
      kai: "'LXGW WenKai', 'LXGW WenKai Screen', 'Kaiti SC', 'STKaiti', 'KaiTi', 'FangSong', serif",
    }

    function sanitizeCustomFontName(raw) {
      if (typeof raw !== 'string') return ''
      return raw.replace(/[;{}<>\\"'`\u0000-\u001f\u007f]/g, '').trim().slice(0, 80)
    }

    function resolveFontStack(font, customFont) {
      if (font === 'serif') return FONT_STACKS.serif
      if (font === 'kai') return FONT_STACKS.kai
      if (font === 'custom') {
        const safe = sanitizeCustomFontName(customFont)
        return safe ? `"${safe}", ${FONT_STACKS.serif}` : null
      }
      return null
    }

    function fontName(font, t) {
      return t('font.' + (FONTS.includes(font) ? font : 'serif'))
    }

    function sceneName(scene, t) {
      return t('scene.' + (SCENES.includes(scene) ? scene : 'clear'))
    }

    function treeName(tree, t) {
      return t('tree.' + (TREES.includes(tree) ? tree : 'maple'))
    }

    function storeSignature(city, index) {
      return [city && city.name, city && city.region, city && city.country, city && city.latitude, city && city.longitude, index].join('|')
    }

    function cityLine(city) {
      const parts = []
      if (city.name) parts.push(city.name)
      if (city.region && city.region !== city.name) parts.push(city.region)
      else if (city.country && city.country !== city.name) parts.push(city.country)
      return parts.join(' · ')
    }

    function useSnapshot(rt) {
      const [snapshot, setSnapshot] = useState(() => rt.store.getSnapshot())
      useEffect(() => rt.store.subscribe(() => setSnapshot(rt.store.getSnapshot())), [])
      return snapshot
    }

    function Toggle({ checked, onChange, labelId, disabled }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked,
        'aria-labelledby': labelId,
        className: 'wc-toggle' + (checked ? ' is-on' : ''),
        disabled: Boolean(disabled),
        onClick: () => { if (!disabled) onChange(!checked) },
      }, h('span', { className: 'wc-toggle-thumb' }))
    }

    function TreeButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('tree') },
        TREES.map((tree) => h('button', {
          key: tree,
          type: 'button',
          className: 'wc-scene' + (value === tree ? ' is-active' : ''),
          'aria-pressed': value === tree,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(tree) },
        }, treeName(tree, t))))
    }

    function FontButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('font') },
        FONTS.map((font) => h('button', {
          key: font,
          type: 'button',
          className: 'wc-scene' + (value === font ? ' is-active' : ''),
          'aria-pressed': value === font,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(font) },
        }, fontName(font, t))))
    }

    function SceneButtons({ t, value, disabled, onChange }) {
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('scene') },
        SCENES.map((scene) => h('button', {
          key: scene,
          type: 'button',
          className: 'wc-scene' + (value === scene ? ' is-active' : ''),
          'aria-pressed': value === scene,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled) onChange(scene) },
        }, sceneName(scene, t))))
    }

    function AppearanceButtons({ t, value, disabled, onChange }) {
      const choices = [
        ['light', t('appearanceLight')],
        ['dark', t('appearanceDark')],
      ]
      return h('div', { className: 'wc-scenes', role: 'group', 'aria-label': t('appearance') },
        choices.map(([id, label]) => h('button', {
          key: id,
          type: 'button',
          className: 'wc-scene' + (value === id ? ' is-active' : ''),
          'aria-pressed': value === id,
          disabled: Boolean(disabled),
          onClick: () => { if (!disabled && value !== id) onChange(id) },
        }, label)))
    }

    function SettingsSection({ rt }) {
      const snapshot = useSnapshot(rt)
      const t = rt.t
      const state = snapshot.state
      const busy = Boolean(snapshot.busy)
      const controlsDisabled = !state || busy
      const preferences = state ? state.preferences : { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' }
      const selectedTree = TREES.includes(preferences.tree) ? preferences.tree : 'maple'
      const selectedFont = FONTS.includes(preferences.font) ? preferences.font : 'serif'
      const selectedScene = state ? (preferences.follow ? state.resolvedScene : preferences.scene) : 'clear'
      const [customFontDraft, setCustomFontDraft] = useState(preferences.customFont || '')
      useEffect(() => {
        setCustomFontDraft(preferences.customFont || '')
      }, [preferences.customFont])
      const [query, setQuery] = useState('')
      const [results, setResults] = useState(null)
      const [searching, setSearching] = useState(false)
      const [searchError, setSearchError] = useState(null)
      const searchSeq = useRef(0)

      async function onSubmit(event) {
        event.preventDefault()
        const q = query.trim()
        if (!q || searching || busy) return
        const seq = ++searchSeq.current
        setSearching(true)
        setSearchError(null)
        try {
          const cities = await searchCities(q)
          if (searchSeq.current !== seq) return
          setResults(cities)
        } catch (error) {
          if (searchSeq.current !== seq) return
          setResults(null)
          setSearchError(errorMessage(error))
        } finally {
          if (searchSeq.current === seq) setSearching(false)
        }
      }

      function pickCity(city) {
        const seq = ++searchSeq.current
        setSearching(false)
        setSearchError(null)
        void rt.store.chooseCity(city).then((next) => {
          if (searchSeq.current !== seq) return
          if (next) {
            setResults(null)
            setQuery('')
          }
        })
      }

      function locate() {
        searchSeq.current += 1
        setSearching(false)
        setSearchError(null)
        setResults(null)
        setQuery('')
        void rt.store.useAutoLocation()
      }

      let headline
      if (!state) headline = snapshot.loading ? t('loading') : t('loadFailed')
      else if (!state.location) headline = t('noLocationShort')
      else {
        const parts = [locationLabel(state.location, t)]
        if (state.weather) {
          const temperature = typeof state.weather.temperature === 'number'
            ? ' ' + Math.round(state.weather.temperature) + '°C'
            : ''
          parts.push((state.weather.label || t('noWeatherData')) + temperature)
        } else {
          parts.push(t('noWeatherData'))
        }
        headline = parts.join(' · ')
      }

      const notes = []
      if (state && state.notice) notes.push(t(NOTICE_KEYS.get(state.notice) || state.notice))
      else if (state && state.dataStatus === 'stale') notes.push(t('stale'))
      if (state && state.weather && Number.isFinite(state.weather.fetchedAt)) {
        notes.push(t('updatedAt', { time: formatClock(state.weather.fetchedAt) }))
      } else if (state) notes.push(t('notUpdated'))

      const busyText = busyLabel(snapshot.busy, t)

      return h('section', { className: 'wc-settings', 'aria-labelledby': 'wc-settings-title' }, [
        h('div', { className: 'wc-head' }, [
          h('h2', { id: 'wc-settings-title', className: 'wc-title' }, t('nav')),
          h('span', { className: 'wc-scene-badge' }, sceneName(selectedScene, t)),
        ]),
        snapshot.error ? h('div', { className: 'wc-alert', role: 'alert' }, [
          h('span', { className: 'wc-alert-text' }, snapshot.error),
          !state ? h('button', {
            type: 'button',
            className: 'wc-btn wc-btn-small',
            disabled: snapshot.loading || busy,
            onClick: () => { void rt.store.retry() },
          }, t('retry')) : null,
        ]) : null,
        snapshot.treeError ? h('p', { className: 'wc-note wc-error-note' }, t('treeUnavailable')) : null,
        h('div', { className: 'wc-card wc-status-card' }, [
          h('div', { className: 'wc-status-text' }, [
            h('div', { className: 'wc-headline', 'aria-live': 'polite' }, headline),
            notes.length ? h('p', { className: 'wc-note' }, notes.join(' · ')) : null,
            busyText ? h('p', { className: 'wc-note wc-busy-text' }, busyText) : null,
          ]),
          h('button', {
            type: 'button',
            className: 'wc-btn wc-btn-small',
            disabled: !state || busy,
            onClick: () => { void rt.store.refresh() },
          }, snapshot.busy === 'refresh' ? t('refreshing') : t('refresh')),
        ]),
        h('div', { className: 'wc-card' }, [
          h('span', { className: 'wc-label' }, t('tree')),
          h(TreeButtons, {
            t,
            value: selectedTree,
            disabled: controlsDisabled,
            onChange: (tree) => { void rt.store.setPreferences({ tree }) },
          }),
          h('div', { className: 'wc-divider' }),
          h('div', { className: 'wc-row' }, [
            h('div', { className: 'wc-row-text' }, [
              h('span', { id: 'wc-follow-label', className: 'wc-label' }, t('follow')),
              h('p', { className: 'wc-note' }, t('followNote')),
            ]),
            h(Toggle, {
              checked: preferences.follow,
              labelId: 'wc-follow-label',
              disabled: controlsDisabled,
              onChange: (next) => { void rt.store.setPreferences({ follow: next }) },
            }),
          ]),
          h('div', { className: 'wc-divider' }),
          h('div', { className: 'wc-between' }, [
            h('span', { className: 'wc-label' }, t('scene')),
            state && preferences.follow ? h('span', { className: 'wc-note' }, t('sceneAuto')) : null,
          ]),
          h(SceneButtons, {
            t,
            value: selectedScene,
            disabled: controlsDisabled || preferences.follow,
            onChange: (scene) => { void rt.store.setPreferences({ scene }) },
          }),
        ]),
        h('div', { className: 'wc-card' }, [
          h('div', { className: 'wc-row' }, [
            h('div', { className: 'wc-row-text' }, [
              h('span', { id: 'wc-show-tree-label', className: 'wc-label' }, t('showTree')),
              h('p', { className: 'wc-note' }, t('showTreeNote')),
            ]),
            h(Toggle, {
              checked: preferences.showTree !== false,
              labelId: 'wc-show-tree-label',
              disabled: controlsDisabled,
              onChange: (next) => { void rt.store.setPreferences({ showTree: next }) },
            }),
          ]),
          h('div', { className: 'wc-divider' }),
          h('span', { className: 'wc-label' }, t('font')),
          h(FontButtons, {
            t,
            value: selectedFont,
            disabled: controlsDisabled,
            onChange: (font) => { void rt.store.setPreferences({ font }) },
          }),
          selectedFont === 'custom' ? h('form', {
            className: 'wc-search',
            onSubmit: (event) => {
              event.preventDefault()
              if (controlsDisabled) return
              const next = sanitizeCustomFontName(customFontDraft)
              setCustomFontDraft(next)
              void rt.store.setPreferences({ font: 'custom', customFont: next })
            },
          }, [
            h('input', {
              type: 'text',
              className: 'wc-input',
              value: customFontDraft,
              placeholder: t('customFontPlaceholder'),
              'aria-label': t('customFontPlaceholder'),
              autoComplete: 'off',
              spellCheck: false,
              maxLength: 80,
              disabled: controlsDisabled,
              onChange: (event) => setCustomFontDraft(event.target.value),
            }),
            h('button', {
              type: 'submit',
              className: 'wc-btn wc-btn-primary',
              disabled: controlsDisabled,
            }, t('apply')),
          ]) : null,
        ]),
        h('div', { className: 'wc-card' }, [
          h('h3', { className: 'wc-label wc-card-title' }, t('city')),
          h('p', { className: 'wc-location-line' }, state && state.location ? locationLabel(state.location, t) : t('noLocation')),
          h('form', { className: 'wc-search', role: 'search', onSubmit }, [
            h('input', {
              type: 'search',
              className: 'wc-input',
              value: query,
              placeholder: t('searchPlaceholder'),
              'aria-label': t('searchPlaceholder'),
              autoComplete: 'off',
              spellCheck: false,
              enterKeyHint: 'search',
              disabled: !state || busy,
              onChange: (event) => { setQuery(event.target.value); setSearchError(null) },
            }),
            h('button', {
              type: 'submit',
              className: 'wc-btn wc-btn-primary',
              disabled: !state || busy || searching || !query.trim(),
            }, searching ? t('searching') : t('search')),
            h('button', {
              type: 'button',
              className: 'wc-btn',
              disabled: !state || busy || searching,
              onClick: locate,
            }, snapshot.busy === 'auto' ? t('locating') : t('autoLocate')),
          ]),
          searchError ? h('p', { className: 'wc-inline-error', role: 'alert' }, searchError) : null,
          results !== null ? (results.length === 0
            ? h('p', { className: 'wc-note wc-results-note' }, t('noResults'))
            : h('div', { className: 'wc-results', role: 'group', 'aria-label': t('chooseCity') },
              results.map((city, index) => h('button', {
                key: storeSignature(city, index),
                type: 'button',
                className: 'wc-result',
                disabled: busy || searching,
                onClick: () => pickCity(city),
              }, cityLine(city))))) : null,
          h('p', { className: 'wc-note wc-card-footnote' }, t('autoLocateNote')),
        ]),
      ])
    }

    function createEnvironment(host) {
      const realDocument = document
      const elements = new Map()

      function remember(name, element) {
        elements.set(name, element)
        return element
      }

      function canvasFor(name, className) {
        const node = realDocument.createElement('canvas')
        node.className = className
        node.setAttribute('aria-hidden', 'true')
        return remember(name, node)
      }

      const rainWash = canvasFor('rain-wash', 'wc-canvas wc-rain-wash')
      const stage = realDocument.createElement('div')
      stage.className = 'wc-stage'
      remember('stage', stage)
      const air = canvasFor('air', 'wc-canvas wc-stage-canvas')
      const lightAir = canvasFor('canopy-light-air', 'wc-canvas wc-stage-canvas')
      const tree = canvasFor('tree', 'wc-canvas wc-stage-canvas')
      stage.appendChild(air)
      stage.appendChild(lightAir)
      stage.appendChild(tree)
      const foregroundLayer = canvasFor('foreground-layer', 'wc-canvas wc-foreground-layer')
      const lightLeaves = canvasFor('canopy-light-leaves', 'wc-canvas wc-canopy-light-leaves')
      const weatherLayer = canvasFor('weather-layer', 'wc-canvas wc-weather-layer')
      host.appendChild(rainWash)
      host.appendChild(stage)
      host.appendChild(foregroundLayer)
      host.appendChild(lightLeaves)
      host.appendChild(weatherLayer)

      // The preview's controls are not shown in the plugin, but the canvas
      // program still reads and writes their values while it paints. Real
      // detached elements give it the same behaviour without adding any UI.
      function control(name, tag, read, write) {
        const node = realDocument.createElement(tag)
        if (read) read(node)
        remember(name, node)
        if (write) write(node)
        return node
      }
      control('light', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('foreground', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('repeat', 'input', (node) => { node.type = 'checkbox'; node.checked = false })
      control('detail', 'input', (node) => { node.type = 'checkbox'; node.checked = true })
      control('guide', 'input', (node) => { node.type = 'checkbox'; node.checked = false })
      control('pause', 'button')
      control('replay', 'button')
      control('theme', 'button')
      control('seek', 'input', (node) => { node.type = 'range' })
      control('seek-value', 'output')
      control('status', 'span')
      control('light-option', 'div')
      control('size', 'input', (node) => { node.type = 'range'; node.value = '2' })
      control('size-value', 'output')

      const fakeDocument = {
        documentElement: realDocument.documentElement,
        get hidden() { return realDocument.hidden },
        getElementById(id) { return elements.get(id) || null },
        querySelector() { return null },
        querySelectorAll() { return [] },
        createElement(tag) { return realDocument.createElement(tag) },
      }

      return {
        window,
        document: fakeDocument,
        matchMedia: window.matchMedia.bind(window),
        Image: window.Image,
        requestAnimationFrame: (callback) => window.requestAnimationFrame(callback),
        cancelAnimationFrame: (id) => window.cancelAnimationFrame(id),
        assetBase: ASSET_BASE,
        cleanup() {
          try { host.replaceChildren() } catch (error) { /* the view may already be gone */ }
          try { delete realDocument.documentElement.dataset.weather } catch (error) { /* noop */ }
          try { realDocument.documentElement.style.removeProperty('--stage-h') } catch (error) { /* noop */ }
          elements.clear()
        },
      }
    }

    function ContextMenu({ rt, snapshot, t, menu, close, adjusting, onAdjust, onReset, onFinish }) {
      const ref = useRef(null)
      const helpRef = useRef(null)
      const [position, setPosition] = useState({ left: menu.x, top: menu.y })
      const [helpTooltip, setHelpTooltip] = useState(null)
      const state = snapshot.state
      const busy = Boolean(snapshot.busy)
      const controlsDisabled = !state || busy
      const preferences = state ? state.preferences : { follow: true, scene: 'clear', showTree: true, tree: 'maple', font: 'serif', customFont: '' }
      const selectedTree = TREES.includes(preferences.tree) ? preferences.tree : 'maple'
      const selectedScene = state ? (preferences.follow ? state.resolvedScene : preferences.scene) : 'clear'
      const nightLocked = selectedScene === 'night'
      const colorScheme = nightLocked ? 'dark' : (rt.colorScheme || 'light')

      useLayoutEffect(() => {
        const node = ref.current
        if (!node) return
        const width = node.offsetWidth || 248
        const height = node.offsetHeight || 320
        setPosition({
          left: Math.max(8, Math.min(menu.x, window.innerWidth - width - 8)),
          top: Math.max(8, Math.min(menu.y, window.innerHeight - height - 8)),
        })
        node.focus({ preventScroll: true })
      }, [menu])

      useEffect(() => {
        function onPointerDown(event) {
          if (ref.current && !ref.current.contains(event.target)) close()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') { event.preventDefault(); close() }
        }
        function onBlur() { close() }
        function onResize() { close() }
        function onScroll(event) {
          if (ref.current && event.target instanceof Node && ref.current.contains(event.target)) {
            setHelpTooltip(null)
            return
          }
          close()
        }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('blur', onBlur)
        window.addEventListener('resize', onResize)
        window.addEventListener('scroll', onScroll, true)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('blur', onBlur)
          window.removeEventListener('resize', onResize)
          window.removeEventListener('scroll', onScroll, true)
        }
      }, [close])

      function changeScene(scene) {
        void rt.store.setPreferences({ scene })
      }

      function showFollowTooltip() {
        const node = helpRef.current
        if (!node) return
        const rect = node.getBoundingClientRect()
        const above = rect.bottom + 92 > window.innerHeight
        setHelpTooltip({
          left: Math.min(Math.max(8, rect.left - 8), Math.max(8, window.innerWidth - 296)),
          top: above ? rect.top - 8 : rect.bottom + 8,
          above,
        })
      }

      function hideFollowTooltip() {
        setHelpTooltip(null)
      }

      const location = state && state.location
      const weather = state && state.weather
      let weatherSummary = null
      if (state) {
        let condition = t('noWeatherData')
        if (weather) {
          const parts = []
          if (weather.label) parts.push(weather.label)
          if (Number.isFinite(weather.temperature)) parts.push(Math.round(weather.temperature) + '°C')
          if (parts.length) condition = parts.join(' ')
        }
        const hasSun = Boolean(location && state.sun
          && Number.isFinite(state.sun.sunrise) && Number.isFinite(state.sun.sunset))
        weatherSummary = h('div', { className: 'wc-menu-weather' }, [
          h('div', { className: 'wc-menu-weather-main' }, [
            h('span', { className: 'wc-menu-weather-place' }, location ? locationLabel(location, t) : t('noLocationShort')),
            h('span', { className: 'wc-menu-weather-value' }, condition),
          ]),
          hasSun
            ? h('div', { className: 'wc-menu-weather-sun' }, [
                h('span', null, t('sunriseAt', { time: formatClock(state.sun.sunrise, location.timezone) })),
                h('span', null, t('sunsetAt', { time: formatClock(state.sun.sunset, location.timezone) })),
              ])
            : location ? h('div', { className: 'wc-menu-weather-sun' }, t('sunTimesUnavailable')) : null,
        ])
      }

      return h(React.Fragment, null,
        h('div', {
          ref,
          className: 'wc-menu',
          role: 'dialog',
          'aria-label': t('nav'),
          tabIndex: -1,
          style: { left: position.left + 'px', top: position.top + 'px' },
        }, [
        h('div', { className: 'wc-menu-head' }, [
          h('span', { className: 'wc-menu-title' }, t('nav')),
          h('button', { type: 'button', className: 'wc-menu-x', 'aria-label': t('close'), onClick: close }, '×'),
        ]),
        h('span', { className: 'wc-label' }, t('tree')),
        h(TreeButtons, {
          t,
          value: selectedTree,
          disabled: controlsDisabled,
          onChange: (tree) => { void rt.store.setPreferences({ tree }) },
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-menu-row' }, [
          h('div', { className: 'wc-row-text' }, [
            h('span', { className: 'wc-menu-follow-line' }, [
              h('span', { id: 'wc-menu-follow-label', className: 'wc-label' }, t('follow')),
              h('button', {
                ref: helpRef,
                type: 'button',
                className: 'wc-help',
                'aria-label': t('followHelp'),
                'aria-describedby': helpTooltip ? 'wc-follow-tooltip' : undefined,
                onPointerEnter: showFollowTooltip,
                onPointerLeave: hideFollowTooltip,
                onFocus: showFollowTooltip,
                onBlur: hideFollowTooltip,
              }, '?'),
            ]),
          ]),
          h(Toggle, {
            checked: preferences.follow,
            labelId: 'wc-menu-follow-label',
            disabled: controlsDisabled,
            onChange: (next) => { void rt.store.setPreferences({ follow: next }) },
          }),
        ]),
        weatherSummary,
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-between' }, [
          h('span', { className: 'wc-label' }, t('scene')),
          state && preferences.follow ? h('span', { className: 'wc-note' }, t('sceneAuto')) : null,
        ]),
        h(SceneButtons, {
          t,
          value: selectedScene,
          disabled: controlsDisabled || preferences.follow,
          onChange: changeScene,
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-menu-row' }, [
          h('div', { className: 'wc-row-text' }, [
            h('span', { id: 'wc-menu-show-tree-label', className: 'wc-label' }, t('showTree')),
            h('p', { className: 'wc-note' }, t('showTreeNote')),
          ]),
          h(Toggle, {
            checked: preferences.showTree !== false,
            labelId: 'wc-menu-show-tree-label',
            disabled: controlsDisabled,
            onChange: (next) => { void rt.store.setPreferences({ showTree: next }) },
          }),
        ]),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-between' }, [
          h('span', { className: 'wc-label' }, t('appearance')),
          nightLocked ? h('span', { className: 'wc-note' }, t('appearanceNight')) : null,
        ]),
        h(AppearanceButtons, {
          t,
          value: colorScheme,
          disabled: nightLocked,
          onChange: (scheme) => { rt.setColorScheme(scheme) },
        }),
        h('div', { className: 'wc-divider' }),
        h('div', { className: 'wc-actions' }, [
          h('button', {
            type: 'button',
            className: 'wc-action',
            disabled: !rt.engine || !rt.ready,
            onClick: () => {
              if (adjusting) onFinish()
              else onAdjust()
              close()
            },
          }, adjusting ? t('finishAdjust') : t('adjustTree')),
          h('button', {
            type: 'button',
            className: 'wc-action',
            disabled: !rt.engine || !rt.ready,
            onClick: () => { onReset(); close() },
          }, t('resetTreeLayout')),
        ]),
        snapshot.error ? h('p', { className: 'wc-menu-error', role: 'alert' }, snapshot.error) : null,
      ]),
      helpTooltip ? h('div', {
        id: 'wc-follow-tooltip',
        className: 'wc-menu-tooltip' + (helpTooltip.above ? ' is-above' : ''),
        role: 'tooltip',
        style: { left: helpTooltip.left + 'px', top: helpTooltip.top + 'px' },
      }, t('followNote')) : null)
    }

    function TreeAdjuster({ rt, frame, onFrame, onFinish, t }) {
      const drag = useRef(null)
      const frameRef = useRef(frame)
      frameRef.current = frame

      useEffect(() => {
        function onPointerDown(event) {
          const target = event.target
          if (target && target.closest && (target.closest('.wc-adjust-box') || target.closest('.wc-menu'))) return
          onFinish()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') onFinish()
        }
        window.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown, true)
        return () => {
          window.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [onFinish])

      if (!frame) return null

      function applyLayout(next) {
        const engine = rt.engine
        if (!engine || !engine.setTreeLayout) return
        engine.setTreeLayout(next)
        const actual = engine.treeFrame ? engine.treeFrame() : null
        if (actual) onFrame(actual)
      }

      function startDrag(event, mode) {
        if (event.button !== 0) return
        const f = frameRef.current
        if (!f) return
        event.preventDefault()
        event.stopPropagation()
        const areaLeft = Number.isFinite(f.areaLeft) ? f.areaLeft : 0
        const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
        const maxX = Math.max(1, areaWidth - f.width)
        const maxY = Math.max(1, f.viewportHeight - f.height)
        const west = mode === 'nw' || mode === 'sw'
        const north = mode === 'nw' || mode === 'ne'
        drag.current = {
          mode,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          frame: f,
          nx: clampNumber((f.x - areaLeft) / maxX, 0, 1),
          ny: clampNumber(f.y / maxY, 0, 1),
          scale: f.scale,
          fixedX: mode === 'move' ? 0 : west ? f.x + f.width : f.x,
          fixedY: mode === 'move' ? 0 : north ? f.y + f.height : f.y,
          startCornerX: mode === 'move' ? 0 : west ? f.x : f.x + f.width,
          startCornerY: mode === 'move' ? 0 : north ? f.y : f.y + f.height,
          west,
          north,
        }
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch (error) { /* optional */ }
      }

      function onPointerMove(event) {
        const d = drag.current
        if (!d || event.pointerId !== d.pointerId) return
        event.preventDefault()
        const f = d.frame
        if (d.mode === 'move') {
          const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
          const maxX = Math.max(1, areaWidth - f.width)
          const maxY = Math.max(1, f.viewportHeight - f.height)
          applyLayout({
            scale: d.scale,
            nx: clampNumber(d.nx + (event.clientX - d.startX) / maxX, 0, 1),
            ny: clampNumber(d.ny + (event.clientY - d.startY) / maxY, 0, 1),
          })
          return
        }
        const vx = d.startCornerX - d.fixedX
        const vy = d.startCornerY - d.fixedY
        const length2 = Math.max(1, vx * vx + vy * vy)
        const rawRatio = ((event.clientX - d.fixedX) * vx + (event.clientY - d.fixedY) * vy) / length2
        const ratio = clampNumber(rawRatio, 0.45 / d.scale, 2.4 / d.scale)
        const newW = f.width * ratio
        const newH = f.height * ratio
        const left = d.west ? d.fixedX - newW : d.fixedX
        const top = d.north ? d.fixedY - newH : d.fixedY
        const areaLeft = Number.isFinite(f.areaLeft) ? f.areaLeft : 0
        const areaWidth = Number.isFinite(f.areaWidth) ? f.areaWidth : f.viewportWidth
        const maxX = Math.max(1, areaWidth - newW)
        const maxY = Math.max(1, f.viewportHeight - newH)
        applyLayout({
          scale: d.scale * ratio,
          nx: clampNumber((left - areaLeft) / maxX, 0, 1),
          ny: clampNumber(top / maxY, 0, 1),
        })
      }

      function endDrag(event) {
        const d = drag.current
        if (!d || event.pointerId !== d.pointerId) return
        drag.current = null
        const engine = rt.engine
        const actual = engine && engine.treeFrame ? engine.treeFrame() : null
        if (!actual) return
        onFrame(actual)
        writeTreeLayout(layoutFromFrame(actual))
      }

      const corners = ['nw', 'ne', 'sw', 'se']
      return h('div', {
        className: 'wc-adjust-box',
        role: 'group',
        'aria-label': t('adjustTree'),
        tabIndex: -1,
        style: { left: frame.x + 'px', top: frame.y + 'px', width: frame.width + 'px', height: frame.height + 'px' },
        onPointerDown: (event) => startDrag(event, 'move'),
        onPointerMove,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
      }, [
        h('span', {
          className: 'wc-adjust-label' + (frame.y < 32 ? ' is-below' : ''),
        }, t('adjustHint')),
        ...corners.map((corner) => h('span', {
          key: corner,
          className: 'wc-adjust-handle wc-adjust-' + corner,
          onPointerDown: (event) => startDrag(event, corner),
        })),
      ])
    }

    function CanopyView({ rt, snapshot }) {
      const hostRef = useRef(null)
      const [menu, setMenu] = useState(null)
      const [adjusting, setAdjusting] = useState(false)
      const [frame, setFrame] = useState(null)
      const adjustingRef = useRef(false)
      const t = rt.t
      const closeMenu = React.useCallback(() => setMenu(null), [])
      const finishAdjust = React.useCallback(() => {
        adjustingRef.current = false
        setAdjusting(false)
        setFrame(null)
      }, [])
      adjustingRef.current = adjusting

      useEffect(() => {
        const host = hostRef.current
        if (!host) return undefined
        rt.visible = true
        rt.scheduleRefresh()
        const env = createEnvironment(host)
        const snapNow = rt.store.getSnapshot()
        const initialTree = snapNow.state && snapNow.state.preferences && TREES.includes(snapNow.state.preferences.tree)
          ? snapNow.state.preferences.tree
          : 'maple'
        env.initialTree = initialTree
        const engine = createCanopyEngine(env)
        let cancelled = false
        rt.engine = engine
        rt.ready = false
        rt.scene = null
        rt.tree = initialTree

        let observer = null
        let observedColumn = null
        const syncTreeAnchor = () => {
          const column = findMainColumn(host)
          if (observer && column && column !== observedColumn) {
            if (observedColumn) observer.unobserve(observedColumn)
            observer.observe(column)
            observedColumn = column
          }
          const rect = column && column.getBoundingClientRect()
          if (rt.engine && rt.engine.setTreeArea) {
            rt.engine.setTreeArea(rect && rect.width > 0 ? { left: rect.left, right: rect.right } : null)
          }
        }
        engine.ready.then(() => {
          if (cancelled) return
          syncTreeAnchor()
          rt.ready = true
          rt.tree = initialTree
          if (rt.agentLevel > 0 && typeof engine.setAgentWind === 'function') engine.setAgentWind(rt.agentLevel)
          const savedLayout = readTreeLayout()
          if (savedLayout && engine.setTreeLayout) engine.setTreeLayout(savedLayout)
          rt.refreshTheme()
          rt.applyScene()
          engine.resize()
        }).catch((error) => {
          if (cancelled) return
          console.error('[dsh-tree] canopy failed', error)
          rt.store.setTreeError(errorMessage(error))
          rt.ready = false
        })

        const onResize = () => {
          syncTreeAnchor()
          if (rt.engine) rt.engine.resize()
        }
        const onPointerMove = (event) => {
          if (event.pointerType === 'touch') return
          if (adjustingRef.current) {
            if (rt.engine) rt.engine.pointerLeave()
            return
          }
          if (event.buttons !== 0) {
            if (rt.engine) rt.engine.pointerLeave()
            return
          }
          if (rt.engine) rt.engine.pointerMove(event.clientX, event.clientY, event.timeStamp)
        }
        const onLeave = () => { if (rt.engine) rt.engine.pointerLeave() }
        const onPointerOut = (event) => { if (!event.relatedTarget) onLeave() }
        const onContextMenu = (event) => {
          if (event.button !== 2) return
          const target = event.target
          if (target && target.closest && target.closest('button, a, input, textarea, select, label, [role="button"], [role="link"], [role="menuitem"], [contenteditable="true"], .wc-menu')) return
          if (!rt.engine || !rt.ready) return
          const inAdjustBox = target && target.closest && target.closest('.wc-adjust-box')
          if (!inAdjustBox && !rt.engine.hitTest(event.clientX, event.clientY)) return
          event.preventDefault()
          event.stopPropagation()
          event.stopImmediatePropagation()
          setMenu({ x: event.clientX, y: event.clientY })
        }

        window.addEventListener('resize', onResize)
        window.addEventListener('pointermove', onPointerMove, { passive: true })
        window.addEventListener('blur', onLeave)
        window.addEventListener('contextmenu', onContextMenu, true)
        document.addEventListener('pointerout', onPointerOut, true)
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(onResize)
          observer.observe(document.documentElement)
        }
        syncTreeAnchor()

        return () => {
          cancelled = true
          window.removeEventListener('resize', onResize)
          window.removeEventListener('pointermove', onPointerMove)
          window.removeEventListener('blur', onLeave)
          window.removeEventListener('contextmenu', onContextMenu, true)
          document.removeEventListener('pointerout', onPointerOut, true)
          if (observer) observer.disconnect()
          if (rt.engine === engine) {
            rt.engine = null
            rt.ready = false
            rt.scene = null
            rt.tree = null
          }
          engine.destroy()
          rt.visible = false
          rt.scheduleRefresh()
        }
      }, [])

      useEffect(() => {
        if (!adjusting) return undefined
        const sync = () => {
          const engine = rt.engine
          const next = engine && engine.treeFrame ? engine.treeFrame() : null
          if (next) setFrame(next)
        }
        sync()
        window.addEventListener('resize', sync)
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          const column = hostRef.current ? findMainColumn(hostRef.current) : null
          observer = new ResizeObserver(sync)
          observer.observe(document.documentElement)
          if (column) observer.observe(column)
        }
        return () => {
          window.removeEventListener('resize', sync)
          if (observer) observer.disconnect()
        }
      }, [adjusting, rt])

      function startAdjust() {
        const engine = rt.engine
        const next = engine && engine.treeFrame ? engine.treeFrame() : null
        if (!next) return
        adjustingRef.current = true
        setFrame(next)
        setAdjusting(true)
      }

      function resetTreeLayout() {
        clearTreeLayout()
        const engine = rt.engine
        if (engine && engine.setTreeLayout) engine.setTreeLayout(null)
        if (adjusting) {
          const next = engine && engine.treeFrame ? engine.treeFrame() : null
          if (next) setFrame(next)
        }
      }

      const engine = rt.engine
      if (!snapshot || !snapshot.state) {
        // The engine can still be getting its first state; menus are not
        // offered until there is a real preference object to edit.
      }

      return h('div', { ref: hostRef, className: 'wc-layer' },
        adjusting && frame ? h(TreeAdjuster, { rt, frame, onFrame: setFrame, onFinish: finishAdjust, t }) : null,
        menu ? h(ContextMenu, {
          rt, snapshot, t, menu, close: closeMenu, adjusting,
          onAdjust: startAdjust,
          onReset: resetTreeLayout,
          onFinish: finishAdjust,
        }) : null)
    }

    function CanopyLayer({ usePanelInfo, rt }) {
      const snapshot = useSnapshot(rt)
      const panelId = usePanelInfo((info) => info.activePanelId)
      const showTree = snapshot.state ? snapshot.state.preferences.showTree !== false : true
      if (panelId != null || !showTree) return null
      return h(CanopyView, { rt, snapshot })
    }

    // Only two agent signals move the tree: a run beginning, and reasoning
    // output. Both use the existing wind field, so bending and leaf fall follow it.
    const AGENT_WIND = {
      openingGust: .46,
      thoughtGain: .00032,
      thoughtMax: .28,
      thoughtIdleMs: 900,
    }

    function reasoningChars(text) {
      return typeof text === 'string' ? Array.from(text).length : 0
    }

    function createAgentWind(ctx, rt) {
      const cfg = AGENT_WIND
      let disposed = false
      let sessionId
      let offEvents = null
      let offSession = null
      let offCurrent = null
      let revision = -1
      let thoughtChars = 0
      let thoughtTimer = 0
      let wasRunning = false

      function emitLevel(value) {
        const next = Math.max(0, Math.min(cfg.thoughtMax, value))
        if (Math.abs(next - rt.agentLevel) < .00015) return
        rt.agentLevel = next
        if (rt.engine && rt.ready && typeof rt.engine.setAgentWind === 'function') rt.engine.setAgentWind(next)
      }

      function emitOpening() {
        if (!rt.engine || !rt.ready || typeof rt.engine.triggerAgentGust !== 'function') return
        rt.engine.triggerAgentGust(cfg.openingGust)
      }

      function clearThought() {
        clearTimeout(thoughtTimer)
        thoughtTimer = 0
        thoughtChars = 0
        emitLevel(0)
      }

      function resetThoughtSoon() {
        clearTimeout(thoughtTimer)
        thoughtTimer = setTimeout(() => {
          thoughtTimer = 0
          thoughtChars = 0
          emitLevel(0)
        }, cfg.thoughtIdleMs)
      }

      function receiveChunk(chunk) {
        if (disposed || document.hidden || !wasRunning || !chunk) return
        if (chunk.type === 'reasoning-delta') {
          const chars = reasoningChars(chunk.text)
          if (!chars) return
          thoughtChars += chars
          emitLevel(thoughtChars * cfg.thoughtGain)
          resetThoughtSoon()
        } else if ((chunk.type === 'block-end' && chunk.block && chunk.block.type === 'reasoning') || chunk.type === 'finish') {
          clearThought()
        }
      }

      function detachSession() {
        if (offEvents) offEvents()
        if (offSession) offSession()
        offEvents = null
        offSession = null
        sessionId = undefined
        revision = -1
        wasRunning = false
        clearThought()
      }

      function attachSession(id) {
        if (id === sessionId && offEvents) return
        detachSession()
        sessionId = id
        if (id === undefined || !ctx.sessions || typeof ctx.sessions.binding !== 'function') return
        const binding = ctx.sessions.binding(id)
        if (!binding) return
        const events = binding.eventSource
        const session = binding.session
        if (!events || !session) return
        revision = events.getSnapshot().revision
        offEvents = events.subscribe(() => {
          if (disposed) return
          const window = events.getSnapshot()
          if (window.revision === revision) return
          revision = window.revision
          const change = window.change
          if (change.kind === 'append') {
            for (const entry of change.entries) {
              if (entry.type !== 'transient') continue
              const event = entry.event
              if (!event || event.type !== 'assistant/live-chunk') continue
              receiveChunk(event.data && event.data.chunk)
            }
          } else if (change.kind === 'replace' || change.kind === 'settle-assistant') {
            clearThought()
          }
        })
        wasRunning = Boolean(session.getSnapshot() && session.getSnapshot().running)
        offSession = typeof session.subscribe === 'function'
          ? session.subscribe(() => {
            if (disposed) return
            const nowRunning = Boolean(session.getSnapshot() && session.getSnapshot().running)
            if (nowRunning && !wasRunning) {
              clearThought()
              if (!document.hidden) emitOpening()
            } else if (wasRunning && !nowRunning) {
              clearThought()
            }
            wasRunning = nowRunning
          })
          : null
      }

      const current = ctx.uiSession && ctx.uiSession.adapter && ctx.uiSession.adapter.current
      if (current && typeof current.subscribe === 'function') {
        const readCurrent = () => {
          if (disposed) return
          const snapshot = current.getSnapshot()
          const key = snapshot && typeof snapshot.key === 'string' ? snapshot.key : undefined
          attachSession(key)
        }
        offCurrent = current.subscribe(readCurrent)
        readCurrent()
      }

      const onVisibilityChange = () => {
        if (!disposed && document.hidden) clearThought()
      }
      document.addEventListener('visibilitychange', onVisibilityChange)

      return function disposeAgentWind() {
        if (disposed) return
        disposed = true
        if (offCurrent) offCurrent()
        offCurrent = null
        document.removeEventListener('visibilitychange', onVisibilityChange)
        detachSession()
      }
    }

    let styleOwner = 0

    function ensureStyle(owner) {
      let node = document.getElementById(STYLE_ID)
      if (!node) {
        node = document.createElement('style')
        node.id = STYLE_ID
        document.head.appendChild(node)
      }
      node.dataset.owner = owner
      node.textContent = CSS
      return node
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      requestTimeoutMessage = t('requestTimeout')
      const store = createStore()
      const rt = {
        t,
        store,
        engine: null,
        ready: false,
        visible: false,
        scene: null,
        tree: null,
        appliedScene: null,
        colorScheme: ctx.theme.getTheme().active.colorScheme,
        agentLevel: 0,
        themeDisposer: null,
        scheduleRefresh() {},
        refreshTheme() {},
        applyScene() {},
        setColorScheme(next) {
          if (next !== 'light' && next !== 'dark') return
          if (next === ctx.theme.getTheme().active.colorScheme) return
          try {
            ctx.theme.setTheme(next)
          } catch (error) {
            console.error('[dsh-tree] color scheme failed', error)
          }
        },
      }
      let disposed = false
      let timer = 0

      function applyBodyScheme(night) {
        const scheme = ctx.theme.getTheme().active.colorScheme
        const dark = night || scheme === 'dark'
        document.body.toggleAttribute('data-ds-dark-theme', dark)
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
        return { scheme, dark }
      }

      function clearAppearance() {
        try {
          delete document.documentElement.dataset.dshTreeFont
          document.documentElement.style.removeProperty('--dsh-tree-font')
        } catch (error) { /* the page is unloading */ }
      }

      function refreshAppearance() {
        if (disposed) return
        const snap = store.getSnapshot()
        const prefs = snap.state && snap.state.preferences
          ? snap.state.preferences
          : { font: 'serif', customFont: '' }
        const font = FONTS.includes(prefs.font) ? prefs.font : 'serif'
        const stack = resolveFontStack(font, prefs.customFont)
        if (stack) {
          document.documentElement.dataset.dshTreeFont = font
          document.documentElement.style.setProperty('--dsh-tree-font', stack)
        } else {
          delete document.documentElement.dataset.dshTreeFont
          document.documentElement.style.removeProperty('--dsh-tree-font')
        }
      }

      function refreshTheme() {
        if (disposed) return
        const snap = store.getSnapshot()
        if (!snap.state && snap.loading) return
        const scheme = ctx.theme.getTheme().active.colorScheme
        if (rt.colorScheme !== scheme) {
          rt.colorScheme = scheme
          queueMicrotask(() => { if (!disposed) store.poke() })
        }
        const scene = snap.state && SCENES.includes(snap.state.resolvedScene) ? snap.state.resolvedScene : 'clear'
        if (scene !== rt.appliedScene) {
          // overrideTokens() publishes synchronously; mark the scene before
          // that call so the theme/change listener does not enter this branch
          // again before the new disposer has been stored.
          rt.appliedScene = scene
          if (rt.themeDisposer) {
            try { rt.themeDisposer() } catch (error) { console.error('[dsh-tree] theme cleanup failed', error) }
            rt.themeDisposer = null
          }
          try {
            rt.themeDisposer = ctx.theme.overrideTokens(THEME_SOURCE, buildThemeOverrides(scene))
          } catch (error) {
            console.error('[dsh-tree] theme overlay failed', error)
            rt.themeDisposer = null
          }
        }
        const dark = scene === 'night' || scheme === 'dark'
        document.body.toggleAttribute('data-ds-dark-theme', dark)
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
        if (rt.engine) rt.engine.setDark(dark)
      }

      function applyScene() {
        if (disposed) return
        const snap = store.getSnapshot()
        if (!snap.state && snap.loading) return
        if (!rt.engine || !rt.ready) return
        const scene = snap.state && SCENES.includes(snap.state.resolvedScene) ? snap.state.resolvedScene : 'clear'
        const tree = snap.state && snap.state.preferences && TREES.includes(snap.state.preferences.tree)
          ? snap.state.preferences.tree
          : 'maple'
        if (rt.tree !== tree && rt.engine.setTree) {
          rt.tree = tree
          rt.scene = scene
          rt.engine.setTree(tree, scene).catch((error) => {
            console.error('[dsh-tree] tree change failed', error)
          })
          return
        }
        if (rt.scene === scene) return
        rt.scene = scene
        rt.engine.start(scene).catch((error) => {
          console.error('[dsh-tree] scene change failed', error)
        })
      }

      function scheduleRefresh() {
        if (disposed) return
        clearTimeout(timer)
        timer = 0
        if (!rt.visible) return
        const snap = store.getSnapshot()
        if (snap.loading || snap.busy) return
        let delay = 60_000
        if (snap.state) {
          const next = Number(snap.state.nextRefreshAt)
          delay = Number.isFinite(next) ? next - Date.now() : 15 * 60_000
        }
        delay = Math.max(5_000, Math.min(delay, 15 * 60_000))
        timer = setTimeout(() => {
          timer = 0
          if (disposed || !rt.visible) return
          Promise.resolve(store.reload()).finally(scheduleRefresh)
        }, delay)
      }

      rt.refreshTheme = refreshTheme
      rt.applyScene = applyScene
      rt.scheduleRefresh = scheduleRefresh

      ctx.effect(() => ctx.locale.register(NS, STRINGS), 'dsh-tree: dictionaries')
      ctx.effect(() => createAgentWind(ctx, rt), 'dsh-tree: agent wind')

      ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: PLUGIN_ID,
        order: 2000,
      }, (props) => h(CanopyLayer, Object.assign({}, props, { rt }))))

      ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section',
        id: PLUGIN_ID + '-settings',
        order: 100,
        label: () => t('nav'),
      }, () => h(SettingsSection, { rt })))

      // ThemePresenter (layout) and this listener both observe theme/change.
      // Re-assert our overlays in a microtask, after every synchronous host
      // listener has finished, so a forced night palette cannot be undone by
      // a later host write. overrideTokens() emits this event too, so never
      // call refreshTheme() synchronously here (it would re-enter).
      const offTheme = ctx.on('theme/change', () => {
        if (disposed) return
        queueMicrotask(() => { if (!disposed) refreshTheme() })
      })
      const offLocale = ctx.on('locale/change', () => { if (!disposed) store.poke() })
      const unsubscribe = store.subscribe(() => {
        if (disposed) return
        refreshTheme()
        refreshAppearance()
        applyScene()
        scheduleRefresh()
      })

      ctx.effect(() => {
        const owner = String(++styleOwner)
        const styleNode = ensureStyle(owner)
        refreshAppearance()
        void store.load()
        return () => {
          disposed = true
          clearTimeout(timer)
          timer = 0
          unsubscribe()
          try { offTheme && offTheme() } catch (error) { /* context is going away */ }
          try { offLocale && offLocale() } catch (error) { /* context is going away */ }
          store.dispose()
          if (rt.themeDisposer) {
            try { rt.themeDisposer() } catch (error) { /* best effort */ }
            rt.themeDisposer = null
          }
          clearAppearance()
          try {
            const scheme = ctx.theme.getTheme().active.colorScheme
            document.body.toggleAttribute('data-ds-dark-theme', scheme === 'dark')
            document.documentElement.style.colorScheme = scheme
          } catch (error) { /* the page is unloading */ }
          if (styleNode && styleNode.dataset.owner === owner) styleNode.remove()
        }
      }, 'dsh-tree: runtime')

      // Keep the palette honest if the host is still settling its own theme
      // before our first state arrives.
      ctx.effect(() => {
        const sync = () => {
          if (disposed) return
          const snap = store.getSnapshot()
          if (!snap.state && snap.loading) return
          refreshTheme()
        }
        // The theme hook above already runs on change; this effect only calls
        // once so the clear palette is present if state never arrives.
        const startup = setTimeout(sync, 1500)
        return () => clearTimeout(startup)
      }, 'dsh-tree: startup palette')
    }

    return {
      inject: ['slots', 'locale', 'theme', 'sessions', 'uiSession'],
      apply,
    }
  },
})
