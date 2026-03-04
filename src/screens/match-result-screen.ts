import { Container, Graphics, Text } from 'pixi.js'
import gsap from 'gsap'
import type { IScreen } from '../core/screen-manager'
import type { MatchResult, MatchStats } from '../game/types'
import { COLORS } from '../ui/styles/colors'
import {
  HEADING_STYLE,
  SUBHEADING_STYLE,
  BODY_STYLE,
  MONO_STYLE,
  CAPTION_STYLE,
} from '../ui/styles/typography'
import { BorderedButton } from '../ui/components/bordered-button'
import { formatCoins, formatPercent } from '../utils/formatters'

const BAR_HEIGHT = 32
const BAR_MAX_WIDTH = 220
const BAR_GAP = 12
const BAR_BORDER_RADIUS = 6

export class MatchResultScreen implements IScreen {
  readonly view = new Container()

  private timeline: gsap.core.Timeline | null = null
  private _timelineStarted = false

  // UI elements
  private timesUpText: Text
  private playerBarBg = new Graphics()
  private playerBarFill = new Graphics()
  private botBarBg = new Graphics()
  private botBarFill = new Graphics()
  private playerBarLabel: Text
  private botBarLabel: Text
  private playerBankrollText: Text
  private botBankrollText: Text
  private winnerText: Text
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

    // Bar labels
    this.playerBarLabel = new Text({
      text: 'YOU',
      style: { ...SUBHEADING_STYLE, fontSize: 14 },
    })
    this.botBarLabel = new Text({
      text: 'BOT',
      style: { ...SUBHEADING_STYLE, fontSize: 14 },
    })

    // Bankroll values (revealed with bars)
    this.playerBankrollText = new Text({
      text: formatCoins(result.playerBankroll),
      style: { ...MONO_STYLE, fontSize: 16 },
    })
    this.playerBankrollText.anchor.set(1, 0.5)

    this.botBankrollText = new Text({
      text: formatCoins(result.botBankroll),
      style: { ...MONO_STYLE, fontSize: 16 },
    })
    this.botBankrollText.anchor.set(1, 0.5)

    // Winner text
    const winnerLabel =
      result.winner === 'player' ? 'YOU WIN!' :
      result.winner === 'bot' ? 'YOU LOSE' : 'TIE GAME'
    const winnerColor =
      result.winner === 'player' ? COLORS.POSITIVE_GREEN :
      result.winner === 'bot' ? COLORS.NEGATIVE_RED : COLORS.WHITE

    this.winnerText = new Text({
      text: winnerLabel,
      style: { ...HEADING_STYLE, fontSize: 36, fill: winnerColor },
    })
    this.winnerText.anchor.set(0.5)
    this.winnerText.alpha = 0
    this.winnerText.scale.set(0)

    // Stats
    this.buildStatsTable(result.playerStats, result.botStats)
    this.statsContainer.alpha = 0

