import { buildExcerpt, buildSkillExcerpt, hasUsableContent } from './session-content.js'
import { generateArtifact } from './generator.js'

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

export class LibraryService {
  constructor({ ctx, store, ready }) {
    this.ctx = ctx
    this.store = store
    this.ready = Promise.resolve(ready).then(() => store)
  }

  async snapshot() {
    await this.ready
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
      const focus = String(input.focus ?? '').replace(/\r\n/g, '\n').trim()
      const constraints = String(input.constraints ?? '').replace(/\r\n/g, '\n').trim()
      const strict = input.strict !== false
      excerpt = buildSkillExcerpt({
        events: session.events,
        title: session.title,
        workspace: session.workspace,
        scope: input.sourceScope,
        focus,
        constraints,
        strict,
        turns: input.turns,
      })
      requirements = {
        focus: excerpt.focus,
        constraints: excerpt.constraints,
        scope: excerpt.scope,
        turnsSpec: excerpt.turnsSpec,
        usedTurns: excerpt.usedTurns,
        matchedCount: excerpt.matchedCount,
        strict: excerpt.strict,
      }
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
      useModel: kind === 'note' && input.useModel === true,
      excerpt,
      llm,
      model,
      signal: input.signal,
    })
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
    return { item, usage: item.usage, generator: item.generator }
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
