import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import QRCode from 'qrcode'
import crypto from 'crypto'

export async function sha256(buffer: Buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex')
}

export async function addSignatureToPdf(
  pdfBytes: Buffer,
  sigPngBytes: Buffer,
  opts: {
    signerName: string
    place?: string
    dateISO?: string
    qrText?: string
    note?: string
  }
) {
  const pdfDoc = await PDFDocument.load(pdfBytes)
  const pages = pdfDoc.getPages()
  const last = pages[pages.length - 1]
  const { width } = last.getSize()

  // Allekirjoituskuva
  const sigImage = await pdfDoc.embedPng(sigPngBytes)
  const sigW = 200
  const sigH = (sigW / sigImage.width) * sigImage.height
  const margin = 36

  // Sijoittelu: oikea-alakulma
  const x = width - sigW - margin
  const y = margin + 60

  last.drawImage(sigImage, { x, y, width: sigW, height: sigH })

  // Tekstit
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontSize = 10
  const lineY = y - 12
  const dateText = opts.dateISO ?? new Date().toISOString().slice(0,10)
  const place = opts.place ?? ''

  last.drawText(`Nimenselvennys: ${opts.signerName}`, { x, y: lineY, size: fontSize, font, color: rgb(0,0,0) })
  last.drawText(`Päiväys: ${dateText}  ${place ? `Paikka: ${place}`: ''}`, { x, y: lineY - 14, size: fontSize, font })

  // Huomautukset / varaumat
  if (opts.note && opts.note.trim().length > 0) {
    const noteText = 'Huomautukset: ' + opts.note.trim()
    const maxWidth = 360
    const words = noteText.split(' ')
    let line = ''
    let ny = lineY - 28
    for (let i = 0; i < words.length; i++) {
      const testLine = line ? line + ' ' + words[i] : words[i]
      const widthTest = font.widthOfTextAtSize(testLine, fontSize)
      if (widthTest > maxWidth && line) {
        last.drawText(line, { x, y: ny, size: fontSize, font, color: rgb(0.2,0,0) })
        ny -= 12
        line = words[i]
      } else {
        line = testLine
      }
    }
    if (line) {
      last.drawText(line, { x, y: ny, size: fontSize, font, color: rgb(0.2,0,0) })
    }
  }

  // QR + tarkistus
  if (opts.qrText) {
    const qrPng = await QRCode.toBuffer(opts.qrText, { margin: 0 })
    const qrImg = await pdfDoc.embedPng(qrPng)
    const qSize = 72
    last.drawImage(qrImg, { x: margin, y: margin, width: qSize, height: qSize })
    last.drawText('Tarkista: ' + opts.qrText, { x: margin, y: margin + qSize + 6, size: fontSize, font })
  }

  const out = await pdfDoc.save()
  return Buffer.from(out)
}
