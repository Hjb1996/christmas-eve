import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { seal, encrypt } from '../src/vault.mjs'

function field(row, name, max) {
  const value = row?.[name]
  if (typeof value !== 'string' || !value.trim() || Array.from(value).length > max)
    throw new Error(`${name} 需要填写 1～${max} 个字符。`)
  return value.trim()
}

export async function personalize(root, html) {
  const folder = join(root, 'private')
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const input = JSON.parse(
    (
      await readFile(join(folder, 'messages.json'), 'utf8').catch((e) => {
        if (e.code !== 'ENOENT') throw e
        return readFile(join(root, 'messages.example.json'), 'utf8')
      })
    ).replace(/^\uFEFF/, '')
  )
  if (!Array.isArray(input.memories) || input.memories.length !== 9)
    throw new Error('必须为 9 张照片分别提供文字。')
  const content = {
    to: field(input, 'to', 14),
    from: field(input, 'from', 24),
    date: field(input, 'date', 16),
    intro: field(input, 'intro', 30),
    letter: field(input, 'letter', 2000),
    memories: [],
    details: true,
    frames: true,
  }
  const primary = join(root, 'photos')
  const photos = (
    await readdir(primary).catch((e) => {
      if (e.code !== 'ENOENT') throw e
      return []
    })
  ).some((n) => !n.startsWith('.'))
    ? primary
    : join(folder, 'photos')
  const names = await readdir(photos)
  const details = []
  for (let i = 0; i < 9; i++) {
    const files = names.filter((n) =>
      new RegExp('^0?' + (i + 1) + '[.](jpeg|jpg|jgp|png|webp)$', 'i').test(n)
    )
    if (files.length !== 1)
      throw new Error(`photos 需提供且只提供一张编号 0${i + 1} 的 jpg、png 或 webp 照片。`)
    // Decode, apply orientation, downsample and re-encode without any original metadata.
    const original = sharp(join(photos, files[0]), { limitInputPixels: 100000000 }).rotate()
    const img = await original
      .clone()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer()
    const frame = await original
      .clone()
      .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer()
    details.push({ frame, photo: img })
    const preview = await original
      .resize(160, 160, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer()
    content.memories.push({
      when: field(input.memories[i], 'when', 22),
      words: field(input.memories[i], 'words', 100),
      src: 'data:image/webp;base64,' + preview.toString('base64'),
    })
  }
  const { key, payload } = await seal(content)
  const id = createHash('sha256').update(payload).digest('hex').slice(0, 16)
  const file = 'memories-' + id + '.bin'
  const keyText = '#' + Buffer.from(key).toString('hex')
  await writeFile(join(folder, 'link-' + id + '.txt'), keyText + '\n', { flag: 'wx', mode: 0o600 })
  await writeFile(join(root, 'dist', file), payload)
  const photoKey = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt'])
  for (const [i, images] of details.entries()) {
    for (const [kind, img] of Object.entries(images)) {
      const name = `${kind}-${id}-${i + 1}.bin`
      await writeFile(join(root, 'dist', name), await encrypt(img, photoKey, name))
    }
  }
  await writeFile(
    join(root, 'dist', 'index.html'),
    html
      .replace(/<template id="samples">[\s\S]*?<\/template>/, '')
      .replace('<head>', `<head>\n<meta name="gift-file" content="${file}">`)
      .replace(
        '</body>',
        `<template id="gift-data">${Buffer.from(payload).toString('base64')}</template></body>`
      )
  )
  return id
}
