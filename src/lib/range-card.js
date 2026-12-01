import land from '../assets/maps/land.json'
import { normalizeLongitude, unwrapLongitude } from './travelbox.js'

export const CARD_SIZE = { width: 1080, height: 1350 }
export const CARD_WEBSITE = 'jbrixon.github.io/cardinally'
export const formatCardMetric = (value) => Math.round(value).toLocaleString('en-US')
export const coordinateLabel = ([longitude, latitude]) =>
  `${Math.abs(latitude).toFixed(2)}°${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(2)}°${longitude < 0 ? 'W' : 'E'}`

export function rangeExtremes(points, box) {
  const longitude = (point) => unwrapLongitude(point[0], box.west)
  return [
    {
      direction: 'N',
      title: 'Northernmost',
      point: points.reduce((a, b) => (b[1] > a[1] ? b : a))
    },
    {
      direction: 'S',
      title: 'Southernmost',
      point: points.reduce((a, b) => (b[1] < a[1] ? b : a))
    },
    {
      direction: 'E',
      title: 'Easternmost',
      point: points.reduce((a, b) => (longitude(b) > longitude(a) ? b : a))
    },
    {
      direction: 'W',
      title: 'Westernmost',
      point: points.reduce((a, b) => (longitude(b) < longitude(a) ? b : a))
    }
  ]
}

export function wrapCardText(context, text, maxWidth) {
  const lines = ['']
  // Character wrapping also handles long names without spaces.
  for (const character of text) {
    const index = lines.length - 1
    if (context.measureText(lines[index] + character).width > maxWidth && lines[index]) {
      lines.push(character.trimStart())
    } else lines[index] += character
  }
  if (lines.length > 2) {
    lines.length = 2
    while (context.measureText(lines[1] + '…').width > maxWidth) lines[1] = lines[1].slice(0, -1)
    lines[1] += '…'
  }
  return lines.map((line) => line.trim())
}

