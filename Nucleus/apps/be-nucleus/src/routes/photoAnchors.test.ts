import { describe, expect, it } from 'bun:test'
import { anchorPair, anchorsOf } from './photoAnchors'

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('Excel photos are tied to their cell (Notlar 30.11, Sayfa 9)', () => {
  it('writes two-cell anchors, each picture at its own place, also when the pair is reused', async () => {
    const { default: ExcelJS } = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Bulgular')
    const id = workbook.addImage({ base64: PNG, extension: 'png' })
    const pair = await anchorPair()
    sheet.addImage(id, { ...anchorsOf(pair, 6, 2, { index: 0, left: 4, top: 4, width: 100, height: 80 }), editAs: 'twoCell' })
    sheet.addImage(id, { ...anchorsOf(pair, 6, 3, { index: 1, left: 4, top: 90, width: 100, height: 80 }), editAs: 'twoCell' })

    const images = sheet.getImages()
    expect(images.map((image) => Reflect.get(image.range, 'editAs'))).toEqual(['twoCell', 'twoCell'])
    expect(images.map((image) => image.range.tl.nativeRow)).toEqual([1, 2])

    const buffer = await workbook.xlsx.writeBuffer()
    const zip = await new ExcelJS.Workbook().xlsx.load(buffer)
    const back = zip.worksheets[0]?.getImages() ?? []
    expect(back).toHaveLength(2)
    expect(back.map((image) => Reflect.get(image.range, 'editAs'))).toEqual(['twoCell', 'twoCell'])
  })
})
