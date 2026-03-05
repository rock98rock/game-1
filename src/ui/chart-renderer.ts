import { Container, Graphics, Text } from 'pixi.js'
import type { ChartGenerator } from '../game/chart-generator'
import type { PricePoint } from '../game/types'
import { COLORS } from './styles/colors'
import { HUD_STYLE } from './styles/typography'

import { ZOOM_LEVELS, DEFAULT_ZOOM_INDEX } from '../game/config'

/** Padding around chart area */
const PADDING_LEFT = 8
const PADDING_RIGHT = 60
const PADDING_TOP = 8
const PADDING_BOTTOM = 8

/** Y-axis label count */
const Y_LABEL_COUNT = 5

/** Hoisted stroke/fill options — avoid allocation in hot path */
const NORMAL_LINE_COLOR = COLORS.POSITIVE_GREEN
const BURST_LINE_COLOR = 0xff8800 // orange during burst
const NORMAL_GLOW_RADIUS = 6
const BURST_GLOW_RADIUS = 10

/** Preallocated segment point for getVisibleSegment() */
interface SegmentPoint {
  x: number
  y: number
}

export class ChartRenderer extends Container {
  private chartLine = new Graphics()
  private glowDot = new Graphics()
  private background = new Graphics()
  private mask_ = new Graphics()
  private yLabels: Text[] = []

  /** Masked container — children are clipped to chart area. Add PnlFill here. */
  readonly maskedContent = new Container()

  private chartWidth = 0
  private chartHeight = 0

