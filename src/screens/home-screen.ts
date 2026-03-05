import { Container, Text } from 'pixi.js'
import type { IScreen } from '../core/screen-manager'
import { COLORS } from '../ui/styles/colors'
import {
  HEADING_STYLE,
  BODY_STYLE,
  CAPTION_STYLE,
} from '../ui/styles/typography'
import { BorderedButton } from '../ui/components/bordered-button'
import { createMatchHistory } from '../game/match-history'

export class HomeScreen implements IScreen {
  readonly view = new Container()

  private logo: Text
  private tagline: Text
  private playButton: BorderedButton
  private tutorialButton: BorderedButton
  private statsText: Text

  private onPlay: (() => void) | null = null
  private onTutorial: (() => void) | null = null

  constructor() {
    this.logo = new Text({
      text: '\u{1F4C8} SCALPR',
      style: { ...HEADING_STYLE, fontSize: 48, fontWeight: '700' },
    })
    this.logo.anchor.set(0.5)

    this.tagline = new Text({
      text: 'Predict. Charge. Win.',
      style: { ...BODY_STYLE, fontSize: 16, fill: COLORS.MUTED_GRAY },
    })
    this.tagline.anchor.set(0.5)

    this.playButton = new BorderedButton({
      text: 'PLAY vs BOT',
      width: 240,
      color: COLORS.WHITE,
    })
    this.playButton.on('pointerdown', () => this.onPlay?.())

    this.tutorialButton = new BorderedButton({
      text: 'TUTORIAL',
      width: 240,
      color: COLORS.ELECTRIC_BLUE,
    })
    this.tutorialButton.on('pointerdown', () => this.onTutorial?.())

    this.statsText = new Text({
      text: 'Wins: 0  |  Games: 0',
      style: CAPTION_STYLE,
    })
    this.statsText.anchor.set(0.5)

    this.view.addChild(
      this.logo,
      this.tagline,
      this.playButton,
      this.tutorialButton,
      this.statsText,
    )
  }

  setOnPlay(callback: () => void): void {
    this.onPlay = callback
  }

  setOnTutorial(callback: () => void): void {
    this.onTutorial = callback
  }

  resize(width: number, height: number): void {
    const cx = width / 2

    this.logo.position.set(cx, height * 0.25)
    this.tagline.position.set(cx, height * 0.25 + 50)

    this.playButton.position.set(cx - 120, height * 0.50)
    this.tutorialButton.position.set(cx - 120, height * 0.50 + 64)

    this.statsText.position.set(cx, height * 0.85)
  }

  onEnter(): void {
    // Refresh stats from localStorage — picks up results from last match
    const stats = createMatchHistory().getStats()
    this.statsText.text = `Wins: ${stats.wins}  |  Games: ${stats.games}`
  }

  update(_dt: number): void {
    // No per-frame updates needed on home screen
  }

  destroy(): void {
    this.playButton.removeAllListeners()
    this.tutorialButton.removeAllListeners()
    this.view.destroy({ children: true })
  }
}
