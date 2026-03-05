import { describe, it, expect, beforeEach } from 'vitest'
import { RoomManager } from '../room-manager'

describe('RoomManager', () => {
  let manager: RoomManager

  beforeEach(() => {
    manager = new RoomManager()
  })

  describe('createRoom', () => {
    it('creates a room with a 4-digit code', () => {
      const room = manager.createRoom('p1', 'Alice')
      expect(room.code).toMatch(/^\d{4}$/)
    })

    it('sets the creator as host', () => {
      const room = manager.createRoom('p1', 'Alice')
      expect(room.hostId).toBe('p1')
      const player = room.players.get('p1')
      expect(player?.isHost).toBe(true)
      expect(player?.name).toBe('Alice')
    })

    it('assigns the first color to the host', () => {
      const room = manager.createRoom('p1', 'Alice')
      const player = room.players.get('p1')
      expect(player?.color).toBe(0x00ff88)
    })

    it('defaults botFill to true and playMode to ONE_SHOT', () => {
      const room = manager.createRoom('p1', 'Alice')
      expect(room.botFill).toBe(true)
      expect(room.playMode).toBe('ONE_SHOT')
    })

    it('generates unique codes for different rooms', () => {
      const codes = new Set<string>()
      for (let i = 0; i < 50; i++) {
        const room = manager.createRoom(`p${i}`, `Player${i}`)
        codes.add(room.code)
      }
      expect(codes.size).toBe(50)
    })
  })

  describe('joinRoom', () => {
    it('joins an existing room', () => {
      const room = manager.createRoom('p1', 'Alice')
      const result = manager.joinRoom(room.code, 'p2', 'Bob')
      expect('error' in result).toBe(false)
      if (!('error' in result)) {
        expect(result.player.name).toBe('Bob')
        expect(result.player.isHost).toBe(false)
        expect(result.room.players.size).toBe(2)
      }
    })

    it('assigns sequential colors', () => {
      const room = manager.createRoom('p1', 'Alice')
      const r2 = manager.joinRoom(room.code, 'p2', 'Bob')
      const r3 = manager.joinRoom(room.code, 'p3', 'Charlie')
      if (!('error' in r2)) expect(r2.player.color).toBe(0xff4466)
      if (!('error' in r3)) expect(r3.player.color).toBe(0x4488ff)
    })

    it('returns error for invalid room code', () => {
      const result = manager.joinRoom('9999', 'p1', 'Alice')
      expect('error' in result).toBe(true)
      if ('error' in result) expect(result.error).toBe('Room not found')
    })

    it('returns error when room is full', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      manager.joinRoom(room.code, 'p3', 'Charlie')
      manager.joinRoom(room.code, 'p4', 'Dave')
      const result = manager.joinRoom(room.code, 'p5', 'Eve')
      expect('error' in result).toBe(true)
      if ('error' in result) expect(result.error).toBe('Room is full')
    })

    it('returns error when player is already in a room', () => {
      const room = manager.createRoom('p1', 'Alice')
      const result = manager.joinRoom(room.code, 'p1', 'Alice')
      expect('error' in result).toBe(true)
      if ('error' in result) expect(result.error).toBe('Already in a room')
    })
  })

  describe('leaveRoom', () => {
    it('removes player from room', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      const result = manager.leaveRoom('p2')
      expect(result).not.toBeNull()
      expect(result?.room.players.size).toBe(1)
      expect(result?.wasHost).toBe(false)
    })

    it('marks host leaving as wasHost and promotes next player', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      const result = manager.leaveRoom('p1')
      expect(result?.wasHost).toBe(true)
      expect(result?.room.hostId).toBe('p2')
      const newHost = result?.room.players.get('p2')
      expect(newHost?.isHost).toBe(true)
    })

    it('promoted host can use host controls', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      manager.leaveRoom('p1')
      expect(manager.toggleBotFill('p2')).toBe(false)
      expect(manager.setPlayMode('p2', 'TRADER')).toBe(true)
    })

    it('destroys room when last player leaves', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.leaveRoom('p1')
      expect(manager.getRoom(room.code)).toBeUndefined()
    })

    it('returns null for unknown player', () => {
      expect(manager.leaveRoom('unknown')).toBeNull()
    })

    it('allows player to join a new room after leaving', () => {
      const room1 = manager.createRoom('p1', 'Alice')
      manager.leaveRoom('p1')
      const room2 = manager.createRoom('p1', 'Alice')
      expect(room2.code).not.toBe(room1.code)
    })
  })

  describe('getRoomByPlayer', () => {
    it('finds room by player ID', () => {
      const room = manager.createRoom('p1', 'Alice')
      expect(manager.getRoomByPlayer('p1')?.code).toBe(room.code)
    })

    it('returns undefined for unknown player', () => {
      expect(manager.getRoomByPlayer('unknown')).toBeUndefined()
    })
  })

  describe('toggleBotFill', () => {
    it('toggles bot fill as host', () => {
      manager.createRoom('p1', 'Alice')
      expect(manager.toggleBotFill('p1')).toBe(false) // was true, now false
      expect(manager.toggleBotFill('p1')).toBe(true)  // toggled back
    })

    it('returns null for non-host', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      expect(manager.toggleBotFill('p2')).toBeNull()
    })
  })

  describe('setPlayMode', () => {
    it('sets play mode as host', () => {
      manager.createRoom('p1', 'Alice')
      expect(manager.setPlayMode('p1', 'TRADER')).toBe(true)
      const room = manager.getRoomByPlayer('p1')
      expect(room?.playMode).toBe('TRADER')
    })

    it('returns false for non-host', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      expect(manager.setPlayMode('p2', 'TRADER')).toBe(false)
    })
  })

  describe('getMatchConfig', () => {
    it('returns match config for existing room', () => {
      const room = manager.createRoom('p1', 'Alice')
      const config = manager.getMatchConfig(room.code)
      expect(config).toEqual({
        playMode: 'ONE_SHOT',
        durationS: 120,
        startingBankroll: 10_000,
        botFill: true,
      })
    })

    it('returns null for unknown room', () => {
      expect(manager.getMatchConfig('9999')).toBeNull()
    })
  })

  describe('getPlayerList', () => {
    it('returns all players in room', () => {
      const room = manager.createRoom('p1', 'Alice')
      manager.joinRoom(room.code, 'p2', 'Bob')
      const players = manager.getPlayerList(room.code)
      expect(players).toHaveLength(2)
      expect(players.map(p => p.name)).toEqual(['Alice', 'Bob'])
    })

    it('returns empty array for unknown room', () => {
      expect(manager.getPlayerList('9999')).toEqual([])
    })
  })
})
