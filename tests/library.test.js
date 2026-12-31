import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { classifyByRules, inferTags, normalizeCategory } from '../lib/categories.js'
import {
  buildExcerpt,
  buildSkillExcerpt,
  focusSearchTerms,
  formatSessionEvidence,
  listSessionEvidence,
  listSessionTurns,
  parseTurnSpec,
} from '../lib/session-content.js'
import { scanSkillCandidates } from '../lib/candidates.js'
import { generateArtifact, localNote, localSkill, streamModel } from '../lib/generator.js'
import { LibraryStore, MAX_SELECTED_SKILLS } from '../lib/store.js'
import { LibraryService } from '../lib/service.js'
import { createLibraryRoute } from '../lib/routes.js'
import { createLibraryTool } from '../lib/tool.js'
import { estimateTokens, normalizeTags } from '../lib/text.js'

test('rule-based classification and tags are deterministic', () => {
  assert.equal(classifyByRules({ title: '季度复盘 PPT', summary: '汇报本季度项目成果', content: '说明汇报结构' }), 'report')
  assert.equal(classifyByRules({ title: '分析销售数据', summary: '统计 xlsx 表格中的趋势', content: '生成图表' }), 'data')
  assert.equal(classifyByRules({ title: '修复插件脚本', summary: '自动化部署接口', content: '运行测试' }), 'software')
  assert.equal(classifyByRules({ title: '把功能按钮放到工具栏旁边', summary: '调整输入区界面控件', content: '按钮与菜单的布局讨论' }), 'software')
  assert.equal(normalizeCategory('unknown'), 'other')
  assert.deepEqual(normalizeTags(['#数据', '数据', '自动化', '']), ['数据', '自动化'])
  assert.ok(inferTags({ title: '自动化周报', summary: '使用 PPT 与 xlsx', content: '' }).includes('自动化'))
})

test('session excerpts read text blocks and tool file paths', () => {
  const events = [
    { seq: 1, type: 'user/message', data: { content: [{ type: 'text', text: '帮我做一份季度复盘报告' }] } },
    { seq: 2, type: 'tool/call', data: { name: 'write', arguments: '{"path":"C:\\\\work\\\\report.docx","content":"x"}' } },
    { seq: 3, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '# 季度复盘\n\n已完成报告，说明如下。' }] } } },
  ]
  const excerpt = buildExcerpt({ events, workspace: 'C:\\work' })
  assert.equal(excerpt.goal, '帮我做一份季度复盘报告')
  assert.match(excerpt.finalText, /季度复盘/)
  assert.equal(excerpt.titleHint, '帮我做一份季度复盘报告')
  assert.deepEqual(excerpt.toolNames, ['write'])
  assert.ok(excerpt.files.some((file) => file.endsWith('report.docx')))
  assert.equal(excerpt.sourceSeq, 3)
})

test('session excerpts ignore private reasoning and intermediate tool steps', () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: [{ type: 'text', text: '前一个任务' }] } },
    { seq: 3, type: 'tool/call', data: { turn: 1, name: 'write', arguments: '{"path":"C:\\\\tmp\\\\output.txt"}' } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: [
      { type: 'reasoning', text: 'SECRET REASONING should never be captured' },
      { type: 'text', text: '前一个任务的最终答复。' },
    ] } } },
    { seq: 5, type: 'turn/start', data: { turn: 2 } },
    { seq: 6, type: 'user/message', data: { content: [
      { type: 'text', text: '当前任务：把按钮放到工具栏' },
      { type: 'text', text: '<system-reminder>Time sampled for this request</system-reminder>' },
    ] } },
    { seq: 7, type: 'assistant/message', data: { turn: 2, message: { content: [
      { type: 'reasoning', text: 'more private thinking' },
      { type: 'text', text: '中间说明，附工具调用' },
      { type: 'tool-call', id: 'x', name: 'read', arguments: '{}' },
    ] } } },
    { seq: 8, type: 'tool/call', data: { turn: 2, name: 'read', arguments: '{"path":"C:\\\\tmp\\\\input.txt"}' } },
  ]
  const excerpt = buildExcerpt({ events, title: '会话标题', workspace: 'C:\\tmp' })
  assert.equal(excerpt.goal, '前一个任务')
  assert.equal(excerpt.finalText, '前一个任务的最终答复。')
  assert.doesNotMatch(excerpt.transcript, /SECRET REASONING|private thinking|中间说明/)
  assert.equal(excerpt.files.includes('C:\\tmp\\output.txt'), true)
  assert.equal(excerpt.files.includes('C:\\tmp\\input.txt'), false)

  const latest = buildExcerpt({
    events: [
      { seq: 1, type: 'user/message', data: { content: [
        { type: 'text', text: '把按钮放到工具栏旁边' },
        { type: 'text', text: '<system-reminder>Time sampled: 2026-12-30</system-reminder>' },
      ] } },
      { seq: 2, type: 'assistant/message', data: { message: { content: [
        { type: 'reasoning', text: 'private' },
        { type: 'text', text: '可以放在完全权限右侧。' },
      ] } } },
    ],
  })
  assert.equal(latest.goal, '把按钮放到工具栏旁边')
  assert.equal(latest.titleHint, '把按钮放到工具栏旁边')
  assert.doesNotMatch(latest.goal, /system-reminder/)
})

test('session evidence keeps all user messages, visible tool order and final-only turns', () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '第一轮要求' } },
    { seq: 3, type: 'user/message', data: { content: '补充要求：保留原始数字' } },
    { seq: 4, type: 'tool/call', data: { turn: 1, name: 'write', arguments: '{"path":"C:\\\\work\\\\report.docx"}' } },
    { seq: 5, type: 'tool/call', data: { turn: 1, name: 'office_render', arguments: '{}' } },
    { seq: 51, type: 'tool/call', data: { turn: 1, name: 'write', arguments: '{}' } },
    { seq: 6, type: 'assistant/message', data: { turn: 1, message: { content: '第一轮最终交付：使用 Unicode 公式。' } } },
    { seq: 7, type: 'turn/start', data: { turn: 2 } },
    { seq: 8, type: 'user/message', data: { content: 'background job pwsh-abc (pwsh: echo ok) finished [status: completed, exit code: 0]' } },
    { seq: 10, type: 'assistant/message', data: { turn: 2, message: { content: '通知轮最终成果：全部完成。' } } },
    { seq: 11, type: 'turn/start', data: { turn: 3 } },
    { seq: 12, type: 'user/message', data: { content: '第三轮纠正：不要使用旧模板' } },
    { seq: 13, type: 'tool/call', data: { turn: 3, name: 'document_render', arguments: '{}' } },
    { seq: 14, type: 'assistant/message', data: { turn: 3, message: { content: '第三轮最终答复：按新模板交付。' } } },
  ]
  const evidence = listSessionEvidence(events)
  assert.equal(evidence.total, 3)
  assert.equal(evidence.completed, 3)
  assert.deepEqual(evidence.turns.map((turn) => turn.turn), [1, 2, 3])
  assert.deepEqual(evidence.turns[0].users, ['第一轮要求', '补充要求：保留原始数字'])
  assert.deepEqual(evidence.turns[0].toolSequence, ['write', 'office_render', 'write'])
  assert.deepEqual(evidence.turns[1].users, [])
  assert.match(evidence.turns[1].final, /通知轮最终成果/)
  assert.equal(listSessionTurns(events).turns.find((turn) => turn.turn === 2).user, '')

  const formatted = formatSessionEvidence(evidence.turns, { maxChars: 16000 })
  assert.equal(formatted.truncated, false)
  assert.deepEqual(formatted.turns, [1, 2, 3])
  assert.match(formatted.text, /补充要求：保留原始数字/)
  assert.match(formatted.text, /第三轮纠正/)
  assert.match(formatted.text, /第三轮最终答复/)
  assert.match(formatted.text, /工具：write → office_render → write/)
  assert.match(formatted.text, /【第 3 轮】/)
  assert.doesNotMatch(formatted.text, /background job/)

  const excerpt = buildSkillExcerpt({ events, scope: 'turns', turns: '1-3' })
  assert.deepEqual(excerpt.usedTurns, [1, 2, 3])
  assert.equal(excerpt.evidenceTruncated, false)
  assert.match(excerpt.evidenceText, /补充要求：保留原始数字/)
  assert.match(excerpt.evidenceText, /第三轮最终答复/)
  assert.match(excerpt.evidenceText, /【第 1 轮】/)

  const compressed = formatSessionEvidence(evidence.turns, { maxChars: 300 })
  assert.equal(compressed.truncated, true)
  assert.deepEqual(compressed.turns, [1, 2, 3])
  assert.match(compressed.text, /【第 1 轮】/)
  assert.match(compressed.text, /【第 3 轮】/)
})

