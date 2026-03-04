import { describe, it, expect } from 'vitest'
import { PlayStateMachine } from '../play-state-machine'

describe('PlayStateMachine', () => {
  it('starts in IDLE state', () => {
    const sm = new PlayStateMachine()
    expect(sm.getState()).toBe('IDLE')
  })

  it('transitions from IDLE to CHARGING', () => {
    const sm = new PlayStateMachine()
    const result = sm.transition('CHARGING')
    expect(result).toBe(true)
    expect(sm.getState()).toBe('CHARGING')
  })

  it('transitions from CHARGING to PLAY_OPEN', () => {
    const sm = new PlayStateMachine()
    sm.transition('CHARGING')
    const result = sm.transition('PLAY_OPEN')
    expect(result).toBe(true)
    expect(sm.getState()).toBe('PLAY_OPEN')
  })

  it('transitions from PLAY_OPEN to IDLE (close play)', () => {
    const sm = new PlayStateMachine()
    sm.transition('CHARGING')
    sm.transition('PLAY_OPEN')
    const result = sm.transition('IDLE')
    expect(result).toBe(true)
    expect(sm.getState()).toBe('IDLE')
  })

  it('transitions from CHARGING to IDLE (cancel)', () => {
    const sm = new PlayStateMachine()
    sm.transition('CHARGING')
    const result = sm.transition('IDLE')
    expect(result).toBe(true)
    expect(sm.getState()).toBe('IDLE')
  })

  it('rejects IDLE to PLAY_OPEN (must charge first)', () => {
    const sm = new PlayStateMachine()
    const result = sm.transition('PLAY_OPEN')
    expect(result).toBe(false)
    expect(sm.getState()).toBe('IDLE')
  })

  it('rejects PLAY_OPEN to CHARGING (must close first)', () => {
    const sm = new PlayStateMachine()
    sm.transition('CHARGING')
    sm.transition('PLAY_OPEN')
    const result = sm.transition('CHARGING')
    expect(result).toBe(false)
    expect(sm.getState()).toBe('PLAY_OPEN')
  })

  it('rejects same-state transition', () => {
    const sm = new PlayStateMachine()
    const result = sm.transition('IDLE')
    expect(result).toBe(false)
    expect(sm.getState()).toBe('IDLE')
  })

  it('reports canTransition correctly', () => {
    const sm = new PlayStateMachine()
    expect(sm.canTransition('CHARGING')).toBe(true)
    expect(sm.canTransition('PLAY_OPEN')).toBe(false)
    expect(sm.canTransition('IDLE')).toBe(false)
  })

  it('fires state change callback', () => {
    const sm = new PlayStateMachine()
    const changes: Array<{ from: string; to: string }> = []
    sm.onStateChange((from, to) => changes.push({ from, to }))

    sm.transition('CHARGING')
    sm.transition('PLAY_OPEN')
    sm.transition('IDLE')

    expect(changes).toEqual([
      { from: 'IDLE', to: 'CHARGING' },
      { from: 'CHARGING', to: 'PLAY_OPEN' },
      { from: 'PLAY_OPEN', to: 'IDLE' },
    ])
  })

  it('does not fire callback on rejected transition', () => {
    const sm = new PlayStateMachine()
    const changes: Array<{ from: string; to: string }> = []
    sm.onStateChange((from, to) => changes.push({ from, to }))

    sm.transition('PLAY_OPEN') // rejected
    expect(changes).toHaveLength(0)
  })

  it('supports full cycle: IDLE → CHARGING → PLAY_OPEN → IDLE', () => {
    const sm = new PlayStateMachine()
    expect(sm.transition('CHARGING')).toBe(true)
    expect(sm.transition('PLAY_OPEN')).toBe(true)
    expect(sm.transition('IDLE')).toBe(true)
    // Can start another cycle
    expect(sm.transition('CHARGING')).toBe(true)
    expect(sm.getState()).toBe('CHARGING')
  })
})
