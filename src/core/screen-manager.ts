import { Application, Container } from 'pixi.js'

export interface IScreen {
  readonly view: Container
  update(dt: number): void
  resize?(width: number, height: number): void
  onEnter?(): void
  destroy(): void
}

export class ScreenManager {
  private currentScreen: IScreen | null = null
  readonly gameLayer: Container
  readonly overlayLayer: Container

  constructor(private readonly app: Application) {
    // Stage layer split: screens mount to gameLayer, tutorial/overlays mount to overlayLayer
    this.gameLayer = new Container()
    this.overlayLayer = new Container()
    app.stage.addChild(this.gameLayer)
    app.stage.addChild(this.overlayLayer)

    app.ticker.add((ticker) => {
      this.currentScreen?.update(ticker.deltaTime)
    })

    // Re-layout current screen on window/orientation resize
    app.renderer.on('resize', (width: number, height: number) => {
      this.currentScreen?.resize?.(width, height)
    })
  }

  changeScreen(newScreen: IScreen): void {
    if (this.currentScreen) {
      this.gameLayer.removeChild(this.currentScreen.view)
      this.currentScreen.destroy()
    }
    this.currentScreen = newScreen
    this.gameLayer.addChild(newScreen.view)

    if (newScreen.resize) {
      newScreen.resize(this.app.screen.width, this.app.screen.height)
    }
    newScreen.onEnter?.()
  }

  getScreen(): IScreen | null {
    return this.currentScreen
  }
}
