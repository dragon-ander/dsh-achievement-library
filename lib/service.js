import { buildExcerpt, buildSkillExcerpt, hasUsableContent, listSessionEvidence, listSessionTurns } from './session-content.js'
import { scanSkillCandidates } from './candidates.js'
import { extractOutcomeText } from './capabilities.js'
import { generateArtifact, refineMetadata } from './generator.js'
import { buildLegacyMigration } from './migration.js'
import { oneLine } from './text.js'

function fail(code, message, status = 400) {
  const error = new Error(message)
  error.code = code
  error.status = status
  return error
}

function sessionWorkspace(ctx, sessionId) {
  const live = ctx.get('sessions')?.get(sessionId)
  return live?.header?.cwd || null
}

function modelFromConfig(ctx, live, events) {
  const direct = live?.requestHeader?.()?.config
  if (direct?.provider && direct?.model) return { provider: direct.provider, model: direct.model }
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event?.type === 'request/header') {
      const config = event.data?.header?.config
      if (config?.provider && config?.model) return { provider: config.provider, model: config.model }
    }
  }
  try {
    const selection = ctx.get('agentDefaultModel')?.currentSelection?.()
    if (selection?.provider && selection?.model) return { provider: selection.provider, model: selection.model }
  } catch {
    // No default model available.
  }
  return null
}

function storedModel(value) {
  const raw = String(value || '').trim()
  const separator = raw.indexOf('/')
  if (separator <= 0 || separator === raw.length - 1) return null
  return { provider: raw.slice(0, separator), model: raw.slice(separator + 1) }
}

function rememberScan(cache, key, result) {
  cache.set(key, result)
  while (cache.size > 16) cache.delete(cache.keys().next().value)
}

function selectSkillExcerpt(session, input = {}) {
  const focus = String(input.focus ?? '').replace(/\r\n/g, '\n').trim()
  const constraints = String(input.constraints ?? '').replace(/\r\n/g, '\n').trim()
  const strict = input.strict !== false
  const excerpt = buildSkillExcerpt({
    events: session.events,
    title: session.title,
    workspace: session.workspace,
    scope: input.sourceScope,
    focus,
    constraints,
    strict,
    turns: input.turns,
  })
  const requirements = {
    focus: excerpt.focus,
    constraints: excerpt.constraints,
    scope: excerpt.scope,
    turnsSpec: excerpt.turnsSpec,
    usedTurns: excerpt.usedTurns,
    matchedCount: excerpt.matchedCount,
    totalTurns: Number.isInteger(excerpt.totalTurns) ? excerpt.totalTurns : 0,
    strict: excerpt.strict,
  }
  return { excerpt, requirements }
}

export class LibraryService {
  constructor({ ctx, store, ready, autoMigrate = false }) {
    this.ctx = ctx
    this.store = store
    this.ready = Promise.resolve(ready).then(() => store)
    this.autoMigrate = Boolean(autoMigrate)
    this.migrationPromise = null
    this.scanCache = new Map()
    this.scanInflight = new Map()
  }

  async ensureMigrated() {
    await this.ready
    if (!this.autoMigrate) return 0
    if (!this.migrationPromise) this.migrationPromise = this.migrateLegacyArtifacts()
    return this.migrationPromise
  }

  async migrateLegacyArtifacts() {
    const items = this.store.snapshot().items
    let changed = 0
    for (const item of items) {
      try {
        const patch = buildLegacyMigration(item)
        if (!patch) continue
        const previousNote = item.generationNote || ''
        const alreadyBackfilled = previousNote.startsWith('旧版本地草稿已自动回填') || previousNote.startsWith('已自动补充关键技能')
        const note = alreadyBackfilled ? previousNote : (item.generator === 'model'
          ? `已自动补充关键技能（本地规则，0 token）。${item.generationNote || ''}`
          : `旧版本地草稿已自动回填名称、核心作用与关键技能（本地规则，0 token）。${item.generationNote || ''}`)
        await this.store.update(item.id, patch, { generationNote: note })
        changed += 1
      } catch (error) {
        try {
          this.ctx.logger?.warn?.(`[achievement-library] 旧成果回填失败（${item.id}）：${error?.message || error}`)
        } catch {
          // A logging failure must not interrupt the migration of other artifacts.
        }
      }
    }
    if (changed) {
      try {
        this.ctx.logger?.info?.(`[achievement-library] 已自动补充 ${changed} 条旧成果的核心作用与关键技能。`)
      } catch {
        // Logging is optional.
      }
    }
    return changed
  }

