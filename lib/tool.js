function renderResult(args, value) {
  if (!value || typeof value !== 'object') return [{ type: 'text', text: String(value ?? '') }]
  if (value.action === 'search') {
    const hits = Array.isArray(value.hits) ? value.hits : []
    if (!hits.length) {
      return [{ type: 'text', text: value.hint || '没有找到匹配的已验证成果。可以换一个更具体的关键词，或直接用新方法完成任务。' }]
    }
    const lines = hits.map((hit, index) => {
      const type = hit.kind === 'skill' ? 'Skill' : '文本'
      const tags = Array.isArray(hit.tags) && hit.tags.length ? `；标签：${hit.tags.join('、')}` : ''
      const skills = Array.isArray(hit.keySkills) && hit.keySkills.length ? `；关键技能：${hit.keySkills.join('、')}` : ''
      return `${index + 1}. ${hit.id} · [${type}] ${hit.title}\n   ${hit.summary}\n   分类：${hit.categoryLabel}${skills}${tags}`
    })
    return [{ type: 'text', text: `成果库检索结果（${hits.length} 条，先看摘要再决定是否读取正文）：\n${lines.join('\n')}` }]
  }
  if (value.action === 'get' && value.item) {
    const item = value.item
    const type = item.kind === 'skill' ? 'Skill' : '文本成果'
    const header = [
      `【${type}】${item.title}`,
      `ID：${item.id}；版本：v${item.version}；分类：${item.category}`,
      item.summary ? `核心作用：${item.summary}` : '',
      Array.isArray(item.keySkills) && item.keySkills.length ? `关键技能：${item.keySkills.join('、')}` : '',
      item.whenToUse ? `适用场景：${item.whenToUse}` : '',
    ].filter(Boolean).join('\n')
    return [{ type: 'text', text: `${header}\n\n${item.content}` }]
  }
  return [{ type: 'text', text: JSON.stringify(value) }]
}

export function createLibraryTool(service) {
  return {
    name: 'library',
    description: 'Search or read the local achievement library. Use search before rebuilding a past workflow; use get with an id to load the full verified artifact. Search returns compact summaries only.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['search', 'get'], description: 'search or get' },
        query: { type: 'string', description: 'Keywords for search' },
        id: { type: 'string', description: 'Artifact id for get' },
        limit: { type: 'integer', description: 'Max hits (1-10)' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: renderResult,
    },
    async execute(args, exec) {
      const action = args?.action
      const sessionId = exec?.agent?.id
      if (action === 'search') {
        return service.toolSearch(args?.query, sessionId, args?.limit)
      }
      if (action === 'get') {
        return service.toolGet(args?.id, sessionId)
      }
      throw new Error('library action 必须是 search 或 get。')
    },
  }
}
