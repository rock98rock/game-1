export type Direction = 1 | -1

export type PlayMode = 'ONE_SHOT' | 'TRADER'

export type PlayState = 'IDLE' | 'CHARGING' | 'PLAY_OPEN' | 'CHARGING_ADDON' | 'CHARGING_CLOSE'

export type ChargeAction = 'enter' | 'addon' | 'partial_close'

export type MatchState = 'PRE_MATCH' | 'PLAYING' | 'MATCH_END' | 'RESULT'

export interface PricePoint {
  readonly time: number
  readonly price: number
}

export interface OpenPlay {
  readonly direction: Direction
  readonly size: number
  readonly sizePercent: number
  readonly entryPrice: number
  readonly entryTime: number
}

export interface PlayResult {
  readonly direction: Direction
  readonly size: number
  readonly entryPrice: number
  readonly exitPrice: number
  readonly pnl: number
  readonly holdDurationMs: number
}

export interface ChargeState {
  readonly percent: number
  readonly threshold: number
  readonly absoluteSize: number
}

export interface PositionEntry {
  readonly direction: Direction
  readonly sizeCoins: number
  readonly entryPrice: number
  readonly entryTime: number
}

export interface OpenPosition {
  readonly direction: Direction
  readonly entries: readonly PositionEntry[]
  readonly totalSize: number
  readonly weightedAvgPrice: number
}

/** Internal BotAI decision — no PlayResult yet */
export type BotAIAction =
  | { type: 'enter'; direction: Direction; sizePercent: number }
  | { type: 'close' }
  | { type: 'addon'; sizePercent: number }
  | { type: 'partial_close'; percent: number }

/** Enriched action returned by BotPlayer — close includes PlayResult */
export type BotAction =
  | { type: 'enter'; direction: Direction; sizePercent: number }
  | { type: 'close'; result: PlayResult }
  | { type: 'addon'; sizePercent: number }
  | { type: 'partial_close'; result: PlayResult }

export type StyleBadge = 'Shark' | 'Grinder' | 'Degen' | 'Turtle'

export interface MatchStats {
  readonly plays: number
  readonly wins: number
  readonly winRate: number
  readonly avgSizePercent: number
  readonly bestWin: number
  readonly worstLoss: number
  readonly avgHoldMs: number
  readonly badge: StyleBadge
}

export interface ParticipantResult {
  readonly name: string
  readonly color: number
  readonly bankroll: number
  readonly stats: MatchStats
  readonly isPlayer: boolean
}

export interface MatchResult {
  readonly participants: readonly ParticipantResult[]
  readonly playerRank: number
  readonly durationMs: number
}

export interface MatchHistoryEntry {
  readonly won: boolean
  readonly marginPercent: number
  readonly timestamp: number
}
