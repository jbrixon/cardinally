import { describe, expect, it } from 'vitest'
import { createTravelBox } from '../travelbox.js'
import { coordinateLabel, formatCardMetric, rangeExtremes, wrapCardText } from '../range-card.js'

describe('sharing card', () => {
  it('should select extremes using the range across the date line without changing visits', () => {
    const points = Object.freeze([
      Object.freeze([170, 40]),
      Object.freeze([-175, -30]),
      Object.freeze([178, 0])
    ])
    const box = createTravelBox(points)

    const extremes = rangeExtremes(points, box)

    expect(extremes.map(({ direction, point }) => [direction, point])).toEqual([
      ['N', [170, 40]],
      ['S', [-175, -30]],
      ['E', [-175, -30]],
      ['W', [170, 40]]
    ])
    expect(points).toEqual([
      [170, 40],
      [-175, -30],
      [178, 0]
    ])
  })

  it('should round measurements and include thousands separators', () => {
    const value = 1234567.8

    const formatted = formatCardMetric(value)

    expect(formatted).toBe('1,234,568')
  })

  it('should wrap long place names into two bounded lines', () => {
    const context = { measureText: (text) => ({ width: text.length * 10 }) }

    const lines = wrapCardText(context, 'A very long place name with many more words', 100)

    expect(lines).toHaveLength(2)
    expect(lines[0].length).toBeLessThanOrEqual(10)
    expect(lines[1].length).toBeLessThanOrEqual(10)
    expect(lines[1]).toMatch(/…$/)
  })

  it('should show readable coordinates when a name is unavailable', () => {
    const point = [-74.006, 40.7128]

    const label = coordinateLabel(point)

    expect(label).toBe('40.71°N, 74.01°W')
  })
})
