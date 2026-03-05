import { Container, Graphics, Text } from 'pixi.js'
import { COLORS } from './styles/colors'
import { CAPTION_STYLE } from './styles/typography'
import type { ChartRenderer } from './chart-renderer'

const POOL_SIZE = 5
const FADE_DURATION_MS = 10_000

interface ExitMarkerData {
  time: number
  price: number
  pnl: number
  createdAt: number
  active: boolean
}

interface ExitMarkerVisual {
  dot: Graphics
  label: Text
}

export class ExitMarkerPool {
  readonly view = new Container()

  private readonly data: ExitMarkerData[] = []
  private readonly visuals: ExitMarkerVisual[] = []

  constructor() {
    for (let i = 0; i < POOL_SIZE; i++) {
      const dot = new Graphics()
      const label = new Text({
        text: '',
        style: { ...CAPTION_STYLE, fontSize: 10 },
      })
      label.anchor.set(0.5, 1.2)
      dot.visible = false
      label.visible = false
      this.view.addChild(dot, label)

      this.visuals.push({ dot, label })
      this.data.push({ time: 0, price: 0, pnl: 0, createdAt: 0, active: false })
    }
  }

  /** Record an exit marker when a play closes */
  addExit(time: number, price: number, pnl: number, matchTime: number): void {
    // Find an inactive slot, or reuse the oldest
    let slot = -1
    let oldestAge = -1
    for (let i = 0; i < POOL_SIZE; i++) {
      if (!this.data[i]!.active) {
        slot = i
        break
      }
      const age = matchTime - this.data[i]!.createdAt
      if (age > oldestAge) {
        oldestAge = age
        slot = i
      }
    }

    const d = this.data[slot]!
    d.time = time
    d.price = price
    d.pnl = pnl
    d.createdAt = matchTime
    d.active = true

    const v = this.visuals[slot]!
    const color = pnl >= 0 ? COLORS.POSITIVE_GREEN : COLORS.NEGATIVE_RED
    const sign = pnl >= 0 ? '+' : ''
    v.label.text = `${sign}${Math.round(pnl)}`
    v.label.style.fill = color

    // Draw circle once at local origin — position updates via .position
    v.dot.clear()
    v.dot.circle(0, 0, 5)
    v.dot.fill(color)
    v.dot.visible = true
    v.label.visible = true
  }

  /** Update positions and fade. Call every frame. */
  update(matchTime: number, chartRenderer: ChartRenderer): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      const d = this.data[i]!
      if (!d.active) continue

      const elapsed = matchTime - d.createdAt
      const alpha = 1 - elapsed / FADE_DURATION_MS

      if (alpha <= 0) {
        this.release(i)
        continue
      }

      const screenX = chartRenderer.timeToScreenX(d.time)
      if (isNaN(screenX)) {
        this.release(i)
        continue
      }

      const screenY = chartRenderer.priceToScreenY(d.price)
      const v = this.visuals[i]!

      // Move + fade — no GPU geometry rebuild per frame
      v.dot.position.set(screenX, screenY)
      v.dot.alpha = alpha

      v.label.position.set(screenX, screenY)
      v.label.alpha = alpha
    }
  }

  /** Reset all markers (match end) */
  reset(): void {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.release(i)
    }
  }

  private release(index: number): void {
    this.data[index]!.active = false
    this.visuals[index]!.dot.visible = false
    this.visuals[index]!.label.visible = false
  }
}
