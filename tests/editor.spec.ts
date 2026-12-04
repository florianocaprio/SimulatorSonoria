import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { encodeWav } from '../src/audio/files.ts'

test('imports WAV, draws and resizes overlapping regions, edits parameters, and exports rendered WAV', async ({ page }) => {
  await page.goto('/')
  const file = Buffer.from(encodeWav([Float32Array.from({ length: 192000 }, (_, i) => .45 * Math.sin(i / 11))], 48000))
  await page.locator('input[type=file]').setInputFiles({ name: 'fixture.wav', mimeType: 'audio/wav', buffer: file })
  await expect(page.getByText('fixture.wav', { exact: true })).toBeVisible()
  await expect(page.locator('[data-clip]')).toHaveCount(0)

  const wave = page.locator('[data-time-zone=wave]')
  const box = (await wave.boundingBox())!
  await page.getByRole('button', { name: 'Fruscio', exact: true }).click()
  await page.mouse.move(box.x + box.width * .15, box.y + 35)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .55, box.y + 35, { steps: 10 })
  await page.mouse.up()
  const hiss = page.locator('[data-lane=hiss] [data-clip]')
  await expect(hiss).toHaveCount(1)
  expect(Number(await page.getByLabel('Inizio regione in secondi').inputValue())).toBeCloseTo(.6, 1)
  expect(Number(await page.getByLabel('Fine regione in secondi').inputValue())).toBeCloseTo(2.2, 1)

  await hiss.dblclick()
  await expect(page.getByRole('slider', { name: 'Livello del rumore' })).toBeFocused()
  const input = page.getByLabel('Livello del rumore (valore)')
  await input.fill('-12')
  await input.press('Enter')
  await expect(input).toHaveValue('-12')
  const edge = (await hiss.locator('[data-edge=end]').boundingBox())!
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .72, edge.y + edge.height / 2, { steps: 10 })
  await page.mouse.up()
  expect(Number(await page.getByLabel('Fine regione in secondi').inputValue())).toBeCloseTo(2.88, 1)

  await page.getByRole('button', { name: 'Clipping', exact: true }).dragTo(wave, { targetPosition: { x: box.width * .40, y: 30 } })
  await expect(page.locator('[data-lane=clipping] [data-clip]')).toHaveCount(1)
  await expect(page.getByLabel('Soglia di clipping (valore)')).toBeVisible()
  await page.getByRole('button', { name: 'Annulla', exact: true }).click()
  await expect(page.locator('[data-lane=clipping]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ripristina', exact: true }).click()
  await expect(page.locator('[data-lane=clipping] [data-clip]')).toHaveCount(1)

  await page.getByRole('button', { name: 'A Originale' }).click()
  await expect(page.getByRole('button', { name: 'A Originale' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Riproduci', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'B Simulata' }).click()
  await expect(page.getByRole('button', { name: 'B Simulata' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Esporta WAV' }).click()
  const exported = await download
  expect(exported.suggestedFilename()).toBe('fixture-simulata.wav')
  const wav = await readFile((await exported.path())!)
  expect(wav.length).toBe(file.length)
  expect(wav.readUInt32LE(44)).toBe(192000)
  expect(wav.subarray(0, 56 + 1000 * 4).equals(file.subarray(0, 56 + 1000 * 4))).toBe(true)
  expect(wav.subarray(56 + 80000 * 4, 56 + 110000 * 4).equals(file.subarray(56 + 80000 * 4, 56 + 110000 * 4))).toBe(false)
})

test('drawing an overlapping region on the same lane gives both regions their own row', async ({ page }) => {
  await page.goto('/')
  const lane = page.locator('[data-lane=hiss]')
  const box = (await lane.boundingBox())!
  await page.mouse.move(box.x + box.width * .03, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .22, box.y + 20, { steps: 10 })
  await page.mouse.up()

  const clips = lane.locator('[data-clip]')
  await expect(clips).toHaveCount(2)
  const rows = await clips.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top))
  expect(rows[1] - rows[0]).toBeGreaterThan(30)
  await page.getByRole('button', { name: 'Disattiva difetto' }).click()
  await expect(lane.locator('.region.bypassed')).toHaveCount(1)
})
