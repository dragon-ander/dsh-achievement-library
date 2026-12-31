import { oneLine } from './text.js'

export const CATEGORIES = [
  { id: 'report', label: '写作与汇报', en: 'Writing & reporting' },
  { id: 'research', label: '研究与检索', en: 'Research & lookup' },
  { id: 'data', label: '数据分析', en: 'Data analysis' },
  { id: 'docs', label: '文档处理', en: 'Documents' },
  { id: 'design', label: '演示与设计', en: 'Slides & design' },
  { id: 'software', label: '软件与自动化', en: 'Software & automation' },
  { id: 'workflow', label: '项目与流程', en: 'Projects & workflow' },
  { id: 'other', label: '其他', en: 'Other' },
]

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id)
export const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]))

const KEYWORDS = {
  report: ['汇报', '报告', '周报', '月报', '总结', '复盘', '写作', '文案', '演讲稿', '论文', '摘要', '提纲', '报告书'],
  research: ['调研', '研究', '检索', '搜索', '资料', '文献', '查证', '对比', '综述', '采访', '资料收集', '事实核查'],
  data: ['数据分析', '统计', '表格', '指标', '趋势', '可视化', 'pivot', 'csv', 'xlsx', '回归', '清洗', '计算', '图表'],
  docs: ['文档', '排版', 'word', 'docx', 'pdf', '合同', '说明书', '校对', '转换', '合并', '拆分', '提取文本'],
  design: ['设计', '演示', 'ppt', '幻灯片', '海报', '封面', '配图', 'ui', 'ux', '原型', '视觉', '图片', '视频'],
  software: ['插件', '脚本', '代码', '开发', '接口', 'api', '自动化', '程序', 'bug', '部署', '测试', 'git', 'python', 'javascript', 'typescript', 'powershell', '命令行', '数据库', '按钮', '工具栏', '界面', '控件', '功能'],
  workflow: ['流程', '工作流', '计划', '项目管理', '清单', '检查表', '排期', '任务', '审批', '协作', '路线图', 'sop', '方案', '决策'],
}

const TAG_HINTS = [
  ['PPT', ['ppt', '幻灯片', '幻灯片']],
  ['报告', ['报告', '汇报', '复盘']],
  ['数据', ['数据', '统计', '指标', '表格']],
  ['自动化', ['自动化', '脚本', '批量']],
  ['写作', ['写作', '文案', '文章']],
  ['研究', ['调研', '研究', '资料']],
  ['文档', ['文档', 'word', 'pdf']],
  ['设计', ['设计', '演示', '海报']],
  ['编程', ['代码', '开发', '脚本', 'api', '插件']],
  ['流程', ['流程', '工作流', 'sop']],
  ['Excel', ['excel', 'xlsx', '表格']],
  ['Markdown', ['markdown', '.md']],
]

export function normalizeCategory(value, fallback = 'other') {
  const id = String(value ?? '').trim().toLowerCase()
  if (CATEGORY_IDS.includes(id)) return id
  const hit = CATEGORIES.find((c) => c.label === value || c.en.toLowerCase() === id)
  return hit ? hit.id : fallback
}

export function classifyByRules({ title = '', summary = '', content = '', toolNames = [], files = [] } = {}) {
  const weighted = [
    [String(title), 3],
    [String(summary), 2],
    [String(content), 1],
  ]
  const scores = new Map()
  for (const [category, words] of Object.entries(KEYWORDS)) {
    let score = 0
    for (const word of words) {
      const lower = word.toLowerCase()
      for (const [text, weight] of weighted) {
        const haystack = text.toLowerCase()
        if (haystack.includes(lower)) score += weight
      }
    }
    if (score > 0) scores.set(category, score)
  }

  const tools = toolNames.map((n) => String(n).toLowerCase())
  const exts = files.map((f) => String(f).toLowerCase())
  if (tools.some((t) => ['bash', 'powershell', 'run_code', 'write', 'edit', 'apply_patch'].includes(t))) {
    scores.set('software', (scores.get('software') || 0) + 1)
  }
  if (exts.some((f) => /\.(xlsx?|csv)$/i.test(f))) scores.set('data', (scores.get('data') || 0) + 3)
  if (exts.some((f) => /\.(pptx?|key)$/i.test(f))) scores.set('design', (scores.get('design') || 0) + 3)
  if (exts.some((f) => /\.(docx?|pdf|md|txt)$/i.test(f))) scores.set('docs', (scores.get('docs') || 0) + 2)
  if (exts.some((f) => /\.(py|js|ts|json|ya?ml|sh|ps1)$/i.test(f))) scores.set('software', (scores.get('software') || 0) + 2)

  let winner = 'other'
  let best = 0
  for (const category of CATEGORIES) {
    if (category.id === 'other') continue
    const score = scores.get(category.id) || 0
    if (score > best) {
      best = score
      winner = category.id
    }
  }
  return winner
}

export function inferTags({ title = '', summary = '', content = '', toolNames = [], files = [] } = {}) {
  const haystack = `${title}\n${summary}\n${content}`.toLowerCase()
  const tags = []
  for (const [tag, hints] of TAG_HINTS) {
    if (hints.some((hint) => haystack.includes(hint.toLowerCase()))) tags.push(tag)
  }
  for (const name of toolNames) {
    const lower = String(name).toLowerCase()
    if (['powerpoint', 'pptx', 'office', 'document'].some((k) => lower.includes(k))) tags.push('办公')
  }
  for (const file of files) {
    const ext = String(file).split('.').pop()?.toLowerCase()
    if (ext && ['xlsx', 'csv'].includes(ext)) tags.push('表格')
    if (ext && ['pptx'].includes(ext)) tags.push('演示')
  }
  return [...new Set(tags)].slice(0, 6)
}

export function categoryLabel(id) {
  return CATEGORY_LABELS[id] || CATEGORY_LABELS.other
}

export function colorForCategory(id) {
  switch (id) {
    case 'report': return '#4169e1'
    case 'research': return '#0e8a7d'
    case 'data': return '#9a6700'
    case 'docs': return '#8250df'
    case 'design': return '#c2410c'
    case 'software': return '#2f6feb'
    case 'workflow': return '#6f42c1'
    default: return '#6b7280'
  }
}

export function categoryOptionsText() {
  return CATEGORIES.map((c) => `${c.id}=${oneLine(c.label, 12)}`).join(', ')
}
