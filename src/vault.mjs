export async function seal(value) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const raw = new TextEncoder().encode(JSON.stringify(value))
  const payload = await encrypt(raw, key)
  return { key: new Uint8Array(await crypto.subtle.exportKey('raw', key)), payload }
}
export async function encrypt(raw, key, name = '') {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const additionalData = new TextEncoder().encode(name)
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, raw)
  const payload = new Uint8Array(iv.length + encrypted.byteLength)
  payload.set(iv)
  payload.set(new Uint8Array(encrypted), iv.length)
  return payload
}
export async function unlockBytes(bytes, secret, name = '') {
  const key = await crypto.subtle.importKey('raw', secret, 'AES-GCM', false, ['decrypt'])
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: new TextEncoder().encode(name) },
    key,
    bytes.slice(12)
  )
}
export async function unlock(bytes, secret) {
  return JSON.parse(new TextDecoder().decode(await unlockBytes(bytes, secret)))
}
