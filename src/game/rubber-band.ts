import { GAME_CONFIG, RUBBER_BAND_CONFIG } from './config'

export class RubberBand {
  private accumulatedMs = 0
  private cachedMultiplier = 1.0
  private cooldownMs = 0
  private inCooldown = false

  getMultiplier(): number {
    return this.cachedMultiplier
  }

  update(deltaMs: number, playerBankroll: number, botBankrolls: number[]): void {
    // Advance cooldown — skip accumulation entirely during cooldown
    if (this.inCooldown) {
      this.cooldownMs += deltaMs
      if (this.cooldownMs >= RUBBER_BAND_CONFIG.COOLDOWN_MS) {
        this.inCooldown = false
        this.cooldownMs = 0
        this.accumulatedMs = RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS // force immediate re-check
      } else {
        return
      }
    }

    this.accumulatedMs += deltaMs

    // Only recalculate at check interval
    if (this.accumulatedMs < RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS) return
    this.accumulatedMs -= RUBBER_BAND_CONFIG.CHECK_INTERVAL_MS

    const gap = this.calculateGap(playerBankroll, botBankrolls)
    const multiplier = this.interpolateMultiplier(gap)

    this.cachedMultiplier = multiplier

    // Start cooldown if multiplier was elevated
    if (multiplier > 1.0) {
      this.inCooldown = true
      this.cooldownMs = 0
    }
  }

  private calculateGap(playerBankroll: number, botBankrolls: number[]): number {
    let maxBot = -Infinity
    for (let i = 0; i < botBankrolls.length; i++) {
      if (botBankrolls[i]! > maxBot) maxBot = botBankrolls[i]!
    }
    const start = GAME_CONFIG.STARTING_BANKROLL

    if (playerBankroll >= maxBot) {
      // Player is leading — gap vs best bot
      return (playerBankroll - maxBot) / start
    }
    // Player is trailing — gap vs leader
    return (maxBot - playerBankroll) / start
  }

  private interpolateMultiplier(gap: number): number {
    const thresholds = RUBBER_BAND_CONFIG.GAP_THRESHOLDS

    if (gap <= thresholds[0]!.gap) return thresholds[0]!.multiplier

    for (let i = 1; i < thresholds.length; i++) {
      const prev = thresholds[i - 1]!
      const curr = thresholds[i]!
      if (gap <= curr.gap) {
        // Linear interpolation between thresholds
        const t = (gap - prev.gap) / (curr.gap - prev.gap)
        return prev.multiplier + t * (curr.multiplier - prev.multiplier)
      }
    }

    // Beyond max threshold
    return thresholds[thresholds.length - 1]!.multiplier
  }
}
