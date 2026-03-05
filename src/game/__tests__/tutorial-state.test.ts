import { describe, it, expect } from 'vitest'
import {
  TutorialStateMachine,
  type TutorialState,
} from '../tutorial-state'

describe('TutorialStateMachine', () => {
  it('starts in INTRO state', () => {
    const sm = new TutorialStateMachine()
    expect(sm.state).toBe('INTRO')
  })

  it('transitions INTRO → ROUND_1', () => {
    const sm = new TutorialStateMachine()
    sm.advance()
    expect(sm.state).toBe('ROUND_1')
  })

  it('transitions through all states in order', () => {
    const sm = new TutorialStateMachine()
    const expected: TutorialState[] = [
      'INTRO',
      'ROUND_1',
      'ROUND_2',
      'ROUND_3',
      'FREE_PLAY',
      'COMPLETE',
    ]
    for (const state of expected) {
      expect(sm.state).toBe(state)
      if (state !== 'COMPLETE') sm.advance()
    }
  })

  it('does not advance past COMPLETE', () => {
    const sm = new TutorialStateMachine()
    for (let i = 0; i < 10; i++) sm.advance()
    expect(sm.state).toBe('COMPLETE')
  })

  it('reports isComplete correctly', () => {
    const sm = new TutorialStateMachine()
    expect(sm.isComplete).toBe(false)
    // advance through all 5 transitions to COMPLETE
    for (let i = 0; i < 5; i++) sm.advance()
    expect(sm.isComplete).toBe(true)
  })

  it('reports current round number', () => {
    const sm = new TutorialStateMachine()
    expect(sm.currentRound).toBe(0) // INTRO
    sm.advance() // ROUND_1
    expect(sm.currentRound).toBe(1)
    sm.advance() // ROUND_2
    expect(sm.currentRound).toBe(2)
    sm.advance() // ROUND_3
    expect(sm.currentRound).toBe(3)
  })

  it('returns 0 for non-round states', () => {
    const sm = new TutorialStateMachine()
    expect(sm.currentRound).toBe(0) // INTRO
    // advance to FREE_PLAY
    for (let i = 0; i < 4; i++) sm.advance()
    expect(sm.state).toBe('FREE_PLAY')
    expect(sm.currentRound).toBe(0)
  })

  it('calls onChange callback on transitions', () => {
    const states: TutorialState[] = []
    const sm = new TutorialStateMachine((state) => states.push(state))
    sm.advance()
    sm.advance()
    expect(states).toEqual(['ROUND_1', 'ROUND_2'])
  })

  it('skip() jumps directly to COMPLETE', () => {
    const sm = new TutorialStateMachine()
    sm.advance() // ROUND_1
    sm.skip()
    expect(sm.state).toBe('COMPLETE')
    expect(sm.isComplete).toBe(true)
  })

  it('skip() fires onChange with COMPLETE', () => {
    const states: TutorialState[] = []
    const sm = new TutorialStateMachine((state) => states.push(state))
    sm.skip()
    expect(states).toEqual(['COMPLETE'])
  })

  it('skip() is a no-op when already COMPLETE', () => {
    const sm = new TutorialStateMachine()
    for (let i = 0; i < 5; i++) sm.advance()
    expect(sm.state).toBe('COMPLETE')
    sm.skip() // should not throw
    expect(sm.state).toBe('COMPLETE')
  })

  it('totalRounds returns 3', () => {
    const sm = new TutorialStateMachine()
    expect(sm.totalRounds).toBe(3)
  })
})
