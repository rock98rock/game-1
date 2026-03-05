import { Graphics } from 'pixi.js'
import { COLORS } from './styles/colors'
import type { ChartRenderer } from './chart-renderer'
import type { Direction } from '../game/types'

const FILL_ALPHA = 0.15

export class PnlFill {
  readonly view = new Graphics()

  private _active = false
  private _entryPrice = 0
  private _entryTime = 0
  private _direction: Direction = 1

  /** Start tracking P&L fill for an open play */
  show(entryPrice: number, entryTime: number, direction: Direction): void {
    this._entryPrice = entryPrice
    this._entryTime = entryTime
    this._direction = direction
    this._active = true
  }

  /** Redraw the fill polygon every frame while play is open */
  redraw(chartRenderer: ChartRenderer): void {
    const g = this.view
    g.clear()
    if (!this._active) return

    const seg = chartRenderer.getVisibleSegment(this._entryTime)
    if (seg.length < 2) return

    const entryY = chartRenderer.priceToScreenY(this._entryPrice)

    // Determine if current price is above or below entry
    const lastPoint = seg.points[seg.length - 1]!
    const isAboveEntry = lastPoint.y < entryY // screen Y is inverted
    const isProfit = this._direction === 1 ? isAboveEntry : !isAboveEntry
    const color = isProfit ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED

    // Build polygon: follow chart line forward, then close back at entry Y
    // Extend fill to chart left edge if entry has scrolled off
    const first = seg.points[0]!
    const fillStartX = Math.min(first.x, chartRenderer.getChartLeft())
    g.moveTo(fillStartX, entryY)
    for (let i = 0; i < seg.length; i++) {
      const pt = seg.points[i]!
      g.lineTo(pt.x, pt.y)
    }
    // Close back to entry price level
    g.lineTo(lastPoint.x, entryY)
    g.closePath()
    g.fill({ color, alpha: FILL_ALPHA })
  }

  /** Clear fill and stop tracking */
  clear(): void {
    this._active = false
    this.view.clear()
  }
}
