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
    const formatted = formatTime(remainingSeconds)
    if (formatted !== this._lastTimer) {
      this._lastTimer = formatted
      this.timerText.text = formatted

      // Urgency: last 30 seconds
      if (remainingSeconds <= 30) {
        this.timerText.style.fill = COLORS.NEGATIVE_RED
      }
    }
  }

  updateBankroll(bankroll: number): void {
    const formatted = `You: ${formatCoins(bankroll)}`
    if (formatted !== this._lastBankroll) {
      this._lastBankroll = formatted
      this.bankrollText.text = formatted
    }
  }

  /** Get total height including bot status line */
  getTotalHeight(): number {
    return HUD_HEIGHT + 24
  }
}
