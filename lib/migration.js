import { cleanKeySkills, extractOutcomeText, localKeySkills } from './capabilities.js'
import { isWeakSummary, isWeakTitle, localSummary, localTitle } from './generator.js'

function replaceTitleReferences(text, oldTitle, newTitle) {
  if (!text || oldTitle === newTitle) return text
  let output = text
  if (output.startsWith(`# ${oldTitle}`)) {
    const lineEnd = output.indexOf('\n')
    const firstLine = lineEnd >= 0 ? output.slice(0, lineEnd) : output
    if (firstLine.trim() === `# ${oldTitle}`) {
      output = `# ${newTitle}${lineEnd >= 0 ? output.slice(lineEnd) : ''}`
    }
  }
  return output.split(`「${oldTitle}」`).join(`「${newTitle}」`)
}

// Return a metadata patch for artifacts created by older local extraction.
// This is deterministic, costs no tokens, and is idempotent after one run.
export function buildLegacyMigration(item) {
  if (!item || typeof item !== 'object') return null
  const skillScaffold = String(item.content || '').includes('参考以下来源成果')
  const noteScaffold = String(item.content || '').includes('## 可复用结果')
  const genericUse = /^(?:当任务需要复用|处理与)「/.test(String(item.whenToUse || ''))
  const legacyScaffold = skillScaffold || noteScaffold || genericUse
  const extractive = item.generator !== 'model'
  const currentSkills = cleanKeySkills(item.keySkills)
  const missingSkills = currentSkills.length === 0
  if (!missingSkills && !(extractive && legacyScaffold)) return null

  const outcome = extractOutcomeText(item.content) || String(item.content || '')
  const excerpt = {
    titleHint: item.title,
    sessionTitle: item.sourceTitle || '',
    goal: '',
    finalText: outcome,
    transcript: '',
    toolNames: item.toolNames || [],
    files: item.files || [],
  }

  const oldTitle = String(item.title || '')
  let title = oldTitle
  let summary = String(item.summary || '')
  let structuralChange = missingSkills
  if (extractive && legacyScaffold) {
    for (const prefix of [`${oldTitle}：`, `${title}：`]) {
      if (prefix.length > 1 && summary.startsWith(prefix)) summary = summary.slice(prefix.length).trim()
    }
    if (isWeakTitle(oldTitle, excerpt)) {
      const candidate = localTitle(excerpt)
      if (!isWeakTitle(candidate, { ...excerpt, goal: '' })) {
        title = candidate
        structuralChange = true
      }
    }
    if (isWeakSummary(summary)) {
      summary = localSummary(excerpt, title)
      structuralChange = true
    }
  }

  const keySkills = missingSkills ? localKeySkills(excerpt, title) : currentSkills
  const patch = {}
  if (title !== oldTitle) {
    patch.title = title
    patch.content = replaceTitleReferences(String(item.content || ''), oldTitle, title)
    patch.whenToUse = replaceTitleReferences(String(item.whenToUse || ''), oldTitle, title)
  }
  if (summary !== String(item.summary || '')) patch.summary = summary
  if (keySkills.length && JSON.stringify(keySkills) !== JSON.stringify(item.keySkills || [])) patch.keySkills = keySkills
  if (!Object.keys(patch).length) return null
  patch.changeNote = structuralChange ? 'metadata migration' : 'metadata cleanup'
  return patch
}
