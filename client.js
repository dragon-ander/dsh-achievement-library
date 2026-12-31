window.__ModuleLoader__.load({
  id: '@local/dsh-achievement-library',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef } = React

    const CSS = `
.al-toolbar-group{display:inline-flex;align-items:center;gap:18px;margin-left:10px}
.al-toolbtn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 2px;border:0 !important;border-radius:0;background:transparent !important;box-shadow:none !important;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;white-space:nowrap;cursor:pointer;appearance:none}
.al-toolbtn:hover{background:transparent !important;color:var(--dsw-alias-label-primary)}
.al-toolbtn:focus-visible,.al-btn:focus-visible,.al-side-btn:focus-visible,.al-card:focus-visible,.al-skill-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.al-toolbtn-accent{color:var(--dsw-alias-label-primary);background:transparent !important}
.al-caret{font-size:9px;opacity:.7;margin-left:-1px}
.al-count{min-width:16px;height:16px;padding:0 5px;border:0;border-radius:8px;background:var(--dsw-alias-state-success-primary) !important;color:#fff !important;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:600}
.al-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:0 6px 6px;color:var(--dsw-alias-label-secondary);font-size:11px}
.al-chip{display:inline-flex;align-items:center;gap:3px;padding:2px 5px 2px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);max-width:280px}
.al-chip-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.al-chip-remove{border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:13px;line-height:1;padding:1px 3px;border-radius:4px}
.al-chip-remove:hover{color:var(--dsw-alias-state-error-primary)}
.al-side-btn{display:inline-flex;align-items:center;gap:8px;height:30px;max-width:100%;padding:0 6px;border:0 !important;border-radius:0;background:transparent !important;box-shadow:none !important;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:13px;white-space:nowrap;appearance:none}
.al-side-btn:hover{background:transparent !important;color:var(--dsw-alias-label-primary)}
.al-side-dot{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border:0;border-radius:9px;background:var(--dsw-alias-state-success-primary) !important;color:#fff !important;font-size:10px;font-weight:600;line-height:1}
.al-page{height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.al-page-inner{max-width:1180px;margin:0 auto;padding:28px}
.al-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.al-title{display:flex;align-items:center;gap:10px;font-size:22px;font-weight:650;letter-spacing:-.01em;margin:0}
.al-subtitle{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.6;margin:6px 0 0;max-width:760px}
.al-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.al-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:6px 11px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.3;cursor:pointer;white-space:nowrap}
.al-btn:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.al-btn:disabled{opacity:.45;cursor:not-allowed}
.al-btn-primary{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:600}
.al-btn-primary:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-brand-primary)}
.al-btn-success{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}
.al-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.al-btn-ghost{background:transparent}
.al-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.al-iconbtn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.al-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:18px 0}
.al-stat{padding:12px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.al-stat-num{font-size:22px;font-weight:650;line-height:1.1}
.al-stat-label{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:4px}
.al-panel{padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);margin-bottom:14px}
.al-filter-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.al-chip-filter{padding:5px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.al-chip-filter:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.al-chip-filter[data-active="true"]{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary);font-weight:600}
.al-input,.al-select,.al-textarea{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1.5;padding:7px 9px;outline:none;min-width:0}
.al-input:focus,.al-select:focus,.al-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.al-textarea{width:100%;resize:vertical;min-height:90px}
.al-search{flex:1 1 200px;min-width:180px;width:100%}
.al-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.al-card{display:flex;flex-direction:column;gap:7px;text-align:left;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer;min-width:0}
.al-card:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.al-card-title{font-size:14px;font-weight:620;line-height:1.4;overflow-wrap:anywhere}
.al-card-purpose{display:flex;flex-direction:column;gap:3px;min-width:0}
.al-card-purpose-label{font-size:10px;font-weight:600;line-height:1.4;letter-spacing:.02em;color:var(--dsw-alias-label-secondary)}
.al-card-summary{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.al-key-skills{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-width:0}
.al-key-label{font-size:10px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.al-key-chip{display:inline-flex;padding:1px 7px;border-radius:999px;border:1px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-size:10px;line-height:1.6;white-space:nowrap}
.al-purpose-box{display:flex;flex-direction:column;gap:8px;padding:11px 12px;margin:6px 0 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.al-purpose-head{font-size:11px;font-weight:600;line-height:1.4;color:var(--dsw-alias-label-secondary)}
.al-purpose-text{font-size:13px;line-height:1.65;color:var(--dsw-alias-label-primary)}
.al-scope-note{font-size:10.5px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.al-scope-preview{display:flex;flex-direction:column;gap:5px;margin-top:10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-base)}
.al-scope-title{font-size:11px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.al-scope-summary{font-size:12px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.al-scope-turn{display:flex;flex-direction:column;gap:2px;padding:7px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.al-scope-turn-title{font-size:11px;font-weight:600;color:var(--dsw-alias-label-primary)}
.al-scope-turn-text{font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.al-outline{margin-top:10px}
.al-outline-list{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto;margin-top:6px;padding-right:3px}
.al-outline-row{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-base)}
.al-outline-body{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
.al-outline-head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-primary)}
.al-outline-user{font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.al-outline-final{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.al-card-meta{display:flex;gap:8px;flex-wrap:wrap;align-items:center;color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.4;margin-top:2px}
.al-badge{display:inline-flex;align-items:center;gap:3px;padding:1px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.6;white-space:nowrap;max-width:100%}
.al-badge-verified{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}
.al-badge-draft{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}
.al-badge-deprecated{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.al-badge-skill{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.al-tag{display:inline-flex;padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.6}
.al-empty{padding:34px 20px;text-align:center;border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.7}
.al-banner{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:9px 12px;font-size:12px;line-height:1.5;margin:10px 0;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.al-banner-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.al-banner-warn{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary)}
.al-muted{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.55}
.al-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.42)}
.al-modal{box-sizing:border-box;width:min(920px,100%);max-height:88vh;overflow:auto;border:1px solid var(--dsw-alias-border-l2);border-radius:16px;background:var(--dsw-alias-bg-overlay);background-color:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 24px 80px rgba(0,0,0,.35);padding:20px}
.al-modal.al-modal-scrollable{display:flex;flex-direction:column;overflow:hidden;padding:0}
.al-modal.al-modal-scrollable .al-modal-body{flex:1;min-height:0;overflow:auto;padding:20px}
.al-modal.al-modal-scrollable .al-modal-actions{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 20px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.al-modal-action-info{display:flex;flex-direction:column;gap:4px;flex:1;min-width:180px}
.al-modal-action-info .al-check{margin-top:0}
.al-modal-narrow{width:min(560px,100%)}
.al-modal-mid{width:min(720px,100%)}
.al-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:10px}
.al-modal-title{font-size:17px;font-weight:650;line-height:1.4;margin:0;overflow-wrap:anywhere}
.al-modal-sub{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin:5px 0 0}
.al-action-card{display:flex;flex-direction:column;gap:4px;width:100%;text-align:left;padding:13px 14px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer;margin-top:8px}
.al-action-card:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.al-action-card:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.al-action-title{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:620}
.al-action-desc{font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.al-check{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);cursor:pointer;margin-top:6px;user-select:none}
.al-check input{accent-color:var(--dsw-alias-brand-primary)}
.al-field{display:flex;flex-direction:column;gap:4px;margin:8px 0;min-width:0}
.al-field > span{font-size:11px;color:var(--dsw-alias-label-secondary);font-weight:600}
.al-content-preview{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:13px;line-height:1.75;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:14px;max-height:360px;overflow:auto;margin:10px 0}
.al-skill-list{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.al-skill-row{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-base);cursor:pointer;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;width:100%}
.al-skill-row:hover{border-color:var(--dsw-alias-border-l2)}
.al-skill-row[data-selected="true"]{border-color:var(--dsw-alias-brand-primary)}
.al-skill-check{width:17px;height:17px;margin-top:1px;accent-color:var(--dsw-alias-brand-primary);flex:none}
.al-spinner{width:22px;height:22px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:al-spin .9s linear infinite;flex:none}
@keyframes al-spin{to{transform:rotate(360deg)}}
.al-generating{display:flex;gap:14px;align-items:flex-start;padding:6px 2px}
.al-scan-stats{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
.al-scan-stat{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.7}
.al-candidate-list{display:flex;flex-direction:column;gap:10px;margin:10px 0 4px}
.al-candidate{display:flex;flex-direction:column;gap:6px;padding:12px 13px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-base)}
.al-scan-note{font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);margin:0 0 8px}
.al-candidate-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
.al-candidate-heading{display:flex;flex-direction:column;gap:3px;min-width:0}
.al-candidate-title{font-size:13.5px;font-weight:650;line-height:1.45;margin:0;overflow-wrap:anywhere}
.al-candidate-summary{font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.al-candidate-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.al-candidate-text{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.al-candidate-text b{color:var(--dsw-alias-label-primary);font-weight:600}
.al-candidate-evidence{padding:7px 9px;border-left:2px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);border-radius:0 8px 8px 0}
.al-candidate-others{margin-top:12px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.al-candidate-others > summary{cursor:pointer;font-size:11.5px;font-weight:600;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.al-candidate-others-list{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.al-candidate-other{display:flex;flex-direction:column;gap:3px;padding:8px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base)}
.al-candidate-other-title{font-size:12px;font-weight:600;line-height:1.5;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}
.al-divider{height:1px;background:var(--dsw-alias-border-l1);margin:14px 0}
@media (max-width:640px){
  .al-page-inner{padding:16px}
  .al-overlay{padding:10px}
  .al-modal{padding:14px;max-height:92vh}
  .al-grid{grid-template-columns:1fr}
}
`

    const FALLBACK_CATEGORIES = [
      { id: 'report', label: '写作与汇报' },
      { id: 'research', label: '研究与检索' },
      { id: 'data', label: '数据分析' },
      { id: 'docs', label: '文档处理' },
      { id: 'design', label: '演示与设计' },
      { id: 'software', label: '软件与自动化' },
      { id: 'workflow', label: '项目与流程' },
      { id: 'other', label: '其他' },
    ]

    const runtime = { layout: null, uiWorkspace: null }

    const state = {
      snapshot: null,
      loading: false,
      ready: false,
      error: null,
      errorMessage: null,
      modal: null,
      busy: null,
      useModelForText: true,
      skillDraft: null,
      lastLoadedAt: 0,
    }
    const listeners = new Set()
    let loadSequence = 0

    function updateUi(partial) {
      Object.assign(state, partial)
      for (const listener of Array.from(listeners)) {
        try { listener() } catch { /* A single broken subscriber must not block others. */ }
      }
    }
    function subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
    function useStore() {
      const [, tick] = useState(0)
      useEffect(() => subscribe(() => tick((value) => value + 1)), [])
      return state
    }

    function apiUrl() {
      return new URL('/api/achievement.library', document.baseURI).href
    }
    function apiError(data, fallback) {
      const error = new Error(data?.error?.message || fallback || '成果库请求失败。')
      error.code = data?.error?.code
      return error
    }
    async function apiGet() {
      let response
      try {
        response = await fetch(apiUrl(), { method: 'GET', headers: { accept: 'application/json' }, cache: 'no-store' })
      } catch {
        throw new Error('无法连接本机成果库服务，请确认插件已加载并刷新页面。')
      }
      const data = await response.json().catch(() => null)
      if (!response.ok) throw apiError(data, `读取成果库失败（${response.status}）。`)
      return data
    }
    async function apiPost(body, options = {}) {
      let response
      try {
        response = await fetch(apiUrl(), {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          cache: 'no-store',
          body: JSON.stringify(body),
          ...(options.signal ? { signal: options.signal } : {}),
        })
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        throw new Error('无法连接本机成果库服务，请确认插件已加载并刷新页面。')
      }
      const data = await response.json().catch(() => null)
      if (!response.ok) throw apiError(data, `成果库操作失败（${response.status}）。`)
      return data
    }

    async function refreshLibrary() {
      const sequence = ++loadSequence
      updateUi({ loading: true })
      try {
        const snapshot = await apiGet()
        if (sequence !== loadSequence) return false
        updateUi({ snapshot, ready: true, loading: false, error: null, lastLoadedAt: Date.now() })
        return true
      } catch (error) {
        if (sequence !== loadSequence) return false
        updateUi({ loading: false, error: error?.message || '读取成果库失败。' })
        return false
      }
    }
    function ensureLoaded() {
      if (state.ready || state.loading) return
      refreshLibrary()
    }

    function openMenu(sessionId) {
      updateUi({ modal: { type: 'menu', sessionId }, errorMessage: null })
      ensureLoaded()
    }
    function openSkills(sessionId) {
      updateUi({ modal: { type: 'skills', sessionId }, errorMessage: null })
      refreshLibrary()
    }
    function openSkillCandidates(sessionId) {
      updateUi({
        modal: { type: 'skill-candidates', sessionId },
        errorMessage: null,
      })
    }
    function openSkillOptions(sessionId, draft, modalExtra) {
      updateUi({
        modal: { type: 'skill-options', sessionId, ...(modalExtra || {}) },
        errorMessage: null,
        skillDraft: draft
          ? { ...draft }
          : { focus: '', constraints: '', sourceScope: 'latest', turns: '', strict: true },
      })
    }
    function openCandidateSkill(sessionId, candidate) {
      const title = String(candidate?.title || '').trim()
      const summary = String(candidate?.summary || '').trim()
      const focus = (summary ? `${title}：${summary}` : title).slice(0, 400)
      openSkillOptions(sessionId, {
        focus,
        constraints: '',
        sourceScope: 'turns',
        turns: formatTurnRanges(candidate?.usedTurns || [], '-', ','),
        strict: true,
      }, {
        fromCandidates: true,
        candidateTitle: title,
        candidateEvidence: String(candidate?.evidence || ''),
        candidateTrigger: String(candidate?.trigger || ''),
      })
    }
    function openItem(itemId) {
      updateUi({ modal: { type: 'item', itemId }, errorMessage: null })
      ensureLoaded()
    }
    function closeModal() {
      if (state.busy) return
      updateUi({ modal: null, errorMessage: null })
    }
    function openLibraryPage() {
      updateUi({ modal: null, errorMessage: null })
      runtime.layout?.selectPanel('achievement-library')
      refreshLibrary()
    }
    function backToConversation() {
      runtime.layout?.selectPanel('conversation')
    }
    function toggleModelForText(checked) {
      updateUi({ useModelForText: Boolean(checked) })
    }

    async function generateFromSession(sessionId, kind, useModel, options, modalExtra) {
      const payload = { action: 'generate', sessionId, kind, useModel: Boolean(useModel) }
      if (kind === 'skill' && options) {
        Object.assign(payload, {
          focus: options.focus ?? '',
          constraints: options.constraints ?? '',
          sourceScope: options.sourceScope || 'latest',
          turns: options.turns ?? '',
          strict: options.strict !== false,
        })
        updateUi({ skillDraft: { ...options } })
      }
      updateUi({ busy: 'generate', errorMessage: null, modal: { type: 'generating', sessionId, kind } })
      try {
        const result = await apiPost(payload)
        await refreshLibrary()
        updateUi({
          busy: null,
          modal: {
            type: 'item',
            itemId: result.item.id,
            justCreated: !result.duplicate,
            duplicate: result.duplicate === true,
          },
          errorMessage: null,
        })
      } catch (error) {
        const modal = kind === 'skill' && options
          ? { type: 'skill-options', sessionId, ...(modalExtra || {}) }
          : { type: 'menu', sessionId }
        updateUi({ busy: null, modal, errorMessage: error?.message || '整理成果失败。' })
      }
    }
    async function updateArtifact(id, patches, changeNote) {
      try {
        await apiPost({ action: 'update', id, patch: patches, changeNote })
        await refreshLibrary()
        updateUi({ errorMessage: null })
        return true
      } catch (error) {
        updateUi({ errorMessage: error?.message || '更新成果失败。' })
        return false
      }
    }
    async function optimizeArtifact(id) {
      try {
        await apiPost({ action: 'rename', id })
        await refreshLibrary()
        updateUi({ errorMessage: null })
        return true
      } catch (error) {
        updateUi({ errorMessage: error?.message || '智能优化失败。' })
        return false
      }
    }
    async function deleteArtifact(id) {
      try {
        await apiPost({ action: 'delete', id })
        await refreshLibrary()
        updateUi({ errorMessage: null })
        return true
      } catch (error) {
        updateUi({ errorMessage: error?.message || '删除成果失败。' })
        return false
      }
    }
    async function toggleSkill(sessionId, id, selected) {
      try {
        await apiPost({ action: 'selectSkill', sessionId, id, selected })
        await refreshLibrary()
        updateUi({ errorMessage: null })
        return true
      } catch (error) {
        updateUi({ errorMessage: error?.message || '更新会话 Skill 失败。' })
        return false
      }
    }

    function findItem(snapshot, id) {
      return snapshot?.items?.find((item) => item.id === id)
    }
    function categoryLabel(snapshot, id) {
      return snapshot?.categories?.find((category) => category.id === id)?.label
        || FALLBACK_CATEGORIES.find((category) => category.id === id)?.label
        || '其他'
    }
    function kindLabel(kind) { return kind === 'skill' ? 'Skill' : '文本成果' }
    function statusLabel(status) { return status === 'verified' ? '已验证' : status === 'draft' ? '草稿' : '已停用' }
    function generatorLabel(generator) { return generator === 'model' ? '模型精炼' : '本地提取' }
    function formatDate(value) {
      if (!value) return ''
      try {
        const date = new Date(value)
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
      } catch {
        return ''
      }
    }
    function cx(...parts) { return parts.filter(Boolean).join(' ') }

    function Glyph({ name, size = 16 }) {
      let child
      if (name === 'book') {
        child = [
          h('path', { key: 'a', d: 'M4 5.5c0-1 .8-1.8 1.8-1.8H10l1.4 1.6h6.8c1 0 1.8.8 1.8 1.8v9.4c0 1-.8 1.8-1.8 1.8H5.8c-1 0-1.8-.8-1.8-1.8z' }),
          h('path', { key: 'b', d: 'M8 10h8M8 13h6' }),
        ]
      } else if (name === 'bolt') {
        child = [h('path', { key: 'a', d: 'M13 2 5.5 13H11l-1 9 8-12h-5.5z' })]
      } else if (name === 'close') {
        child = [h('path', { key: 'a', d: 'M6 6l12 12M18 6 6 18' })]
      } else if (name === 'refresh') {
        child = [h('path', { key: 'a', d: 'M20 11a8 8 0 1 0-2.2 6.3M20 4v7h-7' })]
      } else if (name === 'search') {
        child = [h('circle', { key: 'a', cx: 10.5, cy: 10.5, r: 6.5 }), h('path', { key: 'b', d: 'm16 16 4.5 4.5' })]
      } else if (name === 'check') {
        child = [h('path', { key: 'a', d: 'm5 12.5 4.5 4.5L19 7' })]
      } else if (name === 'back') {
        child = [h('path', { key: 'a', d: 'M19 12H5m6-6-6 6 6 6' })]
      } else {
        child = [h('circle', { key: 'a', cx: 12, cy: 12, r: 8 })]
      }
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
        style: { flex: 'none', display: 'block' },
      }, ...child)
    }

    function Badge({ tone, children }) {
      return h('span', { className: cx('al-badge', tone ? `al-badge-${tone}` : '') }, children)
    }

    function Tags({ tags, max = 8 }) {
      if (!Array.isArray(tags) || !tags.length) return null
      return h('div', { className: 'al-row', style: { gap: '4px' } },
        ...tags.slice(0, max).map((tag, index) => h('span', { className: 'al-tag', key: `${tag}-${index}` }, tag)))
    }

    function KeySkills({ skills, max = 5, label = '' }) {
      if (!Array.isArray(skills) || !skills.length) return null
      return h('div', { className: 'al-key-skills' },
        label ? h('span', { className: 'al-key-label' }, label) : null,
        ...skills.slice(0, max).map((skill, index) => h('span', { className: 'al-key-chip', key: `${skill}-${index}` }, skill)))
    }

    function parseSelectedTurns(value) {
      const result = new Set()
      for (const part of String(value ?? '').split(/[,，\s]+/).filter(Boolean)) {
        const single = part.match(/^(\d+)$/)
        if (single) {
          const turn = Number(single[1])
          if (turn > 0) result.add(turn)
          continue
        }
        const range = part.match(/^(\d+)\s*[-~–—]\s*(\d+)$/)
        if (!range) continue
        const start = Number(range[1])
        const end = Number(range[2])
        if (start < 1 || end < start || end - start > 200) continue
        for (let turn = start; turn <= end; turn += 1) result.add(turn)
      }
      return [...result].sort((a, b) => a - b)
    }

    function formatTurnRanges(turns, dash = '–', separator = '、') {
      const sorted = [...new Set((turns || []).map(Number).filter((turn) => Number.isInteger(turn) && turn > 0))]
        .sort((a, b) => a - b)
      const parts = []
      let start = null
      let previous = null
      for (const turn of sorted) {
        if (start === null) {
          start = previous = turn
          continue
        }
        if (turn === previous + 1) {
          previous = turn
          continue
        }
        parts.push(start === previous ? String(start) : `${start}${dash}${previous}`)
        start = previous = turn
      }
      if (start !== null) parts.push(start === previous ? String(start) : `${start}${dash}${previous}`)
      return parts.join(separator)
    }

    function scopeSummary(item, isPreview = false) {
      const requirements = isPreview ? item : item?.requirements
      if (!requirements) return ''
      const used = Array.isArray(requirements.usedTurns) ? requirements.usedTurns : []
      const total = Number.isInteger(requirements.totalTurns) ? requirements.totalTurns : 0
      let summary = ''
      if (!used.length) {
        summary = '取材：最近消息片段（无完整轮次）'
      } else if (total > 0 && used.length >= total) {
        summary = `取材：全部 ${total} 轮`
      } else if (used.length === 1) {
        summary = total > 1
          ? `取材：第 ${used[0]} 轮 / 共 ${total} 轮（仅取此轮）`
          : `取材：第 ${used[0]} 轮（仅取此轮）`
      } else {
        summary = `取材：第 ${formatTurnRanges(used)} 轮${total ? ` / 共 ${total} 轮` : ''}`
      }
      const legacyEmptyTopic = requirements.scope === 'related' && !requirements.focus
      const risky = !isPreview && (legacyEmptyTopic || (requirements.constraints && !requirements.focus && requirements.scope !== 'turns'))
      return risky ? `${summary} · 未填提炼主题` : summary
    }

    function ComposerActions(props) {
      const current = useStore()
      const sessionId = props?.sessionId
      useEffect(() => { ensureLoaded() }, [])
      const selected = sessionId ? (current.snapshot?.selections?.[sessionId] || []) : []
      const count = selected.length
      return h('div', { className: 'al-toolbar-group' },
        h('button', {
          type: 'button', className: 'al-toolbtn',
          title: '成果库：打开、将本会话加入成果库、选择 Skill',
          onClick: () => openMenu(sessionId),
        }, h(Glyph, { name: 'book', size: 15 }), h('span', null, '成果库'), h('span', { className: 'al-caret' }, '▾')),
        h('button', {
          type: 'button', className: cx('al-toolbtn', count ? 'al-toolbtn-accent' : ''),
          title: count ? `本会话已选择 ${count} 个 Skill` : '选择本会话可直接使用的 Skill',
          onClick: () => openSkills(sessionId),
        }, h(Glyph, { name: 'bolt', size: 14 }), h('span', null, 'Skills'),
        count ? h('span', { className: 'al-count' }, String(count)) : null),
      )
    }

    function SelectedSkillChips(props) {
      const current = useStore()
      const sessionId = props?.sessionId
      useEffect(() => { ensureLoaded() }, [])
      if (!sessionId || !current.snapshot) return null
      const ids = current.snapshot.selections?.[sessionId] || []
      const items = ids.map((id) => findItem(current.snapshot, id)).filter((item) => item && item.kind === 'skill' && item.status === 'verified')
      if (!items.length) return null
      return h('div', { className: 'al-chips' },
        h('span', null, '本会话 Skills：'),
        ...items.map((item) => h('span', { key: item.id, className: 'al-chip', title: item.summary || item.title },
          h('span', { className: 'al-chip-title' }, item.title),
          h('button', {
            type: 'button', className: 'al-chip-remove', title: '取消选择',
            'aria-label': `取消选择 ${item.title}`,
            onClick: () => toggleSkill(sessionId, item.id, false),
          }, '×'))),
      )
    }

    function SidebarAction(props) {
      const current = useStore()
      useEffect(() => { ensureLoaded() }, [])
      const verified = current.snapshot?.stats?.verified || 0
      return h('button', {
        type: 'button', className: 'al-side-btn', title: '打开成果库',
        'aria-label': '打开成果库',
        onClick: openLibraryPage,
      }, h(Glyph, { name: 'book', size: 16 }),
      props?.wide ? h('span', null, '成果库') : null,
      verified ? h('span', { className: 'al-side-dot', title: `${verified} 条已验证成果` }, String(verified)) : null)
    }

    function ItemCard({ item, categories }) {
      const scope = scopeSummary(item)
      return h('div', {
        className: 'al-card', role: 'button', tabIndex: 0,
        onClick: () => openItem(item.id),
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            openItem(item.id)
          }
        },
      },
      h('div', { className: 'al-row', style: { gap: '6px' } },
        h(Badge, { tone: item.kind === 'skill' ? 'skill' : null }, kindLabel(item.kind)),
        h(Badge, { tone: item.status }, statusLabel(item.status)),
        h(Badge, null, categories.find((category) => category.id === item.category)?.label || categoryLabel(null, item.category))),
      h('div', { className: 'al-card-title' }, item.title),
      h('div', { className: 'al-card-purpose' },
        h('span', { className: 'al-card-purpose-label' }, item.kind === 'skill' ? '核心作用' : '内容概要'),
        h('div', { className: 'al-card-summary' }, item.summary || '（暂无说明）')),
      item.keySkills?.length
        ? h(KeySkills, { skills: item.keySkills, max: 5, label: '关键技能' })
        : item.tags?.length ? h(Tags, { tags: item.tags, max: 4 }) : null,
      scope ? h('div', { className: 'al-scope-note' }, scope) : null,
      h('div', { className: 'al-card-meta' },
        h('span', null, `v${item.version}`),
        h('span', null, generatorLabel(item.generator)),
        h('span', null, item.usage?.totalTokens ? `${item.usage.totalTokens} tokens` : '0 模型 token'),
        h('span', null, formatDate(item.updatedAt))),
      )
    }

    function LibraryPage() {
      const current = useStore()
      const [kind, setKind] = useState('all')
      const [category, setCategory] = useState('all')
      const [status, setStatus] = useState('all')
      const [query, setQuery] = useState('')
      useEffect(() => { ensureLoaded() }, [])

      const snapshot = current.snapshot
      const items = snapshot?.items || []
      const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        return items.filter((item) => {
          if (kind !== 'all' && item.kind !== kind) return false
          if (category !== 'all' && item.category !== category) return false
          if (status === 'active' && item.status === 'deprecated') return false
          if (status !== 'all' && status !== 'active' && item.status !== status) return false
          if (!q) return true
          const haystack = `${item.title}\n${item.summary}\n${(item.keySkills || []).join(' ')}\n${(item.tags || []).join(' ')}\n${item.content}`.toLowerCase()
          return haystack.includes(q)
        })
      }, [items, kind, category, status, query])

      const stats = snapshot?.stats || { total: 0, skills: 0, notes: 0, verified: 0, drafts: 0, deprecated: 0 }
      const categories = snapshot?.categories || FALLBACK_CATEGORIES
      const header = h('div', { className: 'al-head' },
        h('div', null,
          h('h1', { className: 'al-title' }, h(Glyph, { name: 'book', size: 22 }), '成果库'),
          h('p', { className: 'al-subtitle' }, '自动分类、版本化保存会话成果。每张卡片突出「核心作用」「关键技能」与取材轮次。草稿不会进入新会话；只有“已验证”的成果可通过轻量检索被使用。在对话输入区的「成果库」菜单中可将当前会话加入成果库或制作 Skill。')),
        h('div', { className: 'al-row' },
          h('button', { type: 'button', className: 'al-btn', onClick: () => refreshLibrary(), disabled: current.loading },
            h(Glyph, { name: 'refresh', size: 14 }), current.loading ? '刷新中…' : '刷新'),
          h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: backToConversation },
            h(Glyph, { name: 'back', size: 14 }), '返回对话')))

      const statsRow = h('div', { className: 'al-stats' },
        ...[
          ['全部成果', stats.total], ['已验证', stats.verified], ['草稿', stats.drafts],
          ['Skill', stats.skills], ['文本成果', stats.notes], ['已停用', stats.deprecated],
        ].map(([label, value]) => h('div', { className: 'al-stat', key: label },
          h('div', { className: 'al-stat-num' }, String(value)),
          h('div', { className: 'al-stat-label' }, label))))

      const filters = h('div', { className: 'al-panel' },
        h('div', { className: 'al-filter-row' },
          h('div', { className: 'al-row', style: { flex: 1, minWidth: '220px' } },
            h('span', { style: { position: 'relative', display: 'inline-flex', alignItems: 'center', flex: 1, width: '100%' } },
              h('span', { style: { position: 'absolute', left: '8px', color: 'var(--dsw-alias-label-secondary)', display: 'inline-flex' } }, h(Glyph, { name: 'search', size: 14 })),
              h('input', {
                className: 'al-input al-search', style: { paddingLeft: '28px' }, placeholder: '搜索标题、核心作用、关键技能、标签或正文…',
                value: query, onChange: (event) => setQuery(event.target.value), 'aria-label': '搜索成果',
              })))),
        h('div', { className: 'al-filter-row' },
          ...[['all', '全部形式'], ['skill', 'Skill'], ['note', '文本成果']].map(([value, label]) => h('button', {
            key: value, type: 'button', className: 'al-chip-filter', 'data-active': kind === value,
            onClick: () => setKind(value),
          }, label)),
          h('select', {
            className: 'al-select', value: status, 'aria-label': '按状态筛选',
            onChange: (event) => setStatus(event.target.value),
          },
          h('option', { value: 'all' }, '全部状态'),
          h('option', { value: 'verified' }, '已验证'),
          h('option', { value: 'draft' }, '草稿'),
          h('option', { value: 'deprecated' }, '已停用'))),
        h('div', { className: 'al-filter-row', style: { marginBottom: 0 } },
          h('button', { type: 'button', className: 'al-chip-filter', 'data-active': category === 'all', onClick: () => setCategory('all') }, '全部分类'),
          ...categories.map((entry) => h('button', {
            key: entry.id, type: 'button', className: 'al-chip-filter', 'data-active': category === entry.id,
            onClick: () => setCategory(entry.id),
          }, `${entry.label} ${entry.count ?? ''}`.trim()))))

      let body
      if (current.error) {
        body = h('div', { className: 'al-banner al-banner-error' },
          `读取成果库失败：${current.error} `,
          h('button', { type: 'button', className: 'al-btn', style: { marginLeft: '8px' }, onClick: () => refreshLibrary() }, '重试'))
      } else if (!snapshot) {
        body = h('div', { className: 'al-empty' }, current.loading ? '正在读取成果库…' : '尚未读取成果库。')
      } else if (!items.length) {
        body = h('div', { className: 'al-empty' },
          h('div', { style: { fontSize: '15px', fontWeight: 600, marginBottom: '6px', color: 'var(--dsw-alias-label-primary)' } }, '成果库还是空的'),
          '回到对话，在输入框工具栏点击「成果库 ▾」，选择「制成 Skill」或「文本描述成果」。',
          h('div', { style: { marginTop: '12px' } },
            h('button', { type: 'button', className: 'al-btn al-btn-primary', onClick: backToConversation }, '返回对话开始整理')))
      } else if (!filtered.length) {
        body = h('div', { className: 'al-empty' }, '没有符合当前筛选条件的成果。')
      } else {
        body = h('div', null,
          h('div', { className: 'al-muted', style: { marginBottom: '10px' } }, `显示 ${filtered.length} / ${items.length} 条成果`),
          h('div', { className: 'al-grid' }, ...filtered.map((item) => h(ItemCard, { key: item.id, item, categories }))))
      }

      return h('div', { className: 'al-page' },
        h('div', { className: 'al-page-inner' },
          header,
          statsRow,
          snapshot?.warnings?.length ? h('div', { className: 'al-banner al-banner-warn' }, ...snapshot.warnings.map((warning, index) => h('div', { key: index }, warning))) : null,
          filters,
          body))
    }

    function EmptyDraft(item) {
      return {
        title: item?.title || '', summary: item?.summary || '', whenToUse: item?.whenToUse || '',
        keySkills: (item?.keySkills || []).join(', '),
        content: item?.content || '', category: item?.category || 'other', tags: (item?.tags || []).join(', '),
      }
    }

    function ItemDetailModal({ modal }) {
      const current = useStore()
      const item = findItem(current.snapshot, modal.itemId)
      const [editing, setEditing] = useState(false)
      const [draft, setDraft] = useState(() => EmptyDraft(item))
      const [pending, setPending] = useState(false)
      const [optimizing, setOptimizing] = useState(false)
      const [feedback, setFeedback] = useState('')
      const [confirmDelete, setConfirmDelete] = useState(false)
      const [showVersions, setShowVersions] = useState(false)

      useEffect(() => {
        if (item && !editing) setDraft(EmptyDraft(item))
      }, [item?.id, item?.updatedAt, editing, item])

      const categories = current.snapshot?.categories || FALLBACK_CATEGORIES
      if (!item) {
        return h('div', { className: 'al-modal', role: 'dialog', 'aria-modal': true, 'aria-label': '成果详情' },
          h('div', { className: 'al-modal-head' },
            h('div', null, h('h2', { className: 'al-modal-title' }, current.loading ? '正在读取成果…' : '未找到该成果'),
              h('p', { className: 'al-modal-sub' }, current.error ? current.error : '它可能已被删除。')),
            h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 16 }))),
          h('div', { className: 'al-row' },
            !current.loading ? h('button', { type: 'button', className: 'al-btn', onClick: () => refreshLibrary() }, '重新读取') : null,
            h('button', { type: 'button', className: 'al-btn', onClick: closeModal }, '关闭')))
      }
      const scope = scopeSummary(item)
      let scopeWarning = ''
      if (item.requirements?.scope === 'related' && !item.requirements?.focus) {
        scopeWarning = `这张成果由旧版“空主题的相关匹配”生成，当时实际只取了最近一轮${item.requirements?.constraints ? '，限制也未参与取材' : ''}；请核对上方取材轮次是否符合预期。`
      } else if (item.requirements?.constraints && !item.requirements?.focus && item.requirements?.scope !== 'turns') {
        scopeWarning = '生成时没有填写“想提炼什么”，限制只约束写法、未参与取材；请核对上方取材轮次是否符合预期。'
      }

      const setStatus = async (status) => {
        setPending(true)
        try { await updateArtifact(item.id, { status }, 'status change') } finally { setPending(false) }
      }
      const setScope = async (scope) => {
        setPending(true)
        try { await updateArtifact(item.id, { scope }, 'scope change') } finally { setPending(false) }
      }
      const saveEdit = async () => {
        setPending(true)
        try {
          const ok = await updateArtifact(item.id, {
            title: draft.title, summary: draft.summary, whenToUse: draft.whenToUse, content: draft.content,
            keySkills: draft.keySkills.split(/[,，]/).map((skill) => skill.trim()).filter(Boolean),
            category: draft.category, tags: draft.tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean),
          }, 'manual edit')
          if (ok) { setEditing(false); setFeedback('') }
        } finally { setPending(false) }
      }
      const remove = async () => {
        setPending(true)
        try {
          const ok = await deleteArtifact(item.id)
          if (ok) updateUi({ modal: null })
        } finally { setPending(false) }
      }
      const smartOptimize = async () => {
        setOptimizing(true)
        setFeedback('')
        try {
          const ok = await optimizeArtifact(item.id)
          if (ok) setFeedback('已更新标题、核心作用与关键技能；旧版本已保留。')
        } finally {
          setOptimizing(false)
        }
      }
      const openSource = async () => {
        if (!item.sourceSessionId) return
        try {
          runtime.uiWorkspace?.openSession(item.sourceSessionId)
          runtime.layout?.selectPanel('conversation')
          closeModal()
        } catch (error) {
          updateUi({ errorMessage: `无法打开来源会话：${error?.message || error}` })
        }
      }

      const titleBlock = editing
        ? null
        : h('div', null,
          h('h2', { className: 'al-modal-title' }, item.title),
          h('p', { className: 'al-modal-sub' }, `${kindLabel(item.kind)} · ${statusLabel(item.status)} · ${categoryLabel(current.snapshot, item.category)} · v${item.version} · ${generatorLabel(item.generator)}`))

      const meta = h('div', { className: 'al-row', style: { margin: '8px 0 12px' } },
        h(Badge, { tone: item.kind === 'skill' ? 'skill' : null }, kindLabel(item.kind)),
        h(Badge, { tone: item.status }, statusLabel(item.status)),
        ...(item.tags || []).map((tag, index) => h('span', { className: 'al-tag', key: `${tag}-${index}` }, tag)))

      const purposeBox = h('div', { className: 'al-purpose-box' },
        h('div', { className: 'al-purpose-head' }, item.kind === 'skill' ? '核心作用' : '内容概要'),
        h('div', { className: 'al-purpose-text' }, item.summary || '（暂无说明）'),
        h(KeySkills, { skills: item.keySkills, max: 5, label: '关键技能' }),
        scope ? h('div', { className: 'al-scope-note' }, scope) : null)

      const notice = feedback || (modal.duplicate
        ? '相同内容已在成果库中，未重复创建。'
        : (modal.justCreated && item.status === 'draft'
          ? '已保存为草稿。检查无误后点击“标记已验证”，它才会进入新会话的可检索清单。'
          : ''))

      const actions = editing ? h('div', { className: 'al-row', style: { marginTop: '12px' } },
        h('button', { type: 'button', className: 'al-btn al-btn-primary', onClick: saveEdit, disabled: pending || !draft.content.trim() }, pending ? '保存中…' : '保存修改'),
        h('button', { type: 'button', className: 'al-btn', onClick: () => { setEditing(false); setDraft(EmptyDraft(item)) }, disabled: pending }, '取消编辑'))
        : h('div', { className: 'al-row', style: { marginTop: '12px' } },
          h('button', { type: 'button', className: 'al-btn', onClick: () => { setFeedback(''); setEditing(true) }, disabled: pending }, '编辑'),
          h('button', {
            type: 'button', className: 'al-btn', onClick: smartOptimize, disabled: pending || optimizing,
            title: '使用一次受控模型调用，根据成果正文重写标题、核心作用与关键技能（输出上限 1536 tokens）',
          }, optimizing ? '优化中…' : '智能优化'),
          item.status === 'verified'
            ? h('button', { type: 'button', className: 'al-btn', onClick: () => setStatus('draft'), disabled: pending }, '退回草稿')
            : h('button', { type: 'button', className: 'al-btn al-btn-success', onClick: () => setStatus('verified'), disabled: pending }, h(Glyph, { name: 'check', size: 13 }), '标记已验证'),
          item.status !== 'deprecated'
            ? h('button', { type: 'button', className: 'al-btn', onClick: () => setStatus('deprecated'), disabled: pending }, '停用')
            : h('button', { type: 'button', className: 'al-btn', onClick: () => setStatus('draft'), disabled: pending }, '恢复为草稿'),
          item.sourceSessionId ? h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: openSource, disabled: pending }, '打开来源会话') : null,
          h('span', { style: { flex: 1 } }),
          confirmDelete
            ? h(React.Fragment, null,
              h('button', { type: 'button', className: 'al-btn al-btn-danger', onClick: remove, disabled: pending }, pending ? '删除中…' : '确认删除'),
              h('button', { type: 'button', className: 'al-btn', onClick: () => setConfirmDelete(false), disabled: pending }, '取消'))
            : h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: () => setConfirmDelete(true), disabled: pending }, '删除'))

      const scopeRow = h('div', { className: 'al-row', style: { marginTop: '8px' } },
        h('span', { className: 'al-muted' }, '新会话可见范围：'),
        h('select', {
          className: 'al-select', value: item.scope, disabled: pending || !item.workspace,
          'aria-label': '成果可见范围', onChange: (event) => setScope(event.target.value),
        },
        h('option', { value: 'global' }, '全局（所有会话可检索）'),
        h('option', { value: 'workspace' }, '仅来源工作区')),
        h('span', { className: 'al-muted' }, item.workspace ? `来源工作区：${item.workspace}` : '来源未记录工作区'))

      const body = editing ? h('div', null,
        h('label', { className: 'al-field' }, h('span', null, '标题'),
          h('input', { className: 'al-input', value: draft.title, onChange: (event) => setDraft({ ...draft, title: event.target.value }) })),
        h('label', { className: 'al-field' }, h('span', null, '核心作用（一句话）'),
          h('textarea', { className: 'al-textarea', style: { minHeight: '58px' }, value: draft.summary, onChange: (event) => setDraft({ ...draft, summary: event.target.value }) })),
        h('label', { className: 'al-field' }, h('span', null, '关键技能（逗号分隔，建议 2～4 个）'),
          h('input', { className: 'al-input', value: draft.keySkills, placeholder: '例如：数据核对、公式改写、报告生成', onChange: (event) => setDraft({ ...draft, keySkills: event.target.value }) })),
        h('label', { className: 'al-field' }, h('span', null, '适用场景'),
          h('input', { className: 'al-input', value: draft.whenToUse, onChange: (event) => setDraft({ ...draft, whenToUse: event.target.value }) })),
        h('div', { className: 'al-row' },
          h('label', { className: 'al-field', style: { flex: 1, minWidth: '180px' } }, h('span', null, '分类'),
            h('select', { className: 'al-select', value: draft.category, onChange: (event) => setDraft({ ...draft, category: event.target.value }) },
              ...categories.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
          h('label', { className: 'al-field', style: { flex: 2, minWidth: '220px' } }, h('span', null, '标签（逗号分隔）'),
            h('input', { className: 'al-input', value: draft.tags, onChange: (event) => setDraft({ ...draft, tags: event.target.value }) }))),
        h('label', { className: 'al-field' }, h('span', null, item.kind === 'skill' ? 'Skill 正文（Markdown）' : '成果正文（Markdown）'),
          h('textarea', { className: 'al-textarea', style: { minHeight: '260px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }, value: draft.content, onChange: (event) => setDraft({ ...draft, content: event.target.value }) })))
        : h('div', null,
          purposeBox,
          scopeWarning ? h('div', { className: 'al-banner al-banner-warn', style: { margin: '8px 0 0' } }, scopeWarning) : null,
          item.whenToUse ? h('div', { className: 'al-muted', style: { marginTop: '6px' } }, `适用场景：${item.whenToUse}`) : null,
          item.requirements ? h('div', { className: 'al-muted', style: { marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '3px' } },
            item.requirements.focus ? h('div', null, `提炼要求：${item.requirements.focus}`) : null,
            item.requirements.constraints ? h('div', null, `生成限制：${item.requirements.constraints}`) : null,
            h('div', null, `参考轮次：${item.requirements.usedTurns?.length ? `第 ${item.requirements.usedTurns.join('、')} 轮` : '最近一轮'}；严格依据来源：${item.requirements.strict ? '是' : '否'}`)) : null,
          h('pre', { className: 'al-content-preview' }, item.content || '（暂无正文）'),
          h('div', { className: 'al-muted' },
            `正文约 ${item.tokenEstimate ?? 0} tokens；整理消耗：输入 ${item.usage?.inputTokens ?? 0} / 输出 ${item.usage?.outputTokens ?? 0} tokens；来源：${item.sourceTitle || '未记录'}；生成：${generatorLabel(item.generator)}`),
          item.generationNote ? h('div', { className: 'al-muted', style: { marginTop: '4px' } }, item.generationNote) : null,
          item.kind === 'skill' && item.skillFile ? h('div', { className: 'al-muted', style: { marginTop: '4px' } }, `SKILL.md 已导出：${item.skillFile}`) : null,
          item.versions?.length > 1 ? h('div', { style: { marginTop: '8px' } },
            h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: () => setShowVersions((value) => !value) },
              `${showVersions ? '收起' : '查看'}版本历史（${item.versions.length}）`),
            showVersions ? h('div', { className: 'al-muted', style: { marginTop: '6px' } },
              ...item.versions.slice().reverse().map((version) => h('div', { key: version.version },
                `v${version.version} · ${formatDate(version.createdAt)} · ${version.note || 'edited'} · ${String(version.content || '').length} 字符`))) : null) : null)

      return h('div', { className: 'al-modal', role: 'dialog', 'aria-modal': true, 'aria-label': '成果详情' },
        h('div', { className: 'al-modal-head' },
          titleBlock || h('div', null, h('h2', { className: 'al-modal-title' }, '编辑成果')),
          h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 16 }))),
        current.errorMessage ? h('div', { className: 'al-banner al-banner-error' }, current.errorMessage) : null,
        notice ? h('div', { className: 'al-banner', style: { margin: '8px 0' } }, notice) : null,
        meta,
        scopeRow,
        body,
        h('div', { className: 'al-divider' }),
        actions)
    }

    function MenuModal({ modal }) {
      const current = useStore()
      const stats = current.snapshot?.stats
      return h('div', { className: 'al-modal al-modal-narrow', role: 'dialog', 'aria-modal': true, 'aria-label': '成果库菜单' },
        h('div', { className: 'al-modal-head' },
          h('div', null,
            h('h2', { className: 'al-modal-title' }, '成果库'),
            h('p', { className: 'al-modal-sub' }, '把当前会话的成果沉淀到本地成果库。整理在后台单独完成，不会向当前对话追加消息。')),
          h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 16 }))),
        current.errorMessage ? h('div', { className: 'al-banner al-banner-error' }, current.errorMessage) : null,
        stats ? h('div', { className: 'al-muted', style: { marginBottom: '4px' } }, `当前成果库：${stats.total} 条成果，其中 ${stats.verified} 条已验证。`) : null,
        h('button', {
          type: 'button', className: 'al-action-card',
          onClick: () => openSkillCandidates(modal.sessionId),
          disabled: Boolean(current.busy),
        },
        h('span', { className: 'al-action-title' }, h(Glyph, { name: 'bolt', size: 15 }), '制成 Skill（先扫描候选）'),
        h('span', { className: 'al-action-desc' }, '先扫描整场会话，列出值得进一步提炼的 Skill 候选与依据；你选定一个后，再自动预填取材轮次、核对预览并深度提炼。扫描只生成候选清单，不会写入成果库。'),
        ),
        h('button', {
          type: 'button', className: 'al-action-card',
          onClick: () => generateFromSession(modal.sessionId, 'note', current.useModelForText),
          disabled: Boolean(current.busy),
        },
        h('span', { className: 'al-action-title' }, h(Glyph, { name: 'book', size: 15 }), '文本描述成果'),
        h('span', { className: 'al-action-desc' }, '默认使用受控模型生成名称、核心作用、关键技能并自动分类（输出上限 3072 tokens，截断、空响应或格式异常时最多重试一次）；取消下方选项可改用本地抽取（0 模型 token）。'),
        ),
        h('label', { className: 'al-check' },
          h('input', {
            type: 'checkbox', checked: current.useModelForText,
            onChange: (event) => toggleModelForText(event.target.checked),
          }),
          '用模型精炼文本成果（推荐；输出上限 3072 tokens，截断、空响应或格式异常时最多重试一次，核心信息过弱时可能追加受控调用）'),
        h('button', {
          type: 'button', className: 'al-action-card', onClick: openLibraryPage,
        },
        h('span', { className: 'al-action-title' }, h(Glyph, { name: 'search', size: 15 }), '打开成果库'),
        h('span', { className: 'al-action-desc' }, '查看、搜索、验证、编辑或删除已有成果，并查看自动分类结果。')),
        h('div', { className: 'al-row', style: { justifyContent: 'flex-end', marginTop: '14px' } },
          h('button', { type: 'button', className: 'al-btn', onClick: closeModal }, '关闭')))
    }

    function candidateConfidenceLabel(candidate) {
      return typeof candidate?.confidence === 'number'
        ? `置信度 ${Math.round(Math.max(0, Math.min(1, candidate.confidence)) * 100)}%`
        : ''
    }

    function SkillCandidatesModal({ modal }) {
      const current = useStore()
      const [scan, setScan] = useState({ status: 'loading', data: null, error: '', refreshing: true })
      const activeRef = useRef(null)

      const startScan = (force) => {
        const sessionId = modal.sessionId
        const existing = activeRef.current
        if (existing) {
          clearTimeout(existing.abortTimer)
          if (existing.sessionId === sessionId && !existing.controller.signal.aborted && !force) return existing
          existing.controller.abort()
        }
        const controller = new AbortController()
        const entry = { controller, sessionId, abortTimer: null }
        activeRef.current = entry
        setScan((previous) => ({
          status: previous.data ? 'ready' : 'loading',
          data: previous.data,
          error: '',
          refreshing: true,
        }))
        apiPost({ action: 'scanCandidates', sessionId, force: Boolean(force) }, { signal: controller.signal })
          .then((data) => {
            if (activeRef.current === entry) activeRef.current = null
            if (controller.signal.aborted) return
            setScan({ status: 'ready', data, error: '', refreshing: false })
          })
          .catch((error) => {
            if (activeRef.current === entry) activeRef.current = null
            if (controller.signal.aborted || error?.name === 'AbortError') return
            setScan((previous) => ({
              status: previous.data ? 'ready' : 'error',
              data: previous.data,
              error: error?.message || '扫描整场会话失败。',
              refreshing: false,
            }))
          })
        return entry
      }

      useEffect(() => {
        setScan({ status: 'loading', data: null, error: '', refreshing: true })
        const entry = startScan(false)
        return () => {
          const active = activeRef.current
          if (active && active.controller === entry.controller) {
            // Defer cancellation so a quick remount (for example React StrictMode) can reuse the request.
            active.abortTimer = setTimeout(() => { active.controller.abort() }, 0)
          }
        }
      }, [modal.sessionId])

      const data = scan.data
      const candidates = Array.isArray(data?.candidates) ? data.candidates : []
      const skillCandidates = candidates.filter((candidate) => candidate.kind === 'skill')
      const otherCandidates = candidates.filter((candidate) => candidate.kind !== 'skill')
      const usage = data?.usage || {}
      const scannedCount = Array.isArray(data?.scannedTurns) ? data.scannedTurns.length : 0
      const totalTurns = Number.isFinite(data?.totalTurns) ? data.totalTurns : 0
      const loading = !data && scan.refreshing

      const stats = data ? h('div', { className: 'al-scan-stats' },
        h('span', { className: 'al-scan-stat' }, `扫描覆盖：${scannedCount} 轮有完整答复 / 会话共 ${totalTurns} 轮`),
        data.model ? h('span', { className: 'al-scan-stat' }, `模型：${data.model}`) : null,
        h('span', { className: 'al-scan-stat' }, `扫描用量：${Number(usage.totalTokens) || 0} tokens`),
        data.cached ? h('span', { className: 'al-scan-stat' }, '本次复用扫描缓存') : null) : null

      const usageNote = data
        ? (data.cached
          ? '候选结果来自本会话的扫描缓存，本次没有重复调用模型；会话新增内容后缓存会自动失效。'
          : `本次扫描单独消耗 ${Number(usage.totalTokens) || 0} tokens（输入 ${Number(usage.inputTokens) || 0} / 输出 ${Number(usage.outputTokens) || 0}），不计入之后生成的成果用量。`)
        : ''

      const warnings = data?.warnings?.length
        ? h('div', null, ...data.warnings.map((warning, index) => h('div', {
          className: 'al-banner al-banner-warn', key: `scan-warning-${index}`,
        }, warning)))
        : null

      const errorBlock = scan.error
        ? h('div', { className: 'al-banner al-banner-error' }, `扫描失败：${scan.error}`)
        : null

      const refreshingBlock = scan.refreshing && data
        ? h('div', { className: 'al-banner' }, '正在重新扫描整场会话…会再次调用模型，请稍候。')
        : null

      const loadingBlock = loading
        ? h('div', { className: 'al-panel', style: { marginBottom: 0 } },
          h('div', { className: 'al-generating' },
            h('div', { className: 'al-spinner' }),
            h('div', null,
              h('div', { style: { fontSize: '13px', fontWeight: 620 } }, '正在扫描整场会话…'),
              h('div', { className: 'al-muted', style: { marginTop: '4px' } }, '会查看所有已完成轮次的用户消息、最终答复与可见工具顺序，再按任务归纳 Skill 候选。扫描期间不会写入任何成果；关闭弹窗会取消本次扫描。'))))
        : null

      const errorEmpty = !data && scan.status === 'error'
        ? h('div', { className: 'al-empty' }, '扫描没有完成。可以点击下方“重试”，或直接手动选择轮次。')
        : null

      const skillBlock = data
        ? (skillCandidates.length
          ? h('div', { className: 'al-candidate-list' },
            ...skillCandidates.map((candidate) => {
              const turnText = formatTurnRanges(candidate.usedTurns || [])
              const confidence = candidateConfidenceLabel(candidate)
              return h('div', { className: 'al-candidate', key: candidate.id || candidate.title },
                h('div', { className: 'al-candidate-head' },
                  h('div', { className: 'al-candidate-heading' },
                    h('div', { className: 'al-candidate-row' },
                      h(Badge, { tone: 'skill' }, 'Skill 候选'),
                      turnText ? h('span', { className: 'al-muted' }, `第 ${turnText} 轮`) : null,
                      confidence ? h('span', { className: 'al-muted' }, confidence) : null),
                    h('div', { className: 'al-candidate-title' }, candidate.title)),
                  h('button', {
                    type: 'button', className: 'al-btn al-btn-primary', style: { flex: 'none' },
                    onClick: () => openCandidateSkill(modal.sessionId, candidate),
                    disabled: Boolean(current.busy) || scan.refreshing,
                  }, h(Glyph, { name: 'bolt', size: 13 }), '提炼此 Skill')),
                h('div', { className: 'al-candidate-summary' }, candidate.summary),
                candidate.trigger ? h('div', { className: 'al-candidate-text' },
                  h('b', null, '适用时机：'), candidate.trigger) : null,
                candidate.evidence ? h('div', { className: 'al-candidate-text al-candidate-evidence' },
                  h('b', null, '依据：'), candidate.evidence) : null,
                turnText ? h('div', { className: 'al-candidate-text' },
                  `涉及轮次：第 ${(candidate.usedTurns || []).join('、')} 轮。选定后会预填取材范围，下一步仍可核对和调整。`) : null)
            }))
          : h('div', { className: 'al-empty' }, '这次扫描没有发现值得进一步提炼的 Skill 候选。',
            h('div', { className: 'al-muted', style: { marginTop: '6px' } }, '可以重新扫描，或手动选择轮次自行判断。')))
        : null

      const othersBlock = otherCandidates.length
        ? h('details', { className: 'al-candidate-others' },
          h('summary', null, `未建议做成 Skill 的条目（${otherCandidates.length}）`),
          h('div', { className: 'al-candidate-others-list' },
            ...otherCandidates.map((candidate) => {
              const turnText = formatTurnRanges(candidate.usedTurns || [])
              const isNote = candidate.kind === 'note'
              return h('div', { className: 'al-candidate-other', key: candidate.id || candidate.title },
                h('div', { className: 'al-candidate-row' },
                  h(Badge, { tone: isNote ? null : 'deprecated' }, isNote ? '更适合文本成果' : '建议忽略'),
                  turnText ? h('span', { className: 'al-muted' }, `第 ${turnText} 轮`) : null),
                h('div', { className: 'al-candidate-other-title' }, candidate.title),
                h('div', { className: 'al-candidate-text' }, candidate.summary),
                candidate.evidence ? h('div', { className: 'al-candidate-text' }, `依据：${candidate.evidence}`) : null,
                h('div', { className: 'al-candidate-text' }, '这类条目不提供直接的“提炼此 Skill”按钮；如需另行判断，可用下方“手动选择轮次”。'))
            })))
        : null

      return h('div', { className: 'al-modal al-modal-mid al-modal-scrollable', role: 'dialog', 'aria-modal': true, 'aria-label': 'Skill 候选' },
        h('div', { className: 'al-modal-body' },
          h('div', { className: 'al-modal-head' },
            h('div', null,
              h('h2', { className: 'al-modal-title' }, '发现 Skill 候选'),
              h('p', { className: 'al-modal-sub' }, '先扫描整场会话，按任务列出值得进一步提炼的 Skill 候选；选定后再深度提炼。')),
            h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal },
              h(Glyph, { name: 'close', size: 16 }))),
          current.errorMessage ? h('div', { className: 'al-banner al-banner-error' }, current.errorMessage) : null,
          errorBlock,
          refreshingBlock,
          stats,
          usageNote ? h('div', { className: 'al-scan-note' }, usageNote) : null,
          h('div', { className: 'al-banner' },
            '扫描只生成候选清单，不会写入或修改成果库；只有选定候选并生成后才会保存草稿。扫描在支持的模型上使用较低推理强度，与后续提炼一样沿用 DSH 当前/默认模型，目前没有独立的本地扫描模型设置。'),
          warnings,
          loadingBlock,
          errorEmpty,
          skillBlock,
          othersBlock),
        h('div', { className: 'al-modal-actions' },
          h('div', { className: 'al-modal-action-info' },
            h('div', { className: 'al-scope-note' }, '选定候选后仍会先展示取材预览；生成结果需你检查并标记已验证，才会进入新会话的可检索清单。')),
          h('div', { className: 'al-row' },
            h('button', {
              type: 'button', className: 'al-btn',
              onClick: () => startScan(Boolean(data)),
              disabled: scan.refreshing || Boolean(current.busy),
              title: '重新扫描会再次调用模型并消耗 token；会话新增轮次后缓存会自动失效',
            }, scan.refreshing ? '扫描中…' : (data ? '重新扫描' : '重试')),
            h('button', {
              type: 'button', className: 'al-btn',
              onClick: () => openSkillOptions(modal.sessionId),
              disabled: Boolean(current.busy),
            }, '手动选择轮次'),
            h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: closeModal }, '关闭'))))
    }

    function SkillOptionsModal({ modal }) {
      const current = useStore()
      const draft = current.skillDraft || { focus: '', constraints: '', sourceScope: 'latest', turns: '', strict: true }
      const fromCandidates = modal.fromCandidates === true
      const [outline, setOutline] = useState(null)
      const [outlineError, setOutlineError] = useState('')
      const [showOutline, setShowOutline] = useState(false)
      const [preview, setPreview] = useState(null)
      const [previewError, setPreviewError] = useState('')
      const [previewLoading, setPreviewLoading] = useState(true)
      const [warningAcknowledged, setWarningAcknowledged] = useState(false)
      const setDraft = (patch) => updateUi({ skillDraft: { ...draft, ...patch } })

      useEffect(() => {
        let cancelled = false
        apiPost({ action: 'outline', sessionId: modal.sessionId })
          .then((result) => {
            if (cancelled) return
            setOutline(result)
            setOutlineError('')
          })
          .catch((error) => {
            if (cancelled) return
            setOutline(null)
            setOutlineError(error?.message || '无法读取会话目录。')
          })
        return () => { cancelled = true }
      }, [modal.sessionId])

      const focusValue = draft.focus || ''
      const constraintsValue = draft.constraints || ''
      const scopeValue = draft.sourceScope === 'related' && !focusValue.trim() ? 'latest' : (draft.sourceScope || 'latest')
      const turnsValue = draft.turns || ''
      const selectedTurns = parseSelectedTurns(turnsValue)

      useEffect(() => {
        let cancelled = false
        setPreviewLoading(true)
        setPreviewError('')
        setPreview(null)
        const timer = setTimeout(() => {
          apiPost({
            action: 'previewScope',
            sessionId: modal.sessionId,
            focus: focusValue,
            constraints: constraintsValue,
            sourceScope: scopeValue,
            turns: turnsValue,
          }).then((result) => {
            if (cancelled) return
            setPreview(result)
            setPreviewError('')
          }).catch((error) => {
            if (cancelled) return
            setPreview(null)
            setPreviewError(error?.message || '无法计算取材范围。')
          }).finally(() => {
            if (!cancelled) setPreviewLoading(false)
          })
        }, 300)
        return () => {
          cancelled = true
          clearTimeout(timer)
        }
      }, [modal.sessionId, focusValue, constraintsValue, scopeValue, turnsValue])

      const warningKey = preview?.warnings?.join('\n') || ''
      useEffect(() => {
        setWarningAcknowledged(false)
      }, [warningKey])

      const updateFocus = (value) => {
        const patch = { focus: value }
        if (!draft.focus?.trim() && value.trim() && draft.sourceScope === 'latest') patch.sourceScope = 'related'
        if (!value.trim() && draft.sourceScope === 'related') patch.sourceScope = 'latest'
        setDraft(patch)
      }
      const updateScope = (value) => {
        setDraft({ sourceScope: value })
        if (value === 'turns') setShowOutline(true)
      }
      const chooseOnlyTurn = (turn) => {
        setDraft({ sourceScope: 'turns', turns: String(turn) })
        setShowOutline(true)
      }
      const toggleTurn = (turn, checked) => {
        const next = checked
          ? [...new Set([...selectedTurns, turn])]
          : selectedTurns.filter((entry) => entry !== turn)
        setDraft({ sourceScope: 'turns', turns: formatTurnRanges(next, '-', ',') })
      }
      const submit = () => {
        if (previewLoading || previewError || !preview || preview.hasUsableContent === false) return
        if (preview.warnings?.length && !warningAcknowledged) return
        generateFromSession(modal.sessionId, 'skill', false, { ...draft, sourceScope: scopeValue }, fromCandidates ? {
          fromCandidates: true,
          candidateTitle: modal.candidateTitle,
          candidateEvidence: modal.candidateEvidence,
          candidateTrigger: modal.candidateTrigger,
        } : undefined)
      }
      const back = () => {
        if (current.busy) return
        if (fromCandidates) openSkillCandidates(modal.sessionId)
        else updateUi({ modal: { type: 'menu', sessionId: modal.sessionId }, errorMessage: null })
      }
      const scopeHint = scopeValue === 'turns'
        ? '只使用手动选中的轮次中已完成的最终答复。'
        : scopeValue === 'latest'
          ? '只参考最近一轮已完成的最终答复；它不代表整场会话的主题。'
          : '用本地关键词在已完成的轮次中匹配，最多 4 轮，不额外调用模型。'
      let blockedReason = ''
      if (previewLoading) blockedReason = '正在计算取材范围…'
      else if (previewError) blockedReason = '请先修正上方的取材设置。'
      else if (!preview || preview.hasUsableContent === false) blockedReason = '当前没有可整理的成果内容。'
      else if (preview.warnings?.length && !warningAcknowledged) blockedReason = '请先核对取材提示并勾选确认。'

      const previewBlock = h('div', { className: 'al-scope-preview' },
        h('div', { className: 'al-scope-title' }, '取材预览'),
        previewLoading
          ? h('div', { className: 'al-muted' }, '正在计算取材范围…')
          : previewError
            ? h('div', { className: 'al-banner al-banner-error', style: { margin: '4px 0 0' } }, previewError)
            : preview
              ? h(React.Fragment, null,
                h('div', { className: 'al-scope-summary' }, scopeSummary(preview, true) || '未选择内容'),
                preview.title ? h('div', { className: 'al-muted' }, `来源会话：${preview.title}`) : null,
                ...(preview.warnings || []).map((warning, index) => h('div', {
                  className: 'al-banner al-banner-warn', key: `warning-${index}`, style: { margin: '6px 0 0' },
                }, warning)),
                ...(preview.previews || []).slice(0, 4).map((turn) => h('div', { className: 'al-scope-turn', key: turn.turn },
                  h('div', { className: 'al-scope-turn-title' }, `第 ${turn.turn} 轮`),
                  h('div', { className: 'al-scope-turn-text' }, `用户：${turn.user || '（无）'}`),
                  h('div', { className: 'al-scope-turn-text' }, `最终答复：${turn.final || '（无）'}`))),
                (preview.previews?.length || 0) > 4
                  ? h('div', { className: 'al-muted', style: { marginTop: '4px' } }, `另有 ${preview.previews.length - 4} 轮已选，未在此展开。`)
                  : null,
                preview.hasUsableContent === false
                  ? h('div', { className: 'al-banner al-banner-warn', style: { margin: '6px 0 0' } }, '当前会话还没有可整理的成果内容，无法生成。')
                  : null)
              : null)

      const outlineBlock = h('div', { className: 'al-outline' },
        h('div', { className: 'al-row', style: { justifyContent: 'space-between', gap: '8px' } },
          h('span', { className: 'al-scope-title' }, outline
            ? `会话目录（共 ${outline.total} 轮${outline.completed < outline.total ? `，其中 ${outline.completed} 轮有完整答复` : ''}${outline.truncated ? `，显示最近 ${outline.turns.length} 轮` : ''}）`
            : '会话目录'),
          h('button', {
            type: 'button', className: 'al-btn al-btn-ghost', disabled: !outline,
            onClick: () => setShowOutline((value) => !value),
          }, showOutline ? '收起' : '展开')),
        outlineError ? h('div', { className: 'al-muted', style: { marginTop: '4px' } }, outlineError) : null,
        showOutline && outline ? h('div', { className: 'al-outline-list' },
          outline.turns.length ? outline.turns.map((turn) => {
            const turnsMode = scopeValue === 'turns'
            const checked = selectedTurns.includes(turn.turn)
            return h('div', { className: 'al-outline-row', key: turn.turn },
              turnsMode ? h('input', {
                type: 'checkbox', className: 'al-skill-check', checked,
                'aria-label': `选择第 ${turn.turn} 轮`,
                onChange: (event) => toggleTurn(turn.turn, event.target.checked),
              }) : null,
              h('div', { className: 'al-outline-body' },
                h('div', { className: 'al-outline-head' },
                  h('span', null, `第 ${turn.turn} 轮`),
                  turnsMode ? null : h('button', {
                    type: 'button', className: 'al-btn al-btn-ghost',
                    onClick: () => chooseOnlyTurn(turn.turn),
                  }, '只选此轮')),
                h('div', { className: 'al-outline-user' }, `用户：${turn.user || '（无）'}`),
                h('div', { className: 'al-outline-final' }, `最终答复：${turn.final || '（无）'}`)))
          }) : h('div', { className: 'al-muted' }, '当前会话还没有已完成的轮次。')
        ) : null)

      return h('div', { className: 'al-modal al-modal-mid al-modal-scrollable', role: 'dialog', 'aria-modal': true, 'aria-label': 'Skill 生成设置' },
        h('div', { className: 'al-modal-body' },
        h('div', { className: 'al-modal-head' },
          h('div', null,
            h('h2', { className: 'al-modal-title' }, fromCandidates ? '深度提炼 Skill' : '制成 Skill'),
            h('p', { className: 'al-modal-sub' }, fromCandidates
              ? '已按所选候选预填主题与取材轮次；请核对取材预览和候选依据，仍可调整后再生成。'
              : '先确认取材轮次，再生成 Skill 草稿。取材预览会显示实际使用的轮次和内容摘要，避免把会话中的支线任务当成本场成果。')),
          h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 16 }))),
        current.errorMessage ? h('div', { className: 'al-banner al-banner-error' }, current.errorMessage) : null,
        fromCandidates ? h('div', { className: 'al-banner' },
          h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, `候选：${modal.candidateTitle || '（未命名候选）'}`),
          modal.candidateEvidence ? h('div', { style: { marginTop: '4px' } }, `候选依据：${modal.candidateEvidence}`) : null,
          modal.candidateTrigger ? h('div', { style: { marginTop: '4px' } }, `建议触发时机：${modal.candidateTrigger}`) : null,
          h('div', { className: 'al-muted', style: { marginTop: '4px' } }, '已把候选涉及的轮次和主题预填到下方（取材方式为“手动选择轮次”）；你可以继续修改。')) : null,
        h('label', { className: 'al-field' },
          h('span', null, '想提炼什么（主题）'),
          h('textarea', {
            className: 'al-textarea', style: { minHeight: '64px' }, maxLength: 400,
            placeholder: '例如：根据本会话中关于“季度复盘报告生成流程”的内容',
            value: focusValue, 'aria-label': '想提炼什么',
            onChange: (event) => updateFocus(event.target.value),
          }),
          h('span', { className: 'al-muted' }, '填写后会按主题在本地匹配已完成的轮次；留空则可使用“仅最近一轮”或“手动选择轮次”。不读取内部推理过程。')),
        h('label', { className: 'al-field' },
          h('span', null, '限制（可选）'),
          h('textarea', {
            className: 'al-textarea', style: { minHeight: '64px' }, maxLength: 800,
            placeholder: '例如：只提炼可复用步骤，不包含具体业务数字、姓名和临时文件路径',
            value: constraintsValue, 'aria-label': '生成限制',
            onChange: (event) => setDraft({ constraints: event.target.value }),
          }),
          h('span', { className: 'al-muted' }, '只约束写法，不参与内容筛选。想限定主题，请填写上方“想提炼什么”，或直接选择轮次。')),
        h('div', { className: 'al-row', style: { alignItems: 'flex-start', gap: '12px' } },
          h('label', { className: 'al-field', style: { flex: 1, minWidth: '220px' } },
            h('span', null, '取材方式'),
            h('select', {
              className: 'al-select', value: scopeValue, 'aria-label': '取材方式',
              onChange: (event) => updateScope(event.target.value),
            },
            h('option', { value: 'latest' }, '仅最近一轮'),
            h('option', { value: 'related', disabled: !focusValue.trim() }, focusValue.trim() ? '按主题匹配本会话' : '按主题匹配（先填写主题）'),
            h('option', { value: 'turns' }, '手动选择轮次'))),
          scopeValue === 'turns' ? h('label', { className: 'al-field', style: { flex: 1, minWidth: '180px' } },
            h('span', null, '指定轮次'),
            h('input', {
              className: 'al-input', placeholder: '例如：1-13 或 2,4-6', value: turnsValue, 'aria-label': '指定轮次',
              onChange: (event) => setDraft({ turns: event.target.value }),
            })) : null),
        h('div', { className: 'al-muted', style: { marginTop: '-2px' } }, scopeHint),
        previewBlock,
        outlineBlock,
        h('label', { className: 'al-check' },
          h('input', {
            type: 'checkbox', checked: draft.strict !== false,
            onChange: (event) => setDraft({ strict: event.target.checked }),
          }),
          '严格依据所选来源内容（会话未提及的步骤、依赖或事实不要自行补全，可标注“待确认”）'),
        h('div', { className: 'al-banner', style: { marginTop: '12px' } },
          '将调用受控模型生成 Skill 正文、核心作用与关键技能（输出上限 12288 tokens；截断、空响应或格式异常时最多重试一次并降低推理强度；信息过弱时再优化一次）；取材匹配和预览在本地完成，不额外调用模型。当前对话上下文不会增加消息。')),
        h('div', { className: 'al-modal-actions' },
          h('div', { className: 'al-modal-action-info', 'aria-live': 'polite' },
            preview?.warnings?.length ? h('label', { className: 'al-check' },
              h('input', {
                type: 'checkbox', checked: warningAcknowledged,
                onChange: (event) => setWarningAcknowledged(event.target.checked),
              }),
              `我已核对取材提示（${preview.warnings.length}），仍然生成`) : null,
            blockedReason ? h('div', { className: 'al-scope-note' }, blockedReason) : null),
          h('div', { className: 'al-row' },
            h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: back, disabled: Boolean(current.busy) }, '返回'),
            h('button', {
              type: 'button', className: 'al-btn al-btn-primary', onClick: submit,
              disabled: Boolean(current.busy) || previewLoading || Boolean(previewError) || !preview || preview.hasUsableContent === false || (preview.warnings?.length && !warningAcknowledged),
            }, current.busy ? '生成中…' : '生成 Skill 草稿'))))
    }

    function SkillPickerModal({ modal }) {
      const current = useStore()
      const [query, setQuery] = useState('')
      useEffect(() => { ensureLoaded() }, [])
      const sessionId = modal.sessionId
      const selectedIds = current.snapshot?.selections?.[sessionId] || []
      const maxSelected = current.snapshot?.limits?.maxSelectedSkills || 8
      const skills = (current.snapshot?.items || []).filter((item) => item.kind === 'skill' && item.status === 'verified')
      const q = query.trim().toLowerCase()
      const filtered = skills.filter((item) => !q || `${item.title}\n${item.summary}\n${(item.keySkills || []).join(' ')}\n${(item.tags || []).join(' ')}`.toLowerCase().includes(q))
      const atLimit = selectedIds.length >= maxSelected
      return h('div', { className: 'al-modal al-modal-mid', role: 'dialog', 'aria-modal': true, 'aria-label': '选择本会话 Skills' },
        h('div', { className: 'al-modal-head' },
          h('div', null,
            h('h2', { className: 'al-modal-title' }, '本会话 Skills'),
            h('p', { className: 'al-modal-sub' }, `从已验证的 Skill 中选择。只把名称与一句说明带入上下文，完整正文在需要时通过 library get 加载；最多 ${maxSelected} 个。`)),
          h('button', { type: 'button', className: 'al-iconbtn', title: '关闭', onClick: closeModal }, h(Glyph, { name: 'close', size: 16 }))),
        current.errorMessage ? h('div', { className: 'al-banner al-banner-error' }, current.errorMessage) : null,
        current.error ? h('div', { className: 'al-banner al-banner-error' }, current.error) : null,
        h('div', { className: 'al-row', style: { marginTop: '8px' } },
          h('input', {
            className: 'al-input al-search', placeholder: '搜索 Skill…', value: query,
            onChange: (event) => setQuery(event.target.value), 'aria-label': '搜索 Skill',
          }),
          h('span', { className: 'al-muted' }, `已选 ${selectedIds.length} / ${maxSelected}`)),
        !current.snapshot ? h('div', { className: 'al-empty' }, current.loading ? '正在读取 Skill…' : '尚未读取到 Skill。')
          : !skills.length ? h('div', { className: 'al-empty' },
            '还没有已验证的 Skill。先在成果库中把 Skill 草稿检查并标记为“已验证”，再回到这里选择。',
            h('div', { style: { marginTop: '10px' } },
              h('button', { type: 'button', className: 'al-btn al-btn-primary', onClick: openLibraryPage }, '打开成果库')))
          : h('div', { className: 'al-skill-list' },
            ...filtered.map((item) => {
              const selected = selectedIds.includes(item.id)
              const disabled = !selected && atLimit
              return h('label', {
                key: item.id, className: 'al-skill-row', 'data-selected': selected ? 'true' : 'false',
                style: disabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined,
              },
              h('input', {
                type: 'checkbox', className: 'al-skill-check', checked: selected, disabled,
                onChange: (event) => toggleSkill(sessionId, item.id, event.target.checked),
              }),
              h('span', { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 } },
                h('span', { style: { fontWeight: 620, fontSize: '13px', lineHeight: 1.4 } }, item.title),
                h('span', { className: 'al-muted' }, item.summary || '（暂无核心作用说明）'),
                h(KeySkills, { skills: item.keySkills, max: 3, label: '关键技能' }),
                h('span', { className: 'al-row', style: { gap: '5px' } },
                  h(Badge, null, categoryLabel(current.snapshot, item.category)),
                  h('span', { className: 'al-muted' }, `v${item.version} · 正文约 ${item.tokenEstimate ?? 0} tokens`),
                  ...(item.tags || []).slice(0, 3).map((tag, index) => h('span', { key: `${tag}-${index}`, className: 'al-tag' }, tag)))))
            }),
            !filtered.length ? h('div', { className: 'al-empty' }, '没有匹配的 Skill。') : null),
        h('div', { className: 'al-row', style: { justifyContent: 'space-between', marginTop: '14px' } },
          h('button', { type: 'button', className: 'al-btn al-btn-ghost', onClick: openLibraryPage }, '管理成果库'),
          h('button', { type: 'button', className: 'al-btn al-btn-primary', onClick: closeModal }, '完成')))
    }

    function GeneratingModal({ modal }) {
      const current = useStore()
      const isSkill = modal.kind === 'skill'
      return h('div', { className: 'al-modal al-modal-narrow', role: 'dialog', 'aria-modal': true, 'aria-label': '正在整理成果' },
        h('div', { className: 'al-generating' },
          h('div', { className: 'al-spinner' }),
          h('div', null,
            h('h2', { className: 'al-modal-title' }, isSkill ? '正在提炼 Skill 草稿…' : '正在整理文本成果…'),
            h('p', { className: 'al-modal-sub' }, isSkill
              ? '正在按你填写的提炼要求与限制，参考选定的会话轮次整理 Skill；使用受控模型生成正文、核心作用与关键技能（输出上限 12288 tokens；截断、空响应或格式异常时最多重试一次并降低推理强度；信息过弱时再优化一次），不可用时降级为本地抽取。当前对话上下文不会增加消息。'
              : current.useModelForText
                ? '将使用受控模型生成名称、核心作用、关键技能与分类（输出上限 3072 tokens，截断、空响应或格式异常时最多重试一次，信息过弱时可能追加调用）。当前对话上下文不会增加消息。'
                : '正在本地抽取当前会话成果，不调用模型、不消耗模型 token。当前对话上下文不会增加消息。'))))
    }

    function OverlayHost() {
      const current = useStore()
      const modal = current.modal
      useEffect(() => {
        if (!modal) return
        const onKey = (event) => { if (event.key === 'Escape') closeModal() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [modal])
      if (!modal) return null
      let content
      if (modal.type === 'menu') content = h(MenuModal, { modal })
      else if (modal.type === 'skill-candidates') content = h(SkillCandidatesModal, { modal })
      else if (modal.type === 'skill-options') content = h(SkillOptionsModal, { modal })
      else if (modal.type === 'skills') content = h(SkillPickerModal, { modal })
      else if (modal.type === 'item') content = h(ItemDetailModal, { modal })
      else if (modal.type === 'generating') content = h(GeneratingModal, { modal })
      else return null
      return h('div', {
          className: 'al-overlay',
          onMouseDown: (event) => { if (event.target === event.currentTarget) closeModal() },
        }, content)
    }

    return {
      inject: ['slots', 'layout', 'uiWorkspace'],
      apply(ctx) {
        runtime.layout = ctx.layout
        runtime.uiWorkspace = ctx.uiWorkspace || null
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.achievementLibraryStyle = 'true'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => style.remove()
        })
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'achievement-library-actions', order: 20, label: '成果库',
        }, ComposerActions))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock', id: 'achievement-library-chips', order: 20, label: '本会话 Skills',
        }, SelectedSkillChips))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action', id: 'achievement-library', order: 10, label: '成果库',
        }, SidebarAction))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: 'achievement-library',
        }, LibraryPage))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'achievement-library-overlay', order: 100, label: '成果库',
        }, OverlayHost))
      },
    }
  },
})
