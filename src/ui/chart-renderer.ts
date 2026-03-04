import { Container, Graphics, Text } from 'pixi.js'
import type { ChartGenerator } from '../game/chart-generator'
import type { PricePoint } from '../game/types'
import { COLORS } from './styles/colors'
import { HUD_STYLE } from './styles/typography'

/** Maximum points drawn on screen at once */
const VISIBLE_POINTS = 70

/** Padding around chart area */
const PADDING_LEFT = 8
const PADDING_RIGHT = 60
const PADDING_TOP = 8
const PADDING_BOTTOM = 8

/** Y-axis label count */
const Y_LABEL_COUNT = 5

/** Hoisted stroke/fill options — avoid allocation in hot path */
const CHART_LINE_STROKE = { width: 2, color: COLORS.POSITIVE_GREEN } as const
const GLOW_OUTER_FILL = { color: COLORS.POSITIVE_GREEN, alpha: 0.3 } as const

export class ChartRenderer extends Container {
  private chartLine = new Graphics()
  private glowDot = new Graphics()
  private background = new Graphics()
  private mask_ = new Graphics()
  private yLabels: Text[] = []

  private chartWidth = 0
  private chartHeight = 0

  // Cached min/max from last drawLine — exposed for entry marker positioning
  private _lastMinPrice = 0
  private _lastMaxPrice = 0
  private _lastVisibleCount = 0

  // Preallocated for hot path — avoid allocation in update
  private _lastFormattedLabels: string[] = []

  constructor(private readonly chartGen: ChartGenerator) {
    super()

    this.addChild(this.background)
    this.addChild(this.mask_)
    this.addChild(this.chartLine)
    this.addChild(this.glowDot)
    this.chartLine.mask = this.mask_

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
    const start = Math.max(0, buffer.length - VISIBLE_POINTS)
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

    // Cache for external consumers (entry marker positioning)
    this._lastMinPrice = minPrice
    this._lastMaxPrice = maxPrice
    this._lastVisibleCount = visibleCount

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

    const xStep = this.chartWidth / (VISIBLE_POINTS - 1)

    const firstX = PADDING_LEFT
    const firstY = this.priceToY(buffer[start]!.price, minPrice, maxPrice)

    g.moveTo(firstX, firstY)

    for (let i = 1; i < count; i++) {
      const x = PADDING_LEFT + i * xStep
      const y = this.priceToY(buffer[start + i]!.price, minPrice, maxPrice)
      g.lineTo(x, y)
    }

    g.stroke(CHART_LINE_STROKE)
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
    const xStep = this.chartWidth / (VISIBLE_POINTS - 1)
    const x = PADDING_LEFT + lastIdx * xStep
    const y = this.priceToY(buffer[start + lastIdx]!.price, minPrice, maxPrice)

    // Outer glow
    g.circle(x, y, 6)
    g.fill(GLOW_OUTER_FILL)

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

  /** Convert a price to screen Y using cached min/max from last update */
  priceToScreenY(price: number): number {
    return this.priceToY(price, this._lastMinPrice, this._lastMaxPrice)
  }

  /** Get X position of the latest (rightmost) price point */
  getCurrentX(): number {
    if (this._lastVisibleCount === 0) return PADDING_LEFT
    const xStep = this.chartWidth / (VISIBLE_POINTS - 1)
    return PADDING_LEFT + (this._lastVisibleCount - 1) * xStep
  }
}
