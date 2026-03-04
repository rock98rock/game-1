import { describe, it, expect } from 'vitest'
import { formatCoins, formatPnL, formatPercent, formatTime } from '../formatters'

describe('formatCoins', () => {
  it('formats with comma separators', () => {
    expect(formatCoins(10000)).toBe('10,000')
  })

  it('formats zero', () => {
    expect(formatCoins(0)).toBe('0')
  })

  it('formats small numbers without commas', () => {
    expect(formatCoins(500)).toBe('500')
  })

  it('formats large numbers', () => {
    expect(formatCoins(1000000)).toBe('1,000,000')
  })

  it('rounds fractional values', () => {
    expect(formatCoins(10000.7)).toBe('10,001')
    expect(formatCoins(10000.3)).toBe('10,000')
  })
})

describe('formatPnL', () => {
  it('formats positive with plus sign', () => {
    expect(formatPnL(180)).toBe('+180')
  })

  it('formats negative with minus sign', () => {
    expect(formatPnL(-320)).toBe('-320')
  })

  it('formats zero as +0', () => {
    expect(formatPnL(0)).toBe('+0')
  })

  it('rounds fractional values', () => {
    expect(formatPnL(180.6)).toBe('+181')
    expect(formatPnL(-320.4)).toBe('-320')
  })

  it('formats large values with commas', () => {
    expect(formatPnL(3500)).toBe('+3,500')
    expect(formatPnL(-1200)).toBe('-1,200')
  })
})

describe('formatPercent', () => {
  it('formats as percentage', () => {
    expect(formatPercent(0.25)).toBe('25%')
  })

  it('formats 100%', () => {
    expect(formatPercent(1.0)).toBe('100%')
  })

  it('formats 10%', () => {
    expect(formatPercent(0.1)).toBe('10%')
  })

  it('formats 0%', () => {
    expect(formatPercent(0)).toBe('0%')
  })

  it('rounds fractional percentages', () => {
    expect(formatPercent(0.333)).toBe('33%')
  })
})

describe('formatTime', () => {
  it('formats minutes and seconds', () => {
    expect(formatTime(162)).toBe('2:42')
  })

  it('formats with leading zero on seconds', () => {
    expect(formatTime(180)).toBe('3:00')
    expect(formatTime(61)).toBe('1:01')
  })

  it('formats zero', () => {
    expect(formatTime(0)).toBe('0:00')
  })

  it('formats seconds only', () => {
    expect(formatTime(45)).toBe('0:45')
  })

  it('formats single digit seconds with pad', () => {
    expect(formatTime(5)).toBe('0:05')
  })
})
