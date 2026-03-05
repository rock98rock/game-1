/**
 * Placeholder sounds via Web Audio API oscillators.
 * Delete this file when real audio assets arrive.
 */

interface ToneConfig {
  frequency: number
  duration: number
  type: OscillatorType
  gain: number
}

const TONE_CONFIGS: Record<string, ToneConfig> = {
  entry: { frequency: 440, duration: 0.15, type: 'sine', gain: 0.3 },
  close_win: { frequency: 660, duration: 0.2, type: 'sine', gain: 0.3 },
  close_loss: { frequency: 220, duration: 0.25, type: 'triangle', gain: 0.25 },
  match_end: { frequency: 880, duration: 0.4, type: 'sine', gain: 0.3 },
  tick: { frequency: 1000, duration: 0.05, type: 'square', gain: 0.15 },
  chart_ambient: { frequency: 150, duration: 2.0, type: 'sine', gain: 0.08 },
  // Phase 3.5 — excitement tones
  heartbeat: { frequency: 55, duration: 0.12, type: 'sine', gain: 0.35 },
  burst_whoosh: { frequency: 300, duration: 0.5, type: 'sawtooth', gain: 0.2 },
  countdown_beep: { frequency: 800, duration: 0.08, type: 'square', gain: 0.25 },
  bot_enter_big: { frequency: 350, duration: 0.3, type: 'sawtooth', gain: 0.2 },
  bot_close_win: { frequency: 550, duration: 0.18, type: 'sine', gain: 0.2 },
  big_loss: { frequency: 120, duration: 0.5, type: 'triangle', gain: 0.3 },
  allin_drone: { frequency: 80, duration: 1.0, type: 'sawtooth', gain: 0.15 },
  time_slam: { frequency: 600, duration: 0.6, type: 'square', gain: 0.3 },
}

let audioCtx: AudioContext | null = null
let unlocked = false

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext()
  }
  return audioCtx
}

/** Resume AudioContext on first user gesture — required on iOS Safari */
function ensureUnlocked(): void {
  if (unlocked) return
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') {
    ctx.resume()
  }
  unlocked = true
}

// iOS requires AudioContext.resume() inside a user-initiated event.
// Listen for the first touch/click and unlock.
function setupUnlockListener(): void {
  const unlock = () => {
    ensureUnlocked()
    document.removeEventListener('touchstart', unlock, true)
    document.removeEventListener('touchend', unlock, true)
    document.removeEventListener('click', unlock, true)
  }
  document.addEventListener('touchstart', unlock, true)
  document.addEventListener('touchend', unlock, true)
  document.addEventListener('click', unlock, true)
}

setupUnlockListener()

export function playDevTone(id: string): void {
  const config = TONE_CONFIGS[id]
  if (!config) return

  const ctx = getAudioContext()

  // Ensure resumed (iOS may re-suspend)
  if (ctx.state === 'suspended') {
    ctx.resume()
  }
  const osc = ctx.createOscillator()
  const gainNode = ctx.createGain()

  osc.type = config.type
  osc.frequency.value = config.frequency
  gainNode.gain.value = config.gain

  // Fade out to avoid clicks
  gainNode.gain.setValueAtTime(config.gain, ctx.currentTime)
  gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + config.duration)

  osc.connect(gainNode)
  gainNode.connect(ctx.destination)

  osc.onended = () => {
    osc.disconnect()
    gainNode.disconnect()
  }
  osc.start(ctx.currentTime)
  osc.stop(ctx.currentTime + config.duration)
}

export function stopDevTone(): void {
  // Dev tones are fire-and-forget; no-op for now
}

// --- Heartbeat loop via AudioContext scheduling ---
let heartbeatActive = false
let heartbeatIntervalS = 0.8 // seconds between beats
let heartbeatGain = 0.35
let heartbeatScheduleTimer: ReturnType<typeof setTimeout> | null = null

function scheduleHeartbeat(): void {
  if (!heartbeatActive) return
  const ctx = getAudioContext()
  if (ctx.state === 'suspended') return

  const config = TONE_CONFIGS['heartbeat']
  if (!config) return

  // Double-beat pattern: thump-thump (like a real heartbeat)
  const now = ctx.currentTime
  playHeartbeatBeat(ctx, config, now)
  playHeartbeatBeat(ctx, config, now + 0.12)

  // Schedule next pair using setTimeout (AudioContext scheduling is for precision within a beat)
  heartbeatScheduleTimer = setTimeout(scheduleHeartbeat, heartbeatIntervalS * 1000)
}

function playHeartbeatBeat(ctx: AudioContext, config: ToneConfig, startTime: number): void {
  const osc = ctx.createOscillator()
  const gainNode = ctx.createGain()
  osc.type = config.type
  osc.frequency.value = config.frequency
  gainNode.gain.setValueAtTime(heartbeatGain, startTime)
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + config.duration)
  osc.connect(gainNode)
  gainNode.connect(ctx.destination)
  osc.onended = () => {
    osc.disconnect()
    gainNode.disconnect()
  }
  osc.start(startTime)
  osc.stop(startTime + config.duration)
}

export function startHeartbeatLoop(): void {
  if (heartbeatActive) return
  heartbeatActive = true
  scheduleHeartbeat()
}

export function stopHeartbeatLoop(): void {
  heartbeatActive = false
  if (heartbeatScheduleTimer !== null) {
    clearTimeout(heartbeatScheduleTimer)
    heartbeatScheduleTimer = null
  }
}

/** Set heartbeat intensity: 0 = calm (slow, quiet), 1 = panic (fast, loud) */
export function setHeartbeatIntensity(normalized: number): void {
  const clamped = Math.max(0, Math.min(1, normalized))
  // Interval: 0.8s at calm → 0.3s at panic
  heartbeatIntervalS = 0.8 - clamped * 0.5
  // Gain: 0.15 at calm → 0.45 at panic
  heartbeatGain = 0.15 + clamped * 0.3
}

export function destroyDevAudio(): void {
  stopHeartbeatLoop()
  unlocked = false
  if (audioCtx) {
    audioCtx.close()
    audioCtx = null
  }
}
