const CJK = /[\u3400-\u9fff\uf900-\ufaff]/g

export function clampText(value, max) {
  const text = String(value ?? '').replace(/\r\n/g, '\n').trim()
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

export function oneLine(value, max = 160) {
  return clampText(String(value ?? '').replace(/\s+/g, ' ').trim(), max)
}

export function estimateTokens(value) {
  const text = String(value ?? '')
  if (!text) return 0
  const cjk = (text.match(CJK) || []).length
  const rest = text.length - cjk
  return Math.ceil(cjk * 1.05 + rest / 4)
}

export function stripMarkdown(value) {
  return String(value ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function firstMeaningfulLine(value, max = 120) {
  const source = String(value ?? '').replace(/\r\n/g, '\n')
  const lines = source.split('\n')
  for (const raw of lines) {
    const line = stripMarkdown(raw).replace(/^[\s\-–—:：]+/, '').trim()
    if (line.length >= 4) return clampText(line, max)
  }
  return clampText(stripMarkdown(source), max)
}

export function slugify(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
}

export function normalizeTags(tags, fallback = []) {
  const seen = []
  const out = []
  for (const raw of [...(Array.isArray(tags) ? tags : []), ...(Array.isArray(fallback) ? fallback : [])]) {
    const tag = oneLine(String(raw ?? '').replace(/^#+/, ''), 24)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.includes(key)) continue
    seen.push(key)
    out.push(tag)
    if (out.length >= 6) break
  }
  return out
}

export function normalizeKeySkills(values) {
  return normalizeTags(Array.isArray(values) ? values : [], []).slice(0, 5)
}

export function parseJsonObject(value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  const candidates = [text]
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced) candidates.unshift(fenced[1].trim())
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first >= 0 && last > first) candidates.push(text.slice(first, last + 1))
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {
      // Try the next representation.
    }
  }
  return undefined
}

export function safeJson(value) {
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function normalizeText(value, max = 16000) {
  return clampText(String(value ?? ''), max)
}
