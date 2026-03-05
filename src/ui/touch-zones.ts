import { Container, Graphics, Text } from 'pixi.js'
import type { Direction, PlayState } from '../game/types'
import { COLORS } from './styles/colors'
import { SUBHEADING_STYLE, CAPTION_STYLE } from './styles/typography'

const ZONE_GAP = 8
const ZONE_BORDER_RADIUS = 12
const ZONE_BORDER_WIDTH = 2

interface TouchZoneEvents {
  onChargeStart: (direction: Direction) => void
  onChargeRelease: (direction: Direction) => void
  onChargeCancel: () => void
}

export class TouchZones extends Container {
  private downZone = new Container()
  private upZone = new Container()
  private downBg = new Graphics()
  private upBg = new Graphics()
  private downLabel: Text
  private upLabel: Text
  private downSublabel: Text
  private upSublabel: Text
  private downArrow: Text
  private upArrow: Text

  private activeDirection: Direction | null = null
  private zoneWidth = 0
  private zoneHeight = 0

  // Throttle sublabel text
  private _lastDownSublabel = 'HOLD to charge'
  private _lastUpSublabel = 'HOLD to charge'

  constructor(private readonly events: TouchZoneEvents) {
    super()

    // DOWN zone (left)
    this.downArrow = new Text({
      text: '\u25BC',
      style: { ...SUBHEADING_STYLE, fontSize: 24, fill: COLORS.NEGATIVE_RED },
    })
    this.downArrow.anchor.set(0.5)

    this.downLabel = new Text({
      text: 'DOWN',
      style: { ...SUBHEADING_STYLE, fill: COLORS.NEGATIVE_RED },
    })
    this.downLabel.anchor.set(0.5)

    this.downSublabel = new Text({
      text: 'HOLD to charge',
      style: CAPTION_STYLE,
    })
    this.downSublabel.anchor.set(0.5)

    this.downZone.addChild(this.downBg, this.downArrow, this.downLabel, this.downSublabel)
    this.downZone.eventMode = 'static'
    this.downZone.cursor = 'pointer'

    // UP zone (right)
    this.upArrow = new Text({
      text: '\u25B2',
      style: { ...SUBHEADING_STYLE, fontSize: 24, fill: COLORS.POSITIVE_GREEN },
    })
    this.upArrow.anchor.set(0.5)

    this.upLabel = new Text({
      text: 'UP',
      style: { ...SUBHEADING_STYLE, fill: COLORS.POSITIVE_GREEN },
    })
    this.upLabel.anchor.set(0.5)

    this.upSublabel = new Text({
      text: 'HOLD to charge',
      style: CAPTION_STYLE,
    })
    this.upSublabel.anchor.set(0.5)

    this.upZone.addChild(this.upBg, this.upArrow, this.upLabel, this.upSublabel)
    this.upZone.eventMode = 'static'
    this.upZone.cursor = 'pointer'

    this.addChild(this.downZone, this.upZone)

    this.bindEvents()
  }

