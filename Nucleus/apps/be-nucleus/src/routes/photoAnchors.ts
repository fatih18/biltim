import type { ImageRange } from 'exceljs'
import type { Placed } from './photoPlacement'

const EMU_PER_PX = 9525

const PIXEL_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

/**
 * Two live anchors to fill in per picture. exceljs declares its Anchor class
 * but does not export it, so a throwaway sheet hands out a pair; addImage
 * copies the values, so one pair serves every picture.
 */
export async function anchorPair(): Promise<ImageRange> {
  const { default: ExcelJS } = await import('exceljs')
  const scratch = new ExcelJS.Workbook()
  const sheet = scratch.addWorksheet('anchors')
  sheet.addImage(scratch.addImage({ base64: PIXEL_PNG, extension: 'png' }), 'A1:B2')
  const image = sheet.getImages()[0]
  if (!image) throw new Error('exceljs gave no image anchors')
  return image.range
}

/**
 * The picture's two corners inside its cell, as exact EMU offsets. A two-cell
 * anchor (editAs twoCell) ties the picture to the cell: hiding a row in the
 * filter hides it, and a row or column that renders at another size scales it
 * instead of letting it run into the neighbour.
 */
export function anchorsOf(pair: ImageRange, col: number, rowNumber: number, p: Placed): ImageRange {
  const set = (anchor: ImageRange['tl'], xPx: number, yPx: number) => {
    anchor.nativeCol = col - 1
    anchor.nativeColOff = xPx * EMU_PER_PX
    anchor.nativeRow = rowNumber - 1
    anchor.nativeRowOff = yPx * EMU_PER_PX
  }
  set(pair.tl, p.left, p.top)
  set(pair.br, p.left + p.width, p.top + p.height)
  return pair
}
