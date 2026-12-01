import { describe, expect, it } from 'bun:test'
import { buildWorkbook } from './excel'
import { BOX_H, columnPx, GAP_PX, MAX_ROW_PT, MAX_ROW_PX, noteHeightPx, PAD_PX, planCell, rowHeightPt } from './photoPlacement'
import { bytes, COLUMNS, finding, loaderOf, readSheet, uid } from './photoTestKit'

const CELL = columnPx(26)
const landscape = { width: 640, height: 480 }
const portrait = { width: 480, height: 640 }
const wide = { width: 4000, height: 500 }

describe('planCell', () => {
  it('keeps every picture inside the cell and apart from its neighbours', () => {
    for (const photos of [[landscape], [landscape, portrait], [landscape, portrait, wide], [wide, wide, wide]]) {
      for (const notePx of [0, 20, 80]) {
        const { placed, heightPx } = planCell(photos, CELL, notePx)
        for (const p of placed) {
          expect(p.left).toBeGreaterThanOrEqual(PAD_PX)
          expect(p.left + p.width).toBeLessThanOrEqual(CELL - PAD_PX)
          expect(p.top).toBeGreaterThanOrEqual(PAD_PX)
          expect(p.top + p.height + notePx + PAD_PX).toBeLessThanOrEqual(heightPx)
        }
        for (const a of placed) {
          for (const b of placed) {
            if (a.index >= b.index) continue
            const apartX = a.left + a.width <= b.left || b.left + b.width <= a.left
            const apartY = a.top + a.height <= b.top || b.top + b.height <= a.top
            expect(apartX || apartY).toBe(true)
          }
        }
        expect(heightPx).toBeLessThanOrEqual(MAX_ROW_PX)
      }
    }
  })

  it('scales each picture into the box and keeps its proportions', () => {
    const [p, q] = planCell([landscape, portrait], CELL, 0).placed
    expect(p?.height).toBe(BOX_H)
    expect(p?.width).toBe(Math.round((640 / 480) * BOX_H))
    expect(q?.height).toBe(BOX_H)
    expect(q?.width).toBe(Math.round((480 / 640) * BOX_H))
  })

  it('stacks three photos at the preferred size and sizes the row for them and the note', () => {
    const plan = planCell([landscape, landscape, landscape], CELL, noteHeightPx(['+2 fotoğraf daha']))
    expect(plan.placed.map((p) => p.top)).toEqual([PAD_PX, PAD_PX + BOX_H + GAP_PX, PAD_PX + 2 * (BOX_H + GAP_PX)])
    expect(plan.heightPx).toBe(PAD_PX + 3 * BOX_H + 2 * GAP_PX + 20 + PAD_PX)
  })

  it('goes side by side when a tall note leaves no room to stack at a useful size', () => {
    const plan = planCell([portrait, portrait, portrait], CELL, 400)
    expect(new Set(plan.placed.map((p) => p.top)).size).toBe(1)
    expect(plan.heightPx).toBeLessThanOrEqual(MAX_ROW_PX)
  })

  it('has a height for a cell with no picture (its note only)', () => {
    expect(planCell([], CELL, 20)).toEqual({ placed: [], heightPx: 20 + 2 * PAD_PX })
  })

  it('never asks for a row above Excel limit', () => {
    expect(rowHeightPt(100000)).toBe(MAX_ROW_PT)
    expect(rowHeightPt(100, 200)).toBe(200)
    expect(rowHeightPt(200, 10)).toBe(150)
  })
})

describe('the workbook anchors', () => {
  it('ties every picture to its cell by both corners, inside the row', async () => {
    const stored = { [uid(1)]: bytes(100), [uid(2)]: bytes(100), [uid(3)]: bytes(100), [uid(4)]: bytes(100), [uid(5)]: bytes(100) }
    const { loader } = loaderOf(stored)
    const rows = [finding(1, [1, 2], [3, 4, 5]), finding(2, [1], [])]
    const { sheet } = await readSheet(await buildWorkbook([{ name: 'Bulgular', columns: COLUMNS, rows }], { photos: loader }))
    const images = sheet.getImages()
    expect(images.length).toBe(6)
    for (const image of images) {
      const { tl, br } = image.range
      expect(br.nativeRow).toBe(tl.nativeRow)
      expect(br.nativeCol).toBe(tl.nativeCol)
      expect(br.nativeRowOff).toBeGreaterThan(tl.nativeRowOff)
      const heightEmu = (sheet.getRow(tl.nativeRow + 1).height ?? 0) * 12700
      expect(br.nativeRowOff).toBeLessThan(heightEmu)
    }
  })
})
