/**
 * dsh-weather-canopy — weather theme override token maps.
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

export const THEME_SOURCE = 'dsh-weather-canopy'

export const SCENES = Object.freeze(['clear', 'rain', 'snow', 'dusk', 'night'])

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
export const SCENE_PALETTES = Object.freeze({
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
export const SKIPPED_SEMANTIC_TOKENS = Object.freeze([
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
export function buildThemeOverrides(scene, colorScheme) {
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
export function buildThemeOverridesForScheme(scene, colorScheme) {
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
