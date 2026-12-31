import { normalizeKeySkills, oneLine, stripMarkdown } from './text.js'

const GENERIC_SKILLS = new Set([
  '研究', '文档', '办公', 'markdown', '数据', '报告', '流程', '技能', '写作', '生成', '整理', '分析',
  '处理', '自动化', '文本', '文件', 'word', 'excel', 'ppt', 'pdf', '其他', '总结', '内容',
])

const BOILERPLATE_PREFIXES = [
  '明确当前任务', '参考以下来源', '将一次性路径', '按当前任务', '输出是否满足', '引用的文件',
  '是否遗漏', '这是从单次会话', '标记为“已验证”', '本成果由本地抽取', '复用时应', '当需要复用',
  '建议直接打开',
]

// Ordered, high-signal capability patterns. They intentionally describe
// transferable actions ("what this skill can do"), not topic tags.
const SKILL_RULES = [
  [/(?:latex[\s\S]*unicode|unicode[\s\S]*latex)/i, 'LaTeX 转 Unicode'],
  [/(?:(?:word|wps)[\s\S]*(?:报告|文档)[\s\S]*(?:更新|修改|重做|重新生成)|(?:更新|修改|重做|重新生成)[\s\S]*(?:报告|文档)[\s\S]*(?:word|wps)|(?:更新|修改|重做|重新生成)[\s\S]*(?:word|wps)[\s\S]*(?:报告|文档))/i, 'Word 报告更新'],
  [/(?:(?:word|wps)[\s\S]*(?:排版|导出|打开|生成|输出)|(?:排版|导出|输出)[\s\S]*(?:word|wps))/i, 'Word/WPS 排版导出'],
  [/(?:公式|latex)[\s\S]*(?:乱码|显示|修复|修正|渲染)|(?:乱码|显示|修复|修正|渲染)[\s\S]*(?:公式|latex)/i, '公式显示修复'],
  [/(?:(?:去掉|清理|整理|处理)[\s\S]*(?:换行|列表)|(?:换行)[\s\S]*(?:整理|清理))/i, '换行与列表整理'],
  [/(?:没有改动|保持不变|未改动|内容不变|原内容[^。；\n]*不变)/, '原内容保持不变'],
  [/(?:数据[\s\S]*(?:更正|校正|修正)|(?:更正|校正|修正)[\s\S]*(?:数据))/i, '数据更正'],
  [/(?:(?:重新计算|重算|核算)[\s\S]*(?:浓度|数据|结果|数值)|(?:浓度|数据|结果|数值)[\s\S]*(?:重新计算|重算|核算))/i, '数值重算'],
  [/(?:浓度|mol\/L|mg\/L)/i, '浓度换算'],
  [/(?:标准|限值|GB\s*\d|排放|水质)/i, '排放标准判定'],
  [/(?:提示词|prompt)/i, '提示词设计'],
  [/(?:Excel|xlsx|电子表格)/i, '表格处理'],
  [/(?:数据分析|统计分析|趋势分析|销售数据)/i, '数据分析'],
  [/(?:测试|验证|校验)/, '结果校验'],
  [/(?:流程|SOP|工作流)/i, '流程梳理'],
  [/(?:翻译)/, '内容翻译'],
  [/(?:(?:图片|图像)[\s\S]*(?:识别|分析|处理)|(?:识别|分析|处理)[\s\S]*(?:图片|图像))/i, '图片处理'],
  [/(?:代码|脚本|插件|接口|函数)/, '代码实现'],
  [/(?:(?:报告|文档)[\s\S]*(?:撰写|编写|生成|输出|产出)|(?:撰写|编写)[\s\S]*(?:报告|文档))/i, '报告撰写'],
]

function asSkillList(value) {
  if (Array.isArray(value)) return value
  if (typeof value === 'string') return value.split(/[、,，;；\n]+/)
  return []
}

export function cleanKeySkills(value) {
  return normalizeKeySkills(asSkillList(value)).filter((skill) => {
    const key = skill.toLowerCase()
    return skill.length >= 2 && !GENERIC_SKILLS.has(key)
  })
}

function isBoilerplate(text) {
  const value = String(text ?? '').trim()
  return !value || BOILERPLATE_PREFIXES.some((prefix) => value.startsWith(prefix))
}

export function extractBulletLines(text) {
  const lines = []
  for (const raw of String(text ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const match = raw.match(/^\s{0,6}(?:[-*+]|\d+[.)])\s+(.+?)\s*$/)
    if (!match) continue
    const value = match[1].trim()
    if (!value || value.includes('](') || /^https?:/i.test(value) || isBoilerplate(value)) continue
    lines.push(value)
  }
  return lines
}

export function cleanCapabilityPhrase(value, max = 24) {
  let text = stripMarkdown(value)
  text = text.replace(/\s*\/\s*/g, '/')
  text = text.split(/[，,]\s*(?:例如|如|包括)/)[0]
  text = text.split(/[：:]\s*(?=[\[（(])/)[0]
  text = text.replace(/\s*[：:]\s*$/, '')
  text = text.replace(/[。；;]+$/g, '').trim()
  return oneLine(text, max)
}

export function localKeySkills(excerpt = {}, title = '') {
  const segments = [title, excerpt.titleHint, excerpt.goal, excerpt.finalText].filter(Boolean)
  const source = segments.join('\n')
  const skills = []
  const add = (value) => {
    const skill = oneLine(value, 24)
    if (!skill || skills.length >= 5) return
    if (GENERIC_SKILLS.has(skill.toLowerCase())) return
    if (skills.some((entry) => entry.toLowerCase() === skill.toLowerCase())) return
    if (skill === '报告撰写' && skills.some((entry) => entry.includes('报告'))) return
    skills.push(skill)
  }

  for (const segment of segments) {
    for (const [pattern, label] of SKILL_RULES) {
      if (pattern.test(segment)) add(label)
      if (skills.length >= 5) break
    }
    if (skills.length >= 5) break
  }
  if (skills.length < 5 && /(?:word|wps)/i.test(source) && !skills.some((entry) => /word/i.test(entry))) {
    add('Word 文档处理')
  }

  for (const line of extractBulletLines(excerpt.finalText || '')) {
    if (skills.length >= 5) break
    const phrase = cleanCapabilityPhrase(line)
    if (phrase.length >= 3) add(phrase)
  }
  return skills
}

// Newer local artifacts keep the original final reply inside a predictable
// scaffold. Older artifacts use the same scaffold, so migration can recover
// the useful outcome without asking the model to re-read the entire session.
export function extractOutcomeText(content) {
  const text = String(content ?? '').replace(/\r\n/g, '\n')
  const skillMarker = '2. 参考以下来源成果，抽取可复用的步骤、结构或关键判断：'
  const skillIndex = text.indexOf(skillMarker)
  if (skillIndex >= 0) {
    let outcome = text.slice(skillIndex + skillMarker.length).trim()
    const end = outcome.search(/\n\s*(?:3\.\s*将一次性路径|##\s*验证|##\s*注意)/)
    if (end >= 0) outcome = outcome.slice(0, end)
    return outcome.trim()
  }
  const noteMatch = text.match(/(?:^|\n)##\s*可复用结果\s*\n/)
  if (noteMatch) {
    let outcome = text.slice((noteMatch.index || 0) + noteMatch[0].length)
    const end = outcome.search(/\n##\s+/)
    if (end >= 0) outcome = outcome.slice(0, end)
    return outcome.trim()
  }
  return text.trim()
}
