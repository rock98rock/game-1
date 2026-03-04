import { Container, Graphics, Text } from 'pixi.js'
import { COLORS } from './styles/colors'
import { CAPTION_STYLE } from './styles/typography'

const DASH_LENGTH = 6
const DASH_GAP = 4
const LABEL_OFFSET_X = 8

export class EntryMarker extends Container {
  private dashLine = new Graphics()
  private priceLabel: Text
  private dot = new Graphics()
  private chartHeight = 0

  private _lastText = ''

  constructor() {
    super()

    this.priceLabel = new Text({
      text: '',
      style: { ...CAPTION_STYLE, fill: COLORS.ELECTRIC_BLUE },
    })
    this.priceLabel.anchor.set(0, 0.5)

    this.addChild(this.dashLine, this.dot, this.priceLabel)
    this.visible = false
  }

  resize(_width: number, height: number): void {
    this.chartHeight = height
  }

  /** Show at a specific x position on the chart with the entry price label */
  show(x: number, y: number, price: number): void {
    this.visible = true
    this.drawDashedLine(x)

    // Entry dot
    this.dot.clear()
    this.dot.circle(x, y, 4)
    this.dot.fill(COLORS.ELECTRIC_BLUE)

    // Label
    const formatted = `Entry ${price.toFixed(2)}`
    if (formatted !== this._lastText) {
      this._lastText = formatted
      this.priceLabel.text = formatted
    }
    this.priceLabel.position.set(x + LABEL_OFFSET_X, y)
  }

  hide(): void {
    this.visible = false
    this._lastText = ''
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
