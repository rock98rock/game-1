export const GAME_CONFIG = {
  STARTING_BANKROLL: 10_000,
  MATCH_DURATION_S: 120,
  CHARGE_DURATION_MS: 2000,
  CHARGE_THRESHOLDS: [0.10, 0.25, 0.50, 1.00] as const,
  MAX_OPEN_PLAYS: 1,
  CHART_TICK_MS: 500,
  CHART_MAX_POINTS: 300,
  CHART_PRICE_START: 100,
  SHAKE_THRESHOLD_PERCENT: 0.15,
  PNL_LEVERAGE: 3,
  MAX_POSITION_ENTRIES: 20,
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

export const VOLATILITY = {
  BASE_PERCENT_MOVE: 0.008,       // base per-tick move as fraction of price (~0.8%)
  NOISE_WEIGHT: 0.85,             // how much of each tick is random zig-zag
  MOMENTUM_WEIGHT: 0.15,          // how much is directional drift
  MOMENTUM_DECAY: 0.6,            // low = choppy, high = smooth (0.6 = very choppy)
  MOMENTUM_CAP: 0.012,            // max drift as fraction of price
  VOL_CAP: 3.0,                   // max rolling volatility multiplier
  BURST_INTERVAL_MIN_MS: 12_000,
  BURST_INTERVAL_MAX_MS: 25_000,
  BURST_DURATION_TICKS: 6,
  BURST_NOISE_MULTIPLIER: 2.5,
  BURST_MOMENTUM_MULTIPLIER: 2.0,
  RAMP_DOWN_TICKS: 3,
  BOS_IMPULSE: 2.5,               // break-of-structure spike (x base move)
  MEAN_REVERSION_STRENGTH: 0.0015,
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
  readonly addonRate: number
  readonly partialCloseRate: number
  readonly addonSizingWeights: readonly number[]
}

export const BOT_PERSONALITIES: readonly BotPersonality[] = [
  {
    name: 'Ace',
    color: 0xff4466,
    sizingWeights: [0.25, 0.30, 0.35, 0.50, 1.00],
    takeProfitMin: 0.08, takeProfitMax: 0.20,
    cutLossMin: 0.10, cutLossMax: 0.18,
    holdMinMs: 3000, holdMaxMs: 12000,
    cooldownMinMs: 500, cooldownMaxMs: 2000,
    minPlays: 16, maxPlays: 24,
    trendFollowRate: 0.70,
    addonRate: 0.35,
    partialCloseRate: 0.15,
    addonSizingWeights: [0.15, 0.20, 0.25, 0.30],
  },
  {
    name: 'Sage',
    color: 0x4488ff,
    sizingWeights: [0.10, 0.15, 0.20, 0.20, 0.25],
    takeProfitMin: 0.06, takeProfitMax: 0.12,
    cutLossMin: 0.06, cutLossMax: 0.10,
    holdMinMs: 8000, holdMaxMs: 25000,
    cooldownMinMs: 1500, cooldownMaxMs: 4000,
    minPlays: 10, maxPlays: 16,
    trendFollowRate: 0.88,
    addonRate: 0.20,
    partialCloseRate: 0.30,
    addonSizingWeights: [0.05, 0.10, 0.15],
  },
  {
    name: 'Nova',
    color: 0xaa44ff,
    sizingWeights: [0.15, 0.20, 0.25, 0.30, 0.40],
    takeProfitMin: 0.08, takeProfitMax: 0.18,
    cutLossMin: 0.08, cutLossMax: 0.14,
    holdMinMs: 5000, holdMaxMs: 18000,
    cooldownMinMs: 1000, cooldownMaxMs: 2500,
    minPlays: 12, maxPlays: 22,
    trendFollowRate: 0.75,
    addonRate: 0.25,
    partialCloseRate: 0.20,
    addonSizingWeights: [0.10, 0.15, 0.20],
  },
]

export const DIFFICULTY_CONFIG = {
  FIRST_MATCH_MODIFIER: 0.55,
  DEFAULT_MODIFIER: 0.70,
  MIN_MODIFIER: 0.30,
  MAX_MODIFIER: 0.80,
  HISTORY_SIZE: 5,
  MAX_STORED: 20,
} as const

export const CHART_PACING = {
  PHASE_JITTER_MS: 3000,
  WARMUP_END: 20_000,
  OPPORTUNITY_1_END: 45_000,
  CHAOS_END: 65_000,
  OPPORTUNITY_2_END: 85_000,
  VOLATILITY_END: 105_000,
} as const

export const RUBBER_BAND_CONFIG = {
  CHECK_INTERVAL_MS: 2000,
  COOLDOWN_MS: 15_000,
  GAP_THRESHOLDS: [
    { gap: 0.20, multiplier: 1.0 },
    { gap: 0.40, multiplier: 1.3 },
    { gap: 0.60, multiplier: 1.8 },
    { gap: 1.00, multiplier: 2.5 },
  ],
} as const

export const GARCH_CONFIG = {
  OMEGA: 0.000004,           // long-run variance floor
  ALPHA: 0.08,               // shock reactivity
  BETA: 0.85,                // persistence (alpha + beta = 0.93)

  JUMP_LAMBDA: 0.004,        // jumps per tick (~1 per 250 ticks ≈ 2 min)
  JUMP_MEAN: 0,              // symmetric jumps
  JUMP_VOL: 0.012,           // ~1.2% spike

  MOMENTUM_DECAY: 0.92,      // base decay (signal strength adds +0.04 max)
  MOMENTUM_SCALE: 0.30,      // noise → momentum input scale
  MEAN_REV_SPEED: 0.0008,    // OU pull speed in log space
} as const

export const ZOOM_LEVELS = [40, 70, 140] as const
export const DEFAULT_ZOOM_INDEX = 1

export const MARKET_STRUCTURE_CONFIG = {
  SWING_THRESHOLD: 0.005,
  SR_PROXIMITY: 0.003,
  SR_MAX_LEVELS: 5,
  SR_DECAY_MS: 60_000,
  SR_MAX_TOUCHES: 3,
  BOUNCE_PROB: 0.60,
  BREAKOUT_PROB: 0.25,
  SFP_PROB: 0.15,
  SFP_REVERSAL_MULT: 2.5,
  SFP_REVERSAL_TICKS: 4,
  LIQUIDITY_ZONE_OFFSET: 0.004,
  TREND_DURATION_MIN_MS: 15_000,
  TREND_DURATION_MAX_MS: 30_000,
  RANGE_DURATION_MIN_MS: 10_000,
  RANGE_DURATION_MAX_MS: 20_000,
  TRANSITION_DURATION_MS: 7_000,
  VOL_CLUSTERING_DECAY: 0.93,
  VOL_CLUSTERING_IMPACT: 0.07,
  MOMENTUM_BIAS_MIN: 0.1,
  MOMENTUM_BIAS_MAX: 0.3,
} as const
