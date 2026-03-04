import { Application } from 'pixi.js'
import { COLORS } from './ui/styles/colors'
import { ScreenManager } from './core/screen-manager'
import { HomeScreen } from './screens/home-screen'
import { GameplayScreen } from './screens/gameplay-screen'

async function boot() {
  const app = new Application()

  await app.init({
    resizeTo: window,
    backgroundColor: COLORS.NEAR_BLACK,
    resolution: window.devicePixelRatio || 1,
    antialias: true,
    autoDensity: true,
  })

  document.body.appendChild(app.canvas as HTMLCanvasElement)

  const screenManager = new ScreenManager(app)

  function showHome() {
    const home = new HomeScreen()
    home.setOnPlay(() => showGameplay())
    screenManager.changeScreen(home)
  }

  function showGameplay() {
    const gameplay = new GameplayScreen()
    screenManager.changeScreen(gameplay)
  }

  showHome()
}

boot()
