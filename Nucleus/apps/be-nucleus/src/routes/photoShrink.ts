/**
 * The copy of a photo that goes into a report workbook. Phone photos are stored
 * as taken (3-5 MB), and a workbook full of them hits its byte cap after a
 * handful, so the Excel gets a smaller one; the stored file is never touched.
 *
 * Bun.Image turns a JPEG upright from its EXIF orientation and writes no EXIF
 * back, so the copy looks the same in every viewer.
 */

/** Long side of the copy: still readable when the picture is enlarged in Excel. */
export const SHRUNK_SIDE_PX = 1600
/** The encoder lowers its quality until a copy fits this. */
export const SHRUNK_BYTES = 256 * 1024
const QUALITY = 75
/** Bounds the memory of one decode (4 bytes a pixel); a 48 MP camera fits. */
const MAX_PIXELS = 64_000_000

export type Picture = {
  buffer: Buffer
  extension: 'png' | 'jpeg' | 'gif'
  width: number
  height: number
}

/**
 * The smaller copy, or the photo as it came when it is already small or cannot
 * be reduced (broken file, no codec): a report never loses a picture it could
 * carry before. `width`/`height` of the input are the upright ones.
 */
export async function shrinkPhoto(photo: Picture, upright: boolean): Promise<Picture> {
  if (photo.extension === 'gif') return photo
  const small =
    photo.buffer.length <= SHRUNK_BYTES && Math.max(photo.width, photo.height) <= SHRUNK_SIDE_PX
  if (small && upright) return photo
  try {
    const image = new Bun.Image(photo.buffer, { maxPixels: MAX_PIXELS })
      .resize(SHRUNK_SIDE_PX, SHRUNK_SIDE_PX, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: QUALITY, maxBytes: SHRUNK_BYTES })
    const buffer = await image.toBuffer()
    if (upright && buffer.length >= photo.buffer.length) return photo
    const { width, height } = await new Bun.Image(buffer).metadata()
    return { buffer, extension: 'jpeg', width, height }
  } catch (error) {
    console.warn(
      `[report-photo] fotoğraf küçültülemedi, aslı kullanılıyor: ${error instanceof Error ? error.message : String(error)}`
    )
    return photo
  }
}