export function renderRangeCard(data, assets) {
  const { canvas, logo } = assets
  canvas.width = CARD_SIZE.width
  canvas.height = CARD_SIZE.height
  const ctx = canvas.getContext('2d')
  const colors = {
    paper: '#fbf6e9',
    ink: '#162024',
    green: '#234c39',
    red: '#b82019',
    muted: '#636b66',
    line: '#dedbcd'
  }
  const text = (value, position, style = {}) => {
    ctx.font = style.font || '28px "Avenir Next", Avenir, "Segoe UI", sans-serif'
    ctx.fillStyle = style.color || colors.ink
    ctx.fillText(value, position.x, position.y)
  }
  const rule = (y) => {
    ctx.strokeStyle = colors.line
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(64, y)
    ctx.lineTo(1016, y)
    ctx.stroke()
  }
  ctx.fillStyle = colors.paper
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.drawImage(logo, 64, 46, 60, 60)
  text(
    'Cardinally',
    { x: 138, y: 90 },
    { font: '700 40px "Avenir Next", Avenir, "Segoe UI", sans-serif' }
  )
  text(
    '.',
    { x: 138 + ctx.measureText('Cardinally').width, y: 90 },
    { font: '700 40px sans-serif', color: colors.red }
  )
  rule(132)
  text('My cardinal range', { x: 64, y: 211 }, { font: '58px Georgia, serif', color: colors.green })

  const map = { x: 64, y: 252, width: 952, height: 440 }
  const x = (longitude) => map.x + ((longitude + 180) / 360) * map.width
  const y = (latitude) => map.y + ((90 - latitude) / 180) * map.height
  ctx.fillStyle = '#e6e9dc'
  ctx.fillRect(map.x, map.y, map.width, map.height)
  ctx.fillStyle = '#b7c5ad'
  ctx.strokeStyle = '#8b9e85'
  ctx.lineWidth = 0.8
  land.forEach((polygon) => {
    ctx.beginPath()
    polygon.forEach((ring) => {
      ring.forEach(([longitude, latitude], index) => {
        if (index === 0) ctx.moveTo(x(longitude), y(latitude))
        else ctx.lineTo(x(longitude), y(latitude))
      })
      ctx.closePath()
    })
    ctx.fill('evenodd')
    ctx.stroke()
  })
  ctx.save()
  ctx.beginPath()
  ctx.rect(map.x, map.y, map.width, map.height)
  ctx.clip()
  const box = data.box
  for (const shift of [-360, 0, 360]) {
    const left = x(box.west + shift)
    const top = y(box.north)
    const width = ((box.east - box.west) / 360) * map.width
    const height = y(box.south) - top
    ctx.fillStyle = 'rgba(184,32,25,0.12)'
    ctx.fillRect(left, top, width, height)
    ctx.strokeStyle = colors.red
    ctx.lineWidth = 3
    ctx.setLineDash([9, 6])
    ctx.strokeRect(left, top, width, height)
  }
  ctx.setLineDash([])
  data.extremes.forEach(({ point, direction }, index) => {
    const px = x(normalizeLongitude(point[0]))
    const py = y(point[1])
    ctx.beginPath()
    ctx.arc(px, py, 7, 0, Math.PI * 2)
    ctx.fillStyle = colors.red
    ctx.fill()
    ctx.strokeStyle = colors.paper
    ctx.lineWidth = 2
    ctx.stroke()
    const offsets = [
      { x: 0, y: -15 },
      { x: 0, y: 32 },
      { x: 22, y: 8 },
      { x: -22, y: 8 }
    ]
    ctx.textAlign = 'center'
    ctx.font = '700 24px sans-serif'
    ctx.lineWidth = 5
    ctx.strokeText(
      direction,
      Math.max(78, Math.min(1002, px + offsets[index].x)),
      Math.max(278, Math.min(683, py + offsets[index].y))
    )
    text(
      direction,
      {
        x: Math.max(78, Math.min(1002, px + offsets[index].x)),
        y: Math.max(278, Math.min(683, py + offsets[index].y))
      },
      { font: '700 24px sans-serif', color: colors.red }
    )
  })
  ctx.restore()
  ctx.textAlign = 'right'
  text(
    'Natural Earth · © OpenStreetMap contributors',
    { x: 1016, y: 722 },
    { font: '20px sans-serif', color: colors.muted }
  )
  ctx.textAlign = 'left'
  text(
    'GEOGRAPHICAL RANGE',
    { x: 64, y: 772 },
    { font: '600 23px sans-serif', color: colors.green }
  )
  const area = formatCardMetric(box.areaKm2)
  const areaSize = area.length > 10 ? 76 : 94
  text(
    area,
    { x: 60, y: 872 },
    { font: `600 ${areaSize}px "Avenir Next", Avenir, "Segoe UI", sans-serif`, color: colors.green }
  )
  const areaWidth = ctx.measureText(area).width
  text('km²', { x: 78 + areaWidth, y: 870 }, { font: '34px sans-serif', color: colors.green })
  text(
    `${formatCardMetric(box.northSouthKm)} km north–south`,
    { x: 64, y: 925 },
    { font: '28px sans-serif', color: colors.green }
  )
  text(
    `${formatCardMetric(box.eastWestKm)} km east–west`,
    { x: 566, y: 925 },
    { font: '28px sans-serif', color: colors.green }
  )
  rule(956)
  data.extremes.forEach((extreme, index) => {
    const left = index % 2 === 0 ? 64 : 566
    const top = index < 2 ? 995 : 1110
    text(
      extreme.title.toUpperCase(),
      { x: left, y: top },
      { font: '600 21px sans-serif', color: colors.red }
    )
    ctx.font = '28px "Avenir Next", Avenir, "Segoe UI", sans-serif'
    wrapCardText(ctx, extreme.name || coordinateLabel(extreme.point), 438).forEach(
      (line, lineIndex) => {
        text(line, { x: left, y: top + 36 + lineIndex * 32 })
      }
    )
  })
  rule(1210)
  text(
    'How far have you explored?',
    { x: 64, y: 1264 },
    { font: '32px Georgia, serif', color: colors.green }
  )
  text(CARD_WEBSITE, { x: 64, y: 1306 }, { font: '24px sans-serif', color: colors.muted })
  return canvas
}