test('candidate scan retries invalid JSON, validates turns and separates skill candidates', async () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '把报告中的公式改成 Unicode 并导出 Word' } },
    { seq: 3, type: 'tool/call', data: { turn: 1, name: 'write', arguments: '{}' } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: '已改好公式并导出 Word。' } } },
    { seq: 5, type: 'turn/start', data: { turn: 2 } },
    { seq: 6, type: 'user/message', data: { content: '不要保留 LaTeX 源码，按上次的公式排版方式处理' } },
    { seq: 7, type: 'assistant/message', data: { turn: 2, message: { content: '已统一为 Unicode 公式，并重新导出。' } } },
  ]
  const evidence = listSessionEvidence(events)
  const prompts = []
  const requests = []
  const llm = {
    stream(options) {
      requests.push(options)
      prompts.push(options.messages[0].content[0].text)
      return (async function* () {
        if (prompts.length === 1) {
          yield { type: 'text-delta', text: '{"candidates": [broken' }
          yield { type: 'usage', usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 } }
        } else {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              skills: [
                {
                  title: 'Word 公式乱码修复', summary: '把公式整理为 Unicode 并导出可读文档',
                  trigger: 'Word 公式显示为源码时', kind: 'skill', usedTurns: [1, 2, 99],
                  evidence: '用户要求改公式，后续确认不要 LaTeX 源码', confidence: 1.4,
                },
                { title: 'Word 公式乱码修复', summary: '重复候选', kind: 'skill', usedTurns: [1] },
                { title: '缺少轮次', summary: '不应保留', kind: 'skill', usedTurns: [99] },
                { title: '只有一次性结果', summary: '一次性答题结果', kind: 'note', usedTurns: [1], evidence: '一次性输出' },
                { title: '忽略项', summary: '无关', kind: 'discard', usedTurns: [] },
                { title: '轮次区间写法', summary: '支持区间写法', kind: 'skill', usedTurns: ['1-2'], evidence: '用户确认', confidence: 0.7 },
              ],
              others: [
                { title: '纯知识摘要', summary: '知识', kind: 'note', usedTurns: [2] },
              ],
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 300, outputTokens: 80, totalTokens: 380 } }
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const result = await scanSkillCandidates({
    llm, model: { provider: 'test', model: 'stub' }, sessionTitle: '公式整理', evidence,
  })
  assert.equal(prompts.length, 2)
  assert.match(prompts[0], /【第 1 轮】/)
  assert.match(prompts[0], /【第 2 轮】/)
  assert.match(prompts[0], /不要保留 LaTeX 源码/)
  assert.match(prompts[0], /工具：write/)
  assert.match(prompts[0], /下面的证据覆盖全部 2 个已完成轮次/)
  assert.match(prompts[1], /重要修正/)
  assert.equal(requests[0].reasoningEffort, 'low')
  assert.equal(requests[0].maxTokens, 4096)
  assert.equal(requests[1].reasoningEffort, 'off')
  assert.equal(requests[1].maxTokens, 8192)
  assert.equal(result.usage.totalTokens, 500)
  assert.equal(result.model, 'test/stub')
  assert.equal(result.evidenceTruncated, false)

  const skills = result.candidates.filter((candidate) => candidate.kind === 'skill')
  const others = result.candidates.filter((candidate) => candidate.kind !== 'skill')
  assert.deepEqual(skills.map((candidate) => candidate.title), ['Word 公式乱码修复', '轮次区间写法'])
  assert.deepEqual(skills[0].usedTurns, [1, 2])
  assert.equal(skills[0].confidence, 1)
  assert.deepEqual(skills[1].usedTurns, [1, 2])
  assert.deepEqual(others.map((candidate) => [candidate.kind, candidate.title]), [
    ['note', '只有一次性结果'], ['discard', '忽略项'], ['note', '纯知识摘要'],
  ])
  assert.deepEqual(result.candidates.map((candidate) => candidate.id), ['cand-1', 'cand-2', 'cand-3', 'cand-4', 'cand-5'])
})

test('candidate scan caps candidate counts and returns nothing without evidence or model', async () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '整理一份季度复盘报告' } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '已整理季度复盘报告。' } } },
  ]
  const evidence = listSessionEvidence(events)
  const model = { provider: 'test', model: 'stub' }
  const skills = Array.from({ length: 7 }, (_, index) => ({
    title: `能力${index + 1}`, summary: '可迁移能力', kind: 'skill', usedTurns: [1], evidence: '用户确认',
  }))
  const others = Array.from({ length: 4 }, (_, index) => ({
    title: `其他${index + 1}`, summary: '一次性内容', kind: index % 2 ? 'discard' : 'note', usedTurns: [1],
  }))
  const llm = {
    stream() {
      return (async function* () {
        yield { type: 'text-delta', text: JSON.stringify({ candidates: [...skills, ...others] }) }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const result = await scanSkillCandidates({ llm, model, evidence })
  assert.equal(result.candidates.filter((candidate) => candidate.kind === 'skill').length, 5)
  assert.equal(result.candidates.filter((candidate) => candidate.kind !== 'skill').length, 3)
  assert.equal(result.candidates.length, 8)

  assert.equal(await scanSkillCandidates({ llm: null, model: null, evidence }), undefined)
  const empty = await scanSkillCandidates({ llm, model, evidence: listSessionEvidence([]) })
  assert.deepEqual(empty.candidates, [])
  assert.equal(empty.usage.totalTokens, 0)
  assert.equal(empty.evidenceChars, 0)
})

test('candidate scan retries reasoning-only output and keeps usage from both attempts', async () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '把报告里的公式统一成 Unicode 并导出 Word' } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '已统一公式并导出 Word。' } } },
  ]
  const evidence = listSessionEvidence(events)
  const model = { provider: 'test', model: 'stub' }
  const prompts = []
  const requests = []
  const llm = {
    stream(options) {
      requests.push(options)
      prompts.push(options.messages[0].content[0].text)
      return (async function* () {
        if (requests.length === 1) {
          yield { type: 'reasoning-delta', index: 0, text: 'reasoning only' }
          yield { type: 'usage', usage: { inputTokens: 1200, outputTokens: 1800, totalTokens: 3000 } }
          yield { type: 'finish', reason: { kind: 'max-tokens', maxTokens: 4096 } }
        } else {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              candidates: [{
                title: '报告公式规范化', summary: '把公式统一为可读 Unicode 并导出 Word',
                kind: 'skill', usedTurns: [1], evidence: '用户明确要求并确认',
              }],
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 1000, outputTokens: 250, totalTokens: 1250 } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        }
      })()
    },
  }
  const result = await scanSkillCandidates({ llm, model, evidence })
  assert.equal(requests.length, 2)
  assert.equal(requests[0].reasoningEffort, 'low')
  assert.equal(requests[0].maxTokens, 4096)
  assert.equal(requests[1].reasoningEffort, 'off')
  assert.equal(requests[1].maxTokens, 8192)
  assert.match(prompts[1], /输出额度/)
  assert.match(prompts[1], /重要修正/)
  assert.equal(result.usage.totalTokens, 4250)
  assert.equal(result.candidates[0].title, '报告公式规范化')

  const failing = {
    stream() {
      return (async function* () {
        yield { type: 'reasoning-delta', index: 0, text: 'still reasoning' }
        yield { type: 'usage', usage: { inputTokens: 1000, outputTokens: 1800, totalTokens: 2800 } }
        yield { type: 'finish', reason: { kind: 'max-tokens', maxTokens: 4096 } }
      })()
    },
  }
  await assert.rejects(
    () => scanSkillCandidates({ llm: failing, model, evidence }),
    (error) => error.code === 'MODEL_OUTPUT_TRUNCATED'
      && /输出上限/.test(error.message)
      && error.usage.totalTokens === 5600,
  )
})