  async snapshot() {
    await this.ready
    await this.ensureMigrated()
    return this.store.snapshot()
  }

  async readSession(sessionId, passedTitle = '') {
    await this.ready
    const id = String(sessionId || '').trim()
    if (!id) throw fail('INVALID_SESSION', '缺少会话标识。')
    let live
    let events
    let header
    try {
      live = this.ctx.get('sessions')?.get(id)
      if (live) {
        events = live.snapshotEvents()
        header = live.header
      } else {
        const data = this.ctx.get('sessionData')
        if (!data || typeof data.open !== 'function') throw fail('SESSION_UNAVAILABLE', '当前会话不可读取，请打开该会话后重试。', 409)
        const opened = await data.open(id, { mode: 'read' })
        events = opened.snapshotEvents()
        header = opened.header
      }
    } catch (error) {
      if (error?.code) throw error
      throw fail('SESSION_UNAVAILABLE', `无法读取当前会话：${error?.message || error}`, 409)
    }
    let title = String(passedTitle || '').trim()
    if (!title && live) {
      try {
        const snapshot = this.ctx.get('sessionTitle')?.get?.(live)
        if (snapshot && typeof snapshot.title === 'string') title = snapshot.title
      } catch {
        // A title is optional.
      }
    }
    return {
      live,
      events,
      header,
      title,
      workspace: header?.cwd || null,
      model: modelFromConfig(this.ctx, live, events),
    }
  }

  async generate(input = {}) {
    await this.ready
    const kind = input.kind === 'skill' ? 'skill' : input.kind === 'note' ? 'note' : null
    if (!kind) throw fail('INVALID_KIND', '成果类型只能是 skill 或 note。')
    const session = await this.readSession(input.sessionId, input.sessionTitle)
    let excerpt
    let requirements = null
    if (kind === 'skill') {
      const selected = selectSkillExcerpt(session, input)
      excerpt = selected.excerpt
      requirements = selected.requirements
    } else {
      excerpt = buildExcerpt({
        events: session.events,
        title: session.title,
        workspace: session.workspace,
      })
    }
    if (!hasUsableContent(excerpt)) throw fail('EMPTY_SESSION', '当前会话还没有可整理的成果内容。')
    const llm = this.ctx.get('llm')
    const model = session.model || modelFromConfig(this.ctx, session.live, session.events)
    const generated = await generateArtifact({
      kind,
      useModel: kind === 'note' && input.useModel !== false,
      excerpt,
      llm,
      model,
      signal: input.signal,
    })
    const duplicate = this.store.findDuplicate(kind, String(input.sessionId), generated.content)
    if (duplicate) {
      return { item: duplicate, duplicate: true, usage: generated.usage, generator: duplicate.generator }
    }
    const item = await this.store.create({
      ...generated,
      kind,
      workspace: excerpt.workspace,
      scope: input.scope === 'workspace' ? 'workspace' : 'global',
      sourceSessionId: String(input.sessionId),
      sourceTitle: session.title || excerpt.titleHint,
      sourceSeq: excerpt.sourceSeq,
      toolNames: excerpt.toolNames,
      files: excerpt.files,
      model: generated.generator === 'model' && model ? `${model.provider}/${model.model}` : null,
      requirements,
    })
    return { item, duplicate: false, usage: item.usage, generator: item.generator }
  }

  async outlineSession(sessionId) {
    await this.ready
    const session = await this.readSession(sessionId)
    return {
      sessionId: String(sessionId || ''),
      title: session.title || '',
      workspace: session.workspace || null,
      ...listSessionTurns(session.events),
    }
  }

