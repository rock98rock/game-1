import { Container, Graphics, Text } from 'pixi.js'
import gsap from 'gsap'
import { COLORS } from './styles/colors'
import { HUD_STYLE, CAPTION_STYLE } from './styles/typography'
import { formatCoins, formatTime } from '../utils/formatters'
import { GAME_CONFIG } from '../game/config'
import { soundManager } from '../audio/sound-manager'

const TIMER_ROW_HEIGHT = 28
const LEADERBOARD_ROW_HEIGHT = 18
const LEADERBOARD_ROWS = 4
const HUD_PADDING = 12
const BAR_MAX_WIDTH_RATIO = 0.35 // fraction of hud width for bars

export interface LeaderboardEntry {
  name: string
  color: number
  bankroll: number
  isPlayer: boolean
}

interface LeaderboardRow {
  container: Container
  rankText: Text
  nameText: Text
  bar: Graphics
  valueText: Text
  barFullWidth: number
  lastColor: number
}

export class Hud extends Container {
  private bg = new Graphics()
  private timerText: Text

  private hudWidth = 0
  private rows: LeaderboardRow[] = []
  private leaderboardContainer = new Container()

  // Throttle — preallocated
  private _lastSecond = -1
  private _lastBankrolls: number[] = new Array(LEADERBOARD_ROWS).fill(-1)

  // Preallocated sort buffer — reused each update
  private _sortBuffer: LeaderboardEntry[] = []

  // Urgency pulse
  private _urgencyTween: gsap.core.Tween | null = null
  private _urgencyStarted = false

  constructor() {
    super()

    this.timerText = new Text({
      text: formatTime(GAME_CONFIG.MATCH_DURATION_S),
      style: HUD_STYLE.clone(),
    })
    this.timerText.anchor.set(0.5, 0)

    this.addChild(this.bg, this.timerText, this.leaderboardContainer)

    // Preallocate 4 leaderboard rows
    for (let i = 0; i < LEADERBOARD_ROWS; i++) {
      const container = new Container()

      const rankText = new Text({
        text: `${i + 1}.`,
        style: { ...CAPTION_STYLE, fontSize: 11, fill: COLORS.MUTED_GRAY },
      })
      rankText.anchor.set(0, 0.5)

      const nameText = new Text({
        text: '',
        style: { ...CAPTION_STYLE, fontSize: 11, fill: COLORS.WHITE },
      })
      nameText.anchor.set(0, 0.5)

      const bar = new Graphics()

      const valueText = new Text({
        text: '',
        style: { ...CAPTION_STYLE, fontSize: 11, fill: COLORS.WHITE },
      })
      valueText.anchor.set(1, 0.5)

      container.addChild(bar, rankText, nameText, valueText)
      this.leaderboardContainer.addChild(container)

      this.rows.push({ container, rankText, nameText, bar, valueText, barFullWidth: 0, lastColor: 0 })
    }
  }

  resize(width: number): void {
    this.hudWidth = width
    const totalHeight = this.getTotalHeight()

    this.bg.clear()
    this.bg.rect(0, 0, width, totalHeight)
    this.bg.fill({ color: COLORS.NEAR_BLACK, alpha: 0.85 })

    // Timer centered at top
    this.timerText.position.set(width / 2, 6)

    // Leaderboard starts below timer
    this.leaderboardContainer.position.set(0, TIMER_ROW_HEIGHT)

    const barMaxWidth = width * BAR_MAX_WIDTH_RATIO

    for (let i = 0; i < LEADERBOARD_ROWS; i++) {
      const row = this.rows[i]!
      const cy = LEADERBOARD_ROW_HEIGHT / 2

      // Position container at the row's natural y offset
      row.container.position.set(0, i * LEADERBOARD_ROW_HEIGHT)

      // Position children at fixed y within their container
      row.rankText.position.set(HUD_PADDING, cy)
      row.nameText.position.set(HUD_PADDING + 20, cy)
      row.valueText.position.set(width - HUD_PADDING, cy)

      // Bar position: after name area, before value
      row.bar.position.set(HUD_PADDING + 60, cy - 6)
      row.barFullWidth = barMaxWidth

      // Draw full-width bar once — drive appearance via tint + scaleX
      row.bar.clear()
      row.bar.roundRect(0, 0, barMaxWidth, 12, 3)
      row.bar.fill({ color: 0xffffff, alpha: 0.6 })
      row.bar.scale.x = 0
      row.lastColor = 0
    }
  }

