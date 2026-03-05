import { eventBus, type GameEvents } from '../core/event-bus'
import { soundManager } from './sound-manager'

type Handler<K extends keyof GameEvents> = (data: GameEvents[K]) => void

/**
 * Centralizes all gameplay audio wiring.
 * Subscribes to EventBus events and plays appropriate sounds.
 * Manages heartbeat lifecycle.
 */
export class GameAudioController {
  private cleanups: Array<() => void> = []

  constructor() {
    this.wire('play:enter', () => {
      soundManager.play('entry')
    })

    this.wire('play:close', (result) => {
      if (result.pnl >= 0) {
        soundManager.play('close_win')
      } else {
        soundManager.play('close_loss')
        // Big loss gets extra tone
        if (result.pnl < -result.size * 0.5) {
          soundManager.play('big_loss')
        }
      }
    })

    this.wire('chart:burst', () => {
      soundManager.play('burst_whoosh')
    })

    this.wire('bot:enter', (data) => {
      if (data.sizePercent > 0.30) {
        soundManager.play('bot_enter_big')
      }
      if (data.sizePercent >= 1.0) {
        soundManager.play('allin_drone')
      }
    })

    this.wire('bot:close:result', (data) => {
      if (data.pnl > 0) {
        soundManager.play('bot_close_win')
      }
    })

    this.wire('match:end', () => {
      soundManager.play('time_slam')
      soundManager.stopHeartbeat()
    })
  }

  /** Start heartbeat — call when match begins */
  startHeartbeat(): void {
    soundManager.startHeartbeat()
  }

  /** Update heartbeat intensity from ticker (0 = calm, 1 = panic) */
  setHeartbeatIntensity(normalized: number): void {
    soundManager.setHeartbeatIntensity(normalized)
  }

  private wire<K extends keyof GameEvents>(event: K, handler: Handler<K>): void {
    eventBus.on(event, handler)
    this.cleanups.push(() => eventBus.off(event, handler))
  }

  destroy(): void {
    for (const cleanup of this.cleanups) {
      cleanup()
    }
    this.cleanups.length = 0
    soundManager.stopHeartbeat()
  }
}
