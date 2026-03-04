import { Container, Graphics, Text } from 'pixi.js'
import gsap from 'gsap'
import type { IScreen } from '../core/screen-manager'
import type { MatchResult, MatchStats, ParticipantResult } from '../game/types'
import { COLORS } from '../ui/styles/colors'
import {
  HEADING_STYLE,
  SUBHEADING_STYLE,
  MONO_STYLE,
  CAPTION_STYLE,
} from '../ui/styles/typography'
import { BorderedButton } from '../ui/components/bordered-button'
import { formatCoins, formatPercent } from '../utils/formatters'

const BAR_HEIGHT = 24
const BAR_MAX_WIDTH = 180
const BAR_GAP = 8
const BAR_BORDER_RADIUS = 4

export class MatchResultScreen implements IScreen {
  readonly view = new Container()

  private timeline: gsap.core.Timeline | null = null
  private _timelineStarted = false
  private _playAgainPulse: gsap.core.Tween | null = null

  // UI elements
  private timesUpText: Text
  private rankText: Text
  private barsContainer = new Container()
  private barBgs: Graphics[] = []
  private barFills: Graphics[] = []
  private barLabels: Text[] = []
  private barValues: Text[] = []
  private statsContainer = new Container()
  private badgeText: Text
  private playAgainButton: BorderedButton
  private homeButton: BorderedButton

  private screenWidth = 0
  private screenHeight = 0

  constructor(
    private readonly result: MatchResult,
    onPlayAgain: () => void,
    onHome: () => void,
  ) {
    // "TIME'S UP"
    this.timesUpText = new Text({
      text: "TIME'S UP",
      style: { ...HEADING_STYLE, fontSize: 28 },
    })
    this.timesUpText.anchor.set(0.5)
    this.timesUpText.alpha = 0

    // Player rank
    const rankLabel = this.getRankLabel(result.playerRank)
    const rankColor = result.playerRank === 1 ? COLORS.POSITIVE_GREEN :
      result.playerRank <= 2 ? COLORS.WHITE : COLORS.NEGATIVE_RED
    this.rankText = new Text({
      text: rankLabel,
      style: { ...HEADING_STYLE, fontSize: 36, fill: rankColor },
    })
    this.rankText.anchor.set(0.5)
    this.rankText.alpha = 0
    this.rankText.scale.set(0)

    // Build 4 participant bars
    for (let i = 0; i < result.participants.length; i++) {
      const p = result.participants[i]!

      const bg = new Graphics()
      const fill = new Graphics()

      const label = new Text({
        text: p.isPlayer ? 'YOU' : p.name.toUpperCase(),
        style: { ...SUBHEADING_STYLE, fontSize: 12, fill: p.isPlayer ? COLORS.POSITIVE_GREEN : COLORS.WHITE },
      })
      label.anchor.set(1, 0.5)

      const value = new Text({
        text: formatCoins(p.bankroll),
        style: { ...MONO_STYLE, fontSize: 14 },
      })
      value.anchor.set(1, 0.5)

      this.barBgs.push(bg)
      this.barFills.push(fill)
      this.barLabels.push(label)
      this.barValues.push(value)

      this.barsContainer.addChild(bg, fill, label, value)
    }

    // Stats — player only
    const playerParticipant = result.participants.find(p => p.isPlayer)
    if (playerParticipant) {
      this.buildStatsTable(playerParticipant.stats)
    }
    this.statsContainer.alpha = 0

    // Badge
    const playerStats = playerParticipant?.stats
    this.badgeText = new Text({
      text: playerStats ? `Your Style: ${playerStats.badge}` : '',
      style: { ...SUBHEADING_STYLE, fontSize: 16, fill: playerStats ? this.badgeColor(playerStats.badge) : COLORS.WHITE },
    })
    this.badgeText.anchor.set(0.5)
    this.badgeText.alpha = 0

    // Buttons
    this.playAgainButton = new BorderedButton({
      text: 'PLAY AGAIN',
      width: 200,
      color: COLORS.POSITIVE_GREEN,
    })
    this.playAgainButton.on('pointerdown', onPlayAgain)
    this.playAgainButton.alpha = 0

    this.homeButton = new BorderedButton({
      text: 'HOME',
      width: 200,
      color: COLORS.MUTED_GRAY,
    })
    this.homeButton.on('pointerdown', onHome)
    this.homeButton.alpha = 0

    this.view.addChild(
      this.timesUpText,
      this.barsContainer,
      this.rankText,
      this.statsContainer,
      this.badgeText,
      this.playAgainButton,
      this.homeButton,
    )
  }

  resize(width: number, height: number): void {
    this.screenWidth = width
    this.screenHeight = height
    const cx = width / 2

    this.timesUpText.position.set(cx, height * 0.08)

    // Bars section
    const barsX = cx - BAR_MAX_WIDTH / 2
    const barsStartY = height * 0.15

    for (let i = 0; i < this.result.participants.length; i++) {
      const barY = barsStartY + i * (BAR_HEIGHT + BAR_GAP)

      this.barLabels[i]!.position.set(barsX - 8, barY + BAR_HEIGHT / 2)

      this.barBgs[i]!.position.set(barsX, barY)
      this.drawBarBg(this.barBgs[i]!)

      this.barFills[i]!.position.set(barsX, barY)

      this.barValues[i]!.position.set(barsX + BAR_MAX_WIDTH + 70, barY + BAR_HEIGHT / 2)
    }

    this.rankText.position.set(cx, height * 0.40)
    this.statsContainer.position.set(cx - 100, height * 0.48)
    this.badgeText.position.set(cx, height * 0.74)
    this.playAgainButton.position.set(cx - 100, height * 0.80)
    this.homeButton.position.set(cx - 100, height * 0.80 + 60)

    if (!this._timelineStarted) {
      this._timelineStarted = true
      this.timeline = this.buildTimeline()
    }
  }

