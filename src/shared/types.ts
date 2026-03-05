/**
 * Shared types for client-server multiplayer protocol.
 * Must have ZERO PixiJS imports — used by both server and client.
 */

import type { Direction, PlayMode, MatchStats } from '../game/types'

// Re-export for server convenience
export type { Direction, PlayMode }

// ─── Client → Server Messages ────────────────────────────────────

export type ClientMessage =
  | { readonly type: 'join_room'; readonly code: string; readonly playerName: string }
  | { readonly type: 'charge_start'; readonly direction: 'UP' | 'DOWN' }
  | { readonly type: 'charge_release' }
  | { readonly type: 'charge_cancel' }
  | { readonly type: 'close_play' }
  | { readonly type: 'addon_start' }
  | { readonly type: 'addon_release' }
  | { readonly type: 'partial_close_start' }
  | { readonly type: 'partial_close_release' }
  | { readonly type: 'start_match' }
  | { readonly type: 'toggle_bot_fill' }

// ─── Server → Client Messages ────────────────────────────────────

export type ServerMessage =
  | { readonly type: 'room_created'; readonly code: string; readonly playerId: string }
  | { readonly type: 'room_joined'; readonly playerId: string; readonly players: readonly PlayerInfo[] }
  | { readonly type: 'player_joined'; readonly player: PlayerInfo }
  | { readonly type: 'player_left'; readonly playerId: string }
  | { readonly type: 'match_start'; readonly config: MatchConfig }
  | { readonly type: 'game_state'; readonly state: GameStateSnapshot }
  | { readonly type: 'match_end'; readonly results: MatchResults }
  | { readonly type: 'error'; readonly message: string }
  | { readonly type: 'play_entered'; readonly entryPrice: number; readonly size: number; readonly direction: Direction }
  | { readonly type: 'play_closed'; readonly exitPrice: number; readonly pnl: number }
  | { readonly type: 'charge_rejected'; readonly reason: string }

// ─── Lobby Types ─────────────────────────────────────────────────

export interface PlayerInfo {
  readonly id: string
  readonly name: string
  readonly color: number
  readonly isHost: boolean
  readonly isBot: boolean
}

export interface MatchConfig {
  readonly playMode: PlayMode
  readonly durationS: number
  readonly startingBankroll: number
  readonly botFill: boolean
}

// ─── Game State (Broadcast every 500ms) ──────────────────────────

export interface GameStateSnapshot {
  readonly timestamp: number
  readonly matchTimeRemaining: number
  readonly currentPrice: number
  readonly priceBuffer: readonly number[]
  readonly players: readonly PlayerStateSnapshot[]
  readonly yourState: PrivatePlayerState
}

export interface PlayerStateSnapshot {
  readonly id: string
  readonly name: string
  readonly color: number
  readonly bankroll: number
  readonly isInPlay: boolean
  readonly playSize: number | null
  readonly isCharging: boolean
  readonly isBot: boolean
}

export interface PrivatePlayerState {
  readonly livePnL: number
  readonly direction: Direction | null
  readonly chargePercent: number
  readonly openPlaySize: number | null
  readonly openPlayEntryPrice: number | null
}

// ─── Match Results ───────────────────────────────────────────────

export interface MatchResultEntry {
  readonly id: string
  readonly name: string
  readonly color: number
  readonly bankroll: number
  readonly stats: MatchStats
  readonly isBot: boolean
}

export interface MatchResults {
  readonly participants: readonly MatchResultEntry[]
  readonly durationMs: number
}
