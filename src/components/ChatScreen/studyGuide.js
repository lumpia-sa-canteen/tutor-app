// Study guide: turns a long PDF's text into topics. Plain helpers, no screen code.

export const GUIDE_MAX_CHARS = 120000   // how much of a PDF the guide keeps (about 40 pages)
export const GUIDE_MIN_CHARS = 200      // less text than this: probably a scanned PDF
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