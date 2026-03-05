import { Container, Graphics, Text } from 'pixi.js'
import type { Direction, OpenPosition } from '../game/types'
import { COLORS } from './styles/colors'
import { CAPTION_STYLE, MONO_STYLE } from './styles/typography'
import { formatCoins, formatPnL } from '../utils/formatters'
import { GAME_CONFIG } from '../game/config'

const MAX_VISIBLE_ENTRIES = 5
const AUTO_COLLAPSE_MS = 3000
const STRIP_HEIGHT_COLLAPSED = 36
const STRIP_HEIGHT_EXPANDED_BASE = 36
const ENTRY_ROW_HEIGHT = 20
const RISK_BAR_WIDTH = 40
const RISK_BAR_HEIGHT = 8
const STRIP_BORDER_RADIUS = 8

export class InfoStrip extends Container {
  private bg = new Graphics()
  private dirArrow: Text
  private pnlText: Text
  private avgPriceText: Text
  private riskBarBg = new Graphics()
  private riskBarFill = new Graphics()

  // Expanded entry rows — preallocated pool
  private entryRows: Text[] = []
  private expandedBg = new Graphics()

  private expanded = false
  private autoCollapseTimer = 0
  private stripWidth = 0

  // Throttle updates
  private _lastPnlStr = ''
  private _lastAvgStr = ''
  private _lastRiskFillWidth = -1
  private _lastRiskColor = 0

  constructor() {
    super()

    this.dirArrow = new Text({
      text: '\u25B2',
      style: { ...CAPTION_STYLE, fontSize: 14, fill: COLORS.POSITIVE_GREEN },
    })

    this.pnlText = new Text({
      text: '+0',
      style: { ...MONO_STYLE, fontSize: 16 },
    })

    this.avgPriceText = new Text({
      text: '',
      style: { ...CAPTION_STYLE, fontSize: 11 },
    })

    // Risk bar
    this.riskBarBg.roundRect(0, 0, RISK_BAR_WIDTH, RISK_BAR_HEIGHT, 4)
    this.riskBarBg.fill({ color: COLORS.DARK_GRAY, alpha: 0.6 })

    // Preallocate entry rows
    for (let i = 0; i < MAX_VISIBLE_ENTRIES; i++) {
      const row = new Text({
        text: '',
        style: { ...CAPTION_STYLE, fontSize: 10 },
      })
      row.visible = false
      this.entryRows.push(row)
    }

    this.addChild(this.bg, this.dirArrow, this.pnlText, this.avgPriceText)
    this.addChild(this.riskBarBg, this.riskBarFill)
    this.addChild(this.expandedBg)
    for (const row of this.entryRows) {
      this.addChild(row)
    }

    // Tap to toggle expanded
    this.eventMode = 'static'
    this.cursor = 'pointer'
    this.on('pointerdown', () => this.toggleExpanded())
  }

  resize(width: number): void {
    this.stripWidth = width
    this.redrawBg()

    // Layout: [arrow] [pnl]  [avg]  [riskBar]
    this.dirArrow.position.set(10, 10)
    this.pnlText.position.set(30, 8)
    this.avgPriceText.position.set(width * 0.55, 12)
    this.riskBarBg.position.set(width - RISK_BAR_WIDTH - 10, 14)
    this.riskBarFill.position.set(width - RISK_BAR_WIDTH - 10, 14)
  }

  /** Update with live position data */
  updatePosition(
    position: OpenPosition,
    livePnL: number,
    riskPercent: number,
    currentPrice: number,
  ): void {
    // Direction arrow
    this.dirArrow.text = position.direction === 1 ? '\u25B2' : '\u25BC'
    this.dirArrow.style.fill = position.direction === 1 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED

    // Total P&L
    const pnlStr = formatPnL(Math.round(livePnL))
    if (pnlStr !== this._lastPnlStr) {
      this._lastPnlStr = pnlStr
      this.pnlText.text = pnlStr
      this.pnlText.style.fill = livePnL >= 0 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
    }

    // Avg price
    const avgStr = `avg:${position.weightedAvgPrice.toFixed(1)}`
    if (avgStr !== this._lastAvgStr) {
      this._lastAvgStr = avgStr
      this.avgPriceText.text = avgStr
    }

    // Risk bar — skip redraw when unchanged
    const fillWidth = Math.min(riskPercent, 1) * RISK_BAR_WIDTH
    const barColor = riskPercent > 0.8 ? COLORS.NEGATIVE_RED : COLORS.ELECTRIC_BLUE
    if (fillWidth !== this._lastRiskFillWidth || barColor !== this._lastRiskColor) {
      this._lastRiskFillWidth = fillWidth
      this._lastRiskColor = barColor
      this.riskBarFill.clear()
      if (fillWidth > 0) {
        this.riskBarFill.roundRect(0, 0, fillWidth, RISK_BAR_HEIGHT, 4)
        this.riskBarFill.fill({ color: barColor, alpha: 0.8 })
      }
    }

    // Expanded entry rows
    if (this.expanded) {
      this.updateEntryRows(position, currentPrice)
    }
  }

  private updateEntryRows(position: OpenPosition, currentPrice: number): void {
    const entries = position.entries
    const visibleCount = Math.min(entries.length, MAX_VISIBLE_ENTRIES)

    for (let i = 0; i < MAX_VISIBLE_ENTRIES; i++) {
      const row = this.entryRows[i]!
      if (i < visibleCount) {
        const entry = entries[entries.length - 1 - i]! // most recent first
        const priceDelta = (currentPrice - entry.entryPrice) / entry.entryPrice
        const entryPnl = entry.direction * entry.sizeCoins * priceDelta * GAME_CONFIG.PNL_LEVERAGE
        row.text = `#${i + 1}  ${formatCoins(Math.round(entry.sizeCoins))} @ ${entry.entryPrice.toFixed(1)}    ${formatPnL(Math.round(entryPnl))}`
        row.style.fill = entryPnl >= 0 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
        row.position.set(10, STRIP_HEIGHT_COLLAPSED + i * ENTRY_ROW_HEIGHT + 4)
        row.visible = true
      } else {
        row.visible = false
      }
    }
  }

  private toggleExpanded(): void {
    this.expanded = !this.expanded
    if (this.expanded) {
      this.autoCollapseTimer = AUTO_COLLAPSE_MS
    } else {
      this.hideEntryRows()
    }
    this.redrawBg()
  }

  /** Call each frame to handle auto-collapse */
  updateTimer(dtMs: number): void {
    if (!this.expanded) return
    this.autoCollapseTimer -= dtMs
    if (this.autoCollapseTimer <= 0) {
      this.expanded = false
      this.hideEntryRows()
      this.redrawBg()
    }
  }

  private hideEntryRows(): void {
    for (const row of this.entryRows) {
      row.visible = false
    }
  }

  private redrawBg(): void {
    const height = this.expanded
      ? STRIP_HEIGHT_EXPANDED_BASE + MAX_VISIBLE_ENTRIES * ENTRY_ROW_HEIGHT + 8
      : STRIP_HEIGHT_COLLAPSED

    this.bg.clear()
    this.bg.roundRect(0, 0, this.stripWidth, height, STRIP_BORDER_RADIUS)
    this.bg.fill({ color: COLORS.DARK_CARD, alpha: 0.7 })
  }

  hide(): void {
    this.visible = false
    this.expanded = false
    this.hideEntryRows()
    this._lastPnlStr = ''
    this._lastAvgStr = ''
  }

  show(): void {
    this.visible = true
  }

  destroy(): void {
    this.removeAllListeners()
    super.destroy({ children: true })
  }
}
