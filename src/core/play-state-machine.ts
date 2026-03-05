import type { PlayState } from '@/game/types'

type StateChangeCallback = (from: PlayState, to: PlayState) => void

const VALID_TRANSITIONS: Record<PlayState, readonly PlayState[]> = {
  IDLE: ['CHARGING'],
  CHARGING: ['PLAY_OPEN', 'IDLE'],
  PLAY_OPEN: ['IDLE', 'CHARGING_ADDON', 'CHARGING_CLOSE'],
  CHARGING_ADDON: ['PLAY_OPEN'],
  CHARGING_CLOSE: ['PLAY_OPEN', 'IDLE'],
}

export class PlayStateMachine {
  private state: PlayState = 'IDLE'
  private listeners: StateChangeCallback[] = []

  getState(): PlayState {
    return this.state
  }

  canTransition(to: PlayState): boolean {
    return VALID_TRANSITIONS[this.state].includes(to)
  }

  transition(to: PlayState): boolean {
    if (!this.canTransition(to)) {
      return false
    }
    const from = this.state
    this.state = to
    for (const listener of this.listeners) {
      listener(from, to)
    }
    return true
  }

  onStateChange(callback: StateChangeCallback): void {
    this.listeners.push(callback)
  }
}
