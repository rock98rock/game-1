export type TutorialState =
  | 'INTRO'
  | 'ROUND_1'
  | 'ROUND_2'
  | 'ROUND_3'
  | 'FREE_PLAY'
  | 'COMPLETE'

const STATE_ORDER: readonly TutorialState[] = [
  'INTRO',
  'ROUND_1',
  'ROUND_2',
  'ROUND_3',
  'FREE_PLAY',
  'COMPLETE',
]

const ROUND_MAP: Partial<Record<TutorialState, number>> = {
  ROUND_1: 1,
  ROUND_2: 2,
  ROUND_3: 3,
}

export class TutorialStateMachine {
  private _stateIndex = 0
  private _onChange: ((state: TutorialState) => void) | null

  constructor(onChange?: (state: TutorialState) => void) {
    this._onChange = onChange ?? null
  }

  get state(): TutorialState {
    return STATE_ORDER[this._stateIndex]!
  }

  get isComplete(): boolean {
    return this.state === 'COMPLETE'
  }

  get currentRound(): number {
    return ROUND_MAP[this.state] ?? 0
  }

  get totalRounds(): number {
    return 3
  }

  advance(): void {
    if (this.isComplete) return
    this._stateIndex++
    this._onChange?.(this.state)
  }

  skip(): void {
    if (this.isComplete) return
    this._stateIndex = STATE_ORDER.indexOf('COMPLETE')
    this._onChange?.(this.state)
  }
}