    // Badge
    this.badgeText = new Text({
      text: `Your Style: ${result.playerStats.badge}`,
      style: { ...SUBHEADING_STYLE, fontSize: 16, fill: this.badgeColor(result.playerStats.badge) },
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

    // Bar containers
    const barsContainer = new Container()
    barsContainer.addChild(
      this.playerBarBg, this.playerBarFill,
      this.botBarBg, this.botBarFill,
      this.playerBarLabel, this.botBarLabel,
      this.playerBankrollText, this.botBankrollText,
    )

    this.view.addChild(
      this.timesUpText,
      barsContainer,
      this.winnerText,
      this.statsContainer,
      this.badgeText,
      this.playAgainButton,
      this.homeButton,
    )

    // Timeline deferred to resize() — positions must be set before animation starts
  }

  resize(width: number, height: number): void {
    this.screenWidth = width
    this.screenHeight = height
    const cx = width / 2

    this.timesUpText.position.set(cx, height * 0.08)

    // Bars section — centered, using local coords + position
    const barsX = cx - BAR_MAX_WIDTH / 2
    const barsY = height * 0.16

    this.playerBarLabel.position.set(barsX - 40, barsY + BAR_HEIGHT / 2)
    this.playerBarLabel.anchor.set(1, 0.5)

    this.playerBarBg.position.set(barsX, barsY)
    this.drawBarBg(this.playerBarBg)
    this.playerBarFill.position.set(barsX, barsY)
    this.playerBankrollText.position.set(barsX + BAR_MAX_WIDTH + 80, barsY + BAR_HEIGHT / 2)

    const botBarY = barsY + BAR_HEIGHT + BAR_GAP
    this.botBarLabel.position.set(barsX - 40, botBarY + BAR_HEIGHT / 2)
    this.botBarLabel.anchor.set(1, 0.5)

    this.botBarBg.position.set(barsX, botBarY)
    this.drawBarBg(this.botBarBg)
    this.botBarFill.position.set(barsX, botBarY)
    this.botBankrollText.position.set(barsX + BAR_MAX_WIDTH + 80, botBarY + BAR_HEIGHT / 2)

    this.winnerText.position.set(cx, height * 0.36)

    this.statsContainer.position.set(cx - 130, height * 0.44)

    this.badgeText.position.set(cx, height * 0.72)

    this.playAgainButton.position.set(cx - 100, height * 0.80)
    this.homeButton.position.set(cx - 100, height * 0.80 + 60)

    // Start timeline after first layout — positions must be set before animation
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
    this.playAgainButton.removeAllListeners()
    this.homeButton.removeAllListeners()
    this.view.destroy({ children: true })
  }

  // --- Private ---

  private buildTimeline(): gsap.core.Timeline {
    const maxBankroll = Math.max(this.result.playerBankroll, this.result.botBankroll, 1)
    const playerWidth = (this.result.playerBankroll / maxBankroll) * BAR_MAX_WIDTH
    const botWidth = (this.result.botBankroll / maxBankroll) * BAR_MAX_WIDTH

    const playerColor = this.result.winner === 'player' ? COLORS.POSITIVE_GREEN :
      this.result.winner === 'tie' ? COLORS.WHITE : COLORS.NEGATIVE_RED
    const botColor = this.result.winner === 'bot' ? COLORS.POSITIVE_GREEN :
      this.result.winner === 'tie' ? COLORS.WHITE : COLORS.NEGATIVE_RED

    const tl = gsap.timeline()

    // 1. "TIME'S UP" fade in
    tl.to(this.timesUpText, { alpha: 1, duration: 0.4 })

    // 2. Bankroll bars race fill
    const barState = { playerW: 0, botW: 0 }
    tl.to(barState, {
      playerW: playerWidth,
      botW: botWidth,
      duration: 1.5,
      ease: 'power2.out',
      onUpdate: () => {
        this.drawBarFill(this.playerBarFill, barState.playerW, playerColor)
        this.drawBarFill(this.botBarFill, barState.botW, botColor)
      },
    })

    // 3. Suspenseful pause
    tl.to({}, { duration: 0.6 })

    // 4. Winner text scale bounce
    tl.to(this.winnerText, {
      alpha: 1,
      duration: 0.01,
    })
    tl.fromTo(this.winnerText.scale, { x: 0, y: 0 }, {
      x: 1,
      y: 1,
      duration: 0.5,
      ease: 'back.out(1.7)',
    }, '<')

    // 5. Stats table fade in
    tl.to(this.statsContainer, { alpha: 1, duration: 0.4 })

    // 6. Badge fade in
    tl.to(this.badgeText, { alpha: 1, duration: 0.3 })

    // 7. Buttons fade in
    tl.to(this.playAgainButton, { alpha: 1, duration: 0.3 })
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

  private buildStatsTable(player: MatchStats, bot: MatchStats): void {
    const rows = [
      ['', 'YOU', 'BOT'],
      ['Plays', String(player.plays), String(bot.plays)],
      ['Win %', formatPercent(player.winRate), formatPercent(bot.winRate)],
      ['Avg Size', formatPercent(player.avgSizePercent), formatPercent(bot.avgSizePercent)],
      ['Best Win', player.bestWin > 0 ? `+${formatCoins(player.bestWin)}` : '-', bot.bestWin > 0 ? `+${formatCoins(bot.bestWin)}` : '-'],
      ['Worst Loss', player.worstLoss < 0 ? formatCoins(player.worstLoss) : '-', bot.worstLoss < 0 ? formatCoins(bot.worstLoss) : '-'],
      ['Avg Hold', this.formatHoldTime(player.avgHoldMs), this.formatHoldTime(bot.avgHoldMs)],
    ]

    const colWidths = [80, 80, 80]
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
          c === 0 ? 0 : colWidths[0]! + (c === 1 ? colWidths[1]! : colWidths[1]! + colWidths[2]!),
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
