import { Application, Container } from 'pixi.js'

export interface IScreen {
  readonly view: Container
  update(dt: number): void
  resize?(width: number, height: number): void
  destroy(): void
}

export class ScreenManager {
  private currentScreen: IScreen | null = null

  constructor(private readonly app: Application) {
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
      this.app.stage.removeChild(this.currentScreen.view)
      this.currentScreen.destroy()
    }
    this.currentScreen = newScreen
    this.app.stage.addChild(newScreen.view)

    if (newScreen.resize) {
      newScreen.resize(this.app.screen.width, this.app.screen.height)
    }
  }

  getScreen(): IScreen | null {
    return this.currentScreen
  }
}
