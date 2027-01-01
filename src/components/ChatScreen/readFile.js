// Reads an uploaded file in the browser and returns { name, content, images, truncated }.
// PDF and Word files also get `full` (longer text for the study plan) and, when some of
// the file is pictures, `segments`: [{ text } or { image, text }] in reading order.
//   content: plain text found in the file (can be empty)
//   images:  up to MAX_IMAGES small pictures as data URLs (photos, graphs, pdf pages, pictures inside Word files)
import { GUIDE_MAX_CHARS, GUIDE_MIN_CHARS, GUIDE_MAX_PICTURES, dropRepeated, htmlToSegments } from './studyGuide'

const MAX_CHARS = 30000     // bigger files are cut so the request stays small
const MAX_IMAGES = 4        // pictures sent to the AI per file
const MAX_SIDE = 1400       // pictures are shrunk so their longest side is at most this many pixels
const ICON_AREA = 40000     // Word pictures smaller than this (200 x 200) are icons or logos
const DRAWING_PATHS = 100   // a page with this many shapes may be handwriting or a drawing

export const ACCEPT =
  '.txt,.md,.csv,.json,.html,.css,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.rb,.php,.sql,.xml,.yml,.yaml,.sh,.tex,' +
  '.pdf,.docx,.xlsx,.xls,.png,.jpg,.jpeg,.webp,.gif,.bmp'

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp)$/i

// shrinks a picture and returns it as a small JPEG data URL (transparent areas become white)
async function shrinkImage(blob) {
  const bmp = await createImageBitmap(blob)
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()

  return canvas.toDataURL('image/jpeg', 0.85)
}

// draws one PDF page as a JPEG data URL
async function drawPage(page, quality = 0.85) {
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(2, MAX_SIDE / Math.max(base.width, base.height))
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  await page.render({ canvasContext: ctx, canvas, viewport }).promise
  return canvas.toDataURL('image/jpeg', quality)
}

// does this page hold a picture, or enough drawn shapes to be handwriting or a diagram?
async function hasPicture(page, OPS) {
  const { fnArray } = await page.getOperatorList()
  const pictures = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject, OPS.paintImageXObjectRepeat]
  return (
    fnArray.some((fn) => pictures.includes(fn)) ||
    fnArray.filter((fn) => fn === OPS.constructPath).length >= DRAWING_PATHS
  )
}

// ---------- PDF: the text of every page, and pictures of the pages that need reading ----------
async function readPdf(file) {
  // the "legacy" build also works in browsers that lack the newest JavaScript features
  // (the default build fails there with errors like "... is not a function")
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker

  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages = []
  const lines = []
  const images = []

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(content.items.map((it) => it.str).join(' '))
    lines.push(
      content.items
        .map((it) => it.str + (it.hasEOL ? '\n' : ' '))
        .join('')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    )

    // draw the first pages as pictures, so graphs and figures can be seen
    if (images.length < MAX_IMAGES) {
      try {
        images.push(await drawPage(page))
      } catch {
        /* this page could not be drawn: the text is still used */
      }
    }
  }

  const text = pages.join('\n\n')
  const own = dropRepeated(lines)                              // page text without headers and watermarks
  const allPictures = text.trim().length < GUIDE_MIN_CHARS     // hardly any text anywhere

  // pages that are pictures are drawn, to be read by the AI later
  const segments = []
  let pictures = 0
  let length = 0
  let cut = false
  for (let i = 0; i < pages.length && length < GUIDE_MAX_CHARS; i++) {
    const segment = { text: pages[i] }
    if (allPictures || own[i].length < GUIDE_MIN_CHARS) {
      try {
        const page = await pdf.getPage(i + 1)
        if (allPictures || (await hasPicture(page, pdfjs.OPS))) {
          if (pictures < GUIDE_MAX_PICTURES) {
            segment.image = await drawPage(page, 0.7)
            pictures++
          } else {
            cut = true                                         // too many picture pages
          }
        }
      } catch {
        /* this page could not be drawn: its text is still used */
      }
    }
    segments.push(segment)
    length += segment.text.length
  }

  return { text, images, segments, cut }
}

// ---------- Word: the text, and the pictures inside the document ----------
async function readDocx(file) {
  const mod = await import('mammoth/mammoth.browser')
  const mammoth = mod.default ?? mod
  const arrayBuffer = await file.arrayBuffer()

  const { value: text } = await mammoth.extractRawText({ arrayBuffer })

  // the HTML version keeps track of where each picture sits between the paragraphs
  const found = []
  const { value: html } = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement(async (img) => {
        const b64 = await img.read('base64')
        return { src: `pic:${found.push(`data:${img.contentType};base64,${b64}`) - 1}` }
      }),
    }
  )

  const images = []
  const segments = []
  let pictures = 0
  let cut = false
  for (const segment of htmlToSegments(html)) {
    if (!('pic' in segment)) {
      segments.push(segment)
      continue
    }
    try {
      const blob = await (await fetch(found[segment.pic])).blob()
      const bmp = await createImageBitmap(blob)
      const icon = bmp.width * bmp.height < ICON_AREA
      bmp.close?.()
      const wanted = !icon && pictures < GUIDE_MAX_PICTURES
      if (!icon && !wanted) cut = true
      if (!wanted && images.length >= MAX_IMAGES) continue

      const small = await shrinkImage(blob)
      if (images.length < MAX_IMAGES) images.push(small)
      if (wanted) {
        segments.push({ image: small, text: '' })
        pictures++
      }
    } catch {
      cut = true   /* a picture format the browser cannot show (for example .emf): skip it */
    }
  }

  return { text, images, segments, cut }
}

// ---------- Excel: every sheet as CSV ----------
async function readSheet(file) {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer())
  const text = wb.SheetNames
    .map((n) => `# Sheet: ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n])}`)
    .join('\n\n')
  return { text, images: [] }
}

export async function readFile(file) {
  const name = file.name
  const lower = name.toLowerCase()
  let text = ''
  let images = []
  let segments                  // PDF and Word: text and pictures in reading order
  let cut = false

  if (IMAGE_EXT.test(lower)) {
    images = [await shrinkImage(file)]
  } else if (lower.endsWith('.pdf')) {
    ;({ text, images, segments, cut } = await readPdf(file))
  } else if (lower.endsWith('.docx')) {
    ;({ text, images, segments, cut } = await readDocx(file))
  } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    ;({ text, images } = await readSheet(file))
  } else if (lower.endsWith('.doc')) {
    throw new Error('Old .doc files are not supported. Save it as .docx.')
  } else {
    text = await file.text()
  }

  text = text.trim()
  if (!text && !images.length) throw new Error('Nothing readable was found in that file.')

  const truncated = cut || text.length > MAX_CHARS
  const planFile = lower.endsWith('.pdf') || lower.endsWith('.docx')
  return {
    name,
    content: text.slice(0, MAX_CHARS),
    // PDF and Word files keep much more text, for the study plan
    ...(planFile && { full: text.slice(0, GUIDE_MAX_CHARS) }),
    ...(segments?.some((x) => x.image) && { segments }),
    images: images.slice(0, MAX_IMAGES),
    truncated,
  }
}