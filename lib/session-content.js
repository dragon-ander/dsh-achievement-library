import { clampText, firstMeaningfulLine, oneLine } from './text.js'

const PATH_KEYS = new Set(['path', 'file_path', 'filePath', 'file', 'filename', 'fileName', 'target_file', 'targetFile', 'output_path', 'outputPath', 'save_path', 'savePath'])
const MUTATING_FILE_TOOLS = new Set([
  'write', 'edit', 'apply_patch', 'present', 'office_create', 'office_render', 'office_convert',
  'office_recalculate', 'document_render', 'document_convert', 'document_recalculate', 'save_file',
])
const AUTOMATED_USER_MESSAGES = [
  /^background job\s+\S+\s+\(.*\)\s+finished\b/i,
  /^<goal_round>/i,
  /^<goal_complete>/i,
  /^This is an automatically generated checkpoint\b/i,
  /^The user changed (?:the )?(?:approval policy|permission)\b/i,
]
const SEARCH_STOP = new Set([
  '请', '帮我', '根据', '本会', '会话', '当前', '关于', '内容', '相关', '部分', '提炼', '总结', '整理',
  '生成', '技能', '要求', '限制', '一下', '一个', '这个', '那个', '中的', '里的', '以及', '然后',
  '不要', '包含', '需要', '如何', '怎么', '怎样', '可以', '进行', '处理', '工作', '具体',
])

export function contentText(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((block) => {
      if (typeof block === 'string') return block
      if (!block || typeof block !== 'object') return ''
      if (block.type === 'text' && typeof block.text === 'string') return block.text
      return ''
    }).filter(Boolean).join('\n')
  }
  if (content && typeof content === 'object' && (content.type === 'text' || content.type === undefined) && typeof content.text === 'string') return content.text
  return ''
}

export function isFinalAssistantMessage(content) {
  if (typeof content === 'string') return content.trim().length > 0
  if (!Array.isArray(content)) return Boolean(content && typeof content.text === 'string')
  return !content.some((block) => block && typeof block === 'object' && block.type === 'tool-call')
}

export function stripReminders(text) {
  return String(text ?? '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/gi, '')
    .replace(/^\s+|\s+$/g, '')
}

export function isAutomatedUserMessage(text) {
  const value = String(text ?? '').trim()
  return AUTOMATED_USER_MESSAGES.some((pattern) => pattern.test(value))
}

function isPathLike(value) {
  if (typeof value !== 'string') return false
  const text = value.trim()
  if (!text || text.length > 300 || /[\r\n]/.test(text)) return false
  return /[\\/]/.test(text) || /\.[a-z0-9]{1,10}$/i.test(text)
}

function collectPathsFromObject(value, out, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 5) return
  if (Array.isArray(value)) {
    for (const item of value) collectPathsFromObject(item, out, depth + 1)
    return
  }
  for (const [key, child] of Object.entries(value)) {
    if (PATH_KEYS.has(key) && isPathLike(child)) out.add(child.trim())
    else if ((key === 'files' || key === 'paths') && Array.isArray(child)) {
      for (const entry of child) if (isPathLike(entry)) out.add(entry.trim())
    } else if (child && typeof child === 'object') collectPathsFromObject(child, out, depth + 1)
  }
}

export function extractPaths(raw) {
  const found = new Set()
  const text = String(raw ?? '')
  try {
    collectPathsFromObject(JSON.parse(text), found)
  } catch {
    // Tool arguments are often truncated; scan the raw text below.
  }
  const pattern = /"(?:path|file_path|filePath|target_file|output_path|save_path|filename)"\s*:\s*"((?:[^"\\]|\\.)*)"/g
  let match
  while ((match = pattern.exec(text))) {
    try {
      const value = JSON.parse(`"${match[1]}"`)
      if (isPathLike(value)) found.add(value.trim())
    } catch {
      // Ignore malformed fragments.
    }
  }
  return [...found]
}