  /** Display timer value — logic layer owns the countdown */
  setTimer(remainingSeconds: number): void {
    const s = Math.floor(remainingSeconds)
    if (s === this._lastSecond) return
    this._lastSecond = s

    this.timerText.text = formatTime(remainingSeconds)

    // Urgency color: last 30 seconds
    if (remainingSeconds <= 30) {
      this.timerText.style.fill = COLORS.NEGATIVE_RED
    }

    // Urgency pulse + tick: last 10 seconds
    if (s <= 10 && s > 0) {
      soundManager.play('tick')
      if (!this._urgencyStarted) {
        this._urgencyStarted = true
        this.startUrgencyPulse()
      }
    }
  }

  /** Update the 4-row leaderboard. Entries are sorted internally by bankroll descending. */
  updateLeaderboard(entries: LeaderboardEntry[]): void {
    // Sort into reusable buffer first (before throttle check)
    this._sortBuffer.length = entries.length
    for (let i = 0; i < entries.length; i++) this._sortBuffer[i] = entries[i]!
    this._sortBuffer.sort((a, b) => b.bankroll - a.bankroll)

    // Throttle: skip if sorted bankrolls haven't changed
    let changed = this._sortBuffer.length !== this._lastBankrolls.length
    if (!changed) {
      for (let i = 0; i < this._sortBuffer.length; i++) {
        if (Math.round(this._sortBuffer[i]!.bankroll) !== this._lastBankrolls[i]) {
          changed = true
          break
        }
      }
    }
    if (!changed) return

    // Find max bankroll for bar scaling
    let maxBankroll = 1
    for (let i = 0; i < this._sortBuffer.length; i++) {
      const br = this._sortBuffer[i]!.bankroll
      if (br > maxBankroll) maxBankroll = br
      this._lastBankrolls[i] = Math.round(br)
    }

    for (let i = 0; i < LEADERBOARD_ROWS && i < this._sortBuffer.length; i++) {
      const entry = this._sortBuffer[i]!
      const row = this.rows[i]!

      row.rankText.text = `${i + 1}.`
      row.nameText.text = entry.isPlayer ? 'You' : entry.name
      row.valueText.text = formatCoins(entry.bankroll)

      // Highlight player row
      if (entry.isPlayer) {
        row.nameText.style.fill = COLORS.POSITIVE_GREEN
        row.valueText.style.fill = COLORS.POSITIVE_GREEN
      } else {
        row.nameText.style.fill = COLORS.WHITE
        row.valueText.style.fill = COLORS.WHITE
      }

      // Update bar color via tint (no geometry redraw)
      if (row.lastColor !== entry.color) {
        row.bar.tint = entry.color
        row.lastColor = entry.color
      }

      // Animate bar width via scaleX
      const targetScale = entry.bankroll / maxBankroll
      gsap.killTweensOf(row.bar.scale)
      gsap.to(row.bar.scale, { x: targetScale, duration: 0.3, ease: 'power2.out' })

      // Animate row y-position for rank changes
      const targetY = i * LEADERBOARD_ROW_HEIGHT + LEADERBOARD_ROW_HEIGHT / 2
      if (Math.abs(row.container.y - targetY) > 1) {
        gsap.killTweensOf(row.container)
        gsap.to(row.container, { y: targetY, duration: 0.3, ease: 'power2.out' })
      }
    }
  }

  /** Get total height including leaderboard */
  getTotalHeight(): number {
    return TIMER_ROW_HEIGHT + LEADERBOARD_ROWS * LEADERBOARD_ROW_HEIGHT + 4
  }

  private startUrgencyPulse(): void {
    this._urgencyTween?.kill()
    this._urgencyTween = gsap.to(this.timerText.scale, {
      x: 1.1,
      y: 1.1,
      duration: 0.5,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    })
  }

  destroy(): void {
    this._urgencyTween?.kill()
    this._urgencyTween = null
    for (const row of this.rows) {
      gsap.killTweensOf(row.bar.scale)
      gsap.killTweensOf(row.container)
    }
    super.destroy({ children: true })
  }
}
