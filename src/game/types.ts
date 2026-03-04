export type Direction = 1 | -1

export type PlayState = 'IDLE' | 'CHARGING' | 'PLAY_OPEN'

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

export type BotAction =
  | { type: 'enter'; direction: Direction; sizePercent: number }
  | { type: 'close' }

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

export interface MatchResult {
  readonly playerBankroll: number
  readonly botBankroll: number
  readonly playerStats: MatchStats
  readonly botStats: MatchStats
  readonly winner: 'player' | 'bot' | 'tie'
  readonly durationMs: number
}