test('skill scoping selects relevant turns or requested turns', () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '帮我准备季度复盘报告' } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
      { type: 'reasoning', text: 'hidden reasoning about quarterly report' },
      { type: 'text', text: '先收集数据，再按模板生成季度复盘报告。' },
    ] } } },
    { seq: 4, type: 'turn/start', data: { turn: 2 } },
    { seq: 5, type: 'user/message', data: { content: '把按钮放到工具栏右边' } },
    { seq: 6, type: 'assistant/message', data: { turn: 2, message: { content: '可以放在完全权限右侧，并保留间距。' } } },
    { seq: 7, type: 'turn/start', data: { turn: 3 } },
    { seq: 8, type: 'user/message', data: { content: '把季度复盘流程整理成 SOP' } },
    { seq: 9, type: 'assistant/message', data: { turn: 3, message: { content: '步骤一收集数据，步骤二核对数字，步骤三生成 PPT。' } } },
  ]
  const terms = focusSearchTerms('根据本会话中关于“季度复盘”的内容')
  assert.ok(terms.includes('季度'))
  assert.ok(terms.includes('复盘'))
  assert.ok(!terms.includes('本会话'))

  const related = buildSkillExcerpt({
    events, scope: 'related', focus: '根据本会话中关于“季度复盘”的内容',
    constraints: '不要包含具体业务数字', strict: true, workspace: 'C:\\work',
  })
  assert.deepEqual(related.usedTurns, [1, 3])
  assert.match(related.goal, /季度复盘报告/)
  assert.match(related.goal, /SOP/)
  assert.equal(related.focus, '根据本会话中关于“季度复盘”的内容')
  assert.equal(related.constraints, '不要包含具体业务数字')
  assert.equal(related.strict, true)
  assert.doesNotMatch(related.transcript, /hidden reasoning/)
  assert.doesNotMatch(related.transcript, /工具栏/)

  const latest = buildSkillExcerpt({ events, scope: 'latest' })
  assert.deepEqual(latest.usedTurns, [3])
  assert.match(latest.finalText, /步骤一收集数据/)
  assert.doesNotMatch(latest.finalText, /季度复盘报告/)

  const onlySecond = buildSkillExcerpt({ events, scope: 'turns', turns: '2', strict: false })
  assert.deepEqual(onlySecond.usedTurns, [2])
  assert.match(onlySecond.goal, /工具栏/)
  assert.equal(onlySecond.strict, false)
  assert.deepEqual(parseTurnSpec('2,4-5'), [2, 4, 5])

  assert.throws(
    () => buildSkillExcerpt({ events, scope: 'related', focus: '根据本会话中关于“火星基地建设”的内容' }),
    (error) => error.code === 'NO_RELEVANT_CONTENT',
  )
  assert.throws(
    () => buildSkillExcerpt({ events, scope: 'turns', turns: '9' }),
    (error) => error.code === 'NO_MATCHING_TURNS',
  )
  assert.throws(() => parseTurnSpec('2;abc'), (error) => error.code === 'INVALID_TURNS')

  const defaultScope = buildSkillExcerpt({ events })
  assert.equal(defaultScope.scope, 'latest')
  assert.deepEqual(defaultScope.usedTurns, [3])
  const constraintsOnly = buildSkillExcerpt({ events, scope: 'latest', constraints: '关于季度复盘' })
  assert.deepEqual(constraintsOnly.usedTurns, [3], 'constraints do not select turns')
  assert.throws(
    () => buildSkillExcerpt({ events, scope: 'related' }),
    (error) => error.code === 'SCOPE_REQUIRES_FOCUS' && error.status === 400,
  )

  const outline = listSessionTurns(events)
  assert.equal(outline.total, 3)
  assert.equal(outline.completed, 3)
  assert.equal(outline.truncated, false)
  assert.deepEqual(outline.turns.map((turn) => turn.turn), [1, 2, 3])
  assert.match(outline.turns[2].user, /季度复盘流程/)
  assert.match(outline.turns[2].final, /步骤一收集数据/)
  assert.doesNotMatch(JSON.stringify(outline), /hidden reasoning/)

  const withPendingTurn = [
    ...events,
    { seq: 10, type: 'turn/start', data: { turn: 4 } },
    { seq: 11, type: 'user/message', data: { content: '这一轮还没完成' } },
  ]
  const partial = listSessionTurns(withPendingTurn)
  assert.equal(partial.total, 4)
  assert.equal(partial.completed, 3)
  assert.deepEqual(partial.turns.map((turn) => turn.turn), [1, 2, 3])
  const partialLatest = buildSkillExcerpt({ events: withPendingTurn, scope: 'latest' })
  assert.deepEqual(partialLatest.usedTurns, [3])
  assert.equal(partialLatest.totalTurns, 4)
})

test('local fallback names describe the outcome instead of copying short user fragments', () => {
  const formula = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '有乱码' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
        { type: 'text', text: '确实是公式里的 LaTeX 标记没有被预览器渲染。已修正：所有公式改成纯 Unicode 文本，去掉行尾硬换行。' },
      ] } } },
    ],
    title: '油猴自动完成课程与题库获取',
  })
  const skill = localSkill(formula)
  assert.match(skill.title, /公式乱码修复/)
  assert.notEqual(skill.title, '有乱码')
  assert.match(skill.summary, /^所有公式改成纯 Unicode 文本/)
  assert.doesNotMatch(skill.summary, /^公式乱码修复：/)
  assert.doesNotMatch(skill.summary, /^确实是/)

  const sectionHeadings = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '有乱码' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
        { type: 'text', text: '# 有乱码\n\n## 适用场景\n文档公式无法显示。\n\n## 前置条件\n准备 Word 文档。\n\n## 修复步骤\n已修正：把公式改为纯 Unicode 文本。' },
      ] } } },
    ],
    title: '油猴自动完成课程与题库获取',
  })
  const sectionSkill = localSkill(sectionHeadings)
  assert.match(sectionSkill.title, /乱码修复$/)
  assert.notEqual(sectionSkill.title, '前置条件')

  const data = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: 'E样为296' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
        { type: 'text', text: '已按 E样＝296 mV 更正原始数据，并重新计算、更新两份 Word 文档和报告。' },
      ] } } },
    ],
    title: '根据图片完成五六部分并输出Word',
  })
  const dataSkill = localSkill(data)
  assert.match(dataSkill.title, /E 样数据校正/)
  assert.notEqual(dataSkill.title, 'E样为296')
})

