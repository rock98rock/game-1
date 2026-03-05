import { WebSocketServer, WebSocket } from 'ws'
import { createServer } from 'http'
import { networkInterfaces } from 'os'

const PORT = Number(process.env.SCALPR_WS_PORT ?? 5175)
const HEARTBEAT_INTERVAL_MS = 30_000

interface ExtendedWebSocket extends WebSocket {
  isAlive: boolean
  playerId: string | null
}

const httpServer = createServer()
const wss = new WebSocketServer({ server: httpServer })

const clients = new Map<string, ExtendedWebSocket>()

function generatePlayerId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
}

wss.on('connection', (rawWs: WebSocket) => {
  const ws = rawWs as ExtendedWebSocket
  ws.isAlive = true
  ws.playerId = null

  ws.on('pong', () => {
    ws.isAlive = true
  })

  ws.on('message', (data: Buffer) => {
    try {
      const message = JSON.parse(data.toString())
      handleMessage(ws, message)
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }))
    }
  })

  ws.on('close', () => {
    if (ws.playerId) {
      clients.delete(ws.playerId)
    }
  })

  // Assign a player ID on connection
  const playerId = generatePlayerId()
  ws.playerId = playerId
  clients.set(playerId, ws)

  ws.send(JSON.stringify({ type: 'connected', playerId }))
})

function handleMessage(ws: ExtendedWebSocket, message: unknown): void {
  // Message routing will be implemented with Room Manager (Task 3)
  // For now, echo back to confirm connection works
  if (typeof message === 'object' && message !== null && 'type' in message) {
    // Placeholder — real handling added in Phase 1.3+
  }
}

// Heartbeat: detect dead connections
const heartbeatInterval = setInterval(() => {
  for (const ws of wss.clients) {
    const extWs = ws as ExtendedWebSocket
    if (!extWs.isAlive) {
      if (extWs.playerId) {
        clients.delete(extWs.playerId)
      }
      extWs.terminate()
      continue
    }
    extWs.isAlive = false
    extWs.ping()
  }
}, HEARTBEAT_INTERVAL_MS)

wss.on('close', () => {
  clearInterval(heartbeatInterval)
})

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[Scalpr] WebSocket server running on port ${PORT}`)

  const nets = networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`[Scalpr] LAN address: ws://${net.address}:${PORT}`)
      }
    }
  }
})

export { wss, clients }
export type { ExtendedWebSocket }
