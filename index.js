import os from 'node:os'
import path from 'node:path'
// Host entry: store, tool, prompt context, and browser bridge for the Achievement Library.
import { LibraryStore, MAX_SELECTED_SKILLS } from './lib/store.js'
import { LibraryService } from './lib/service.js'
import { createLibraryTool } from './lib/tool.js'
import { createLibraryRoute } from './lib/routes.js'

export const inject = ['tools', 'systemPrompt']

function libraryRoot() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'achievement-library')
}

function libraryContextText(store, session) {
  if (!store?.loaded) return ''
  const sessionId = session?.id
  const workspace = session?.header?.cwd || null
  const hasVerified = store.hasVerified(workspace)
  const selected = sessionId ? store.selectedSkills(sessionId) : []
  if (!hasVerified && !selected.length) return ''
  const lines = []
  if (hasVerified) {
    lines.push('成果库中有已验证的成果。若任务可能复用过去完成的工作，先用 library 工具 search 检索，需要正文时再用 get 按 id 读取；不要仅凭标题猜测内容。')
  }
  if (selected.length) {
    const names = selected.slice(0, MAX_SELECTED_SKILLS).map((item) => {
      const summary = String(item.summary || '').replace(/\s+/g, ' ').trim().slice(0, 72)
      return `${item.title} [${item.id}]${summary ? `（${summary}）` : ''}`
    })
    lines.push(`本会话已选 Skill（需要时先用 library get 按方括号内 id 加载完整正文后再执行）：${names.join('；')}。`)
  }
  return lines.join('\n')
}

export function apply(ctx) {
  const root = libraryRoot()
  const store = new LibraryStore(root)
  const ready = store.init()
  ready.catch((error) => {
    try {
      ctx.logger?.warn?.(`[achievement-library] 初始化失败：${error?.message || error}`)
    } catch {
      // Logging must not hide the original failure.
    }
  })
  const service = new LibraryService({ ctx, store, ready, autoMigrate: true })
  service.ensureMigrated().catch((error) => {
    try {
      ctx.logger?.warn?.(`[achievement-library] 旧成果回填失败：${error?.message || error}`)
    } catch {
      // Keep the plugin alive even if logging is unavailable.
    }
  })

  ctx.tools.register(createLibraryTool(service))

  ctx.systemPrompt.context({
    name: 'achievement-library',
    order: 900,
    text(context) {
      try {
        return libraryContextText(store, context?.session)
      } catch {
        return ''
      }
    },
  })

  ctx.inject(['connection'], (scope) => {
    const route = createLibraryRoute(service)
    Promise.resolve(scope.connection.fetch.register(route)).catch((error) => {
      try {
        ctx.logger?.warn?.(`[achievement-library] 路由注册失败：${error?.message || error}`)
      } catch {
        // Keep the plugin alive without the browser bridge.
      }
    })
  })
}
