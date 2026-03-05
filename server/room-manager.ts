import type { PlayerInfo, MatchConfig, PlayMode } from '../src/shared/types'

const MAX_PLAYERS_PER_ROOM = 4
const PLAYER_COLORS = [0x00ff88, 0xff4466, 0x4488ff, 0xaa44ff] as const

export interface Room {
  readonly code: string
  hostId: string
  readonly players: Map<string, PlayerInfo>
  botFill: boolean
  playMode: PlayMode
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>()
  private readonly playerToRoom = new Map<string, string>()

  createRoom(playerId: string, playerName: string): Room {
    const code = this.generateUniqueCode()
    const player: PlayerInfo = {
      id: playerId,
      name: playerName,
      color: PLAYER_COLORS[0]!,
      isHost: true,
      isBot: false,
    }

    const room: Room = {
      code,
      hostId: playerId,
      players: new Map([[playerId, player]]),
      botFill: true,
      playMode: 'ONE_SHOT',
    }

    this.rooms.set(code, room)
    this.playerToRoom.set(playerId, code)
    return room
  }

  joinRoom(code: string, playerId: string, playerName: string): { room: Room; player: PlayerInfo } | { error: string } {
    const room = this.rooms.get(code)
    if (!room) {
      return { error: 'Room not found' }
    }
    if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
      return { error: 'Room is full' }
    }
    if (this.playerToRoom.has(playerId)) {
      return { error: 'Already in a room' }
    }

    const colorIndex = room.players.size
    const player: PlayerInfo = {
      id: playerId,
      name: playerName,
      color: PLAYER_COLORS[colorIndex] ?? 0xffffff,
      isHost: false,
      isBot: false,
    }

    room.players.set(playerId, player)
    this.playerToRoom.set(playerId, code)
    return { room, player }
  }

  leaveRoom(playerId: string): { room: Room; wasHost: boolean } | null {
    const code = this.playerToRoom.get(playerId)
    if (!code) return null

    const room = this.rooms.get(code)
    if (!room) return null

    const wasHost = room.hostId === playerId
    room.players.delete(playerId)
    this.playerToRoom.delete(playerId)

    if (room.players.size === 0) {
      this.rooms.delete(code)
      return { room, wasHost }
    }

    if (wasHost) {
      const nextHostId = room.players.keys().next().value as string
      room.hostId = nextHostId
      const nextHost = room.players.get(nextHostId)!
      room.players.set(nextHostId, { ...nextHost, isHost: true })
    }

    return { room, wasHost }
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code)
  }

  getRoomByPlayer(playerId: string): Room | undefined {
    const code = this.playerToRoom.get(playerId)
    if (!code) return undefined
    return this.rooms.get(code)
  }

  toggleBotFill(playerId: string): boolean | null {
    const room = this.getRoomByPlayer(playerId)
    if (!room || room.hostId !== playerId) return null
    room.botFill = !room.botFill
    return room.botFill
  }

  setPlayMode(playerId: string, mode: PlayMode): boolean {
    const room = this.getRoomByPlayer(playerId)
    if (!room || room.hostId !== playerId) return false
    room.playMode = mode
    return true
  }

  getMatchConfig(code: string): MatchConfig | null {
    const room = this.rooms.get(code)
    if (!room) return null
    return {
      playMode: room.playMode,
      durationS: 120,
      startingBankroll: 10_000,
      botFill: room.botFill,
    }
  }

  getPlayerList(code: string): readonly PlayerInfo[] {
    const room = this.rooms.get(code)
    if (!room) return []
    return Array.from(room.players.values())
  }

  private generateUniqueCode(): string {
    const MAX_ATTEMPTS = 100
    let attempts = 0
    let code: string
    do {
      if (attempts++ >= MAX_ATTEMPTS) {
        throw new Error('No available room codes — server at capacity')
      }
      code = String(Math.floor(1000 + Math.random() * 9000))
    } while (this.rooms.has(code))
    return code
  }
}
