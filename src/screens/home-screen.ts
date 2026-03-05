import { Container, Text } from 'pixi.js'
import type { IScreen } from '../core/screen-manager'
import type { PlayMode } from '../game/types'
import { COLORS } from '../ui/styles/colors'
import {
  HEADING_STYLE,
  BODY_STYLE,
  CAPTION_STYLE,
} from '../ui/styles/typography'
import { BorderedButton } from '../ui/components/bordered-button'
import { createMatchHistory } from '../game/match-history'

const MODE_STORAGE_KEY = 'scalpr_play_mode'

export class HomeScreen implements IScreen {
  readonly view = new Container()

  private logo: Text
  private tagline: Text
  private playButton: BorderedButton
  private tutorialButton: BorderedButton
  private statsText: Text

  // Mode toggle
  private oneShotButton: BorderedButton
  private traderButton: BorderedButton
  private selectedMode: PlayMode

  private onPlay: ((mode: PlayMode) => void) | null = null
  private onTutorial: (() => void) | null = null

  constructor() {
    // Restore last-used mode
    const stored = localStorage.getItem(MODE_STORAGE_KEY)
    this.selectedMode = stored === 'TRADER' ? 'TRADER' : 'ONE_SHOT'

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

    // Mode toggle buttons
    this.oneShotButton = new BorderedButton({
      text: 'ONE SHOT',
      width: 112,
      color: COLORS.WHITE,
    })
    this.oneShotButton.on('pointerdown', () => this.setMode('ONE_SHOT'))

    this.traderButton = new BorderedButton({
      text: 'TRADER',
      width: 112,
      color: COLORS.ELECTRIC_BLUE,
    })
    this.traderButton.on('pointerdown', () => this.setMode('TRADER'))

    this.playButton = new BorderedButton({
      text: 'START MATCH',
      width: 240,
      color: COLORS.POSITIVE_GREEN,
    })
    this.playButton.on('pointerdown', () => this.onPlay?.(this.selectedMode))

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
      this.oneShotButton,
      this.traderButton,
      this.playButton,
      this.tutorialButton,
      this.statsText,
    )

    this.updateModeVisuals()
  }

  setOnPlay(callback: (mode: PlayMode) => void): void {
    this.onPlay = callback
  }

  setOnTutorial(callback: () => void): void {
    this.onTutorial = callback
  }

  private setMode(mode: PlayMode): void {
    this.selectedMode = mode
    localStorage.setItem(MODE_STORAGE_KEY, mode)
    this.updateModeVisuals()
  }

  private updateModeVisuals(): void {
    const isOneShot = this.selectedMode === 'ONE_SHOT'
    this.oneShotButton.alpha = isOneShot ? 1 : 0.4
    this.traderButton.alpha = isOneShot ? 0.4 : 1
  }

  resize(width: number, height: number): void {
    const cx = width / 2

    this.logo.position.set(cx, height * 0.22)
    this.tagline.position.set(cx, height * 0.22 + 50)

    // Mode toggle — two buttons side by side
    const toggleY = height * 0.40
    this.oneShotButton.position.set(cx - 120, toggleY)
    this.traderButton.position.set(cx + 8, toggleY)

    this.playButton.position.set(cx - 120, height * 0.52)
    this.tutorialButton.position.set(cx - 120, height * 0.52 + 64)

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
    this.oneShotButton.removeAllListeners()
    this.traderButton.removeAllListeners()
    this.view.destroy({ children: true })
  }
}
