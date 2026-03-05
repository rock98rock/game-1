import { Container, Graphics, Text } from 'pixi.js'
import { COLORS } from './styles/colors'
import { ZOOM_LEVELS, DEFAULT_ZOOM_INDEX } from '../game/config'

const BUTTON_SIZE = 32
const BUTTON_GAP = 4
const BUTTON_RADIUS = 6

const ZOOM_LABELS = ['S', 'M', 'L'] as const

export class ChartZoomControls extends Container {
  private zoomIndex = DEFAULT_ZOOM_INDEX
  private zoomLabel: Text
  private plusBg: Graphics
  private minusBg: Graphics

  constructor(private readonly onZoomChange: (levelIndex: number) => void) {
    super()

    // Plus button (top)
    this.plusBg = new Graphics()
    this.drawButton(this.plusBg, 0)
    this.addChild(this.plusBg)

    const plusText = new Text({
      text: '+',
      style: { fontSize: 18, fontWeight: '700', fill: COLORS.WHITE, fontFamily: 'monospace' },
    })
    plusText.anchor.set(0.5)
    plusText.position.set(BUTTON_SIZE / 2, BUTTON_SIZE / 2)
    this.plusBg.addChild(plusText)

    this.plusBg.eventMode = 'static'
    this.plusBg.cursor = 'pointer'
    this.plusBg.on('pointerdown', () => this.changeZoom(1))

    // Label (middle)
    this.zoomLabel = new Text({
      text: ZOOM_LABELS[this.zoomIndex]!,
      style: { fontSize: 11, fontWeight: '600', fill: COLORS.MUTED_GRAY, fontFamily: 'monospace' },
    })
    this.zoomLabel.anchor.set(0.5)
    this.zoomLabel.position.set(BUTTON_SIZE / 2, BUTTON_SIZE + BUTTON_GAP + 8)
    this.addChild(this.zoomLabel)

    // Minus button (bottom)
    const minusY = BUTTON_SIZE + BUTTON_GAP + 20
    this.minusBg = new Graphics()
    this.drawButton(this.minusBg, minusY)
    this.addChild(this.minusBg)

    const minusText = new Text({
      text: '-',
      style: { fontSize: 18, fontWeight: '700', fill: COLORS.WHITE, fontFamily: 'monospace' },
    })
    minusText.anchor.set(0.5)
    minusText.position.set(BUTTON_SIZE / 2, minusY + BUTTON_SIZE / 2)
    this.minusBg.addChild(minusText)

    this.minusBg.eventMode = 'static'
    this.minusBg.cursor = 'pointer'
    this.minusBg.on('pointerdown', () => this.changeZoom(-1))

    this.updateButtonStates()
  }

  private drawButton(g: Graphics, y: number): void {
    g.roundRect(0, y, BUTTON_SIZE, BUTTON_SIZE, BUTTON_RADIUS)
    g.fill({ color: COLORS.DARK_CARD, alpha: 0.8 })
    g.stroke({ color: COLORS.DARK_GRAY, width: 1 })
  }

  private changeZoom(delta: number): void {
    const next = this.zoomIndex + delta
    if (next < 0 || next >= ZOOM_LEVELS.length) return

    this.zoomIndex = next
    this.zoomLabel.text = ZOOM_LABELS[this.zoomIndex]!
    this.onZoomChange(this.zoomIndex)
    this.updateButtonStates()
  }

  private updateButtonStates(): void {
    this.minusBg.alpha = this.zoomIndex === 0 ? 0.4 : 1.0
    this.plusBg.alpha = this.zoomIndex === ZOOM_LEVELS.length - 1 ? 0.4 : 1.0
  }
}
