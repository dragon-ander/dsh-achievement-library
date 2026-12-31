import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CATEGORY_IDS,
  categoryLabel,
  classifyByRules,
  inferTags,
  normalizeCategory,
} from './categories.js'
import { clampText, estimateTokens, normalizeKeySkills, normalizeTags, oneLine, slugify } from './text.js'

export const MAX_SELECTED_SKILLS = 8
const STATUSES = new Set(['draft', 'verified', 'deprecated'])
const SCOPES = new Set(['global', 'workspace'])
const KINDS = new Set(['skill', 'note'])
const CONTENT_FIELDS = ['title', 'summary', 'content', 'whenToUse', 'keySkills']
const PATCH_FIELDS = new Set([...CONTENT_FIELDS, 'category', 'tags', 'status', 'scope', 'workspace'])

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function fail(code, message, status = 400) {
  const error = new Error(message)
  error.code = code
  error.status = status
  return error
}

function cleanSkillFrontmatter(value) {
  return String(value ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '\\"').trim()
}

export function renderSkillFile(item) {
  return [
    '---',
    `name: ${item.skillName || slugify(item.title) || 'skill'}`,
    `description: "${cleanSkillFrontmatter(item.summary)}"`,
    '---',
    '',
    String(item.content || '').trim(),
    '',
  ].join('\n')
}

function scoreItem(item, query) {
  const normalized = String(query ?? '').trim().toLowerCase()
  if (!normalized) return 0
  const title = String(item.title).toLowerCase()
  const summary = String(item.summary).toLowerCase()
  const keySkills = (item.keySkills || []).join(' ').toLowerCase()
  const content = String(item.content).toLowerCase()
  const tags = (item.tags || []).join(' ').toLowerCase()
  const category = `${item.category || ''} ${categoryLabel(item.category)}`.toLowerCase()
  const pieces = new Set([normalized])
  for (const token of normalized.split(/[\s,，。;；、/]+/).filter((t) => t.length >= 1)) {
    pieces.add(token)
    // Chinese queries rarely arrive segmented. Character bigrams keep local
    // retrieval useful without an embedding service or model call.
    for (const run of token.match(/[\u3400-\u9fff\uf900-\ufaff]+/g) || []) {
      if (run.length <= 2) {
        pieces.add(run)
        continue
      }
      for (let index = 0; index < run.length - 1; index += 1) pieces.add(run.slice(index, index + 2))
    }
  }
  let score = 0
  for (const term of pieces) {
    if (!term) continue
    if (title.includes(term)) score += 10
    if (summary.includes(term)) score += 5
    if (keySkills.includes(term)) score += 6
    if (tags.includes(term)) score += 6
    if (category.includes(term)) score += 3
    if (content.includes(term)) score += Math.min(3, content.split(term).length - 1)
  }
  return score
}

export class LibraryStore {
  constructor(root, options = {}) {
    this.root = path.resolve(root)
    this.file = path.join(this.root, 'library.json')
    this.now = options.now || (() => new Date().toISOString())
    this.items = []
    this.selections = {}
    this.loaded = false
    this.warnings = []
    this._tail = Promise.resolve()
  }

