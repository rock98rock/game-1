import {
  playDevTone, stopDevTone, destroyDevAudio,
  startHeartbeatLoop, stopHeartbeatLoop, setHeartbeatIntensity,
} from './dev-tones'

export type SoundId =
  | 'entry' | 'close_win' | 'close_loss' | 'match_end' | 'tick' | 'chart_ambient'
  | 'heartbeat' | 'burst_whoosh' | 'countdown_beep' | 'bot_enter_big'
  | 'bot_close_win' | 'big_loss' | 'allin_drone' | 'time_slam'

class SoundManager {
  private muted = false
  private useDevTones = true

  play(id: SoundId): void {
    if (this.muted) return
    if (this.useDevTones) {
      playDevTone(id)
    }
  }

  stop(id: SoundId): void {
    if (this.useDevTones) {
      stopDevTone()
    }
    void id
  }

  startHeartbeat(): void {
    if (this.muted) return
    if (this.useDevTones) {
      startHeartbeatLoop()
    }
  }

  stopHeartbeat(): void {
    if (this.useDevTones) {
      stopHeartbeatLoop()
    }
  }

  setHeartbeatIntensity(normalized: number): void {
    if (this.useDevTones) {
      setHeartbeatIntensity(normalized)
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (muted) {
      this.stopHeartbeat()
    }
  }

  isMuted(): boolean {
    return this.muted
  }

  destroy(): void {
    this.stopHeartbeat()
    if (this.useDevTones) {
      destroyDevAudio()
    }
  }
}

export const soundManager = new SoundManager()
