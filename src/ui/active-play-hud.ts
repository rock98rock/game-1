import { Container, Graphics, Text } from 'pixi.js'
import type { Direction, OpenPlay } from '../game/types'
import { COLORS } from './styles/colors'
import {
  SUBHEADING_STYLE,
  MONO_LARGE_STYLE,
  CAPTION_STYLE,
  MONO_STYLE,
} from './styles/typography'
import { formatCoins, formatPnL, formatPercent } from '../utils/formatters'

const CARD_PADDING = 16
const CARD_BORDER_RADIUS = 12
const CLOSE_BUTTON_HEIGHT = 44

interface ActivePlayHudEvents {
  onClose: () => void
}

export class ActivePlayHud extends Container {
  private bg = new Graphics()
  private header: Text
  private pnlText: Text
  private entryDetail: Text
  private sizeDetail: Text
  private closeButton = new Container()
  private closeBg = new Graphics()
  private closeText: Text

  private cardWidth = 0
  private cardHeight = 0

  // Throttle text updates
  private _lastPnl = ''
  private _lastClose = ''
  private _lastPnlPositive: boolean | null = null

  constructor(private readonly events: ActivePlayHudEvents) {
    super()

    this.header = new Text({
      text: '',
      style: SUBHEADING_STYLE,
    })

    this.pnlText = new Text({
      text: '+0',
      style: MONO_LARGE_STYLE,
    })
    this.pnlText.anchor.set(0.5, 0)

    this.entryDetail = new Text({
      text: '',
      style: CAPTION_STYLE,
    })
    this.entryDetail.anchor.set(0.5, 0)

    this.sizeDetail = new Text({
      text: '',
      style: CAPTION_STYLE,
    })
    this.sizeDetail.anchor.set(0.5, 0)

    this.closeText = new Text({
      text: 'TAP TO CLOSE',
      style: { ...MONO_STYLE, fontSize: 14 },
    })
    this.closeText.anchor.set(0.5)

    this.closeButton.addChild(this.closeBg, this.closeText)
    this.closeButton.eventMode = 'static'
    this.closeButton.cursor = 'pointer'
    this.closeButton.on('pointerdown', () => this.events.onClose())

    this.addChild(this.bg, this.header, this.pnlText, this.entryDetail, this.sizeDetail, this.closeButton)
    this.visible = false
  }

  resize(width: number, height: number): void {
    this.cardWidth = width
    this.cardHeight = height

    // Background card
    this.bg.clear()
    this.bg.roundRect(0, 0, width, height, CARD_BORDER_RADIUS)
    this.bg.fill({ color: COLORS.DARK_CARD, alpha: 0.95 })

    // Layout
    this.header.position.set(CARD_PADDING, CARD_PADDING)
    this.pnlText.position.set(width / 2, CARD_PADDING + 30)
    this.entryDetail.position.set(width / 2, CARD_PADDING + 76)
    this.sizeDetail.position.set(width / 2, CARD_PADDING + 96)

    // Close button at bottom
    const btnY = height - CLOSE_BUTTON_HEIGHT - CARD_PADDING
    this.closeBg.clear()
    this.closeBg.roundRect(CARD_PADDING, btnY, width - CARD_PADDING * 2, CLOSE_BUTTON_HEIGHT, 8)
    this.closeBg.fill({ color: COLORS.DARK_GRAY, alpha: 0.5 })
    this.closeText.position.set(width / 2, btnY + CLOSE_BUTTON_HEIGHT / 2)
  }

  /** Show with initial play data */
  show(play: OpenPlay): void {
    this.visible = true

    const dirLabel = play.direction === 1 ? 'UP' : 'DOWN'
    this.header.text = `YOUR PLAY: ${dirLabel}`
    this.header.style.fill = play.direction === 1 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED

    this.entryDetail.text = `Entry: ${play.entryPrice.toFixed(2)}`
    this.sizeDetail.text = `Playing: ${formatCoins(play.size)} (${formatPercent(play.sizePercent)})`
  }

  /** Update P&L every frame (throttled text assignment) */
  updatePnL(pnl: number): void {
    const formatted = formatPnL(Math.round(pnl))
    if (formatted !== this._lastPnl) {
      this._lastPnl = formatted
      this.pnlText.text = formatted

      // Update close button label text
      const closeLabel = pnl >= 0
        ? `Take profit: ${formatted}`
        : `Cut loss: ${formatted}`
      this.closeText.text = closeLabel
    }

    // Redraw button border only when P&L sign flips
    const isPositive = pnl >= 0
    if (this._lastPnlPositive !== isPositive) {
      this._lastPnlPositive = isPositive
      const color = isPositive ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
      this.pnlText.style.fill = color
      const btnY = this.cardHeight - CLOSE_BUTTON_HEIGHT - CARD_PADDING
      this.closeBg.clear()
      this.closeBg.roundRect(CARD_PADDING, btnY, this.cardWidth - CARD_PADDING * 2, CLOSE_BUTTON_HEIGHT, 8)
      this.closeBg.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
      this.closeBg.roundRect(CARD_PADDING, btnY, this.cardWidth - CARD_PADDING * 2, CLOSE_BUTTON_HEIGHT, 8)
      this.closeBg.stroke({ width: 2, color })
    }
  }

  hide(): void {
    this.visible = false
    this._lastPnl = ''
    this._lastClose = ''
    this._lastPnlPositive = null
  }

  destroy(): void {
    this.closeButton.removeAllListeners()
    super.destroy({ children: true })
  }
}
