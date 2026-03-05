import { Application } from 'pixi.js'
import { COLORS } from './ui/styles/colors'
import { ScreenManager } from './core/screen-manager'
import { HomeScreen } from './screens/home-screen'
import { GameplayScreen } from './screens/gameplay-screen'
import { MatchResultScreen } from './screens/match-result-screen'
import { TutorialOverlay } from './screens/tutorial-overlay'
import type { MatchResult, PlayMode } from './game/types'

const TUTORIAL_COMPLETE_KEY = 'scalpr_tutorial_complete'

async function boot() {
  // Prevent iOS pinch/gesture zoom on the entire page
  document.addEventListener('gesturestart', (e) => e.preventDefault())
  document.addEventListener('gesturechange', (e) => e.preventDefault())
  document.addEventListener('gestureend', (e) => e.preventDefault())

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
    home.setOnPlay((mode) => showGameplay(mode))
    home.setOnTutorial(() => showTutorial())
    screenManager.changeScreen(home)
  }

  let lastPlayMode: PlayMode = 'ONE_SHOT'

  function showGameplay(mode: PlayMode = lastPlayMode) {
    lastPlayMode = mode
    const gameplay = new GameplayScreen(undefined, screenManager.gameLayer, mode)
    gameplay.setOnMatchEnd((result) => showResult(result))
    screenManager.changeScreen(gameplay)
  }

  function showTutorial() {
    const gameplay = new GameplayScreen(undefined, screenManager.gameLayer)
    screenManager.changeScreen(gameplay)

    const overlay = new TutorialOverlay({
      touchZones: gameplay.getBottomPanel(),
      activePlayHud: gameplay.getActivePlayHud(),
      chartGen: gameplay.getChartGen(),
      overlayLayer: screenManager.overlayLayer,
      onComplete: () => {
        localStorage.setItem(TUTORIAL_COMPLETE_KEY, 'true')
        showHome()
      },
    })

    screenManager.overlayLayer.addChild(overlay.view)
    overlay.resize(app.screen.width, app.screen.height)

    // Update overlay each frame via gameplay screen ticker
    const tickerFn = (ticker: { deltaTime: number }) => {
      const dtMs = (ticker.deltaTime / 60) * 1000
      overlay.update(dtMs)
    }
    app.ticker.add(tickerFn)

    // Clean up ticker when overlay is destroyed
    const origDestroy = overlay.destroy.bind(overlay)
    overlay.destroy = () => {
      app.ticker.remove(tickerFn)
      origDestroy()
    }
  }

  function showResult(result: MatchResult) {
    const resultScreen = new MatchResultScreen(
      result,
      () => showGameplay(),
      () => showHome(),
    )
    screenManager.changeScreen(resultScreen)
  }

  // First-launch: auto-trigger tutorial
  if (!localStorage.getItem(TUTORIAL_COMPLETE_KEY)) {
    showTutorial()
  } else {
    showHome()
  }
}

boot()
