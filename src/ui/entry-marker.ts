import { Container, Graphics, Text } from 'pixi.js'
import { COLORS } from './styles/colors'
import { CAPTION_STYLE } from './styles/typography'
import type { ChartRenderer } from './chart-renderer'

const DASH_LENGTH = 6
const DASH_GAP = 4
const LABEL_OFFSET_X = 8

export class EntryMarker extends Container {
  private dashLine = new Graphics()
  private hPriceLine = new Graphics()
  private priceLabel: Text
  private dot = new Graphics()
  private chartHeight = 0

  private _lastText = ''
  private _lastScreenX = NaN
  private _lastHLineY = NaN

  // Time-based tracking
  private _entryPrice = 0
  private _entryTime = 0
  private _active = false

  constructor() {
    super()

    this.priceLabel = new Text({
      text: '',
      style: { ...CAPTION_STYLE, fill: COLORS.ELECTRIC_BLUE },
    })
    this.priceLabel.anchor.set(0, 0.5)

    this.addChild(this.hPriceLine, this.dashLine, this.dot, this.priceLabel)
    this.visible = false
  }

  resize(_width: number, height: number): void {
    this.chartHeight = height
  }

  /** Start tracking an entry position by time + price */
  show(entryPrice: number, entryTime: number): void {
    this._entryPrice = entryPrice
    this._entryTime = entryTime
    this._active = true
    this._lastScreenX = NaN
    this.visible = true

    const formatted = `Entry ${entryPrice.toFixed(2)}`
    if (formatted !== this._lastText) {
      this._lastText = formatted
      this.priceLabel.text = formatted
    }
  }

  /** Update position every frame — call while play is open */
  updatePosition(chartRenderer: ChartRenderer): void {
    if (!this._active) return

    const screenX = chartRenderer.timeToScreenX(this._entryTime)
    const screenY = chartRenderer.priceToScreenY(this._entryPrice)
    const chartLeft = chartRenderer.getChartLeft()
    const chartRight = chartRenderer.getChartRight()
    const onScreen = !isNaN(screenX)

    // Horizontal price line always visible across full chart width
    this.drawHorizontalPriceLine(screenY, chartLeft, chartRight)

    if (onScreen) {
      // Throttle: only redraw dot/dash if X moved by >0.5px
      if (!isNaN(this._lastScreenX) && Math.abs(screenX - this._lastScreenX) < 0.5) return
      this._lastScreenX = screenX

      this.dot.visible = true
      this.dashLine.visible = true
      this.priceLabel.visible = true

      // Entry dot
      this.dot.clear()
      this.dot.circle(screenX, screenY, 4)
      this.dot.fill(COLORS.ELECTRIC_BLUE)

      // Dashed vertical line
      this.drawDashedLine(screenX)

      // Label next to dot
      this.priceLabel.position.set(screenX + LABEL_OFFSET_X, screenY)
    } else {
      // Off-screen: hide dot + dashed line, keep h-line + label at left edge
      this.dot.visible = false
      this.dashLine.visible = false
      this.priceLabel.visible = true
      this.priceLabel.position.set(chartLeft + 4, screenY)
      this._lastScreenX = NaN
    }
  }

  hide(): void {
    this._active = false
    this.visible = false
    this._lastText = ''
    this._lastScreenX = NaN
    this._lastHLineY = NaN
  }

  private drawHorizontalPriceLine(y: number, left: number, right: number): void {
    if (!isNaN(this._lastHLineY) && Math.abs(y - this._lastHLineY) < 0.5) return
    this._lastHLineY = y

    const g = this.hPriceLine
    g.clear()
    let xPos = left
    while (xPos < right) {
      g.moveTo(xPos, y)
      g.lineTo(Math.min(xPos + DASH_LENGTH, right), y)
      xPos += DASH_LENGTH + DASH_GAP
    }
    g.stroke({ width: 1, color: COLORS.ELECTRIC_BLUE, alpha: 0.3 })
  }

  private drawDashedLine(x: number): void {
    this.dashLine.clear()
    let yPos = 0
    while (yPos < this.chartHeight) {
      this.dashLine.moveTo(x, yPos)
      this.dashLine.lineTo(x, Math.min(yPos + DASH_LENGTH, this.chartHeight))
      yPos += DASH_LENGTH + DASH_GAP
    }
    this.dashLine.stroke({ width: 1, color: COLORS.ELECTRIC_BLUE, alpha: 0.6 })
  }
}
