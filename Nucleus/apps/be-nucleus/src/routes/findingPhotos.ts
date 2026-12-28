import type { Workbook, Worksheet } from 'exceljs'
import type { Row } from '../db'
import {
  emptyTally,
  NOTE_CAPPED,
  NOTE_MISSING,
  NOTE_UNSUPPORTED,
  type PhotoLimits,
  type PhotoLoader,
  type PhotoSlot,
  type PhotoTally,
  REPORT_PHOTO_LIMITS,
} from './photoReport'
import { anchorPair, anchorsOf } from './photoAnchors'
import { type CellPlan, columnPx, noteHeightPx, type Placed, planCell, rowHeightPt } from './photoPlacement'
import { locatePhotos, type PhotoFile, photoIds, readPhoto } from './photos'

/**
 * Before / after photos inside a report workbook, for every report that lists
 * findings (the register, the overdue actions, the location form).
 *
 * exceljs holds the whole workbook, pictures included, in memory until
 * writeBuffer, so an export is capped twice: by files and by bytes. Once a
 * photo would cross either cap no further photo is read; its cell says so
 * and the sheet's note repeats it, rather than the export failing. Photos are
 * read one at a time, only while there is room (see locatePhotos).
 *
 * A cell holds up to `perSide` pictures, each scaled into its own box inside the
 * cell (stacked, or side by side when the stack cannot fit Excel's tallest row;
 * see photoPlacement.ts); the rest are counted in the cell as "+k fotoğraf
 * daha". The row is sized for its pictures, then every picture is anchored to
 * its cell by both corners.
 */

const defaultLoader: PhotoLoader = { locate: locatePhotos, read: readPhoto }

type Embedded = { imageId: number; width: number; height: number }
type Cell = { slot: PhotoSlot; images: { imageId: number; placed: Placed }[]; lines: string[]; plan: CellPlan }

export function createPhotoEmbedder(
  workbook: Workbook,
  loader: PhotoLoader = defaultLoader,
  limits: PhotoLimits = REPORT_PHOTO_LIMITS
) {
  const embedded = new Map<string, Embedded>()
  const failed = new Map<string, 'unsupported' | 'missing'>()
  let bytes = 0
  let full = false

  /** The picture for one file id: placed again at no cost when already in the workbook, read once otherwise. */
  async function resolve(
    id: string,
    files: Map<string, PhotoFile | null>
  ): Promise<Embedded | 'unsupported' | 'missing' | 'capped'> {
    const have = embedded.get(id)
    if (have) return have
    const bad = failed.get(id)
    if (bad) return bad
    if (full || embedded.size >= limits.maxFiles) {
      full = true
      return 'capped'
    }
    const file = files.get(id)
    const read = file ? await loader.read(file, limits.maxBytes - bytes) : null
    if (read === 'over-budget') {
      full = true
      return 'capped'
    }
    if (read === null || read === 'unsupported') {
      const why = read === null ? 'missing' : 'unsupported'
      failed.set(id, why)
      return why
    }
    /*
     * Handed over as base64: exceljs types `buffer` as an ArrayBuffer-shaped
     * interface a Node Buffer does not satisfy, and the other typed ways in
     * (a filename read again at write time, a cast) are worse: the first fails
     * the whole export if a file vanishes in between, the second hides the
     * mismatch. The string is a third larger than the file; `bytes` below
     * counts the picture, so the cap holds about 110 MB of strings.
     */
    const image = {
      imageId: workbook.addImage({ base64: read.buffer.toString('base64'), extension: read.extension }),
      width: read.width,
      height: read.height,
    }
    embedded.set(id, image)
    bytes += read.buffer.length
    return image
  }

  async function layout(
    slot: PhotoSlot,
    ids: string[],
    files: Map<string, PhotoFile | null>,
    tally: PhotoTally,
    emptyNote: string
  ): Promise<Cell> {
    const shown = ids.slice(0, limits.perSide)
    const hidden = ids.length - shown.length
    const got: Embedded[] = []
    let unsupported = 0
    let missing = 0
    let capped = 0
    for (const id of shown) {
      const g = await resolve(id, files)
      if (g === 'unsupported') unsupported += 1
      else if (g === 'missing') missing += 1
      else if (g === 'capped') capped += 1
      else got.push(g)
    }
    const lines: string[] = []
    if (ids.length === 0 && emptyNote) lines.push(emptyNote)
    if (unsupported > 0) lines.push(unsupported === 1 ? NOTE_UNSUPPORTED : `${unsupported} fotoğraf Excel'e eklenemiyor (HEIC/WEBP)`)
    if (missing > 0) lines.push(missing === 1 ? NOTE_MISSING : `${missing} fotoğraf okunamadı`)
    if (capped > 0) lines.push(NOTE_CAPPED)
    if (hidden > 0) lines.push(`+${hidden} fotoğraf daha`)
    tally.unsupported += unsupported
    tally.missing += missing
    tally.capped += capped
    tally.hidden += hidden
    const plan = planCell(got, columnPx(slot.width), noteHeightPx(lines))
    const images = plan.placed.flatMap((p) => {
      const g = got[p.index]
      return g ? [{ imageId: g.imageId, placed: p }] : []
    })
    return { slot, images, lines, plan }
  }

  /**
   * Fills the photo columns of rows already added to `sheet`, in row order, so
   * the caps spend on the first rows. `textPt(i)` is the height row i needs
   * for its own text, so a tall description is not clipped by the pictures'
   * row height. `emptyNote` is written where a finding has no photo.
   */
  async function fill(opts: {
    sheet: Worksheet
    rows: Row[]
    firstRow: number
    slots: PhotoSlot[]
    textPt?: (index: number) => number
    emptyNote?: string
  }): Promise<PhotoTally> {
    const tally = emptyTally()
    const wanted = opts.rows.flatMap((r) => opts.slots.flatMap((s) => photoIds(r, s.side).slice(0, limits.perSide)))
    const files = await loader.locate(wanted)
    const pair = await anchorPair()
    for (const [i, source] of opts.rows.entries()) {
      const rowNumber = opts.firstRow + i
      const row = opts.sheet.getRow(rowNumber)
      const cells: Cell[] = []
      for (const slot of opts.slots) {
        cells.push(await layout(slot, photoIds(source, slot.side), files, tally, opts.emptyNote ?? ''))
      }
      if (cells.some((c) => c.images.length > 0)) {
        row.height = rowHeightPt(Math.max(...cells.map((c) => c.plan.heightPx)), opts.textPt?.(i) ?? 0)
      }
      for (const cell of cells) {
        if (cell.lines.length > 0) {
          const target = row.getCell(cell.slot.col)
          target.value = cell.lines.join('\n')
          target.alignment = { vertical: cell.images.length > 0 ? 'bottom' : 'top', wrapText: true }
        }
        for (const img of cell.images) {
          opts.sheet.addImage(img.imageId, { ...anchorsOf(pair, cell.slot.col, rowNumber, img.placed), editAs: 'twoCell' })
          tally.placed += 1
        }
      }
    }
    return tally
  }

  return { fill, usage: () => ({ files: embedded.size, bytes }) }
}