  resize(width: number, height: number): void {
    this.zoneWidth = (width - ZONE_GAP) / 2
    this.zoneHeight = height

    // DOWN zone — left
    this.drawZoneBg(this.downBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, false)
    this.downArrow.position.set(this.zoneWidth / 2, this.zoneHeight * 0.3)
    this.downLabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.55)
    this.downSublabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.72)

    // UP zone — right
    this.upZone.x = this.zoneWidth + ZONE_GAP
    this.drawZoneBg(this.upBg, this.zoneWidth, this.zoneHeight, COLORS.POSITIVE_GREEN, false)
    this.upArrow.position.set(this.zoneWidth / 2, this.zoneHeight * 0.3)
    this.upLabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.55)
    this.upSublabel.position.set(this.zoneWidth / 2, this.zoneHeight * 0.72)
  }

  /** Update visual state based on play state machine */
  updateState(state: PlayState): void {
    if (state === 'PLAY_OPEN') {
      // Hide completely when play is open — bottom panel shows ActivePlayHud instead
      this.visible = false
      this.downZone.eventMode = 'none'
      this.upZone.eventMode = 'none'
    } else {
      this.visible = true
      this.downZone.alpha = 1
      this.upZone.alpha = 1
      this.downZone.eventMode = 'static'
      this.upZone.eventMode = 'static'
    }

    if (state === 'CHARGING' && this.activeDirection !== null) {
      // Highlight active zone
      const isDown = this.activeDirection === -1
      const activeZoneBg = isDown ? this.downBg : this.upBg
      const activeSublabel = isDown ? this.downSublabel : this.upSublabel
      const color = isDown ? COLORS.NEGATIVE_RED : COLORS.POSITIVE_GREEN

      this.drawZoneBg(activeZoneBg, this.zoneWidth, this.zoneHeight, color, true)
      this.setSublabel(activeSublabel, 'RELEASE TO LOCK IN', isDown)
    } else {
      // Reset both to idle state
      this.drawZoneBg(this.downBg, this.zoneWidth, this.zoneHeight, COLORS.NEGATIVE_RED, false)
      this.drawZoneBg(this.upBg, this.zoneWidth, this.zoneHeight, COLORS.POSITIVE_GREEN, false)
      this.setSublabel(this.downSublabel, 'HOLD to charge', true)
      this.setSublabel(this.upSublabel, 'HOLD to charge', false)
      if (state === 'IDLE') {
        this.activeDirection = null
      }
    }
  }

  private setSublabel(label: Text, text: string, isDown: boolean): void {
    const last = isDown ? this._lastDownSublabel : this._lastUpSublabel
    if (text !== last) {
      label.text = text
      if (isDown) {
        this._lastDownSublabel = text
      } else {
        this._lastUpSublabel = text
      }
    }
  }

  private drawZoneBg(g: Graphics, w: number, h: number, color: number, active: boolean): void {
    g.clear()
    g.roundRect(0, 0, w, h, ZONE_BORDER_RADIUS)
    g.fill({ color: COLORS.DARK_CARD, alpha: active ? 0.9 : 0.6 })
    g.roundRect(0, 0, w, h, ZONE_BORDER_RADIUS)
    g.stroke({ width: ZONE_BORDER_WIDTH, color, alpha: active ? 1 : 0.5 })
  }

  private bindEvents(): void {
    // DOWN zone
    this.downZone.on('pointerdown', () => {
      this.activeDirection = -1
      this.events.onChargeStart(-1)
    })
    this.downZone.on('pointerup', () => {
      if (this.activeDirection === -1) {
        this.events.onChargeRelease(-1)
      }
    })
    this.downZone.on('pointerupoutside', () => this.cancelCharge())
    this.downZone.on('pointercancel', () => this.cancelCharge())

    // UP zone
    this.upZone.on('pointerdown', () => {
      this.activeDirection = 1
      this.events.onChargeStart(1)
    })
    this.upZone.on('pointerup', () => {
      if (this.activeDirection === 1) {
        this.events.onChargeRelease(1)
      }
    })
    this.upZone.on('pointerupoutside', () => this.cancelCharge())
    this.upZone.on('pointercancel', () => this.cancelCharge())
  }

  private cancelCharge(): void {
    if (this.activeDirection !== null) {
      this.activeDirection = null
      this.events.onChargeCancel()
    }
  }

  /** Disable touch zones completely (match end) */
  disable(): void {
    this.visible = false
    this.downZone.eventMode = 'none'
    this.upZone.eventMode = 'none'
  }

  /** Get world-space bounds of a zone for tutorial highlight cutout */
  getZoneBounds(direction: Direction): { x: number; y: number; width: number; height: number } {
    const zone = direction === -1 ? this.downZone : this.upZone
    const worldPos = zone.toGlobal({ x: 0, y: 0 })
    return {
      x: worldPos.x,
      y: worldPos.y,
      width: this.zoneWidth,
      height: this.zoneHeight,
    }
  }

  destroy(): void {
    this.downZone.removeAllListeners()
    this.upZone.removeAllListeners()
    super.destroy({ children: true })
  }
}