  update(_dt: number): void {
    // No per-frame updates — GSAP handles everything
  }

  destroy(): void {
    this.timeline?.kill()
    this._playAgainPulse?.kill()
    this.playAgainButton.removeAllListeners()
    this.homeButton.removeAllListeners()
    this.view.destroy({ children: true })
  }

  // --- Private ---

  private buildTimeline(): gsap.core.Timeline {
    const participants = this.result.participants
    const maxBankroll = Math.max(...participants.map(p => p.bankroll), 1)

    const tl = gsap.timeline()

    // 1. "TIME'S UP" fade in
    tl.to(this.timesUpText, { alpha: 1, duration: 0.4 })

    // 2. Bankroll bars race fill (all 4) — one proxy per bar
    for (let i = 0; i < participants.length; i++) {
      const idx = i
      const targetW = (participants[i]!.bankroll / maxBankroll) * BAR_MAX_WIDTH
      const color = participants[i]!.color
      const proxy = { w: 0 }

      tl.to(proxy, {
        w: targetW,
        duration: 1.5,
        ease: 'power2.out',
        onUpdate: () => {
          this.drawBarFill(this.barFills[idx]!, proxy.w, color)
        },
      }, i === 0 ? '>' : '<') // first bar starts after TIME'S UP, rest run in parallel
    }

    // 3. Suspenseful pause
    tl.to({}, { duration: 0.6 })

    // 4. Rank text scale bounce
    tl.to(this.rankText, { alpha: 1, duration: 0.01 })
    tl.fromTo(this.rankText.scale, { x: 0, y: 0 }, {
      x: 1, y: 1,
      duration: 0.5,
      ease: 'back.out(1.7)',
    }, '<')

    // 5. Stats table fade in
    tl.to(this.statsContainer, { alpha: 1, duration: 0.4 })

    // 6. Badge fade in
    tl.to(this.badgeText, { alpha: 1, duration: 0.3 })

    // 7. Buttons fade in + Play Again pulse
    tl.to(this.playAgainButton, {
      alpha: 1,
      duration: 0.3,
      onComplete: () => {
        this._playAgainPulse = gsap.to(this.playAgainButton.scale, {
          x: 1.05, y: 1.05,
          duration: 0.8,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        })
      },
    })
    tl.to(this.homeButton, { alpha: 1, duration: 0.3 }, '<0.1')

    return tl
  }

  private drawBarBg(g: Graphics): void {
    g.clear()
    g.roundRect(0, 0, BAR_MAX_WIDTH, BAR_HEIGHT, BAR_BORDER_RADIUS)
    g.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
    g.roundRect(0, 0, BAR_MAX_WIDTH, BAR_HEIGHT, BAR_BORDER_RADIUS)
    g.stroke({ width: 1, color: COLORS.DARK_GRAY })
  }

  private drawBarFill(g: Graphics, width: number, color: number): void {
    g.clear()
    if (width < 1) return
    g.roundRect(0, 0, width, BAR_HEIGHT, BAR_BORDER_RADIUS)
    g.fill({ color, alpha: 0.8 })
  }

  private buildStatsTable(player: MatchStats): void {
    const rows = [
      ['', 'YOU'],
      ['Plays', String(player.plays)],
      ['Win %', formatPercent(player.winRate)],
      ['Avg Size', formatPercent(player.avgSizePercent)],
      ['Best Win', player.bestWin > 0 ? `+${formatCoins(player.bestWin)}` : '-'],
      ['Worst Loss', player.worstLoss < 0 ? formatCoins(player.worstLoss) : '-'],
      ['Avg Hold', this.formatHoldTime(player.avgHoldMs)],
    ]

    const colWidths = [80, 80]
    const rowHeight = 22

    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r]!.length; c++) {
        const isHeader = r === 0
        const text = new Text({
          text: rows[r]![c]!,
          style: isHeader
            ? { ...SUBHEADING_STYLE, fontSize: 12 }
            : { ...CAPTION_STYLE, fontSize: 12, fill: c === 0 ? COLORS.MUTED_GRAY : COLORS.WHITE },
        })
        if (c > 0) text.anchor.set(1, 0)
        text.position.set(
          c === 0 ? 0 : colWidths[0]! + colWidths[1]!,
          r * rowHeight,
        )
        this.statsContainer.addChild(text)
      }
    }
  }

  private formatHoldTime(ms: number): string {
    if (ms === 0) return '-'
    const secs = ms / 1000
    return `${secs.toFixed(1)}s`
  }

  private getRankLabel(rank: number): string {
    const suffix = rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'
    if (rank === 1) return 'YOU WIN!'
    return `YOU PLACED ${rank}${suffix}`
  }

  private badgeColor(badge: string): number {
    switch (badge) {
      case 'Shark': return COLORS.ELECTRIC_BLUE
      case 'Grinder': return COLORS.POSITIVE_GREEN
      case 'Degen': return COLORS.NEGATIVE_RED
      case 'Turtle': return COLORS.MUTED_GRAY
      default: return COLORS.WHITE
    }
  }
}
