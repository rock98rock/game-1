import { TextStyle } from 'pixi.js'
import { COLORS } from './colors'

const FONT_UI = 'Inter, sans-serif'
const FONT_MONO = '"Roboto Mono", monospace'

/** Large headings — logo, match result */
export const HEADING_STYLE = new TextStyle({
  fontFamily: FONT_UI,
  fontSize: 32,
  fontWeight: '700',
  fill: COLORS.WHITE,
})

/** Section headings — "YOUR PLAY: UP" */
export const SUBHEADING_STYLE = new TextStyle({
  fontFamily: FONT_UI,
  fontSize: 18,
  fontWeight: '600',
  fill: COLORS.WHITE,
})

/** Body text — labels, descriptions */
export const BODY_STYLE = new TextStyle({
  fontFamily: FONT_UI,
  fontSize: 14,
  fontWeight: '400',
  fill: COLORS.MUTED_GRAY,
})

/** Monospace numbers — bankroll, P&L, timer */
export const MONO_STYLE = new TextStyle({
  fontFamily: FONT_MONO,
  fontSize: 20,
  fontWeight: '700',
  fill: COLORS.WHITE,
})

/** Large monospace — big P&L display */
export const MONO_LARGE_STYLE = new TextStyle({
  fontFamily: FONT_MONO,
  fontSize: 36,
  fontWeight: '700',
  fill: COLORS.WHITE,
})

/** HUD elements — timer, bankroll in top bar */
export const HUD_STYLE = new TextStyle({
  fontFamily: FONT_MONO,
  fontSize: 16,
  fontWeight: '400',
  fill: COLORS.WHITE,
})

/** Small muted text — sublabels, "HOLD to charge" */
export const CAPTION_STYLE = new TextStyle({
  fontFamily: FONT_UI,
  fontSize: 12,
  fontWeight: '400',
  fill: COLORS.MUTED_GRAY,
})
