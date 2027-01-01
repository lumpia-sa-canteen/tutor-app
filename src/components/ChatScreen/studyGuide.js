// Study guide: turns a PDF's or Word file's text into topics. Plain helpers, no screen code.

export const GUIDE_MAX_CHARS = 120000   // how much of a file the guide keeps (about 40 pages)
export const GUIDE_MIN_CHARS = 200      // less text than this: probably a picture
export const GUIDE_MAX_PICTURES = 20    // pictures or picture pages read per file
const PART_CHARS = 3000
const TOPIC_MAX_CHARS = 30000           // how much of the file one lesson is given

// cuts the text into parts of about PART_CHARS, breaking at a space when it can
export function splitParts(text) {
  const parts = []
  let rest = text.trim()
  while (rest.length > PART_CHARS) {
    let cut = rest.lastIndexOf(' ', PART_CHARS)
    if (cut < PART_CHARS / 2) cut = PART_CHARS
    parts.push(rest.slice(0, cut))
    rest = rest.slice(cut).trim()
  }
  if (rest) parts.push(rest)
  return parts
}

// cleans the AI's topic list, and makes sure no part of the file is left out
export function cleanTopics(raw, partCount) {
  const used = new Set()
  const topics = (Array.isArray(raw) ? raw : [])
    .map((t) => ({
      title: String(t?.title ?? '').trim().slice(0, 200),
      goal: String(t?.goal ?? '').trim().slice(0, 400),
      parts: (Array.isArray(t?.parts) ? t.parts : [])
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= partCount && !used.has(n) && used.add(n)),
    }))
    .filter((t) => t.title && t.parts.length)
    .slice(0, 15)

  if (!topics.length) return []

  // a part no topic claimed joins the topic that covers the part before it
  for (let n = 1; n <= partCount; n++) {
    if (used.has(n)) continue
    const owner = topics.find((t) => t.parts.includes(n - 1)) ?? topics[0]
    owner.parts.push(n)
  }
  topics.forEach((t) => t.parts.sort((a, b) => a - b))
  return topics
}

// the text of the file that belongs to one topic
export function topicText(guide, index) {
  const topic = guide.topics[index]
  if (!topic) return guide.text.slice(0, TOPIC_MAX_CHARS)
  const parts = splitParts(guide.text)
  return topic.parts
    .map((n) => parts[n - 1] ?? '')
    .join('\n')
    .slice(0, TOPIC_MAX_CHARS)
}

// what the tutor is asked when a topic is opened
export const topicRequest = (guide, index) => {
  const t = guide.topics[index]
  return (
    `Teach me topic ${index + 1} of ${guide.topics.length} from my file "${guide.name}": ${t.title}. ` +
    `${t.goal} Teach only this topic, thoroughly, using the file.`
  )
}

// ---------- reading files that mix text and pictures ----------

// Each page is a list of lines. Lines found on half the pages or more (headers,
// footers, watermarks) are removed, so they do not make a picture page look like text
export function dropRepeated(pages) {
  const key = (line) => line.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()
  const count = new Map()
  pages.forEach((lines) => new Set(lines.map(key)).forEach((k) => count.set(k, (count.get(k) ?? 0) + 1)))
  const limit = Math.max(2, Math.ceil(pages.length / 2))
  return pages.map((lines) => lines.filter((l) => count.get(key(l)) < limit).join(' ').trim())
}

// turns the HTML made from a Word file into [{ text } or { pic: number }], in order
export function htmlToSegments(html) {
  const entities = { lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' }
  const plain = (s) =>
    s
      .replace(/<\/(td|th)>/g, ' | ')
      .replace(/<br\s*\/?>|<\/(p|h\d|li|tr)>/g, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&(lt|gt|quot|#39|amp);/g, (_, e) => entities[e])
      .replace(/\n \| /g, ' | ')            // keeps a table row on one line
      .replace(/\n{2,}/g, '\n')
      .trim()

  // splitting on the picture tags leaves: text, number, text, number, text...
  return html
    .split(/<img[^>]*src="pic:(\d+)"[^>]*>/)
    .map((piece, i) => (i % 2 ? { pic: Number(piece) } : { text: plain(piece) }))
    .filter((s) => 'pic' in s || s.text)
}

// splits the AI's reply for `count` pictures at its [PAGE n] lines
export function splitPages(reply, count) {
  const out = Array(count).fill('')
  const pieces = reply.split(/^\W*\[PAGE (\d+)\]\W*$/m)
  if (pieces.length === 1) out[0] = reply.trim()      // no markers: keep it all together
  for (let i = 1; i < pieces.length; i += 2) {
    const n = Number(pieces[i]) - 1
    if (n >= 0 && n < count) out[n] = pieces[i + 1].trim()
  }
  return out
}

// puts the text read from each picture back where the picture was
export function joinSegments(segments, readTexts) {
  let n = 0
  return segments
    .map((s) => (s.image ? readTexts[n++] || s.text : s.text))
    .filter(Boolean)
    .join('\n\n')
}