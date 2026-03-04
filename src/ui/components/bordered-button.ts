import { Container, Graphics, Text, TextStyle } from 'pixi.js'
import { COLORS } from '../styles/colors'
import { SUBHEADING_STYLE } from '../styles/typography'

const BUTTON_BORDER_RADIUS = 8
const BUTTON_PADDING_X = 24
const BUTTON_PADDING_Y = 14

interface ButtonOptions {
  text: string
  width: number
  color?: number
  textStyle?: Partial<TextStyle>
  dimmed?: boolean
}

export class BorderedButton extends Container {
  private bg = new Graphics()
  private buttonText: Text

  constructor(private readonly options: ButtonOptions) {
    super()

    const color = options.color ?? COLORS.WHITE
    const alpha = options.dimmed ? 0.4 : 1

    const height = BUTTON_PADDING_Y * 2 + 20

    this.bg.roundRect(0, 0, options.width, height, BUTTON_BORDER_RADIUS)
    this.bg.stroke({ width: 2, color, alpha })

    this.buttonText = new Text({
      text: options.text,
      style: {
        ...SUBHEADING_STYLE,
        fill: color,
        ...(options.textStyle ?? {}),
      },
    })
    this.buttonText.anchor.set(0.5)
    this.buttonText.position.set(options.width / 2, height / 2)
    this.buttonText.alpha = alpha

    this.addChild(this.bg, this.buttonText)
    this.eventMode = options.dimmed ? 'none' : 'static'
    this.cursor = options.dimmed ? 'default' : 'pointer'
  }

  getHeight(): number {
    return BUTTON_PADDING_Y * 2 + 20
  }
}
