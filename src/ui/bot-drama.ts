import { Container, Text } from 'pixi.js'
import gsap from 'gsap'
import { eventBus } from '../core/event-bus'

const HOLD_DURATION = 1.2
const FADE_DURATION = 0.4
const SLIDE_DISTANCE = 60
const FONT_SIZE_BIG = 18
const FONT_SIZE_RESULT = 16

interface QueuedNotification {
  text: string
  color: number
  isBigEntry: boolean
}

/**
 * Queued notification system for bot drama events.
 * Shows one notification at a time — big entries and bot win results.
 */
export class BotDrama extends Container {
  private notifText: Text
  private queue: QueuedNotification[] = []
  private isShowing = false
  private screenWidth = 0

  // Event cleanup
  private cleanups: Array<() => void> = []

  constructor() {
    super()

    this.notifText = new Text({
      text: '',
      style: {
        fontSize: FONT_SIZE_BIG,
        fontFamily: 'monospace',
        fontWeight: 'bold',
        fill: 0xffffff,
      },
    })
    this.notifText.anchor.set(1, 0.5) // right-aligned
    this.notifText.alpha = 0
    this.notifText.visible = false
    this.addChild(this.notifText)

    // Wire events
    this.wireEvent('bot:enter', (data) => {
      if (data.sizePercent > 0.30) {
        const pct = Math.round(data.sizePercent * 100)
        this.enqueue({
          text: `${data.botName.toUpperCase()} WENT BIG — ${pct}%`,
          color: this.getBotColor(data.botName),
          isBigEntry: true,
        })
      }
    })

    this.wireEvent('bot:close:result', (data) => {
      if (data.pnl > 0) {
        const pnlStr = data.pnl >= 1000
          ? `+${(data.pnl / 1000).toFixed(1)}K`
          : `+${Math.round(data.pnl)}`
        this.enqueue({
          text: `${data.botName}: ${pnlStr}`,
          color: this.getBotColor(data.botName),
          isBigEntry: false,
        })
      }
    })
  }

  resize(width: number): void {
    this.screenWidth = width
    this.notifText.position.set(width - 12, 0)
  }

  private enqueue(notification: QueuedNotification): void {
    // Max 3 queued to avoid stale buildup
    if (this.queue.length >= 3) {
      this.queue.shift()
    }
    this.queue.push(notification)
    if (!this.isShowing) {
      this.showNext()
    }
  }

  private showNext(): void {
    const next = this.queue.shift()
    if (!next) {
      this.isShowing = false
      return
    }

    this.isShowing = true
    const { text, color, isBigEntry } = next

    this.notifText.text = text
    this.notifText.style.fill = color
    this.notifText.style.fontSize = isBigEntry ? FONT_SIZE_BIG : FONT_SIZE_RESULT
    this.notifText.visible = true
    this.notifText.alpha = 0

    // Start off-screen right, slide in
    const targetX = this.screenWidth - 12
    this.notifText.position.set(targetX + SLIDE_DISTANCE, 0)

    gsap.killTweensOf(this.notifText)
    gsap.killTweensOf(this.notifText.position)

    // Slide in
    gsap.to(this.notifText.position, {
      x: targetX,
      duration: 0.3,
      ease: 'power2.out',
    })
    gsap.to(this.notifText, {
      alpha: 1,
      duration: 0.2,
      ease: 'power1.out',
    })

    // Hold then fade out
    gsap.to(this.notifText, {
      alpha: 0,
      duration: FADE_DURATION,
      delay: HOLD_DURATION,
      ease: 'power1.in',
      onComplete: () => {
        this.notifText.visible = false
        this.showNext()
      },
    })
  }

  private getBotColor(name: string): number {
    // Map bot names to their personality colors
    switch (name) {
      case 'Ace': return 0xff4466
      case 'Sage': return 0x4488ff
      case 'Nova': return 0xaa44ff
      default: return 0xffffff
    }
  }

  private wireEvent<K extends keyof import('../core/event-bus').GameEvents>(
    event: K,
    handler: (data: import('../core/event-bus').GameEvents[K]) => void,
  ): void {
    eventBus.on(event, handler)
    this.cleanups.push(() => eventBus.off(event, handler))
  }

  destroy(): void {
    for (const cleanup of this.cleanups) {
      cleanup()
    }
    this.cleanups.length = 0
    gsap.killTweensOf(this.notifText)
    gsap.killTweensOf(this.notifText.position)
    super.destroy({ children: true })
  }
}
