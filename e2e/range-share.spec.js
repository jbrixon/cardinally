import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const tile =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><path fill="#dbe4db" d="M0 0h256v256H0z"/></svg>'

test.beforeEach(async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: tile,
      headers: { 'access-control-allow-origin': '*' }
    })
  )
  await page.route('https://photon.komoot.io/reverse*', (route) =>
    route.fulfill({
      json: {
        features: [
          {
            properties: {
              city: 'A very long place name for testing graceful wrapping',
              country: 'Austria'
            }
          }
        ]
      }
    })
  )
})

test('should disable sharing until visits form a geographical area', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('travelbox.visits.v1', '[[16,48]]'))

  await page.goto('./')

  await expect(page.getByRole('button', { name: 'Share your range' })).toBeDisabled()
})

test('should preview and download a portrait PNG without changing visits or the map', async ({
  page
}) => {
  await page.addInitScript(() => localStorage.setItem('travelbox.visits.v1', '[[16,48],[-74,40]]'))
  await page.goto('./')
  const before = await page.locator('.leaflet-map-pane').getAttribute('style')

  await page.getByRole('button', { name: 'Share your range' }).click()
  await expect(page.getByRole('img', { name: /^My cardinal range/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^My cardinal range/ })).toHaveAttribute(
    'alt',
    /square kilometres.*kilometres north–south.*kilometres east–west/
  )
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download image' }).click()
  const download = await downloadEvent
  const bytes = await readFile(await download.path())

  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  expect(bytes.readUInt32BE(16)).toBe(1080)
  expect(bytes.readUInt32BE(20)).toBe(1350)
  expect(download.suggestedFilename()).toBe('cardinally-my-range.png')
  await page.getByRole('button', { name: 'Close sharing preview' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Share your range' })).toBeFocused()
  await expect(page.locator('.leaflet-map-pane')).toHaveAttribute('style', before)
  expect(await page.evaluate(() => localStorage.getItem('travelbox.visits.v1'))).toBe(
    '[[16,48],[-74,40]]'
  )
})

test('should support a phone preview and keyboard dismissal when names cannot load', async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('https://photon.komoot.io/reverse*', (route) => route.abort())
  await page.addInitScript(() =>
    localStorage.setItem('travelbox.visits.v1', '[[170,80],[-175,-40]]')
  )
  await page.goto('./')
  await page.getByRole('button', { name: 'Expand menu' }).click()

  await page.getByRole('button', { name: 'Share your range' }).click()
  await expect(page.getByRole('img', { name: /^My cardinal range/ })).toBeVisible()

  await expect(
    page.getByText('Some place names are unavailable; coordinates are shown instead.')
  ).toBeVisible()
  const dialog = page.getByRole('dialog')
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.getByRole('link', { name: 'Download image' }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('link', { name: 'Download image' })).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('should allow retrying after a branding asset fails', async ({ page }) => {
  await page.route('**/cardinally-mark.svg', (route) => route.abort())
  await page.addInitScript(() => localStorage.setItem('travelbox.visits.v1', '[[16,48],[-74,40]]'))
  await page.goto('./')

  await page.getByRole('button', { name: 'Share your range' }).click()

  await expect(page.getByRole('alert')).toContainText('The logo could not load')
  await expect(page.getByRole('button', { name: 'Download image' })).toBeDisabled()

  await page.unroute('**/cardinally-mark.svg')
  await page.getByRole('button', { name: 'Try again' }).click()

  await expect(page.getByRole('link', { name: 'Download image' })).toBeVisible()
})

test('should reuse selected place names without reverse lookups', async ({ page }) => {
  let reverseRequests = 0
  await page.route('https://photon.komoot.io/reverse*', (route) => {
    reverseRequests += 1
    return route.abort()
  })
  await page.route('https://photon.komoot.io/api/**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    const coordinates = query === 'Vienna' ? [16, 48] : [-74, 40]
    return route.fulfill({
      json: {
        features: [{ geometry: { type: 'Point', coordinates }, properties: { name: query } }]
      }
    })
  })
  await page.goto('./')
  await page.getByRole('combobox', { name: 'Place name' }).fill('Vienna')
  await page.getByRole('option', { name: 'Vienna', exact: true }).click()
  await page.getByRole('combobox', { name: 'Place name' }).fill('New York')
  await page.getByRole('option', { name: 'New York', exact: true }).click()

  await page.getByRole('button', { name: 'Share your range' }).click()

  await expect(page.getByRole('img', { name: /^My cardinal range/ })).toHaveAttribute(
    'alt',
    /Northernmost: Vienna.*Southernmost: New York/
  )
  await expect(page.getByRole('link', { name: 'Download image' })).toBeVisible()
  expect(reverseRequests).toBe(0)
})
