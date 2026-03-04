import { Container, Graphics, Text } from 'pixi.js'
import { COLORS } from './styles/colors'
import { HUD_STYLE, CAPTION_STYLE } from './styles/typography'
import { formatCoins, formatTime } from '../utils/formatters'
import { GAME_CONFIG } from '../game/config'

const HUD_HEIGHT = 48
const HUD_PADDING = 16

export class Hud extends Container {
  private bg = new Graphics()
  private timerText: Text
  private bankrollText: Text
  private botStatusText: Text

  private hudWidth = 0

  // Throttle
  private _lastTimer = ''
  private _lastBankroll = ''
  private _lastBotStatus = ''
  private _lastSecond = -1

  // Bot status timed display
  private _botStatusTimer = 0
  private _holdingActive = false
  private _holdingText = ''

  constructor() {
    super()

    this.timerText = new Text({
      text: formatTime(GAME_CONFIG.MATCH_DURATION_S),
      style: HUD_STYLE.clone(), // own copy — safe to mutate fill
    })
    this.timerText.anchor.set(0, 0.5)

    this.bankrollText = new Text({
      text: `You: ${formatCoins(GAME_CONFIG.STARTING_BANKROLL)}`,
      style: HUD_STYLE.clone(),
    })
    this.bankrollText.anchor.set(1, 0.5)

    this.botStatusText = new Text({
      text: 'Bot: watching...',
      style: CAPTION_STYLE,
    })

    this.addChild(this.bg, this.timerText, this.bankrollText, this.botStatusText)
  }

  resize(width: number): void {
    this.hudWidth = width

    this.bg.clear()
    this.bg.rect(0, 0, width, HUD_HEIGHT)
    this.bg.fill({ color: COLORS.NEAR_BLACK, alpha: 0.8 })

    this.timerText.position.set(HUD_PADDING, HUD_HEIGHT / 2)
    this.bankrollText.position.set(width - HUD_PADDING, HUD_HEIGHT / 2)
    this.botStatusText.position.set(HUD_PADDING, HUD_HEIGHT + 4)
  }

  /** Display timer value — logic layer owns the countdown */
  setTimer(remainingSeconds: number): void {
    const s = Math.floor(remainingSeconds)
    if (s === this._lastSecond) return
    this._lastSecond = s

    const formatted = formatTime(remainingSeconds)
    this._lastTimer = formatted
    this.timerText.text = formatted

    // Urgency: last 30 seconds
    if (remainingSeconds <= 30) {
      this.timerText.style.fill = COLORS.NEGATIVE_RED
    }
  }

  updateBankroll(bankroll: number): void {
    const formatted = `You: ${formatCoins(bankroll)}`
    if (formatted !== this._lastBankroll) {
      this._lastBankroll = formatted
      this.bankrollText.text = formatted
    }
  }

  /** Timed bot status message (e.g. "Bot entered 25% UP") */
  setBotStatus(msg: string, durationMs: number): void {
    this._botStatusTimer = durationMs
    this._setBotText(msg)
  }

  /** Persistent holding display while bot has open play */
  setBotHolding(sizePercent: number): void {
    this._holdingActive = true
    this._holdingText = `Bot: playing ${Math.round(sizePercent * 100)}%...`
    // Only update text if no timed message is active
    if (this._botStatusTimer <= 0) {
      this._setBotText(this._holdingText)
    }
  }

  /** Reset bot status to idle */
  setBotIdle(): void {
    this._holdingActive = false
    this._holdingText = ''
    if (this._botStatusTimer <= 0) {
      this._setBotText('Bot: watching...')
    }
  }

  /** Tick the timed status countdown — call each frame */
  tickStatus(dtMs: number): void {
    if (this._botStatusTimer <= 0) return

    this._botStatusTimer -= dtMs
    if (this._botStatusTimer <= 0) {
      this._botStatusTimer = 0
      // Revert to holding or idle
      if (this._holdingActive) {
        this._setBotText(this._holdingText)
      } else {
        this._setBotText('Bot: watching...')
      }
    }
  }

  private _setBotText(text: string): void {
    if (text !== this._lastBotStatus) {
      this._lastBotStatus = text
      this.botStatusText.text = text
    }
  }

  /** Get total height including bot status line */
  getTotalHeight(): number {
    return HUD_HEIGHT + 24
  }
}