  async previewSkillScope(input = {}) {
    await this.ready
    const session = await this.readSession(input.sessionId, input.sessionTitle)
    const { excerpt, requirements } = selectSkillExcerpt(session, input)
    const selectedTurns = new Set(requirements.usedTurns || [])
    const previews = listSessionTurns(session.events, { limit: 1000 }).turns.filter((turn) => selectedTurns.has(turn.turn))
    const warnings = []
    if (requirements.focus && requirements.scope === 'latest') {
      warnings.push('当前取材方式是“仅最近一轮”，主题描述只用于提炼，不参与筛选内容。要让主题参与筛选，请改选“按主题匹配”。')
    }
    if (requirements.constraints && !requirements.focus) {
      warnings.push('你填写了“限制”，但限制只约束写法，不参与内容筛选。想按主题取材，请填写“想提炼什么”并选择“按主题匹配”；否则请确认下方的取材轮次符合预期。')
    }
    if (!previews.length) {
      warnings.push('当前会话还没有已完成的最终答复，将使用最近的消息片段；结果可能不完整。')
    }
    const usable = hasUsableContent(excerpt)
    if (!usable) warnings.push('当前会话还没有可整理的成果内容。')
    return {
      sessionId: String(input.sessionId || ''),
      title: session.title || '',
      ...requirements,
      previews,
      warnings,
      hasUsableContent: usable,
    }
  }

  async scanCandidates(sessionId, input = {}) {
    await this.ready
    const session = await this.readSession(sessionId)
    const evidence = listSessionEvidence(session.events)
    const key = `${String(sessionId || '')}|${evidence.lastSeq}|${evidence.total}|${evidence.completed}`
    if (!input.force && this.scanCache.has(key)) {
      const cached = this.scanCache.get(key)
      return { ...cached, title: session.title || cached.title, cached: true }
    }
    if (!input.force && this.scanInflight.has(key)) return this.scanInflight.get(key)

    const emptyResult = () => ({
      sessionId: String(sessionId || ''),
      title: session.title || '',
      totalTurns: evidence.total,
      completedTurns: evidence.completed,
      scannedTurns: [],
      candidates: [],
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      model: null,
      evidenceChars: 0,
      evidenceTruncated: false,
      warnings: [],
      cached: false,
    })
    if (!evidence.turns.length) {
      const result = emptyResult()
      result.warnings.push('当前会话还没有已完成的最终答复，无法发现 Skill 候选；可以完成对话后重试。')
      rememberScan(this.scanCache, key, result)
      return result
    }

    const llm = this.ctx.get('llm')
    const model = session.model || modelFromConfig(this.ctx, session.live, session.events)
    if (!llm || !model) throw fail('NO_MODEL', '当前没有可用模型，无法扫描 Skill 候选；可以手动选择轮次继续。', 409)

    const task = (async () => {
      const scanned = await scanSkillCandidates({
        llm, model, sessionTitle: session.title || '', evidence, signal: input.signal,
      })
      if (!scanned) throw fail('NO_MODEL', '当前没有可用模型，无法扫描 Skill 候选；可以手动选择轮次继续。', 409)
      const result = {
        sessionId: String(sessionId || ''),
        title: session.title || '',
        totalTurns: evidence.total,
        completedTurns: evidence.completed,
        scannedTurns: evidence.turns.map((turn) => turn.turn),
        candidates: scanned.candidates,
        usage: scanned.usage,
        model: scanned.model,
        evidenceChars: scanned.evidenceChars,
        evidenceTruncated: scanned.evidenceTruncated,
        warnings: [],
        cached: false,
      }
      if (scanned.evidenceTruncated) {
        result.warnings.push('会话内容较长，部分轮次内容已压缩用于扫描，但所有已完成轮次均已纳入证据。')
      }
      if (!scanned.candidates.some((candidate) => candidate.kind === 'skill')) {
        result.warnings.push('没有发现足够清晰、值得整理为 Skill 的候选；可以查看会话目录后手动选择轮次。')
      }
      rememberScan(this.scanCache, key, result)
      return result
    })()
    this.scanInflight.set(key, task)
    try {
      return await task
    } finally {
      this.scanInflight.delete(key)
    }
  }

