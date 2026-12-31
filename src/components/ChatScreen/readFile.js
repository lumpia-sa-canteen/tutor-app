// Reads an uploaded file in the browser and returns { name, content, images, truncated }.
//   content: plain text found in the file (can be empty)
//   images:  up to MAX_IMAGES small pictures as data URLs (photos, graphs, pdf pages, pictures inside Word files)
import { GUIDE_MAX_CHARS, GUIDE_MIN_CHARS } from './studyGuide'


const MAX_CHARS = 30000     // bigger files are cut so the request stays small
const MAX_IMAGES = 4        // pictures sent to the AI per file
const MAX_SCAN_PAGES = 20   // picture-only PDFs: how many pages are read for the study plan
const MAX_SIDE = 1400       // pictures are shrunk so their longest side is at most this many pixels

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

// ---------- PDF: the text of every page, and the first pages drawn as pictures ----------
async function readPdf(file) {
  // the "legacy" build also works in browsers that lack the newest JavaScript features
  // (the default build fails there with errors like "... is not a function")
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const worker = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker

  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages = []
  const images = []

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    pages.push(content.items.map((it) => it.str).join(' '))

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

  // hardly any text: the pages are pictures, so keep them to be read by the AI later
  if (text.trim().length >= GUIDE_MIN_CHARS) return { text, images }

  const scan = []
  for (let i = 1; i <= Math.min(pdf.numPages, MAX_SCAN_PAGES); i++) {
    try {
      scan.push(await drawPage(await pdf.getPage(i), 0.7))
    } catch {
      /* this page could not be drawn: skip it */
    }
  }

  return { text, images, scan, cut: pdf.numPages > MAX_SCAN_PAGES }
}

// ---------- Word: the text, and the pictures inside the document ----------
async function readDocx(file) {
  const mod = await import('mammoth/mammoth.browser')
  const mammoth = mod.default ?? mod
  const arrayBuffer = await file.arrayBuffer()

  const { value: text } = await mammoth.extractRawText({ arrayBuffer })

  const found = []
  await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement(async (img) => {
        if (found.length < MAX_IMAGES) {
          const b64 = await img.read('base64')
          found.push(`data:${img.contentType};base64,${b64}`)
        }
        return { src: '' }
      }),
    }
  )

  const images = []
  for (const url of found) {
    try {
      images.push(await shrinkImage(await (await fetch(url)).blob()))
    } catch {
      /* a picture format the browser cannot show (for example .emf): skip it */
    }
  }

  return { text, images }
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
  let scan                      // page pictures of a PDF that has no real text
  let cut = false

  if (IMAGE_EXT.test(lower)) {
    images = [await shrinkImage(file)]
  } else if (lower.endsWith('.pdf')) {
    ;({ text, images, scan, cut = false } = await readPdf(file))
  } else if (lower.endsWith('.docx')) {
    ;({ text, images } = await readDocx(file))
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
  return {
    name,
    content: text.slice(0, MAX_CHARS),
    
        // PDFs keep much more text, for the study guide

    ...(lower.endsWith('.pdf') && { full: text.slice(0, GUIDE_MAX_CHARS) }),
    ...(scan?.length && { scan }),
    images: images.slice(0, MAX_IMAGES),
    truncated,
  }
}