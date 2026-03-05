import { CHART_PACING, DIFFICULTY_CONFIG, GAME_CONFIG } from './config'
import { createRNG } from '@/utils/rng'

export type PacingPhase = 'WARMUP' | 'OPPORTUNITY' | 'CHAOS' | 'VOLATILITY' | 'CLIMAX'

interface PhaseDefinition {
  readonly phase: PacingPhase
  readonly baseSignal: number
  readonly boundaryMs: number // jittered end time (start of next phase)
}

const BASE_SIGNALS: Record<PacingPhase, number> = {
  WARMUP: 0.6,
  OPPORTUNITY: 0.8,
  CHAOS: 0.3,
  VOLATILITY: 0.4,
  CLIMAX: 0.5, // ramps to 0.7
}

export class ChartPacer {
  private readonly phases: PhaseDefinition[]
  private readonly difficultyModifier: number
  private readonly matchEndMs: number

  constructor(seed: number, difficultyModifier: number) {
    this.difficultyModifier = difficultyModifier
    this.matchEndMs = GAME_CONFIG.MATCH_DURATION_S * 1000

    const rng = createRNG(seed)
    const jitter = CHART_PACING.PHASE_JITTER_MS

    // Apply jitter to each phase boundary, clamping to preserve order
    const jitterValue = () => (rng() - 0.5) * 2 * jitter // ±jitter
    const MIN_GAP = 2000 // minimum 2s between phases

    const phaseData: Array<{ phase: PacingPhase; baseMs: number }> = [
      { phase: 'WARMUP', baseMs: CHART_PACING.WARMUP_END },
      { phase: 'OPPORTUNITY', baseMs: CHART_PACING.OPPORTUNITY_1_END },
      { phase: 'CHAOS', baseMs: CHART_PACING.CHAOS_END },
      { phase: 'OPPORTUNITY', baseMs: CHART_PACING.OPPORTUNITY_2_END },
      { phase: 'VOLATILITY', baseMs: CHART_PACING.VOLATILITY_END },
    ]

    let prevBoundary = 0
    this.phases = phaseData.map(({ phase, baseMs }) => {
      const boundary = Math.max(prevBoundary + MIN_GAP, baseMs + jitterValue())
      prevBoundary = boundary
      return { phase, baseSignal: BASE_SIGNALS[phase], boundaryMs: boundary }
    })
  }

  getCurrentPhase(matchTimeMs: number): PacingPhase {
    for (const def of this.phases) {
      if (matchTimeMs < def.boundaryMs) return def.phase
    }
    return 'CLIMAX'
  }

  getSignalStrength(matchTimeMs: number): number {
    const phase = this.getCurrentPhase(matchTimeMs)
    let signal: number

    if (phase === 'CLIMAX') {
      // Ramp from 0.5 to 0.7 over the CLIMAX duration
      const lastBoundary = this.phases[this.phases.length - 1]!.boundaryMs
      const climaxDuration = this.matchEndMs - lastBoundary
      const progress = climaxDuration > 0
        ? Math.min(1, (matchTimeMs - lastBoundary) / climaxDuration)
        : 1
      signal = 0.5 + progress * 0.2
    } else {
      signal = BASE_SIGNALS[phase]
    }

    // DDA adjustment: shift signal based on difficulty modifier
    // Low modifier (loss streak, 0.35) → bias signal UP (more readable)
    // High modifier (win streak, 0.75) → bias signal DOWN (harder to read)
    const ddaBias = (DIFFICULTY_CONFIG.DEFAULT_MODIFIER - this.difficultyModifier) * 0.4
    signal = Math.max(0, Math.min(1, signal + ddaBias))

    return signal
  }
}