  async renameItem(id, input = {}) {
    await this.ready
    await this.ensureMigrated()
    const item = this.store.getItem(id)
    const llm = this.ctx.get('llm')
    const live = item.sourceSessionId ? this.ctx.get('sessions')?.get(item.sourceSessionId) : undefined
    let model = modelFromConfig(this.ctx, live, []) || storedModel(item.model)
    if (!model && item.sourceSessionId) {
      try {
        const session = await this.readSession(item.sourceSessionId)
        model = session.model
      } catch {
        // The source session may have been removed; use a current/default model when available.
      }
    }
    if (!llm || !model) throw fail('NO_MODEL', '当前没有可用模型，无法智能优化。', 409)
    const excerpt = {
      sessionTitle: item.sourceTitle || '',
      titleHint: item.title,
      goal: item.requirements?.focus || item.whenToUse || '',
      finalText: extractOutcomeText(item.content),
      transcript: '',
      toolNames: item.toolNames || [],
      files: item.files || [],
      focus: item.requirements?.focus || '',
      constraints: item.requirements?.constraints || '',
      strict: item.requirements?.strict !== false,
      usedTurns: item.requirements?.usedTurns || [],
    }
    let refined
    try {
      refined = await refineMetadata({
        llm, model, kind: item.kind, excerpt,
        currentTitle: item.title, currentSummary: item.summary, signal: input.signal,
        currentKeySkills: item.keySkills || [],
      })
    } catch (error) {
      if (error?.code === 'MODEL_OUTPUT_INVALID') {
        throw fail('MODEL_OUTPUT_INVALID', '模型没有返回合格的名称、核心作用与关键技能，请重试或直接手动编辑。', 422)
      }
      throw error
    }
    if (!refined) throw fail('NO_MODEL', '当前没有可用模型，无法智能优化。', 409)
    const renameNote = `标题、核心作用与关键技能已通过模型优化（+${refined.usage.totalTokens} tokens）。`
    const updated = await this.store.update(
      id,
      {
        title: refined.title,
        summary: refined.summary,
        keySkills: refined.keySkills || item.keySkills || [],
        changeNote: 'metadata refresh',
      },
      { addUsage: refined.usage, generationNote: oneLine(`${renameNote}${item.generationNote || ''}`, 300) },
    )
    return { item: updated.item, usage: refined.usage }
  }

  async update(id, patch, changeNote) {
    await this.ready
    if (!id || typeof id !== 'string') throw fail('INVALID_ID', '缺少成果标识。')
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw fail('INVALID_PATCH', '无效的更新内容。')
    return this.store.update(id, { ...patch, changeNote })
  }

  async remove(id) {
    await this.ready
    if (!id || typeof id !== 'string') throw fail('INVALID_ID', '缺少成果标识。')
    return this.store.remove(id)
  }

  async selectSkill(sessionId, id, selected) {
    await this.ready
    return this.store.setSelection(sessionId, id, Boolean(selected))
  }

  async toolSearch(query, sessionId, limit) {
    await this.ready
    const workspace = sessionWorkspace(this.ctx, sessionId)
    const q = String(query || '').trim()
    if (!q) return { ok: true, action: 'search', hits: [], hint: '提供 query 以搜索已验证成果。' }
    const hits = this.store.search(q, { workspace, limit })
    return { ok: true, action: 'search', hits }
  }

  async toolGet(id, sessionId) {
    await this.ready
    const workspace = sessionWorkspace(this.ctx, sessionId)
    const item = this.store.getVisible(String(id || ''), workspace)
    if (!item) throw fail('NOT_FOUND', '未找到已验证且当前会话可见的成果。', 404)
    await this.store.markUsed(item.id)
    return {
      ok: true,
      action: 'get',
      item: {
        id: item.id,
        kind: item.kind,
        title: item.title,
        summary: item.summary,
        keySkills: item.keySkills || [],
        category: item.category,
        tags: item.tags,
        version: item.version,
        status: item.status,
        whenToUse: item.whenToUse,
        content: item.content,
        sourceSessionId: item.sourceSessionId,
      },
    }
  }
}
