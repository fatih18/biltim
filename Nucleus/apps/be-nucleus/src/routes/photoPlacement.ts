import { fitBox } from './photos'

/**
 * Where the pictures of one report cell go, in pixels inside that cell, and how
 * tall the row has to be for them. Pure: sizes in, boxes out (findingPhotos.ts
 * turns the boxes into anchors).
 *
 * Every picture is scaled into a box with its proportions kept. They stack top
 * to bottom; when the stack cannot reach the preferred box height inside
 * Excel's tallest row (409 pt), the pictures go side by side instead, whichever
 * layout leaves the larger boxes. The returned height is what the row needs,
 * the cell's note lines included, so nothing leaves the cell.
 */

export type Size = { width: number; height: number }
export type Placed = { index: number; left: number; top: number; width: number; height: number }
export type CellPlan = { placed: Placed[]; heightPx: number }

/** One picture's preferred box, in pixels. */
export const BOX_H = 116
export const GAP_PX = 4
export const PAD_PX = 3
export const NOTE_LINE_PX = 20
export const NOTE_LINE_CHARS = 24
export const PT_PER_PX = 0.75
export const MAX_ROW_PT = 409
export const MAX_ROW_PX = Math.floor(MAX_ROW_PT / PT_PER_PX)

/** A column of `width` characters is about 7 px per character plus 5 px of padding. */
export const columnPx = (width: number) => Math.floor(width * 7 + 5)

/** Pixels the note lines of a cell take (long lines wrap at the column's width). */
export const noteHeightPx = (lines: string[]) =>
  lines.reduce((n, l) => n + Math.max(1, Math.ceil(l.length / NOTE_LINE_CHARS)), 0) * NOTE_LINE_PX

export function planCell(photos: Size[], cellWidthPx: number, notePx: number): CellPlan {
  const innerW = Math.max(1, cellWidthPx - 2 * PAD_PX)
  const noteBlock = notePx > 0 ? notePx : 0
  if (photos.length === 0) return { placed: [], heightPx: noteBlock + 2 * PAD_PX }
  const maxInnerH = Math.max(1, MAX_ROW_PX - 2 * PAD_PX - noteBlock)

  const area = (boxW: number, boxH: number) =>
    photos.reduce((sum, p) => {
      const f = fitBox(p, boxW, boxH)
      return sum + f.width * f.height
    }, 0)
  let best = { cols: 1, boxW: innerW, boxH: 1, score: -1 }
  for (let cols = 1; cols <= photos.length; cols++) {
    const rows = Math.ceil(photos.length / cols)
    const boxW = Math.max(1, Math.floor((innerW - (cols - 1) * GAP_PX) / cols))
    const boxH = Math.max(1, Math.min(BOX_H, Math.floor((maxInnerH - (rows - 1) * GAP_PX) / rows)))
    if (boxH === BOX_H && best.score < 0) {
      best = { cols, boxW, boxH, score: Number.POSITIVE_INFINITY }
      break
    }
    const score = area(boxW, boxH)
    if (score > best.score) best = { cols, boxW, boxH, score }
  }

  const fitted = photos.map((p) => fitBox(p, best.boxW, best.boxH))
  const rows = Math.ceil(photos.length / best.cols)
  const rowHeights = Array.from({ length: rows }, (_, r) =>
    Math.max(...fitted.slice(r * best.cols, (r + 1) * best.cols).map((f) => f.height))
  )
  const rowTops: number[] = []
  let top = PAD_PX
  for (const h of rowHeights) {
    rowTops.push(top)
    top += h + GAP_PX
  }
  const placed = fitted.map((f, index) => {
    const col = index % best.cols
    const slotLeft = PAD_PX + col * (best.boxW + GAP_PX)
    return {
      index,
      left: slotLeft + Math.floor((best.boxW - f.width) / 2),
      top: rowTops[Math.floor(index / best.cols)] ?? PAD_PX,
      width: f.width,
      height: f.height,
    }
  })
  return { placed, heightPx: top - GAP_PX + noteBlock + PAD_PX }
}

/** The row height in points for a cell plan, never above Excel's limit and never below what the row's text needs. */
export const rowHeightPt = (heightPx: number, textPt = 0) =>
  Math.min(MAX_ROW_PT, Math.max(textPt, Math.ceil(heightPx * PT_PER_PX)))