function headingOf(text) {
  const match = String(text ?? '').match(/^\s{0,3}#{1,3}\s+(.{2,80})\s*$/m)
  return match ? oneLine(match[1], 60) : ''
}

function scopedError(code, message, status = 422) {
  const error = new Error(message)
  error.code = code
  error.status = status
  return error
}

export function parseTurnSpec(spec) {
  const text = String(spec ?? '').trim()
  if (!text) throw scopedError('INVALID_TURNS', '请填写要参考的轮次，例如 2 或 2,4-6。', 400)
  const turns = new Set()
  for (const part of text.split(/[,，\s]+/).filter(Boolean)) {
    const single = part.match(/^(\d+)$/)
    if (single) {
      const value = Number(single[1])
      if (value < 1) throw scopedError('INVALID_TURNS', '轮次必须从 1 开始。', 400)
      turns.add(value)
      continue
    }
    const range = part.match(/^(\d+)\s*[-~–—]\s*(\d+)$/)
    if (!range) throw scopedError('INVALID_TURNS', `无法识别轮次“${clampText(part, 24)}”，请使用如 2 或 2,4-6 的写法。`, 400)
    const start = Number(range[1])
    const end = Number(range[2])
    if (start < 1 || end < start || end - start > 200) {
      throw scopedError('INVALID_TURNS', '轮次范围无效。', 400)
    }
    for (let value = start; value <= end; value += 1) turns.add(value)
  }
  if (!turns.size) throw scopedError('INVALID_TURNS', '请填写要参考的轮次，例如 2 或 2,4-6。', 400)
  return [...turns].sort((a, b) => a - b)
}

export function focusSearchTerms(focus) {
  let text = String(focus ?? '').trim()
  if (!text) return []
  const quoted = [...text.matchAll(/[“"「『《]([^”"」』》]{2,120})[”"」』》]/g)].map((match) => match[1].trim()).filter(Boolean)
  if (quoted.length) {
    text = quoted.join(' ')
  } else {
    text = text.replace(/^.*?关于\s*/, '')
    text = text.replace(/^(?:请|帮我)?(?:根据)?(?:本|当前)?会话(?:中的)?(?:内容)?(?:来)?(?:提炼|总结|整理)?[，,：:\s]*/, '')
    text = text.replace(/[，,。;；]?\s*(?:的)?(?:相关)?内容.*$/, '')
  }
  text = text.replace(/^[：:，,。;；\s]+|[：:，,。;；\s]+$/g, '').toLowerCase()
  if (!text) return []
  const terms = new Set([text])
  for (const token of text.split(/[\s,，。;；、/]+/).filter((item) => item.length >= 1)) {
    if (!SEARCH_STOP.has(token)) terms.add(token)
    for (const run of token.match(/[\u3400-\u9fff\uf900-\ufaff]+/g) || []) {
      if (run.length <= 2) {
        if (!SEARCH_STOP.has(run)) terms.add(run)
        continue
      }
      for (let index = 0; index < run.length - 1; index += 1) {
        const pair = run.slice(index, index + 2)
        if (!SEARCH_STOP.has(pair)) terms.add(pair)
      }
    }
  }
  return [...terms].filter((term) => term && !SEARCH_STOP.has(term))
}

function collectConversation(events) {
  const flat = []
  const turns = new Map()
  let currentTurn = 0
  let lastSeq = -1
  const getTurn = (turn = currentTurn || 1) => {
    if (!turns.has(turn)) {
      turns.set(turn, { turn, users: [], assistants: [], tools: new Set(), toolSequence: [], files: new Set(), lastSeq: -1 })
    }
    return turns.get(turn)
  }
  for (const event of events) {
    if (!event || typeof event !== 'object') continue
    const seq = Number.isFinite(event.seq) ? event.seq : -1
    if (seq >= 0) lastSeq = Math.max(lastSeq, seq)
    if (event.type === 'turn/start') {
      const number = Number(event.data?.turn)
      currentTurn = Number.isFinite(number) && number > 0 ? number : currentTurn + 1
      getTurn(currentTurn)
    } else if (event.type === 'user/message') {
      if (currentTurn <= 0) currentTurn = 1
      const text = stripReminders(contentText(event.data?.content)).trim()
      if (!text) continue
      const turn = getTurn(currentTurn)
      if (!turn.users.includes(text)) turn.users.push(text)
      turn.lastSeq = Math.max(turn.lastSeq, seq)
      flat.push({ role: 'user', text, turn: currentTurn })
    } else if (event.type === 'assistant/message') {
      const number = Number(event.data?.turn)
      if (Number.isFinite(number) && number > currentTurn) currentTurn = number
      if (currentTurn <= 0) currentTurn = 1
      const content = event.data?.message?.content
      const text = stripReminders(contentText(content)).trim()
      if (!text) continue
      const final = isFinalAssistantMessage(content)
      const turn = getTurn(currentTurn)
      turn.assistants.push({ text, final, seq })
      turn.lastSeq = Math.max(turn.lastSeq, seq)
      flat.push({ role: 'assistant', text, final, turn: currentTurn })
    } else if (event.type === 'tool/call') {
      const number = Number(event.data?.turn)
      if (Number.isFinite(number) && number > currentTurn) currentTurn = number
      if (currentTurn <= 0) currentTurn = 1
      const turn = getTurn(currentTurn)
      const name = oneLine(event.data?.name, 60)
      if (name) turn.tools.add(name)
      if (name) turn.toolSequence.push(name)
      if (MUTATING_FILE_TOOLS.has(String(event.data?.name || '').toLowerCase())) {
        for (const file of extractPaths(event.data?.arguments)) turn.files.add(file)
      }
      turn.lastSeq = Math.max(turn.lastSeq, seq)
    }
  }
  const exchanges = [...turns.values()]
    .sort((a, b) => a.turn - b.turn)
    .flatMap((turn) => {
      const finals = turn.assistants.filter((entry) => entry.final)
      if (!turn.users.length || !finals.length) return []
      const final = finals[finals.length - 1]
      return [{
        turn: turn.turn,
        users: [...turn.users],
        final: final.text,
        finalSeq: final.seq,
        tools: [...turn.tools],
        toolSequence: [...turn.toolSequence],
        files: [...turn.files],
        endSeq: turn.lastSeq,
      }]
    })
  const turnNumbers = [...turns.keys()]
  return {
    flat,
    exchanges,
    lastSeq,
    turnCount: turnNumbers.length ? Math.max(...turnNumbers) : 0,
  }
}

function finishExcerpt({ titleHint, goal, finalText, transcript, toolNames, files, sourceSeq, userCount, assistantCount, workspace, sessionTitle = '' }) {
  return {
    titleHint,
    sessionTitle,
    goal: clampText(goal, 1200),
    finalText: clampText(finalText, 9000),
    transcript: clampText(transcript, 7000),
    toolNames: [...new Set(toolNames)].slice(0, 12),
    files: [...new Set(files)].slice(0, 12),
    sourceSeq: Number.isFinite(sourceSeq) && sourceSeq >= 0 ? sourceSeq : null,
    userCount,
    assistantCount,
    workspace: workspace || null,
  }
}

function makeExcerptFromExchanges(exchanges, { title = '', workspace = null } = {}) {
  const selected = [...exchanges].sort((a, b) => a.turn - b.turn)
  const multiple = selected.length > 1
  const goal = selected.map((exchange) => {
    const lastUser = exchange.users[exchange.users.length - 1] || ''
    return multiple ? `[第${exchange.turn}轮] ${lastUser}` : lastUser
  }).join('\n')
  const finalText = selected.map((exchange) => {
    return multiple
      ? `【第${exchange.turn}轮最终答复】\n${clampText(exchange.final, 1000)}`
      : exchange.final
  }).join('\n\n')
  const transcript = selected.map((exchange) => {
    const label = multiple ? `第${exchange.turn}轮` : ''
    return `${label}用户：${clampText(exchange.users.join('\n'), multiple ? 600 : 1800)}\n${label}助手：${clampText(exchange.final, multiple ? 1000 : 1800)}`
  }).join('\n\n')
  const latest = selected[selected.length - 1]
  const titleGoal = latest.users[latest.users.length - 1] || ''
  const titleHint = oneLine(firstMeaningfulLine(titleGoal, 48), 60)
    || headingOf(latest.final)
    || oneLine(title, 60)
    || '未命名会话成果'
  return finishExcerpt({
    titleHint,
    goal,
    finalText,
    transcript,
    toolNames: selected.flatMap((exchange) => exchange.tools),
    files: selected.flatMap((exchange) => exchange.files),
    sourceSeq: Math.max(...selected.map((exchange) => exchange.endSeq ?? -1)),
    userCount: selected.reduce((count, exchange) => count + exchange.users.length, 0),
    assistantCount: selected.length,
    workspace,
    sessionTitle: title,
  })
}

function makeFallbackExcerpt(entries, { title = '', workspace = null, lastSeq = -1 } = {}) {
  let finalIndex = -1
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (entries[index].role === 'assistant' && entries[index].final) {
      finalIndex = index
      break
    }
  }
  let startIndex = 0
  let finalText = ''
  let goal = ''
  if (finalIndex >= 0) {
    finalText = entries[finalIndex].text
    for (let index = finalIndex - 1; index >= 0; index -= 1) {
      if (entries[index].role === 'user') {
        goal = entries[index].text
        startIndex = index
        break
      }
    }
  } else {
    const lastUser = [...entries].reverse().find((entry) => entry.role === 'user')
    const lastAssistant = [...entries].reverse().find((entry) => entry.role === 'assistant')
    goal = lastUser?.text || ''
    finalText = lastAssistant?.text || ''
    startIndex = Math.max(0, entries.length - 2)
  }
  const selected = entries.slice(startIndex, finalIndex >= 0 ? finalIndex + 1 : entries.length)
    .filter((entry) => entry.role === 'user' || entry.final)
  const transcript = selected.slice(-8).map((entry) => {
    return `${entry.role === 'user' ? '用户' : '助手'}：${clampText(entry.text, 1800)}`
  }).join('\n\n')
  const titleHint = oneLine(firstMeaningfulLine(goal, 48), 60)
    || headingOf(finalText)
    || oneLine(title, 60)
    || '未命名会话成果'
  return finishExcerpt({
    titleHint,
    goal,
    finalText,
    transcript,
    toolNames: [],
    files: [],
    sourceSeq: lastSeq,
    userCount: entries.filter((entry) => entry.role === 'user').length,
    assistantCount: entries.filter((entry) => entry.role === 'assistant' && entry.final).length,
    workspace,
    sessionTitle: title,
  })
}

export function buildExcerpt({ events = [], title = '', workspace = null } = {}) {
  const conversation = collectConversation(events)
  if (conversation.exchanges.length) {
    return makeExcerptFromExchanges([conversation.exchanges[conversation.exchanges.length - 1]], { title, workspace })
  }
  return makeFallbackExcerpt(conversation.flat, { title, workspace, lastSeq: conversation.lastSeq })
}

export function listSessionTurns(events = [], { limit = 100 } = {}) {
  const conversation = collectConversation(events)
  const all = conversation.exchanges
  const selected = all.slice(-Math.max(1, limit))
  return {
    total: conversation.turnCount,
    completed: all.length,
    truncated: all.length > selected.length,
    turns: selected.map((exchange) => ({
      turn: exchange.turn,
      user: oneLine(exchange.users.filter((text) => !isAutomatedUserMessage(text)).at(-1) || '', 220),
      final: oneLine(exchange.final, 280),
    })),
  }
}

export function listSessionEvidence(events = []) {
  const conversation = collectConversation(events)
  return {
    total: conversation.turnCount,
    completed: conversation.exchanges.length,
    lastSeq: conversation.lastSeq,
    turns: conversation.exchanges.map((exchange) => ({
      turn: exchange.turn,
      users: exchange.users.filter((text) => !isAutomatedUserMessage(text)),
      final: exchange.final,
      tools: [...exchange.tools],
      toolSequence: [...exchange.toolSequence],
      files: [...exchange.files],
    })),
  }
}

function evidenceFileLabel(file) {
  const text = String(file ?? '').trim()
  return text.split(/[\\/]/).filter(Boolean).pop() || text
}

export function formatSessionEvidence(turns = [], { maxChars = 16000 } = {}) {
  const list = Array.isArray(turns) ? turns.filter((turn) => turn && Number.isInteger(turn.turn)) : []
  if (!list.length) return { text: '', chars: 0, turns: [], truncated: false }
  const budget = Math.max(300, Number(maxChars) || 16000)
  const separators = Math.max(0, (list.length - 1) * 2)
  const slot = Math.max(60, Math.floor((budget - separators) / list.length))
  let truncated = false

  const blocks = list.map((turn) => {
    const users = (Array.isArray(turn.users) ? turn.users : [turn.user].filter(Boolean))
      .map((text) => String(text).trim())
      .filter((text) => text && !isAutomatedUserMessage(text))
    const final = String(turn.final ?? '').trim()
    const toolLabels = []
    for (const raw of (Array.isArray(turn.toolSequence) ? turn.toolSequence : (turn.tools || []))) {
      const name = oneLine(raw, 60)
      if (name) toolLabels.push(name)
    }
    const fileLabels = [...new Set((Array.isArray(turn.files) ? turn.files : []).map(evidenceFileLabel).filter(Boolean))]

    const metaBudget = Math.min(120, Math.floor(slot * 0.18))
    const contentBudget = Math.max(20, slot - 30 - metaBudget)
    const userLimit = users.length ? Math.max(16, Math.floor(contentBudget * 0.35)) : 0
    const finalLimit = Math.max(20, contentBudget - userLimit)
    const rawUsers = users.join('\n')
    const userText = rawUsers ? clampText(rawUsers, userLimit) : '（无）'
    const finalText = clampText(final, finalLimit) || '（无）'
    if ((rawUsers && rawUsers.length > userLimit) || final.length > finalLimit) truncated = true

    const metaParts = []
    if (toolLabels.length) {
      const shown = toolLabels.slice(0, 12)
      metaParts.push(`工具：${shown.join(' → ')}${toolLabels.length > shown.length ? ` → …（共 ${toolLabels.length} 次调用）` : ''}`)
    }
    if (fileLabels.length) metaParts.push(`文件：${fileLabels.slice(0, 8).join('、')}`)
    let meta = metaParts.join('；')
    if (meta && meta.length > metaBudget) {
      meta = clampText(meta, metaBudget)
      truncated = true
    }
    if (!meta) meta = ''

    return [
      `【第 ${turn.turn} 轮】`,
      '用户：',
      userText,
      '最终答复：',
      finalText,
      ...(meta ? [meta] : []),
    ].join('\n')
  })

  const text = blocks.join('\n\n')
  return {
    text,
    chars: text.length,
    turns: list.map((turn) => turn.turn),
    truncated,
  }
}

function scoreExchange(exchange, terms) {
  const users = exchange.users.join('\n').toLowerCase()
  const final = String(exchange.final).toLowerCase()
  const files = exchange.files.join('\n').toLowerCase()
  const tools = exchange.tools.join('\n').toLowerCase()
  let score = 0
  for (const term of terms) {
    if (users.includes(term)) score += 6
    if (final.includes(term)) score += 3
    if (files.includes(term)) score += 2
    if (tools.includes(term)) score += 1
  }
  return score
}

export function buildSkillExcerpt({
  events = [],
  title = '',
  workspace = null,
  scope = 'latest',
  focus = '',
  constraints = '',
  strict = true,
  turns = '',
} = {}) {
  const conversation = collectConversation(events)
  const availableTurns = conversation.exchanges.map((exchange) => exchange.turn)
  const cleanFocus = clampText(String(focus ?? '').replace(/\r\n/g, '\n').trim(), 400)
  const cleanConstraints = clampText(String(constraints ?? '').replace(/\r\n/g, '\n').trim(), 800)
  const scopeKey = scope === 'related' || scope === 'turns' ? scope : 'latest'
  const meta = {
    focus: cleanFocus,
    constraints: cleanConstraints,
    strict: strict !== false,
    scope: scopeKey,
    availableTurns,
    totalTurns: conversation.turnCount,
    turnsSpec: oneLine(turns, 120),
  }
  if (scopeKey === 'related' && !cleanFocus) {
    throw scopedError('SCOPE_REQUIRES_FOCUS', '按主题匹配需要先填写“想提炼什么”；也可以改选“仅最近一轮”或“手动选择轮次”。', 400)
  }

  if (!conversation.exchanges.length) {
    if (scopeKey === 'turns' || scopeKey === 'related') {
      throw scopedError('NO_COMPLETED_EXCHANGES', '当前会话还没有已完成的最终答复，无法检索相关内容。可以先完成本轮对话，或改用“仅最近一轮”。', 409)
    }
    return {
      ...makeFallbackExcerpt(conversation.flat, { title, workspace, lastSeq: conversation.lastSeq }),
      ...meta,
      usedTurns: [],
      matchedCount: 0,
      evidenceText: '',
      evidenceTruncated: false,
    }
  }

  let selected = []
  let matchedCount = 0
  if (scopeKey === 'turns') {
    const wanted = parseTurnSpec(turns)
    selected = conversation.exchanges.filter((exchange) => wanted.includes(exchange.turn))
    if (!selected.length) {
      throw scopedError('NO_MATCHING_TURNS', `指定的轮次没有已完成的最终答复。可用轮次：${availableTurns.join('、')}。`, 422)
    }
    matchedCount = selected.length
  } else if (scopeKey === 'related' && cleanFocus) {
    const terms = focusSearchTerms(cleanFocus)
    if (terms.length) {
      const scored = conversation.exchanges
        .map((exchange) => ({ exchange, score: scoreExchange(exchange, terms) }))
        .filter((entry) => entry.score > 0)
      scored.sort((a, b) => b.score - a.score || b.exchange.turn - a.exchange.turn)
      matchedCount = scored.length
      selected = scored.slice(0, 4).map((entry) => entry.exchange).sort((a, b) => a.turn - b.turn)
    }
    if (!selected.length) {
      throw scopedError('NO_RELEVANT_CONTENT', `当前会话中没有找到与“${clampText(cleanFocus, 80)}”足够相关的已完成内容。请调整提炼内容，或把参考范围改为“仅最近一轮 / 指定轮次”。`, 422)
    }
  } else {
    selected = [conversation.exchanges[conversation.exchanges.length - 1]]
  }

  const base = makeExcerptFromExchanges(selected, { title, workspace })
  const evidence = formatSessionEvidence(selected, { maxChars: 24000 })
  return {
    ...base,
    ...meta,
    usedTurns: selected.map((exchange) => exchange.turn),
    matchedCount,
    evidenceText: evidence.text,
    evidenceTruncated: evidence.truncated,
  }
}

export function hasUsableContent(excerpt) {
  return Boolean(excerpt && (excerpt.finalText.trim() || excerpt.transcript.trim()))
}
