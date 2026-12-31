const HEADERS = {
  'cache-control': 'private, no-store',
  'content-type': 'application/json; charset=utf-8',
}

function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: HEADERS })
}

function failure(code, message, status = 400) {
  const error = new Error(message)
  error.code = code
  error.status = status
  return error
}

async function readBody(request, maxBytes = 2 * 1024 * 1024) {
  const reader = request.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks = []
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.length
      if (length > maxBytes) {
        await reader.cancel()
        throw failure('TOO_LARGE', '请求内容过大。', 413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  const output = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

async function readJson(request) {
  const contentType = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') throw failure('CONTENT_TYPE', '请求类型必须是 application/json。', 415)
  try {
    return JSON.parse(new TextDecoder().decode(await readBody(request)))
  } catch (error) {
    if (error?.code) throw error
    throw failure('INVALID_JSON', '请求数据不是有效的 JSON。', 400)
  }
}

function statusFor(error) {
  if (Number.isInteger(error?.status)) return error.status
  if (error?.code === 'NOT_FOUND') return 404
  if (error?.code === 'SESSION_UNAVAILABLE' || error?.code === 'EMPTY_SESSION') return 409
  if (error?.code === 'MODEL_OUTPUT_INVALID') return 422
  return 500
}

export function createLibraryRoute(service) {
  return {
    path: '/api/achievement.library',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        if (request.method === 'GET') return jsonResponse(await service.snapshot())
        if (request.method !== 'POST') return jsonResponse({ error: { code: 'METHOD', message: '不支持的请求方法。' } }, 405)
        const input = await readJson(request)
        const action = input?.action
        let result
        switch (action) {
          case 'generate':
            result = await service.generate({
              sessionId: input.sessionId,
              sessionTitle: input.sessionTitle,
              kind: input.kind,
              useModel: input.useModel !== false,
              focus: input.focus,
              constraints: input.constraints,
              sourceScope: input.sourceScope,
              turns: input.turns,
              strict: input.strict,
              signal: request.signal,
            })
            break
          case 'update':
            result = await service.update(input.id, input.patch, input.changeNote)
            break
          case 'delete':
            result = await service.remove(input.id)
            break
          case 'selectSkill':
            result = await service.selectSkill(input.sessionId, input.id, input.selected === true)
            break
          case 'rename':
            result = await service.renameItem(input.id, { signal: request.signal })
            break
          case 'outline':
            result = await service.outlineSession(input.sessionId)
            break
          case 'previewScope':
            result = await service.previewSkillScope({
              sessionId: input.sessionId,
              sessionTitle: input.sessionTitle,
              focus: input.focus,
              constraints: input.constraints,
              sourceScope: input.sourceScope,
              turns: input.turns,
              strict: input.strict,
            })
            break
          case 'scanCandidates':
            result = await service.scanCandidates(input.sessionId, {
              force: input.force === true,
              signal: request.signal,
            })
            break
          default:
            throw failure('INVALID_ACTION', '未知的成果库操作。', 400)
        }
        return jsonResponse(result)
      } catch (error) {
        const status = error?.code ? statusFor(error) : 500
        return jsonResponse({
          error: {
            code: error?.code || 'INTERNAL',
            message: error?.code ? (error.message || '操作失败。') : `成果库操作失败：${error?.message || error}`,
          },
        }, status)
      }
    },
  }
}
