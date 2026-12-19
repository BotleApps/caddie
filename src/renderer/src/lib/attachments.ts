import { useEffect, useMemo, useRef } from 'react'
import type { AttachmentInput } from '@shared/types'

export const MAX_ATTACHMENTS = 6
const MAX_FILE_BYTES = 25 * 1024 * 1024
const MAX_IMAGE_DIM = 1568
const MAX_TEXT_CHARS = 60_000
const MAX_PDF_TEXT_PAGES = 40
const MAX_SCANNED_PAGES = 6

export const ACCEPT = 'image/*,.pdf,application/pdf,.txt,.md,.csv,.eml,.ics,.html,.htm,.json'

const TEXT_EXT = /\.(txt|md|csv|eml|ics|html?|json)$/i

function jpeg(source: CanvasImageSource, w: number, h: number, maxDim: number, quality: number): string {
  const scale = Math.min(1, maxDim / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

const base64 = (dataUrl: string): string => dataUrl.slice(dataUrl.indexOf(',') + 1)

async function fromImage(file: File): Promise<AttachmentInput> {
  const bmp = await createImageBitmap(file)
  const full = jpeg(bmp, bmp.width, bmp.height, MAX_IMAGE_DIM, 0.88)
  const thumb = jpeg(bmp, bmp.width, bmp.height, 240, 0.7)
  bmp.close()
  return {
    id: crypto.randomUUID(),
    name: file.name || 'image',
    kind: 'image',
    mediaType: 'image/jpeg',
    thumb,
    images: [{ mediaType: 'image/jpeg', data: base64(full) }]
  }
}

async function fromPdf(file: File): Promise<AttachmentInput> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  const pages = doc.numPages

  let text = ''
  let textChars = 0
  for (let p = 1; p <= Math.min(pages, MAX_PDF_TEXT_PAGES) && text.length < MAX_TEXT_CHARS; p++) {
    const content = await (await doc.getPage(p)).getTextContent()
    const pageText = content.items
      .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
      .join('')
      .replace(/[ \t]+/g, ' ')
      .trim()
    textChars += pageText.replace(/\s/g, '').length
    text += `--- Page ${p} ---\n${pageText}\n\n`
  }

  const renderPage = async (n: number, maxDim: number, quality: number): Promise<string> => {
    const page = await doc.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(2.5, maxDim / Math.max(base.width, base.height)) })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, viewport }).promise
    return canvas.toDataURL('image/jpeg', quality)
  }

  // Scanned or image-only PDFs have no real text layer, so show the model the pages themselves.
  const scanned = textChars < 40 * Math.min(pages, MAX_PDF_TEXT_PAGES)
  const images: { mediaType: string; data: string }[] = []
  if (scanned) {
    for (let p = 1; p <= Math.min(pages, MAX_SCANNED_PAGES); p++) images.push({ mediaType: 'image/jpeg', data: base64(await renderPage(p, MAX_IMAGE_DIM, 0.85)) })
  }
  const thumb = await renderPage(1, 240, 0.7)
  await task.destroy()

  return {
    id: crypto.randomUUID(),
    name: file.name,
    kind: 'document',
    mediaType: 'application/pdf',
    pages,
    thumb,
    ...(scanned ? {} : { text: text.slice(0, MAX_TEXT_CHARS) }),
    images,
    ...(scanned ? { text: `(Scanned PDF: ${pages} pages, first ${images.length} attached as images)` } : {})
  }
}

async function fromText(file: File): Promise<AttachmentInput> {
  const text = (await file.text()).slice(0, MAX_TEXT_CHARS)
  return { id: crypto.randomUUID(), name: file.name, kind: 'document', mediaType: file.type || 'text/plain', text }
}

/** Turns a dropped, pasted or picked file into something the assistant can read. */
export async function processFile(file: File): Promise<AttachmentInput> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is larger than 25 MB`)
  if (file.type.startsWith('image/')) return fromImage(file)
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return fromPdf(file)
  if (file.type.startsWith('text/') || TEXT_EXT.test(file.name)) return fromText(file)
  throw new Error(`${file.name}: only images, PDFs and text files are supported`)
}

/**
 * Hands out the attachment slots that are still free. It keeps count in refs, so two quick drops
 * cannot both see room before the first one's files have been read.
 */
export function useAttachmentSlots(attached: number) {
  const slots = useRef(0)
  const inflight = useRef(0)
  useEffect(() => {
    slots.current = attached + inflight.current
  }, [attached])
  return useMemo(
    () => ({
      /** Claims up to `wanted` slots and returns how many were granted. */
      claim(wanted: number): number {
        const take = Math.min(wanted, Math.max(MAX_ATTACHMENTS - slots.current, 0))
        slots.current += take
        inflight.current += take
        return take
      },
      /** Call once per claimed file when it has been read; a failed file gives its slot back. */
      release(ok: boolean): void {
        inflight.current--
        if (!ok) slots.current--
      }
    }),
    []
  )
}
