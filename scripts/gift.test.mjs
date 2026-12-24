import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { seal, unlock, unlockBytes } from '../src/vault.mjs'
import { personalize } from './personalize.mjs'

test('Authenticated encryption rejects unrelated keys and altered payloads', async () => {
  const data = { message: '今晚的星星好亮 🎁' }
  const a = await seal(data),
    b = await seal(data)
  assert.notDeepEqual(a.key, b.key)
  assert.deepEqual(await unlock(a.payload, a.key), data)
  await assert.rejects(unlock(a.payload, b.key))
  a.payload[18] ^= 1
  await assert.rejects(unlock(a.payload, a.key))
})

test('Private build checks exactly nine slots and shields both metadata and images', async () => {
  await mkdir('.cache', { recursive: true })
  const dir = await mkdtemp('.cache/test-'),
    folder = join(dir, 'private'),
    photos = join(folder, 'photos')
  await mkdir(photos, { recursive: true })
  await mkdir(join(dir, 'dist'))
  const data = JSON.parse(await readFile('messages.example.json', 'utf8'))
  data.to = '测试昵称_仅存在于密文内'
  await writeFile(join(folder, 'messages.json'), JSON.stringify(data))
  const html =
    '<html><head></head><body><template id="samples">\n<img src="demo-only"/>\n</template></body></html>'
  for (let i = 1; i <= 9; i++) {
    if (i === 9) await assert.rejects(personalize(dir, html), /09/)
    await sharp({
      create: { width: 1260, height: 840, channels: 3, background: { r: i * 25, g: 11, b: 44 } },
    })
      .jpeg()
      .withMetadata()
      .toFile(join(photos, '0' + i + '.jpg'))
  }
  const id = await personalize(dir, html)
  const secret = (await readFile(join(folder, 'link-' + id + '.txt'), 'utf8')).trim().slice(1)
  const result = await readFile(join(dir, 'dist', 'index.html'), 'utf8')
  const file = await readFile(join(dir, 'dist', 'memories-' + id + '.bin'))
  assert.ok(result.includes(id) && !result.includes(secret) && !result.includes(data.to))
  assert.ok(!result.includes('demo-only'))
  assert.ok(!file.includes(data.to))
  const decoded = await unlock(file, Buffer.from(secret, 'hex'))
  assert.equal(decoded.to, data.to)
  assert.equal(decoded.memories.length, 9)
  const meta = await sharp(Buffer.from(decoded.memories[0].src.split(',')[1], 'base64')).metadata()
  assert.equal(meta.exif, undefined)
  assert.equal(meta.format, 'webp')
  assert.equal(meta.width, 160)
  assert.ok(result.includes(`<template id="gift-data">${file.toString('base64')}</template>`))
  assert.ok(!result.includes('as="fetch"'))
  assert.equal(decoded.frames, true)
  assert.equal(decoded.details, true)
  const key = Buffer.from(secret, 'hex')
  for (let i = 1; i <= 9; i++) {
    const name = `photo-${id}-${i}.bin`
    const blob = await readFile(join(dir, 'dist', name))
    const detail = await sharp(Buffer.from(await unlockBytes(blob, key, name))).metadata()
    assert.equal(detail.width, 1260)
    const stage = `frame-${id}-${i}.bin`
    const stageBlob = await readFile(join(dir, 'dist', stage))
    const frame = await sharp(Buffer.from(await unlockBytes(stageBlob, key, stage))).metadata()
    assert.equal(frame.width, 1080)
    assert.equal(frame.exif, undefined)
    await assert.rejects(unlockBytes(stageBlob, key, name))
    assert.equal(detail.exif, undefined)
    await assert.rejects(unlockBytes(blob, key, 'wrong-slot.bin'))
  }
})
