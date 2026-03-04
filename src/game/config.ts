export const GAME_CONFIG = {
  STARTING_BANKROLL: 10_000,
  MATCH_DURATION_S: 60,
  CHARGE_DURATION_MS: 2000,
  CHARGE_THRESHOLDS: [0.10, 0.25, 0.50, 1.00] as const,
  MAX_OPEN_PLAYS: 1,
  CHART_TICK_MS: 500,
  CHART_MAX_POINTS: 200,
  CHART_PRICE_START: 100,
  SHAKE_THRESHOLD_PERCENT: 0.15,
} as const

export const BOT_CONFIG = {
  DECISION_INTERVAL_MS: 500,
  MIN_PLAYS: 5,
  MAX_PLAYS: 10,
  COOLDOWN_MIN_MS: 1000,
  COOLDOWN_MAX_MS: 3000,
  SIZING_WEIGHTS: [0.10, 0.15, 0.20, 0.25, 0.50] as const,
  TAKE_PROFIT_MIN: 0.15,
  TAKE_PROFIT_MAX: 0.25,
  CUT_LOSS_MIN: 0.15,
  CUT_LOSS_MAX: 0.20,
  HOLD_MIN_MS: 5000,
  HOLD_MAX_MS: 30000,
  TREND_LOOKBACK: 5,
  TREND_THRESHOLD: 0.02,
} as const

export const PLAYER_COLOR = 0x00ff88
export const BOT_COUNT = 3

export interface BotPersonality {
  readonly name: string
  readonly color: number
  readonly sizingWeights: readonly number[]
  readonly takeProfitMin: number
  readonly takeProfitMax: number
  readonly cutLossMin: number
  readonly cutLossMax: number
  readonly holdMinMs: number
  readonly holdMaxMs: number
  readonly cooldownMinMs: number
  readonly cooldownMaxMs: number
  readonly minPlays: number
  readonly maxPlays: number
  readonly trendFollowRate: number
}

export const BOT_PERSONALITIES: readonly BotPersonality[] = [
  {
    name: 'Ace',
    color: 0xff4466,
    sizingWeights: [0.25, 0.30, 0.35, 0.50, 1.00],
    takeProfitMin: 0.10, takeProfitMax: 0.30,
    cutLossMin: 0.20, cutLossMax: 0.30,
    holdMinMs: 3000, holdMaxMs: 15000,
    cooldownMinMs: 500, cooldownMaxMs: 2000,
    minPlays: 8, maxPlays: 12,
    trendFollowRate: 0.5,
  },
  {
    name: 'Sage',
    color: 0x4488ff,
    sizingWeights: [0.10, 0.10, 0.15, 0.15, 0.20],
    takeProfitMin: 0.08, takeProfitMax: 0.15,
    cutLossMin: 0.08, cutLossMax: 0.12,
    holdMinMs: 10000, holdMaxMs: 30000,
    cooldownMinMs: 2000, cooldownMaxMs: 5000,
    minPlays: 4, maxPlays: 7,
    trendFollowRate: 0.85,
  },
  {
    name: 'Nova',
    color: 0xaa44ff,
    sizingWeights: [0.15, 0.20, 0.25, 0.25, 0.30],
    takeProfitMin: 0.12, takeProfitMax: 0.22,
    cutLossMin: 0.12, cutLossMax: 0.18,
    holdMinMs: 5000, holdMaxMs: 20000,
    cooldownMinMs: 1000, cooldownMaxMs: 3000,
    minPlays: 5, maxPlays: 10,
    trendFollowRate: 0.65,
  },
]
