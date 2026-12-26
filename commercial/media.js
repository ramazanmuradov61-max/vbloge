import { check } from './domain.js'
// Accept still WebP and baseline JPEG from the browser encoder. Do not trust the extension.
export function imageType(bytes) {
  const valid = (x) => check(x, 415, 'Повреждённое или неподдерживаемое изображение')
  valid(bytes.length >= 30)
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n))
  const dims = (width, height) =>
    valid(width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 12000000)
  if (text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') {
    valid(v.getUint32(4, true) === bytes.length - 8)
    let frame = false
    for (let i = 12; i < bytes.length;) {
      valid(i + 8 <= bytes.length)
      const kind = text(i, 4),
        len = v.getUint32(i + 4, true),
        at = i + 8
      i = at + len + (len % 2)
      valid(i <= bytes.length && len > 0)
      if (kind === 'VP8 ') {
        valid(!frame && len >= 10 && bytes[at + 3] === 157 && bytes[at + 4] === 1 && bytes[at + 5] === 42)
        dims(v.getUint16(at + 6, true) & 16383, v.getUint16(at + 8, true) & 16383)
        frame = true
      } else if (kind === 'VP8L') {
        valid(!frame && len >= 5 && bytes[at] === 47)
        const bits = v.getUint32(at + 1, true)
        dims(1 + (bits & 16383), 1 + ((bits >>> 14) & 16383))
        frame = true
      } else if (kind === 'VP8X') {
        valid(at === 20 && len === 10 && !(bytes[at] & 2))
        dims(1 + (v.getUint32(at + 4, true) & 0xffffff), 1 + (v.getUint32(at + 6, true) >>> 8))
      } else valid(['ALPH', 'ICCP'].includes(kind))
    }
    valid(frame)
    return 'image/webp'
  }
  valid(v.getUint16(0) === 0xffd8 && v.getUint16(bytes.length - 2) === 0xffd9)
  let frame = false
  for (let i = 2; i + 4 < bytes.length;) {
    valid(bytes[i] === 255)
    const kind = bytes[i + 1],
      len = v.getUint16(i + 2)
    valid(len >= 2 && i + 2 + len <= bytes.length)
    if (kind === 192) {
      valid(!frame && len >= 8)
      dims(v.getUint16(i + 7), v.getUint16(i + 5))
      frame = true
    } else if (kind === 218) {
      valid(frame && i + len + 4 < bytes.length)
      return 'image/jpeg'
    } else valid([224, 226, 196, 219, 221].includes(kind))
    i += len + 2
  }
  valid(false)
}
