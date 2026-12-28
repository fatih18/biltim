import { describe, expect, it } from 'bun:test'
import { type Picture, SHRUNK_BYTES, SHRUNK_SIDE_PX, shrinkPhoto } from './photoShrink'

/** A noisy 3000 × 2000 picture, so the encoder cannot shrink it for free. */
async function photo(): Promise<Picture> {
  const width = 3000
  const height = 2000
  const row = width * 3 + 54
  const bmp = Buffer.alloc(54 + Math.ceil((width * 3) / 4) * 4 * height)
  bmp.write('BM', 0, 'ascii')
  bmp.writeUInt32LE(bmp.length, 2)
  bmp.writeUInt32LE(54, 10)
  bmp.writeUInt32LE(40, 14)
  bmp.writeInt32LE(width, 18)
  bmp.writeInt32LE(height, 22)
  bmp.writeUInt16LE(1, 26)
  bmp.writeUInt16LE(24, 28)
  for (let i = row; i < bmp.length; i++) bmp[i] = (Math.imul(i, 2654435761) >>> 24) & 0xff
  const buffer = await new Bun.Image(bmp).jpeg({ quality: 95 }).toBuffer()
  return { buffer, extension: 'jpeg', width, height }
}

/** The same JPEG with an EXIF block saying "turn me a quarter" (orientation 6). */
function sideways(jpeg: Buffer): Buffer {
  const tiff = Buffer.from('4d4d002a00000008000101120003000000010006000000000000', 'hex')
  const head = Buffer.from([0xff, 0xe1, 0, tiff.length + 8])
  return Buffer.concat([jpeg.subarray(0, 2), head, Buffer.from('Exif\0\0'), tiff, jpeg.subarray(2)])
}

describe('shrinkPhoto', () => {
  it('reduces a large photo and keeps its proportions', async () => {
    const source = await photo()
    const out = await shrinkPhoto(source, true)
    expect(source.buffer.length).toBeGreaterThan(1_000_000)
    expect(out.buffer.length).toBeLessThanOrEqual(SHRUNK_BYTES)
    expect(out.width).toBe(SHRUNK_SIDE_PX)
    expect(out.height).toBe(Math.round((SHRUNK_SIDE_PX * 2) / 3))
  })

  it('turns a photo upright and drops the EXIF block', async () => {
    const source = await photo()
    const out = await shrinkPhoto({ ...source, buffer: sideways(source.buffer), width: 2000, height: 3000 }, false)
    expect([out.width, out.height]).toEqual([Math.round((SHRUNK_SIDE_PX * 2) / 3), SHRUNK_SIDE_PX])
    expect(out.buffer.includes('Exif')).toBe(false)
  })

  it('leaves a small upright photo and a GIF as they are', async () => {
    const small: Picture = { buffer: Buffer.alloc(100), extension: 'png', width: 640, height: 480 }
    expect(await shrinkPhoto(small, true)).toBe(small)
    const gif: Picture = { buffer: Buffer.alloc(SHRUNK_BYTES * 2), extension: 'gif', width: 4000, height: 3000 }
    expect(await shrinkPhoto(gif, true)).toBe(gif)
  })

  it('keeps the original when the picture cannot be decoded', async () => {
    const broken: Picture = { buffer: Buffer.alloc(SHRUNK_BYTES * 2, 7), extension: 'jpeg', width: 4000, height: 3000 }
    expect(await shrinkPhoto(broken, true)).toBe(broken)
  })
})
