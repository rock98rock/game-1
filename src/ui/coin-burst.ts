import { Container, Graphics } from 'pixi.js'
import gsap from 'gsap'

const PARTICLE_COUNT = 12
const COIN_COLOR = 0xffd700
const COIN_RADIUS = 4
const BURST_RADIUS = 80
const BURST_DURATION = 0.6

export class CoinBurst {
  readonly view = new Container()

  private particles: Graphics[] = []

  constructor() {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = new Graphics()
      p.circle(0, 0, COIN_RADIUS)
      p.fill({ color: COIN_COLOR })
      p.visible = false
      this.particles.push(p)
      this.view.addChild(p)
    }
  }

  burst(originX: number, originY: number): void {
    const angleStep = (Math.PI * 2) / PARTICLE_COUNT

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i]!
      const angle = angleStep * i

      // Reset to origin
      p.position.set(originX, originY)
      p.scale.set(1)
      p.alpha = 1
      p.visible = true

      const targetX = originX + Math.cos(angle) * BURST_RADIUS
      const targetY = originY + Math.sin(angle) * BURST_RADIUS

      gsap.killTweensOf(p)
      gsap.killTweensOf(p.position)
      gsap.killTweensOf(p.scale)

      gsap.to(p.position, {
        x: targetX,
        y: targetY,
        duration: BURST_DURATION,
        ease: 'power2.out',
      })

      gsap.to(p.scale, {
        x: 1.5,
        y: 1.5,
        duration: BURST_DURATION * 0.4,
        ease: 'power1.out',
        yoyo: true,
        repeat: 1,
      })

      gsap.to(p, {
        alpha: 0,
        duration: BURST_DURATION,
        ease: 'power1.in',
        onComplete: () => {
          p.visible = false
        },
      })
    }
  }

  destroy(): void {
    for (const p of this.particles) {
      gsap.killTweensOf(p)
      gsap.killTweensOf(p.position)
      gsap.killTweensOf(p.scale)
    }
    this.view.destroy({ children: true })
  }
}