  /** Number of visible price points — controlled by zoom level */
  private visiblePoints: number = ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]

  // Cached min/max from last drawLine — exposed for entry marker positioning
  private _lastMinPrice = 0
  private _lastMaxPrice = 0
  private _lastVisibleCount = 0
  private _lastVisibleStart = 0

  // Preallocated for hot path — avoid allocation in update
  private _lastFormattedLabels: string[] = []

  // Preallocated segment buffer for getVisibleSegment()
  // Sized to largest zoom level to avoid reallocation
  private readonly _segmentBuffer: SegmentPoint[] = Array.from(
    { length: ZOOM_LEVELS[ZOOM_LEVELS.length - 1]! },
    () => ({ x: 0, y: 0 }),
  )

  // Burst visual state
  private _burstActive = false
  private _lineColor: number = NORMAL_LINE_COLOR
  private _glowRadius = NORMAL_GLOW_RADIUS

  constructor(private readonly chartGen: ChartGenerator) {
    super()

    this.addChild(this.background)
    this.addChild(this.mask_)
    this.maskedContent.addChild(this.chartLine)
    this.addChild(this.maskedContent)
    this.addChild(this.glowDot)
    this.maskedContent.mask = this.mask_

    // Create Y-axis labels (reused, never destroyed in game loop)
    for (let i = 0; i < Y_LABEL_COUNT; i++) {
      const label = new Text({
        text: '',
        style: { ...HUD_STYLE, fontSize: 11, fill: COLORS.MUTED_GRAY },
      })
      label.anchor.set(0, 0.5)
      this.yLabels.push(label)
      this.addChild(label)
    }
  }

  resize(width: number, height: number): void {
    this.chartWidth = width - PADDING_LEFT - PADDING_RIGHT
    this.chartHeight = height - PADDING_TOP - PADDING_BOTTOM

    // Background gradient (dark card)
    this.background.clear()
    this.background.rect(0, 0, width, height)
    this.background.fill(COLORS.DARK_CARD)

    // Clipping mask — geometry only, already added in constructor
    this.mask_.clear()
    this.mask_.rect(PADDING_LEFT, PADDING_TOP, this.chartWidth, this.chartHeight)
    this.mask_.fill(0xffffff)

    // Position Y-axis labels to the right of chart area
    for (let i = 0; i < Y_LABEL_COUNT; i++) {
      const label = this.yLabels[i]!
      label.x = PADDING_LEFT + this.chartWidth + 6
    }
  }

  update(): void {
    const buffer = this.chartGen.getBuffer()
    if (buffer.length < 2) return

    // Index range into buffer — no slice, no allocation
    const start = Math.max(0, buffer.length - this.visiblePoints)
    const visibleCount = buffer.length - start

    // Find price range for Y-axis scaling
    let minPrice = Infinity
    let maxPrice = -Infinity
    for (let i = 0; i < visibleCount; i++) {
      const p = buffer[start + i]!.price
      if (p < minPrice) minPrice = p
      if (p > maxPrice) maxPrice = p
    }

    // Add 5% padding to range
    const range = maxPrice - minPrice || 1
    minPrice -= range * 0.05
    maxPrice += range * 0.05

    // Cache for external consumers (entry marker positioning, timeToScreenX)
    this._lastMinPrice = minPrice
    this._lastMaxPrice = maxPrice
    this._lastVisibleCount = visibleCount
    this._lastVisibleStart = start

    this.drawLine(buffer, start, visibleCount, minPrice, maxPrice)
    this.drawGlowDot(buffer, start, visibleCount, minPrice, maxPrice)
    this.updateYLabels(minPrice, maxPrice)
  }

  private drawLine(
    buffer: readonly PricePoint[],
    start: number,
    count: number,
    minPrice: number,
    maxPrice: number,
  ): void {
    const g = this.chartLine
    g.clear()

    if (count < 2) return

    const xStep = this.chartWidth / (this.visiblePoints - 1)

    const firstX = PADDING_LEFT
    const firstY = this.priceToY(buffer[start]!.price, minPrice, maxPrice)

    g.moveTo(firstX, firstY)

    let prevX = firstX
    let prevY = firstY

    for (let i = 1; i < count; i++) {
      const currX = PADDING_LEFT + i * xStep
      const currY = this.priceToY(buffer[start + i]!.price, minPrice, maxPrice)
      const cpX = (prevX + currX) / 2
      const cpY = (prevY + currY) / 2
      g.quadraticCurveTo(prevX, prevY, cpX, cpY)
      prevX = currX
      prevY = currY
    }

    // Final segment to the last point
    g.lineTo(prevX, prevY)

    g.stroke({ width: 2, color: this._lineColor })
  }

  private drawGlowDot(
    buffer: readonly PricePoint[],
    start: number,
    count: number,
    minPrice: number,
    maxPrice: number,
  ): void {
    const g = this.glowDot
    g.clear()

    if (count === 0) return

    const lastIdx = count - 1
    const xStep = this.chartWidth / (this.visiblePoints - 1)
    const x = PADDING_LEFT + lastIdx * xStep
    const y = this.priceToY(buffer[start + lastIdx]!.price, minPrice, maxPrice)

    // Outer glow
    g.circle(x, y, this._glowRadius)
    g.fill({ color: this._lineColor, alpha: 0.3 })

    // Inner dot
    g.circle(x, y, 3)
    g.fill(COLORS.WHITE)
  }

  private updateYLabels(minPrice: number, maxPrice: number): void {
    const range = maxPrice - minPrice
    for (let i = 0; i < Y_LABEL_COUNT; i++) {
      const label = this.yLabels[i]!
      const t = i / (Y_LABEL_COUNT - 1)
      const price = maxPrice - t * range // top = max, bottom = min
      const y = PADDING_TOP + t * this.chartHeight
      label.y = y

      // Throttle text updates
      const formatted = price.toFixed(1)
      if (this._lastFormattedLabels[i] !== formatted) {
        this._lastFormattedLabels[i] = formatted
        label.text = formatted
      }
    }
  }

  private priceToY(price: number, minPrice: number, maxPrice: number): number {
    const range = maxPrice - minPrice || 1
    const normalized = (price - minPrice) / range // 0 = min, 1 = max
    return PADDING_TOP + (1 - normalized) * this.chartHeight // invert: high price = top
  }

  /** Set number of visible price points (zoom level) */
  setVisiblePoints(count: number): void {
    this.visiblePoints = count
  }

  /** Toggle burst visual mode — instant color swap */
  setBurstActive(active: boolean): void {
    if (this._burstActive === active) return
    this._burstActive = active
    this._lineColor = active ? BURST_LINE_COLOR : NORMAL_LINE_COLOR
    this._glowRadius = active ? BURST_GLOW_RADIUS : NORMAL_GLOW_RADIUS
  }

  /** Convert a price to screen Y using cached min/max from last update */
  priceToScreenY(price: number): number {
    return this.priceToY(price, this._lastMinPrice, this._lastMaxPrice)
  }

  /** Get X position of the latest (rightmost) price point */
  getCurrentX(): number {
    if (this._lastVisibleCount === 0) return PADDING_LEFT
    const xStep = this.chartWidth / (this.visiblePoints - 1)
    return PADDING_LEFT + (this._lastVisibleCount - 1) * xStep
  }

  /** Convert a PricePoint time to screen X. Returns NaN if off-screen. */
  timeToScreenX(pointTime: number): number {
    const buffer = this.chartGen.getBuffer()
    if (buffer.length < 2) return NaN

    const start = this._lastVisibleStart
    const visibleCount = this._lastVisibleCount
    const xStep = this.chartWidth / (this.visiblePoints - 1)

    for (let i = 0; i < visibleCount; i++) {
      const pt = buffer[start + i]!
      if (pt.time === pointTime) {
        return PADDING_LEFT + i * xStep
      }
      if (pt.time > pointTime) return NaN
    }
    return NaN
  }

  /** Get current buffer length (to record entry time). */
  getBufferLength(): number {
    return this.chartGen.getBuffer().length
  }

  /**
   * Get visible chart segment from a start time to current head.
   * Writes into preallocated buffer — no allocation.
   */
  getVisibleSegment(fromTime: number): { points: readonly SegmentPoint[]; length: number } {
    const buffer = this.chartGen.getBuffer()
    if (buffer.length < 2) return { points: this._segmentBuffer, length: 0 }

    const start = this._lastVisibleStart
    const visibleCount = this._lastVisibleCount
    const xStep = this.chartWidth / (this.visiblePoints - 1)

    let len = 0
    for (let i = 0; i < visibleCount; i++) {
      const pt = buffer[start + i]!
      if (pt.time >= fromTime) {
        this._segmentBuffer[len]!.x = PADDING_LEFT + i * xStep
        this._segmentBuffer[len]!.y = this.priceToY(pt.price, this._lastMinPrice, this._lastMaxPrice)
        len++
      }
    }

    return { points: this._segmentBuffer, length: len }
  }

  /** Left edge of chart area (for horizontal price line clamping) */
  getChartLeft(): number {
    return PADDING_LEFT
  }

  /** Right edge of chart area */
  getChartRight(): number {
    return PADDING_LEFT + this.chartWidth
  }
}
