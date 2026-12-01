import { renderRangeCard } from './range-card.js'

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const timer = setTimeout(() => {
      image.src = ''
      reject(new Error('The logo took too long to load. Please try again.'))
    }, 15000)
    image.crossOrigin = 'anonymous'
    image.onload = () => {
      clearTimeout(timer)
      resolve(image)
    }
    image.onerror = () => {
      clearTimeout(timer)
      reject(new Error('The logo could not load. Check your connection and try again.'))
    }
    image.src = url
  })
}

export async function resolveExtremeName(point) {
  const url = new URL('https://photon.komoot.io/reverse')
  url.searchParams.set('lon', point[0])
  url.searchParams.set('lat', point[1])
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) })
  if (!response.ok) throw new Error('Place name lookup unavailable.')
  const data = await response.json()
  const properties = data.features?.[0]?.properties
  return [properties?.city || properties?.name || properties?.state, properties?.country]
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join(', ')
}

export async function createCardImage(data) {
  const logo = await loadImage(`${import.meta.env.BASE_URL}cardinally-mark.svg`)
  const canvas = renderRangeCard(data, { canvas: document.createElement('canvas'), logo })
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The image could not be created. Please try again.')
  return URL.createObjectURL(blob)
}