test('local extraction costs zero model tokens', () => {
  const excerpt = buildExcerpt({
    events: [
      { seq: 1, type: 'user/message', data: { content: '总结本季度销售数据并输出周报' } },
      { seq: 2, type: 'assistant/message', data: { message: { content: '## 结论\n本季度销售额增长 12%。建议下周继续跟进重点客户。' } } },
    ],
    workspace: 'C:\\work',
  })
  const note = localNote(excerpt)
  assert.equal(note.generator, 'extractive')
  assert.equal(note.usage.totalTokens, 0)
  assert.match(note.content, /本季度销售额增长/)
  assert.ok(note.category === 'report' || note.category === 'data')
  const skill = localSkill(excerpt)
  assert.equal(skill.usage.totalTokens, 0)
  assert.match(skill.content, /## 操作步骤/)
  assert.ok(note.title.length > 0)
})

test('model refinement is bounded and falls back locally on failure', async () => {
  const excerpt = buildExcerpt({
    events: [
      { seq: 1, type: 'user/message', data: { content: '写一个自动化周报流程' } },
      { seq: 2, type: 'assistant/message', data: { message: { content: '# 周报流程\n1. 收集数据\n2. 生成报表\n3. 发送确认' } } },
    ],
  })
  const model = { provider: 'test', model: 'stub' }
  const successLlm = {
    stream() {
      return (async function* () {
        const payload = {
          title: '自动化周报流程', summary: '收集数据后生成周报并发送确认',
          category: 'workflow', tags: ['周报', '自动化'], whenToUse: '每周整理数据并产出周报时',
          keySkills: ['数据汇总', '周报生成', '结果校验'],
          content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。\n\n## 验证\n核对数据完整性。',
        }
        yield { type: 'text-delta', text: JSON.stringify(payload) }
        yield { type: 'usage', usage: { inputTokens: 123, outputTokens: 45, totalTokens: 168 } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const refined = await generateArtifact({ kind: 'skill', excerpt, llm: successLlm, model })
  assert.equal(refined.generator, 'model')
  assert.equal(refined.usage.totalTokens, 168)
  assert.equal(refined.category, 'workflow')
  assert.ok(refined.tags.includes('周报'))
  assert.match(refined.content, /## 步骤/)
  assert.deepEqual(refined.keySkills, ['数据汇总', '周报生成', '结果校验'])

  const failingLlm = {
    stream() {
      return (async function* () {
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'TEST', message: 'provider down' } } }
      })()
    },
  }
  const fallback = await generateArtifact({ kind: 'skill', excerpt, llm: failingLlm, model })
  assert.equal(fallback.generator, 'extractive')
  assert.equal(fallback.usage.totalTokens, 0)
  assert.match(fallback.generationNote, /降级/)

  const localOnly = await generateArtifact({ kind: 'note', useModel: false, excerpt, llm: successLlm, model })
  assert.equal(localOnly.generator, 'extractive')
  assert.equal(localOnly.usage.totalTokens, 0)
})

test('Skill prompt carries focus, constraints, strictness and scoped turns', async () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '总结季度复盘流程' } },
    { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '# 季度复盘\n收集数据，核对数字，再生成 PPT。' } } },
  ]
  const excerpt = buildSkillExcerpt({
    events, scope: 'related', focus: '根据本会话中关于“季度复盘”的内容',
    constraints: '不要包含具体业务数字', strict: true,
  })
  let captured
  const llm = {
    stream(options) {
      captured = options
      return (async function* () {
        const payload = {
          title: '季度复盘流程', summary: '按步骤完成季度复盘', category: 'workflow',
          tags: ['季度', '复盘'], whenToUse: '季度结束时',
          keySkills: ['数据汇总', '复盘分析', 'PPT 输出'],
          content: '# 季度复盘流程\n\n## 适用场景\n季度结束时。\n\n## 步骤\n1. 收集数据。\n2. 核对并生成 PPT。',
        }
        yield { type: 'text-delta', text: JSON.stringify(payload) }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  await generateArtifact({ kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' } })
  const prompt = captured.messages[0].content[0].text
  assert.match(prompt, /本次提炼要求/)
  assert.match(prompt, /季度复盘/)
  assert.match(prompt, /不要包含具体业务数字/)
  assert.match(prompt, /严格依据/)
  assert.match(prompt, /第 1 轮/)
  assert.match(prompt, /keySkills/)
  assert.match(prompt, /范围约束/)
  assert.match(prompt, /局部修复或支线/)
  assert.equal(captured.maxTokens, 12288)
  assert.equal(captured.reasoningEffort, 'high')
})

test('Skill prompt includes whole-session evidence and later user corrections', async () => {
  const events = [
    { seq: 1, type: 'turn/start', data: { turn: 1 } },
    { seq: 2, type: 'user/message', data: { content: '先按旧模板生成报告' } },
    { seq: 3, type: 'tool/call', data: { turn: 1, name: 'write', arguments: '{"path":"C:\\\\work\\\\old.docx"}' } },
    { seq: 4, type: 'assistant/message', data: { turn: 1, message: { content: '已按旧模板生成报告。' } } },
    { seq: 5, type: 'turn/start', data: { turn: 2 } },
    { seq: 6, type: 'user/message', data: { content: '不要用旧模板，改为先核验数据再导出' } },
    { seq: 7, type: 'tool/call', data: { turn: 2, name: 'read', arguments: '{}' } },
    { seq: 8, type: 'tool/call', data: { turn: 2, name: 'document_render', arguments: '{}' } },
    { seq: 9, type: 'assistant/message', data: { turn: 2, message: { content: '已改为先核验数据，再导出最终报告。' } } },
  ]
  const excerpt = buildSkillExcerpt({ events, scope: 'turns', turns: '1-2' })
  let captured
  const llm = {
    stream(options) {
      captured = options
      return (async function* () {
        const payload = {
          title: '报告数据核验与导出', summary: '先核验数据再导出可交付报告', category: 'workflow',
          tags: ['报告', '核验'], whenToUse: '生成正式报告时',
          keySkills: ['数据核验', '报告导出', '版本检查'],
          content: '# 报告数据核验与导出\n\n## 适用场景\n生成正式报告时。\n\n## 步骤\n1. 核验数据。\n2. 导出报告。\n\n## 验证\n核对最终版本。',
        }
        yield { type: 'text-delta', text: JSON.stringify(payload) }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  await generateArtifact({ kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' } })
  const prompt = captured.messages[0].content[0].text
  assert.match(prompt, /按轮次列出全部所选证据/)
  assert.match(prompt, /【第 1 轮】/)
  assert.match(prompt, /【第 2 轮】/)
  assert.match(prompt, /不要用旧模板/)
  assert.match(prompt, /工具：write/)
  assert.match(prompt, /工具：read → document_render/)
  assert.match(prompt, /多轮证据/)
  assert.match(prompt, /不要只依据最后一轮/)
  assert.doesNotMatch(prompt, /最近对话：/)
})

test('model output is retried on invalid JSON and weak names are refined', async () => {
  const excerpt = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '有乱码' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
        { type: 'text', text: '已修正：所有公式改成纯 Unicode 文本。' },
      ] } } },
    ],
  })
  const calls = []
  const validWeak = {
    title: '有乱码', summary: '确实是公式乱码，已修正。', category: 'docs', tags: ['公式'],
    whenToUse: '遇到 Word 公式乱码时',
    keySkills: ['公式显示修复', 'LaTeX 转 Unicode'],
    content: '# 修复公式乱码\n\n## 步骤\n1. 把 LaTeX 公式改为 Unicode 文本。\n2. 重新打开文档检查显示。\n\n## 注意\n公式必须可读。',
  }
  const llm = {
    stream(options) {
      calls.push(options)
      const prompt = options.messages[0].content[0].text
      return (async function* () {
        if (prompt.includes('重写名称')) {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              title: '公式乱码修复', summary: '修复 Word 公式乱码，并输出可读的 Unicode 文本。',
              keySkills: ['公式显示修复', 'LaTeX 转 Unicode', 'Word/WPS 排版导出'],
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 50, outputTokens: 20, totalTokens: 70 } }
        } else if (!prompt.includes('重要修正')) {
          // Raw unescaped LaTeX commands such as \sqrt are not valid JSON escapes.
          yield { type: 'text-delta', text: '{"title":"有乱码","summary":"确实是公式乱码","category":"docs","content":"# 修复公式乱码\\n\\n步骤：改成 Unicode；原式 \\sqrt{2} 无法解析"}' }
          yield { type: 'usage', usage: { inputTokens: 100, outputTokens: 30, totalTokens: 130 } }
        } else {
          yield { type: 'text-delta', text: JSON.stringify(validWeak) }
          yield { type: 'usage', usage: { inputTokens: 120, outputTokens: 40, totalTokens: 160 } }
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const result = await generateArtifact({ kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' } })
  assert.equal(result.generator, 'model')
  assert.equal(result.title, '公式乱码修复')
  assert.match(result.summary, /^修复 Word 公式乱码/)
  assert.deepEqual(result.keySkills, ['公式显示修复', 'LaTeX 转 Unicode', 'Word/WPS 排版导出'])
  assert.equal(result.usage.totalTokens, 360)
  assert.match(result.generationNote, /格式重试/)
  assert.match(result.generationNote, /名称与能力信息已优化/)
  assert.equal(calls.length, 3)
})

test('Skill generation retries reasoning-only output with reduced effort and a larger cap', async () => {
  const excerpt = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '写一个自动化周报流程' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '# 周报流程\n1. 收集数据\n2. 生成报表\n3. 发送确认' } } },
    ],
  })
  const calls = []
  const llm = {
    stream(options) {
      calls.push(options)
      return (async function* () {
        if (calls.length === 1) {
          yield { type: 'reasoning-delta', index: 0, text: 'long reasoning pass' }
          yield { type: 'usage', usage: { inputTokens: 3000, outputTokens: 4000, totalTokens: 7000 } }
          yield { type: 'finish', reason: { kind: 'max-tokens', maxTokens: 12288 } }
        } else {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              title: '自动化周报流程', summary: '收集数据后生成周报并发送确认', category: 'workflow',
              tags: ['周报', '自动化'], whenToUse: '每周整理数据并产出周报时',
              keySkills: ['数据汇总', '周报生成', '结果校验'],
              content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。\n\n## 验证\n核对数据完整性。',
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 3200, outputTokens: 500, totalTokens: 3700 } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        }
      })()
    },
  }
  const result = await generateArtifact({ kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' } })
  assert.equal(calls.length, 2)
  assert.equal(calls[0].reasoningEffort, 'high')
  assert.equal(calls[0].maxTokens, 12288)
  assert.equal(calls[1].reasoningEffort, 'off')
  assert.equal(calls[1].maxTokens, 16384)
  assert.equal(result.generator, 'model')
  assert.equal(result.usage.totalTokens, 10700)
  assert.match(result.generationNote, /含 1 次额度重试/)
})

test('model calls respect advertised reasoning levels and fall back when support is rejected', async () => {
  const model = { provider: 'test', model: 'stub' }
  const seen = []
  const makeLlm = ({ efforts, failEffort = false } = {}) => ({
    ...(efforts === undefined
      ? {}
      : {
        async resolveModelInfo() {
          if (efforts === null) return {}
          return { reasoning: { efforts: efforts.map((id) => ({ id })), defaultEffort: 'high' } }
        },
      }),
    stream(options) {
      seen.push(options)
      return (async function* () {
        if (failEffort && options.reasoningEffort) {
          yield { type: 'finish', reason: { kind: 'error', failure: { code: 'UNSUPPORTED_REASONING_EFFORT', message: 'unsupported' } } }
          return
        }
        yield { type: 'text-delta', text: '{"ok":true}' }
        yield { type: 'usage', usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  })
  const run = (llm, reasoningPreference) => streamModel({
    llm, model, system: 's', prompt: 'p', maxTokens: 100, reasoningPreference,
  })

  await run(makeLlm({ efforts: ['off', 'high'] }), ['low', 'off'])
  assert.equal(seen.at(-1).reasoningEffort, 'off')

  await run(makeLlm({ efforts: null }), ['low', 'off'])
  assert.equal('reasoningEffort' in seen.at(-1), false)

  const unsupported = makeLlm({ failEffort: true })
  await run(unsupported, ['low', 'off'])
  assert.equal(seen.at(-2).reasoningEffort, 'low')
  assert.equal('reasoningEffort' in seen.at(-1), false)

  await run(makeLlm({ efforts: ['high', 'max'] }), ['low', 'off'])
  assert.equal(seen.at(-1).reasoningEffort, 'high')
})

test('reasoning-only responses are reported as empty or truncated instead of a generic failure', async () => {
  const model = { provider: 'test', model: 'stub' }
  const makeLlm = (finishKind) => ({
    stream() {
      return (async function* () {
        yield { type: 'reasoning-delta', index: 0, text: 'only reasoning' }
        yield { type: 'usage', usage: { inputTokens: 100, outputTokens: 200, totalTokens: 300 } }
        yield { type: 'finish', reason: finishKind === 'max-tokens' ? { kind: 'max-tokens', maxTokens: 4096 } : { kind: 'stop' } }
      })()
    },
  })
  await assert.rejects(
    () => streamModel({ llm: makeLlm('stop'), model, system: 's', prompt: 'p', maxTokens: 4096 }),
    (error) => error.code === 'MODEL_OUTPUT_EMPTY'
      && /只返回了推理内容/.test(error.message)
      && error.usage.totalTokens === 300,
  )
  await assert.rejects(
    () => streamModel({ llm: makeLlm('max-tokens'), model, system: 's', prompt: 'p', maxTokens: 4096 }),
    (error) => error.code === 'MODEL_OUTPUT_TRUNCATED'
      && /输出上限/.test(error.message)
      && error.usage.totalTokens === 300,
  )
})

test('model output without key skills gets one focused metadata refinement', async () => {
  const excerpt = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '写一个自动化周报流程' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '# 周报流程\n1. 收集数据\n2. 生成报表\n3. 发送确认' } } },
    ],
  })
  const prompts = []
  const llm = {
    stream(options) {
      prompts.push(options.messages[0].content[0].text)
      return (async function* () {
        if (prompts.length === 1) {
          const payload = {
            title: '自动化周报流程', summary: '收集数据后生成周报并发送确认', category: 'workflow',
            tags: ['周报', '自动化'], whenToUse: '每周整理数据并产出周报时',
            content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。',
          }
          yield { type: 'text-delta', text: JSON.stringify(payload) }
          yield { type: 'usage', usage: { inputTokens: 60, outputTokens: 40, totalTokens: 100 } }
        } else {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              title: '自动化周报流程', summary: '每周自动汇总数据并生成可直接发送的周报。',
              keySkills: ['数据汇总', '周报生成', '结果校验'],
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 20, outputTokens: 10, totalTokens: 30 } }
        }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const result = await generateArtifact({ kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' } })
  assert.equal(result.generator, 'model')
  assert.deepEqual(result.keySkills, ['数据汇总', '周报生成', '结果校验'])
  assert.equal(result.usage.totalTokens, 130)
  assert.equal(prompts.length, 2)
  assert.match(prompts[1], /重写名称/)
  assert.match(prompts[1], /当前关键技能/)
  assert.match(result.generationNote, /名称与能力信息已优化/)
})

test('library store versions, verifies, searches and persists selections', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-library-test-'))
  try {
    let clock = 0
    const store = await new LibraryStore(root, { now: () => new Date(Date.UTC(2026, 11, 30, 12, 0, clock++)).toISOString() }).init()
    const note = await store.create({
      kind: 'note', title: '季度复盘', summary: '整理季度销售数据并生成复盘报告',
      keySkills: ['销售数据汇总', '趋势判断'],
      content: '## 结论\n本季度销售额增长 12%。', category: 'data', tags: ['数据'],
      sourceSessionId: 'session-a', sourceTitle: '季度复盘会话', generator: 'extractive',
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 }, workspace: 'C:\\work-a',
    })
    assert.equal(note.version, 1)
    assert.deepEqual(note.keySkills, ['销售数据汇总', '趋势判断'])
    assert.equal(note.status, 'draft')
    assert.equal(store.hasVerified('C:\\work-a'), false)
    assert.equal(store.search('销售', { workspace: 'C:\\work-a' }).length, 0)
    await assert.rejects(() => store.setSelection('session-a', note.id, true), /只能选择 Skill/)

    const verified = await store.update(note.id, { status: 'verified' })
    assert.equal(verified.item.status, 'verified')
    assert.equal(verified.changed, false)
    assert.equal(store.hasVerified('C:\\work-a'), true)
    assert.equal(store.search('销售', { workspace: 'C:\\work-a' }).length, 1)
    assert.equal(store.search('这个季度的销售总结方法', { workspace: 'C:\\work-a' }).length, 1, 'Chinese bigrams retrieve non-exact phrases')
    assert.equal(store.search('销售', { workspace: 'C:\\work-b' }).length, 1, 'global scope is visible everywhere')

    const edited = await store.update(note.id, { content: '## 结论\n本季度销售额增长 15%，新增两个客户。' }, 'manual edit')
    assert.equal(edited.changed, true)
    assert.equal(edited.item.version, 2)
    assert.equal(edited.item.versions.length, 2)

    const skill = await store.create({
      kind: 'skill', title: '周报自动化', summary: '每周自动整理数据并生成周报',
      content: '# 周报自动化\n\n1. 收集数据。\n2. 生成周报。', category: 'workflow', tags: ['自动化'],
      sourceSessionId: 'session-b', workspace: 'C:\\work-a',
      requirements: {
        focus: '根据本会话中关于“周报”的内容', constraints: '只提炼步骤', scope: 'related',
        usedTurns: [2], matchedCount: 1, strict: true,
      },
    })
    assert.ok(skill.skillName)
    assert.ok(skill.skillFile)
    assert.equal(skill.requirements.focus, '根据本会话中关于“周报”的内容')
    assert.equal(skill.requirements.constraints, '只提炼步骤')
    assert.deepEqual(skill.requirements.usedTurns, [2])
    assert.equal(skill.requirements.strict, true)
    const skillFile = await readFile(path.join(root, skill.skillFile), 'utf8')
    assert.match(skillFile, /^---\nname: /)
    await assert.rejects(() => store.setSelection('session-b', skill.id, true), /只有已验证/)
    await store.update(skill.id, { status: 'verified', scope: 'workspace' })
    assert.equal(store.search('自动化', { workspace: 'C:\\work-b' }).length, 0)
    assert.equal(store.search('自动化', { workspace: 'C:\\work-a' }).length, 1)
    await store.setSelection('session-b', skill.id, true)
    assert.deepEqual(store.selectedSkills('session-b').map((item) => item.id), [skill.id])
    await store.update(skill.id, { status: 'deprecated' })
    assert.deepEqual(store.selectedSkills('session-b'), [])

    await store.update(skill.id, { status: 'verified' })
    for (let index = 0; index < MAX_SELECTED_SKILLS; index += 1) {
      const extra = await store.create({ kind: 'skill', title: `技能 ${index}`, summary: '测试', content: `# 技能 ${index}\n\n步骤`, workspace: 'C:\\work-a' })
      await store.update(extra.id, { status: 'verified' })
      await store.setSelection('session-limit', extra.id, true)
    }
    const overflow = await store.create({ kind: 'skill', title: '超限技能', summary: '测试', content: '# 超限\n\n步骤', workspace: 'C:\\work-a' })
    await store.update(overflow.id, { status: 'verified' })
    await assert.rejects(() => store.setSelection('session-limit', overflow.id, true), /最多选择/)

    const snapshot = store.snapshot()
    assert.equal(snapshot.stats.skills, MAX_SELECTED_SKILLS + 2)
    assert.equal(snapshot.categories.length, 8)
    assert.ok(snapshot.stats.total >= 10)

    const reloaded = await new LibraryStore(root).init()
    assert.equal(reloaded.snapshot().stats.total, snapshot.stats.total)
    assert.equal(reloaded.selectedSkills('session-b').length, 0)

    await store.remove(skill.id)
    assert.equal(store.snapshot().items.some((item) => item.id === skill.id), false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('service generates a scoped Skill and persists its generation requirements', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-service-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const events = [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '写一个自动化周报流程' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '# 周报流程\n1. 收集数据\n2. 生成报表\n3. 发送确认' } } },
    ]
    const live = {
      header: { cwd: 'C:\\work' },
      snapshotEvents: () => events,
      requestHeader: () => ({ config: { provider: 'test', model: 'stub' } }),
    }
    let captured
    const llm = {
      stream(options) {
        captured = options
        return (async function* () {
          const payload = {
            title: '自动化周报流程', summary: '收集数据后生成周报并发送确认', category: 'workflow',
            tags: ['周报', '自动化'], whenToUse: '每周整理数据并产出周报时',
            keySkills: ['数据汇总', '周报生成', '结果校验'],
            content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。\n\n## 验证\n核对数据完整性。',
          }
          yield { type: 'text-delta', text: JSON.stringify(payload) }
          yield { type: 'usage', usage: { inputTokens: 200, outputTokens: 50, totalTokens: 250 } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    }
    const ctx = {
      get(name) {
        if (name === 'sessions') return { get: (id) => (id === 'session-test' ? live : undefined) }
        if (name === 'llm') return llm
        return undefined
      },
    }
    const service = new LibraryService({ ctx, store, ready: Promise.resolve(store) })
    const result = await service.generate({
      sessionId: 'session-test', kind: 'skill', sourceScope: 'related',
      focus: '根据本会话中关于“周报流程”的内容', constraints: '只提炼步骤', strict: true,
    })
    assert.equal(result.item.kind, 'skill')
    assert.equal(result.item.generator, 'model')
    assert.equal(result.item.requirements.focus, '根据本会话中关于“周报流程”的内容')
    assert.equal(result.item.requirements.constraints, '只提炼步骤')
    assert.deepEqual(result.item.requirements.usedTurns, [1])
    assert.equal(result.item.requirements.totalTurns, 1)
    assert.equal(result.item.requirements.strict, true)
    assert.equal(result.item.usage.totalTokens, 250)
    assert.deepEqual(result.item.keySkills, ['数据汇总', '周报生成', '结果校验'])
    assert.match(captured.messages[0].content[0].text, /只提炼步骤/)
    assert.equal(store.snapshot().items.length, 1)

    await assert.rejects(
      () => service.generate({
        sessionId: 'session-test', kind: 'skill', sourceScope: 'related',
        focus: '根据本会话中关于“火星基地建设”的内容',
      }),
      (error) => error.code === 'NO_RELEVANT_CONTENT' && error.status === 422,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('scope outline and preview expose exact turns and flag ignored constraints', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-scope-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const events = [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '帮我准备季度复盘报告' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '先收集数据，再按模板生成季度复盘报告。' } } },
      { seq: 4, type: 'turn/start', data: { turn: 2 } },
      { seq: 5, type: 'user/message', data: { content: '帮我把 Word 公式改成 Unicode' } },
      { seq: 6, type: 'assistant/message', data: { turn: 2, message: { content: '已修正：把公式改成 Unicode 文本。' } } },
      { seq: 7, type: 'turn/start', data: { turn: 3 } },
      { seq: 8, type: 'user/message', data: { content: '把按钮放到工具栏右边' } },
      { seq: 9, type: 'assistant/message', data: { turn: 3, message: { content: '可以放在完全权限右侧，并保留间距。' } } },
    ]
    const live = {
      header: { cwd: 'C:\\work' },
      snapshotEvents: () => events,
      requestHeader: () => ({ config: { provider: 'test', model: 'stub' } }),
    }
    const ctx = {
      get(name) {
        if (name === 'sessions') return { get: (id) => (id === 'session-scope' ? live : undefined) }
        return undefined
      },
    }
    const service = new LibraryService({ ctx, store, ready: Promise.resolve(store) })

    const outline = await service.outlineSession('session-scope')
    assert.equal(outline.total, 3)
    assert.deepEqual(outline.turns.map((turn) => turn.turn), [1, 2, 3])
    assert.match(outline.turns[0].user, /季度复盘/)
    assert.match(outline.turns[2].final, /完全权限右侧/)

    const latest = await service.previewSkillScope({
      sessionId: 'session-scope', sourceScope: 'latest', focus: '', constraints: '关于季度复盘的内容',
    })
    assert.equal(latest.scope, 'latest')
    assert.deepEqual(latest.usedTurns, [3])
    assert.equal(latest.totalTurns, 3)
    assert.deepEqual(latest.previews.map((turn) => turn.turn), [3])
    assert.ok(latest.warnings.some((warning) => /限制只约束写法/.test(warning)))
    assert.equal(latest.hasUsableContent, true)

    const focusWithLatest = await service.previewSkillScope({
      sessionId: 'session-scope', sourceScope: 'latest', focus: '季度复盘',
    })
    assert.deepEqual(focusWithLatest.usedTurns, [3])
    assert.ok(focusWithLatest.warnings.some((warning) => /主题描述只用于提炼/.test(warning)))

    const related = await service.previewSkillScope({
      sessionId: 'session-scope', sourceScope: 'related', focus: '根据本会话中关于“季度复盘”的内容',
    })
    assert.deepEqual(related.usedTurns, [1])
    assert.equal(related.matchedCount, 1)
    assert.equal(related.previews[0].turn, 1)
    assert.equal(related.warnings.length, 0)

    const manual = await service.previewSkillScope({
      sessionId: 'session-scope', sourceScope: 'turns', turns: '2',
    })
    assert.deepEqual(manual.usedTurns, [2])
    assert.equal(manual.totalTurns, 3)

    const manualWithFocus = await service.previewSkillScope({
      sessionId: 'session-scope', sourceScope: 'turns', turns: '2', focus: 'Word 公式改成 Unicode',
    })
    assert.deepEqual(manualWithFocus.usedTurns, [2])
    assert.equal(manualWithFocus.warnings.length, 0)

    await assert.rejects(
      () => service.generate({ sessionId: 'session-scope', kind: 'skill', sourceScope: 'related' }),
      (error) => error.code === 'SCOPE_REQUIRES_FOCUS' && error.status === 400,
    )
    await assert.rejects(
      () => service.previewSkillScope({ sessionId: 'session-scope', sourceScope: 'related' }),
      (error) => error.code === 'SCOPE_REQUIRES_FOCUS',
    )
    await assert.rejects(
      () => service.previewSkillScope({ sessionId: 'session-scope', sourceScope: 'turns', turns: '9' }),
      (error) => error.code === 'NO_MATCHING_TURNS',
    )
    assert.equal(store.snapshot().items.length, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('service scans candidates without writing artifacts, caches by content and honors force', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-scan-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const events = [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '把报告公式改成 Unicode 并导出 Word' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: '已统一公式并导出 Word。' } } },
    ]
    const live = {
      header: { cwd: 'C:\\work' },
      snapshotEvents: () => events,
      requestHeader: () => ({ config: { provider: 'test', model: 'stub' } }),
    }
    const calls = []
    const llm = {
      stream(options) {
        calls.push(options)
        return (async function* () {
          const payload = {
            candidates: [
              {
                title: '报告公式规范化', summary: '把公式整理为可读 Unicode 并导出 Word',
                trigger: '报告公式显示异常时', kind: 'skill', usedTurns: [1],
                evidence: '用户明确要求改为 Unicode',
              },
              { title: '一次性交付记录', summary: '记录本次文档输出', kind: 'note', usedTurns: [1], evidence: '一次性产物' },
            ],
          }
          yield { type: 'text-delta', text: JSON.stringify(payload) }
          yield { type: 'usage', usage: { inputTokens: 120, outputTokens: 40, totalTokens: 160 } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    }
    const ctx = {
      get(name) {
        if (name === 'sessions') return { get: (id) => (id === 'session-scan' ? live : undefined) }
        if (name === 'llm') return llm
        return undefined
      },
    }
    const service = new LibraryService({ ctx, store, ready: Promise.resolve(store) })
    const first = await service.scanCandidates('session-scan')
    assert.equal(first.cached, false)
    assert.equal(first.totalTurns, 1)
    assert.equal(first.completedTurns, 1)
    assert.deepEqual(first.scannedTurns, [1])
    assert.deepEqual(first.candidates.map((candidate) => candidate.kind), ['skill', 'note'])
    assert.equal(first.usage.totalTokens, 160)
    assert.equal(first.model, 'test/stub')
    assert.equal(calls.length, 1)
    assert.match(calls[0].messages[0].content[0].text, /【第 1 轮】/)
    assert.equal(store.snapshot().items.length, 0)

    const cached = await service.scanCandidates('session-scan')
    assert.equal(cached.cached, true)
    assert.equal(cached.usage.totalTokens, 160)
    assert.equal(calls.length, 1)

    const forced = await service.scanCandidates('session-scan', { force: true })
    assert.equal(forced.cached, false)
    assert.equal(forced.usage.totalTokens, 160)
    assert.equal(calls.length, 2)

    events.push(
      { seq: 4, type: 'turn/start', data: { turn: 2 } },
      { seq: 5, type: 'user/message', data: { content: '再补一版 PDF' } },
      { seq: 6, type: 'assistant/message', data: { turn: 2, message: { content: '已导出 PDF。' } } },
    )
    const updated = await service.scanCandidates('session-scan')
    assert.equal(updated.cached, false)
    assert.equal(updated.totalTurns, 2)
    assert.deepEqual(updated.scannedTurns, [1, 2])
    assert.equal(calls.length, 3)
    assert.equal(store.snapshot().items.length, 0)

    const noModelCtx = {
      get(name) {
        if (name === 'sessions') return { get: (id) => (id === 'session-scan' ? live : undefined) }
        return undefined
      },
    }
    const noModelService = new LibraryService({ ctx: noModelCtx, store, ready: Promise.resolve(store) })
    await assert.rejects(
      () => noModelService.scanCandidates('session-scan'),
      (error) => error.code === 'NO_MODEL' && error.status === 409,
    )

    const emptyLive = { header: {}, snapshotEvents: () => [], requestHeader: () => ({}) }
    const emptyCtx = {
      get(name) {
        if (name === 'sessions') return { get: () => emptyLive }
        return undefined
      },
    }
    const emptyService = new LibraryService({ ctx: emptyCtx, store, ready: Promise.resolve(store) })
    const empty = await emptyService.scanCandidates('session-empty')
    assert.deepEqual(empty.candidates, [])
    assert.equal(empty.usage.totalTokens, 0)
    assert.ok(empty.warnings.some((warning) => /还没有已完成的最终答复/.test(warning)))
    assert.equal(store.snapshot().items.length, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('service reuses duplicate outcomes and refreshes metadata with accumulated usage', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-service-dedupe-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const events = [
      { seq: 1, type: 'user/message', data: { content: '写一个自动化周报流程' } },
      { seq: 2, type: 'assistant/message', data: { message: { content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。' } } },
    ]
    const live = {
      header: { cwd: 'C:\\work' },
      snapshotEvents: () => events,
      requestHeader: () => ({ config: { provider: 'test', model: 'stub' } }),
    }
    const prompts = []
    const llm = {
      stream(options) {
        const prompt = options.messages[0].content[0].text
        prompts.push(prompt)
        return (async function* () {
          if (prompt.includes('重写名称')) {
            yield {
              type: 'text-delta',
              text: JSON.stringify({
                title: '周报自动化生成', summary: '自动整理每周数据并生成周报，减少重复整理工作。',
                keySkills: ['周报生成', '数据汇总', '结果校验'],
              }),
            }
            yield { type: 'usage', usage: { inputTokens: 24, outputTokens: 16, totalTokens: 40 } }
          } else {
            const payload = {
              title: '自动化周报流程', summary: '收集数据后生成周报并发送确认', category: 'workflow',
              tags: ['周报', '自动化'], whenToUse: '每周整理数据并产出周报时',
              keySkills: ['数据汇总', '周报生成', '结果校验'],
              content: '# 自动化周报流程\n\n## 适用场景\n每周汇总数据。\n\n## 步骤\n1. 收集数据。\n2. 生成报表。\n3. 检查并发送。',
            }
            yield { type: 'text-delta', text: JSON.stringify(payload) }
            yield { type: 'usage', usage: { inputTokens: 200, outputTokens: 50, totalTokens: 250 } }
          }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    }
    const ctx = {
      get(name) {
        if (name === 'sessions') return { get: (id) => (id === 'session-test' ? live : undefined) }
        if (name === 'llm') return llm
        return undefined
      },
    }
    const service = new LibraryService({ ctx, store, ready: Promise.resolve(store) })

    const first = await service.generate({ sessionId: 'session-test', kind: 'note' })
    assert.equal(first.duplicate, false)
    assert.equal(first.generator, 'model')
    assert.equal(first.item.title, '自动化周报流程')
    assert.equal(first.item.usage.totalTokens, 250)

    const second = await service.generate({ sessionId: 'session-test', kind: 'note' })
    assert.equal(second.duplicate, true)
    assert.equal(second.item.id, first.item.id)
    assert.equal(second.usage.totalTokens, 250)
    assert.equal(store.snapshot().items.length, 1)

    const renamed = await service.renameItem(first.item.id)
    assert.equal(renamed.item.title, '周报自动化生成')
    assert.match(renamed.item.summary, /自动整理每周数据/)
    assert.deepEqual(renamed.item.keySkills, ['周报生成', '数据汇总', '结果校验'])
    assert.equal(renamed.usage.totalTokens, 40)
    assert.equal(renamed.item.usage.inputTokens, 224)
    assert.equal(renamed.item.usage.outputTokens, 66)
    assert.equal(renamed.item.usage.totalTokens, 290)
    assert.equal(renamed.item.version, 2)
    assert.equal(renamed.item.versions.at(-1).note, 'metadata refresh')
    assert.match(renamed.item.generationNote, /优化/)
    assert.equal(store.snapshot().items.length, 1)
    assert.equal(store.getItem(first.item.id).title, '周报自动化生成')
    assert.match(prompts.at(-1), /重写名称/)
    assert.equal(prompts.length, 3)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('library route defaults text artifacts to model refinement and preserves opt-out', async () => {
  const calls = []
  const service = {
    async generate(input) {
      calls.push(input)
      return { item: { id: 'art-test' }, duplicate: false }
    },
  }
  const route = createLibraryRoute(service)
  const send = (body) => route.fetch(new Request('http://127.0.0.1/api/achievement.library', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
  const defaulted = await send({ action: 'generate', sessionId: 'session-test', kind: 'note' })
  const optedOut = await send({ action: 'generate', sessionId: 'session-test', kind: 'note', useModel: false })
  assert.equal(defaulted.status, 200)
  assert.equal(optedOut.status, 200)
  assert.equal(calls[0].useModel, true)
  assert.equal(calls[1].useModel, false)
})

test('library route forwards outline and scope preview requests', async () => {
  const outlined = []
  const previewed = []
  const service = {
    async outlineSession(sessionId) {
      outlined.push(sessionId)
      return { total: 2, turns: [{ turn: 1, user: '任务', final: '结果' }] }
    },
    async previewSkillScope(input) {
      previewed.push(input)
      return { usedTurns: [2], totalTurns: 3 }
    },
  }
  const route = createLibraryRoute(service)
  const send = (body) => route.fetch(new Request('http://127.0.0.1/api/achievement.library', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
  const outlineResponse = await send({ action: 'outline', sessionId: 'session-test' })
  const previewResponse = await send({
    action: 'previewScope', sessionId: 'session-test', sessionTitle: '会话', focus: '季度复盘',
    constraints: '只提炼步骤', sourceScope: 'turns', turns: '2', strict: false,
  })
  assert.equal(outlineResponse.status, 200)
  assert.equal(previewResponse.status, 200)
  assert.deepEqual(outlined, ['session-test'])
  assert.deepEqual(previewed[0], {
    sessionId: 'session-test', sessionTitle: '会话', focus: '季度复盘',
    constraints: '只提炼步骤', sourceScope: 'turns', turns: '2', strict: false,
  })
  assert.deepEqual(await outlineResponse.json(), { total: 2, turns: [{ turn: 1, user: '任务', final: '结果' }] })
  assert.deepEqual(await previewResponse.json(), { usedTurns: [2], totalTurns: 3 })
})

test('library route forwards candidate scan requests with force and abort signal', async () => {
  const scans = []
  const service = {
    async scanCandidates(sessionId, options) {
      scans.push({ sessionId, options })
      return { sessionId, candidates: [], totalTurns: 2, completedTurns: 2 }
    },
  }
  const route = createLibraryRoute(service)
  const send = (body) => route.fetch(new Request('http://127.0.0.1/api/achievement.library', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
  const first = await send({ action: 'scanCandidates', sessionId: 'session-test' })
  const forced = await send({ action: 'scanCandidates', sessionId: 'session-test', force: true })
  assert.equal(first.status, 200)
  assert.equal(forced.status, 200)
  assert.deepEqual(scans.map((entry) => entry.sessionId), ['session-test', 'session-test'])
  assert.equal(scans[0].options.force, false)
  assert.equal(scans[1].options.force, true)
  assert.ok(scans[0].options.signal instanceof AbortSignal)
  assert.ok(scans[1].options.signal instanceof AbortSignal)
  assert.deepEqual(await first.json(), { sessionId: 'session-test', candidates: [], totalTurns: 2, completedTurns: 2 })
})

test('smart rename reopens the source session model for older local drafts', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-rename-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const draft = await store.create({
      kind: 'note', title: '有乱码', summary: '确实是公式乱码，已修正。',
      content: '## 修复结果\n所有公式改成纯 Unicode 文本，Word 中显示正常。',
      category: 'docs', tags: ['公式'], whenToUse: '遇到 Word 公式乱码时',
      sourceSessionId: 'old-session', sourceTitle: '油猴自动完成课程与题库获取',
      generator: 'extractive', usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    })
    const events = [
      { seq: 1, type: 'request/header', data: { header: { config: { provider: 'test', model: 'stub' } } } },
    ]
    let captured
    const llm = {
      stream(options) {
        captured = options
        return (async function* () {
          yield {
            type: 'text-delta',
            text: JSON.stringify({
              title: '公式乱码修复', summary: '修复 Word 公式乱码，并输出可读的 Unicode 文本。',
              keySkills: ['公式显示修复', 'LaTeX 转 Unicode'],
            }),
          }
          yield { type: 'usage', usage: { inputTokens: 24, outputTokens: 16, totalTokens: 40 } }
          yield { type: 'finish', reason: { kind: 'stop' } }
        })()
      },
    }
    const ctx = {
      get(name) {
        if (name === 'llm') return llm
        if (name === 'sessions') return { get: () => undefined }
        if (name === 'sessionData') {
          return {
            async open(id, options) {
              assert.equal(id, 'old-session')
              assert.deepEqual(options, { mode: 'read' })
              return { snapshotEvents: () => events, header: { cwd: 'C:\\old-work' } }
            },
          }
        }
        return undefined
      },
    }

    const serviceWithoutModel = new LibraryService({
      ctx: { get: (name) => (name === 'sessions' ? { get: () => undefined } : undefined) },
      store,
      ready: Promise.resolve(store),
    })
    await assert.rejects(
      () => serviceWithoutModel.renameItem(draft.id),
      (error) => error.code === 'NO_MODEL' && error.status === 409,
    )
    assert.equal(store.getItem(draft.id).title, '有乱码')

    const service = new LibraryService({ ctx, store, ready: Promise.resolve(store) })
    const renamed = await service.renameItem(draft.id)
    assert.equal(captured.provider, 'test')
    assert.equal(captured.model, 'stub')
    assert.match(captured.messages[0].content[0].text, /重写名称/)
    assert.equal(renamed.item.title, '公式乱码修复')
    assert.match(renamed.item.summary, /修复 Word 公式乱码/)
    assert.deepEqual(renamed.item.keySkills, ['公式显示修复', 'LaTeX 转 Unicode'])
    assert.equal(renamed.item.version, 2)
    assert.equal(renamed.item.usage.totalTokens, 40)
    assert.equal(renamed.item.generator, 'extractive')
    assert.match(renamed.item.generationNote, /优化/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('legacy local skills are migrated once with clear purpose and key skills', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-migration-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const oldSkillContent = (title, outcome) => [
      `# ${title}`,
      '',
      '## 适用场景',
      `当任务需要复用「${title}」的做法、结构或交付格式时使用。`,
      '',
      '## 前置条件',
      '- 使用工具：pwsh、apply_patch、present',
      '- 涉及文件：大学物理B截屏题目整理与解析.docx、水中氟化物测定实验报告_详细版.docx',
      '',
      '## 操作步骤',
      '1. 明确当前任务的目标、输入资料与约束，确认它们与来源成果一致或需要哪些调整。',
      '2. 参考以下来源成果，抽取可复用的步骤、结构或关键判断：',
      '',
      outcome,
      '',
      '3. 将一次性路径、名称和临时假设替换为当前任务的实际值。',
      '4. 按当前任务的要求重新核对输出，必要时补充证据与验证。',
      '',
      '## 验证',
      '- 输出是否满足当前任务的全部要求。',
      '',
      '## 注意',
      '- 这是从单次会话本地抽取的 Skill 草稿，未经模型精炼，也未实测。',
    ].join('\n')
    const formulaOutcome = [
      '确实是公式里的 LaTeX 标记没有被预览器渲染，显示成了源码。已修正：',
      '',
      '- **所有公式改成纯 Unicode 文本**，例如 v = dx/dt = 10t − 3',
      '- 去掉了行尾硬换行、把选项整理成了列表',
      '- 重新生成了可直接用 **Word / WPS** 打开排版的版本',
      '- 题目、答案和解析内容没有改动',
    ].join('\n')
    const dataOutcome = [
      '已按 **E样＝296 mV** 更正原始数据，并重新计算、更新两份 Word 实验报告。',
      '评价相应改为：**1.13 mg/L＜10 mg/L，氟化物指标达到 GB 8978 一级排放标准要求**。',
    ].join('\n')

    const formula = await store.create({
      kind: 'skill', title: '有乱码',
      summary: '确实是公式里的 LaTeX 标记没有被预览器渲染。已修正：所有公式改成纯 Unicode 文本…',
      content: oldSkillContent('有乱码', formulaOutcome), category: 'other',
      tags: ['研究', '文档', 'Markdown'], whenToUse: '当任务需要复用「有乱码」的做法或步骤时',
      sourceSessionId: 'old-formula', sourceTitle: '油猴自动完成课程与题库获取',
      generator: 'extractive', usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    })
    const data = await store.create({
      kind: 'skill', title: 'E样为296',
      summary: '已按 E样＝296 mV 更正原始数据，并重新计算、更新两份 Word。',
      content: oldSkillContent('E样为296', dataOutcome), category: 'other',
      tags: ['报告', '数据'], whenToUse: '当任务需要复用「E样为296」的做法或步骤时',
      sourceSessionId: 'old-data', sourceTitle: '根据图片完成五六部分并输出Word',
      generator: 'extractive', usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    })

    const service = new LibraryService({
      ctx: { get: () => undefined }, store, ready: Promise.resolve(store), autoMigrate: true,
    })
    const migrated = await service.snapshot()
    const formulaItem = migrated.items.find((item) => item.id === formula.id)
    const dataItem = migrated.items.find((item) => item.id === data.id)
    assert.equal(formulaItem.title, 'Word 文档乱码修复')
    assert.match(formulaItem.summary, /Unicode/)
    assert.match(formulaItem.summary, /题目、答案和解析内容没有改动/)
    assert.deepEqual(formulaItem.keySkills, ['LaTeX 转 Unicode', 'Word/WPS 排版导出', '公式显示修复', '换行与列表整理', '原内容保持不变'])
    assert.equal(formulaItem.version, 2)
    assert.match(formulaItem.content, /^# Word 文档乱码修复/)
    assert.match(formulaItem.whenToUse, /Word 文档乱码修复/)
    assert.equal(formulaItem.versions[0].title, '有乱码')
    assert.equal(formulaItem.versions.at(-1).note, 'metadata migration')
    assert.match(formulaItem.generationNote, /旧版本地草稿已自动回填/)

    assert.equal(dataItem.title, 'E 样数据校正')
    assert.match(dataItem.summary, /E样＝296 mV/)
    assert.doesNotMatch(dataItem.summary, /\\frac/)
    assert.deepEqual(dataItem.keySkills, ['数据更正', 'Word 报告更新', '数值重算', '浓度换算', '排放标准判定'])
    assert.equal(dataItem.version, 2)
    assert.match(dataItem.content, /^# E 样数据校正/)
    assert.equal(dataItem.versions[0].title, 'E样为296')

    const again = await service.snapshot()
    assert.equal(again.items.find((item) => item.id === formula.id).version, 2)
    assert.equal(again.items.find((item) => item.id === data.id).version, 2)

    // Simulate a card left by an earlier backfill whose summary repeated its title.
    await store.update(formula.id, { summary: `Word 文档乱码修复：${formulaItem.summary}` }, 'test setup')
    const repairService = new LibraryService({
      ctx: { get: () => undefined }, store, ready: Promise.resolve(store), autoMigrate: true,
    })
    const repaired = await repairService.snapshot()
    const repairedFormula = repaired.items.find((item) => item.id === formula.id)
    assert.equal(repairedFormula.summary, formulaItem.summary)
    assert.equal(repairedFormula.versions.at(-1).note, 'metadata cleanup')
    assert.equal((repairedFormula.generationNote.match(/旧版本地草稿已自动回填/g) || []).length, 1)
    assert.equal((await repairService.snapshot()).items.find((item) => item.id === formula.id).version, repairedFormula.version)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('failed model attempts retain consumed usage on the local fallback', async () => {
  const excerpt = buildSkillExcerpt({
    events: [
      { seq: 1, type: 'turn/start', data: { turn: 1 } },
      { seq: 2, type: 'user/message', data: { content: '有乱码' } },
      { seq: 3, type: 'assistant/message', data: { turn: 1, message: { content: [
        { type: 'text', text: '已修正：所有公式改成纯 Unicode 文本。' },
      ] } } },
    ],
  })
  let calls = 0
  const llm = {
    stream() {
      calls += 1
      return (async function* () {
        yield { type: 'text-delta', text: '{"title":"有乱码","summary":"确实是公式乱码","category":"docs","content":"# 修复公式乱码\\n\\n步骤：改成 Unicode；原式 \\sqrt{2} 无法解析"}' }
        yield { type: 'usage', usage: { inputTokens: 8, outputTokens: 3, totalTokens: 11 } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      })()
    },
  }
  const result = await generateArtifact({
    kind: 'skill', excerpt, llm, model: { provider: 'test', model: 'stub' },
  })
  assert.equal(result.generator, 'extractive')
  assert.match(result.title, /公式乱码修复/)
  assert.equal(calls, 2)
  assert.equal(result.usage.inputTokens, 16)
  assert.equal(result.usage.outputTokens, 6)
  assert.equal(result.usage.totalTokens, 22)
  assert.match(result.generationNote, /已降级/)
  assert.match(result.generationNote, /已消耗 22 tokens/)
  assert.doesNotMatch(result.generationNote, /0 模型 token/)
})

test('library tool returns compact search results and full content on get', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'achievement-tool-test-'))
  try {
    const store = await new LibraryStore(root).init()
    const created = await store.create({
      kind: 'note', title: '客户跟进方法', summary: '每周五整理重点客户并准备下一步跟进',
      keySkills: ['客户分层', '跟进节奏', '下一步动作'],
      content: '## 方法\n每周五检查客户清单并列出三个下一步动作。', category: 'workflow', tags: ['客户', '跟进'],
      workspace: 'C:\\work', scope: 'global',
    })
    await store.update(created.id, { status: 'verified' })
    const service = {
      async toolSearch(query, sessionId, limit) { return { ok: true, action: 'search', hits: store.search(query, { workspace: 'C:\\work', limit }) } },
      async toolGet(id) { return { ok: true, action: 'get', item: store.getVisible(id, 'C:\\work') } },
    }
    const tool = createLibraryTool(service)
    const found = await tool.execute({ action: 'search', query: '客户' }, { agent: { id: 'session-x' } })
    assert.equal(found.hits.length, 1)
    const searchText = tool.output.render({}, found)[0].text
    assert.match(searchText, /客户跟进方法/)
    assert.match(searchText, /关键技能：客户分层、跟进节奏、下一步动作/)
    assert.ok(searchText.length < 600, 'search results stay compact')
    const got = await tool.execute({ action: 'get', id: created.id }, { agent: { id: 'session-x' } })
    assert.match(got.item.content, /下一步动作/)
    assert.deepEqual(got.item.keySkills, ['客户分层', '跟进节奏', '下一步动作'])
    const getText = tool.output.render({}, got)[0].text
    assert.match(getText, /每周五检查客户清单/)
    assert.match(getText, /核心作用：每周五整理重点客户/)
    assert.match(getText, /关键技能：客户分层、跟进节奏、下一步动作/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('token estimate scales with Chinese and ASCII text', () => {
  assert.ok(estimateTokens('中文内容测试') >= 5)
  assert.ok(estimateTokens('a'.repeat(400)) === 100)
  assert.ok(estimateTokens('') === 0)
})
