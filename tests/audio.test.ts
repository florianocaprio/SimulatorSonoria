import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog } from '../src/catalog.ts'
import { encodeWav } from '../src/audio/files.ts'
import { renderAudio } from '../src/audio/render.ts'
import { createRegion, fitRange, packRegions, sampleRate } from '../src/model.ts'

const frameCount = 4800
const left = Float32Array.from({ length: frameCount }, (_, index) => 0.6 * Math.sin(index * 0.13) + Number(index % 1000 === 0) * 0.15)
const right = Float32Array.from({ length: frameCount }, (_, index) => 0.4 * Math.sin(index * 0.11))

test('all 13 defects affect only the specified sample range and are repeatable', () => {
  for (const defect of catalog) {
    const region = createRegion(defect.id, 400, 4400, defect.id, 175)
    const source = [left.slice(), right.slice()]
    const rendered = renderAudio(source, sampleRate, [region])
    const again = renderAudio(source, sampleRate, [region])
    assert.deepEqual(rendered, again, defect.id)
    assert.deepEqual(source, [left, right], defect.id)
    assert.ok(rendered[0].some((value, frame) => value !== left[frame]), defect.id)
    for (const [channel, original] of source.entries()) {
      assert.equal(rendered[channel].length, original.length, defect.id)
      assert.ok(rendered[channel].every(Number.isFinite), defect.id)
      assert.deepEqual(rendered[channel].slice(0, 400), original.slice(0, 400), defect.id)
      assert.deepEqual(rendered[channel].slice(4400), original.slice(4400), defect.id)
    }
  }
})

test('overlapping effects follow creation order and bypass is transparent', () => {
  const muted = createRegion('dropout', 100, 4400, 'dropout', 1)
  muted.params = { depth: 100, width: 100, gap: 0 }
  const tone = createRegion('hum', 200, 4000, 'hum', 2)
  const noise = renderAudio([left], sampleRate, [muted, tone])[0]
  const silence = renderAudio([left], sampleRate, [tone, muted])[0]
  assert.ok(noise[1000] !== 0)
  assert.equal(silence[1000], 0)
  assert.deepEqual(renderAudio([left], sampleRate, [{ ...muted, enabled: false }]), [left])
  assert.deepEqual(renderAudio([left], sampleRate, [createRegion('stereo', 0, 120)]), [left])
})

test('clips remain in bounds, and touching regions can reuse a row', () => {
  assert.deepEqual(fitRange(22, 32, 20), { start: 19, end: 20 })
  const a = createRegion('hiss', 0, 10)
  const b = createRegion('hiss', 7, 18)
  const c = createRegion('hiss', 10, 23)
  assert.deepEqual(packRegions([a, b, c]), [[a, c], [b]])
})

test('WAV stores float32 without clipping and interleaves the channels', () => {
  const data = new DataView(encodeWav([new Float32Array([1.25, .5]), new Float32Array([-.25, -.5])], sampleRate))
  assert.equal(data.getUint16(20, true), 3)
  assert.equal(data.getUint16(22, true), 2)
  assert.equal(data.getUint32(24, true), sampleRate)
  assert.equal(data.getUint32(44, true), 2)
  assert.equal(data.getUint32(52, true), 16)
  assert.deepEqual([56, 60, 64, 68].map(index => data.getFloat32(index, true)), [1.25, -.25, .5, -.5])
})