  async init() {
    await mkdir(this.root, { recursive: true })
    try {
      const raw = await readFile(this.file, 'utf8')
      const data = JSON.parse(raw)
      this._adopt(data)
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        await this._save()
      } else {
        const backup = `${this.file}.corrupt-${Date.now()}.json`
        try {
          await rename(this.file, backup)
          this.warnings.push(`已备份无法读取的成果库数据：${backup}`)
        } catch {
          this.warnings.push('成果库数据无法读取，已从空库开始。')
        }
        this.items = []
        this.selections = {}
        await this._save()
      }
    }
    this.loaded = true
    return this
  }

  _adopt(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      throw new Error('Invalid library data')
    }
    this.items = data.items.filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
    this.selections = data.selections && typeof data.selections === 'object' && !Array.isArray(data.selections)
      ? Object.fromEntries(Object.entries(data.selections).map(([key, value]) => [
        key,
        Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [],
      ]))
      : {}
  }

  async _save() {
    await mkdir(this.root, { recursive: true })
    const payload = {
      version: 1,
      updatedAt: this.now(),
      items: this.items,
      selections: this.selections,
    }
    const temporary = `${this.file}.tmp-${process.pid}-${randomUUID()}`
    await writeFile(temporary, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
    await rename(temporary, this.file)
  }

  _enqueue(job) {
    const running = this._tail.then(job, job)
    this._tail = running.then(() => undefined, () => undefined)
    return running
  }

  _mutate(job) {
    return this._enqueue(async () => {
      const result = await job()
      await this._save()
      return result
    })
  }

  _find(id) {
    const item = this.items.find((entry) => entry.id === id)
    if (!item) throw fail('NOT_FOUND', '成果不存在或已被删除。', 404)
    return item
  }

  _visible(item, workspace) {
    if (item.status !== 'verified') return false
    if (item.scope === 'global') return true
    return Boolean(workspace && item.workspace && item.workspace === workspace)
  }

  async _writeSkillFile(item) {
    if (item.kind !== 'skill') return null
    if (!/^art-[a-z0-9-]+$/i.test(item.id)) return null
    const directory = path.join(this.root, 'skills', item.id)
    await mkdir(directory, { recursive: true })
    await writeFile(path.join(directory, 'SKILL.md'), renderSkillFile(item), 'utf8')
    return `skills/${item.id}/SKILL.md`
  }

  async _removeSkillFiles(id) {
    if (!/^art-[a-z0-9-]+$/i.test(id)) return
    await rm(path.join(this.root, 'skills', id), { recursive: true, force: true })
  }

  snapshot() {
    const items = clone(this.items).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    const stats = {
      total: items.length,
      skills: items.filter((item) => item.kind === 'skill').length,
      notes: items.filter((item) => item.kind === 'note').length,
      verified: items.filter((item) => item.status === 'verified').length,
      drafts: items.filter((item) => item.status === 'draft').length,
      deprecated: items.filter((item) => item.status === 'deprecated').length,
    }
    return {
      version: 1,
      generatedAt: this.now(),
      items,
      selections: clone(this.selections),
      categories: CATEGORIES.map((category) => ({
        ...category,
        count: items.filter((item) => item.category === category.id).length,
      })),
      stats,
      warnings: [...this.warnings],
      limits: { maxSelectedSkills: MAX_SELECTED_SKILLS },
    }
  }

  getItem(id) {
    return clone(this._find(id))
  }

  findDuplicate(kind, sourceSessionId, content) {
    if (!sourceSessionId) return undefined
    const normalized = String(content ?? '').replace(/\r\n/g, '\n').trim()
    if (!normalized) return undefined
    const found = this.items.find((item) => item.kind === kind
      && item.sourceSessionId === sourceSessionId
      && String(item.content ?? '').replace(/\r\n/g, '\n').trim() === normalized)
    return found ? clone(found) : undefined
  }

  async create(input) {
    return this._mutate(async () => {
      const kind = KINDS.has(input.kind) ? input.kind : 'note'
      const now = this.now()
      const id = `art-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`
      const title = oneLine(input.title, 90) || '未命名成果'
      const summary = oneLine(input.summary, 240)
      const content = String(input.content ?? '').trim().slice(0, 60000)
      const baseSlug = slugify(title)
      const skillName = kind === 'skill' ? `${baseSlug || 'skill'}-${id.slice(-6)}` : null
      const item = {
        id,
        kind,
        title,
        summary,
        keySkills: normalizeKeySkills(input.keySkills),
        content,
        whenToUse: oneLine(input.whenToUse, 300),
        category: normalizeCategory(input.category),
        tags: normalizeTags(input.tags),
        status: 'draft',
        scope: SCOPES.has(input.scope) ? input.scope : 'global',
        workspace: typeof input.workspace === 'string' ? input.workspace : null,
        version: 1,
        versions: [{
          version: 1,
          title,
          summary,
          keySkills: normalizeKeySkills(input.keySkills),
          content,
          whenToUse: oneLine(input.whenToUse, 300),
          createdAt: now,
          note: input.versionNote || 'created',
        }],
        generator: input.generator === 'model' ? 'model' : 'extractive',
        generationNote: oneLine(input.generationNote, 240),
        model: input.model || null,
        usage: {
          inputTokens: Number(input.usage?.inputTokens) || 0,
          outputTokens: Number(input.usage?.outputTokens) || 0,
          totalTokens: Number(input.usage?.totalTokens) || 0,
        },
        tokenEstimate: estimateTokens(content),
        sourceSessionId: input.sourceSessionId || null,
        sourceTitle: oneLine(input.sourceTitle, 120),
        sourceSeq: Number.isFinite(input.sourceSeq) ? input.sourceSeq : null,
        requirements: input.requirements && typeof input.requirements === 'object'
          ? {
            focus: clampText(String(input.requirements.focus ?? '').replace(/\r\n/g, '\n').trim(), 400),
            constraints: clampText(String(input.requirements.constraints ?? '').replace(/\r\n/g, '\n').trim(), 800),
            scope: ['related', 'latest', 'turns'].includes(input.requirements.scope) ? input.requirements.scope : 'related',
            turnsSpec: oneLine(input.requirements.turnsSpec, 120),
            usedTurns: Array.isArray(input.requirements.usedTurns)
              ? input.requirements.usedTurns.filter((value) => Number.isInteger(value) && value > 0).slice(0, 50)
              : [],
            matchedCount: Number.isInteger(input.requirements.matchedCount) ? input.requirements.matchedCount : 0,
            totalTurns: Number.isInteger(input.requirements.totalTurns) && input.requirements.totalTurns >= 0
              ? input.requirements.totalTurns
              : 0,
            strict: input.requirements.strict !== false,
          }
          : null,
        toolNames: Array.isArray(input.toolNames) ? input.toolNames.slice(0, 12).map((n) => oneLine(n, 60)) : [],
        files: Array.isArray(input.files) ? input.files.slice(0, 12).map((f) => oneLine(f, 260)) : [],
        useCount: 0,
        lastUsedAt: null,
        createdAt: now,
        updatedAt: now,
        skillName,
        skillFile: null,
      }
      item.category = normalizeCategory(item.category, classifyByRules(item))
      if (!item.tags.length) {
        item.tags = normalizeTags(inferTags({ ...item, toolNames: item.toolNames, files: item.files }))
      }
      try {
        item.skillFile = await this._writeSkillFile(item)
      } catch (error) {
        item.generationNote = oneLine(`${item.generationNote}${item.generationNote ? '；' : ''}SKILL.md 导出失败：${error?.message || error}`, 240)
      }
      this.items.unshift(item)
      return clone(item)
    })
  }

  async update(id, patch = {}, options = {}) {
    return this._mutate(async () => {
      const item = this._find(id)
      const before = clone(item)
      const updates = {}
      for (const key of Object.keys(patch)) {
        if (!PATCH_FIELDS.has(key)) continue
        updates[key] = patch[key]
      }
      if ('status' in updates && !STATUSES.has(updates.status)) throw fail('INVALID_STATUS', '未知的成果状态。')
      if ('scope' in updates && !SCOPES.has(updates.scope)) throw fail('INVALID_SCOPE', '未知的成果可见范围。')
      if ('title' in updates) updates.title = oneLine(updates.title, 90) || item.title
      if ('summary' in updates) updates.summary = oneLine(updates.summary, 240)
      if ('keySkills' in updates) updates.keySkills = normalizeKeySkills(updates.keySkills)
      if ('whenToUse' in updates) updates.whenToUse = oneLine(updates.whenToUse, 300)
      if ('content' in updates) {
        const content = String(updates.content ?? '').trim()
        if (!content) throw fail('EMPTY_CONTENT', '成果内容不能为空。')
        updates.content = content.slice(0, 60000)
      }
      if ('category' in updates) updates.category = normalizeCategory(updates.category, item.category)
      if ('tags' in updates) updates.tags = normalizeTags(updates.tags)
      if ('workspace' in updates) updates.workspace = typeof updates.workspace === 'string' ? updates.workspace : null

      const contentChanged = CONTENT_FIELDS.some((field) => {
        if (!(field in updates)) return false
        if (field === 'keySkills') return JSON.stringify(updates.keySkills) !== JSON.stringify(item.keySkills || [])
        return updates[field] !== item[field]
      })
      for (const [key, value] of Object.entries(updates)) item[key] = value
      if (options.addUsage && typeof options.addUsage === 'object') {
        const previous = item.usage || {}
        const added = options.addUsage
        item.usage = {
          inputTokens: (Number(previous.inputTokens) || 0) + (Number(added.inputTokens) || 0),
          outputTokens: (Number(previous.outputTokens) || 0) + (Number(added.outputTokens) || 0),
          totalTokens: (Number(previous.totalTokens) || 0) + (Number(added.totalTokens) || 0),
        }
      }
      if (typeof options.generationNote === 'string') {
        item.generationNote = oneLine(options.generationNote, 300)
      }
      if (contentChanged) {
        item.version = (item.version || 1) + 1
        item.versions = Array.isArray(item.versions) ? item.versions : []
        item.versions.push({
          version: item.version,
          title: item.title,
          summary: item.summary,
          keySkills: item.keySkills,
          content: item.content,
          whenToUse: item.whenToUse,
          createdAt: this.now(),
          note: oneLine(patch.changeNote, 80) || 'edited',
        })
        item.tokenEstimate = estimateTokens(item.content)
      }
      item.updatedAt = this.now()
      if (item.kind === 'skill') {
        try {
          item.skillFile = await this._writeSkillFile(item)
        } catch {
          // The JSON library remains authoritative when export is unavailable.
        }
      }
      if (item.status !== 'verified' || item.kind !== 'skill') {
        for (const [sessionId, ids] of Object.entries(this.selections)) {
          if (ids.includes(item.id)) {
            const remaining = ids.filter((entry) => entry !== item.id)
            if (remaining.length) this.selections[sessionId] = remaining
            else delete this.selections[sessionId]
          }
        }
      }
      return { item: clone(item), changed: contentChanged, previousVersion: before.version }
    })
  }

  async remove(id) {
    return this._mutate(async () => {
      const index = this.items.findIndex((item) => item.id === id)
      if (index < 0) throw fail('NOT_FOUND', '成果不存在或已被删除。', 404)
      const [removed] = this.items.splice(index, 1)
      for (const [sessionId, ids] of Object.entries(this.selections)) {
        if (!ids.includes(id)) continue
        const remaining = ids.filter((entry) => entry !== id)
        if (remaining.length) this.selections[sessionId] = remaining
        else delete this.selections[sessionId]
      }
      await this._removeSkillFiles(id).catch(() => {})
      return { id, removed: removed.title }
    })
  }

  selectionIds(sessionId) {
    return [...(this.selections[String(sessionId)] || [])]
  }

  selectedSkills(sessionId) {
    const ids = new Set(this.selectionIds(sessionId))
    return this.items
      .filter((item) => ids.has(item.id) && item.kind === 'skill' && item.status === 'verified')
      .map((item) => clone(item))
  }

  async setSelection(sessionId, id, selected) {
    return this._mutate(async () => {
      const key = String(sessionId || '').trim()
      if (!key) throw fail('INVALID_SESSION', '缺少会话标识。')
      const item = this._find(id)
      if (item.kind !== 'skill') throw fail('NOT_A_SKILL', '只能选择 Skill 类型的成果。')
      if (selected && item.status !== 'verified') throw fail('NOT_VERIFIED', '只有已验证的 Skill 才能被会话选用。')
      const current = this.selectionIds(key)
      if (selected) {
        if (!current.includes(id)) {
          if (current.length >= MAX_SELECTED_SKILLS) {
            throw fail('SELECTION_LIMIT', `每个会话最多选择 ${MAX_SELECTED_SKILLS} 个 Skill。`, 409)
          }
          current.push(id)
        }
      } else {
        const index = current.indexOf(id)
        if (index >= 0) current.splice(index, 1)
      }
      if (current.length) this.selections[key] = current
      else delete this.selections[key]
      return { sessionId: key, selected: current }
    })
  }

  hasVerified(workspace = null) {
    return this.items.some((item) => this._visible(item, workspace))
  }

  search(query, options = {}) {
    const workspace = options.workspace || null
    const limit = Math.max(1, Math.min(10, Number(options.limit) || 5))
    const scored = []
    for (const item of this.items) {
      if (!this._visible(item, workspace)) continue
      const score = scoreItem(item, query)
      if (score <= 0) continue
      scored.push({ item, score })
    }
    scored.sort((a, b) => b.score - a.score || String(b.item.updatedAt).localeCompare(String(a.item.updatedAt)))
    return scored.slice(0, limit).map(({ item, score }) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      summary: item.summary,
      keySkills: item.keySkills || [],
      category: item.category,
      categoryLabel: CATEGORY_LABELS[item.category] || CATEGORY_LABELS.other,
      tags: item.tags,
      version: item.version,
      status: item.status,
      score,
    }))
  }

  getVisible(id, workspace = null) {
    const item = this.items.find((entry) => entry.id === id)
    if (!item || !this._visible(item, workspace)) return undefined
    return item
  }

  async markUsed(id) {
    return this._mutate(async () => {
      const item = this._find(id)
      item.useCount = Number(item.useCount) || 0
      item.useCount += 1
      item.lastUsedAt = this.now()
      return { id: item.id, useCount: item.useCount }
    })
  }
}

export { CATEGORY_IDS, CATEGORY_LABELS }
