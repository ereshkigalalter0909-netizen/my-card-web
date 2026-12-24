import { useState } from 'react'
import { ChartNoAxesColumn, ChevronDown, Search } from 'lucide-react'
import type { ContextReport } from './sillytavern/context-report'
import './context-monitor.css'

const number = (n:number) => n.toLocaleString('zh-CN')

function ContextDetails({report}:{report:ContextReport}) {
  const [deferred,setDeferred] = useState(false)
  const [filter,setFilter] = useState('')
  const [category,setCategory] = useState('')
  const totals = new Map<string,number>()
  for (const row of report.loaded) totals.set(row.category,(totals.get(row.category) ?? 0) + row.tokens)
  const groups = [...totals].sort((a,b)=>b[1]-a[1])
  const rows = deferred ? report.deferred : report.loaded.filter(row=>!category || category === row.category)
  const visible = rows.filter(row=>(row.name+' '+row.reason).toLowerCase().includes(filter.trim().toLowerCase()))
  const historySize = totals.get('历史正文') ?? 0
  return <div className="context-body">
    <div className="context-stats">
      <span>本轮输入<b>{number(report.total)}</b></span>
      <span>本轮精简<b>{number(report.saved)}</b></span>
      <span>历史可再用<b>{number(report.historyAvailable)}</b></span>
    </div>
    <div className="context-note">
      {report.smart ? '按场景加载' : '常规加载'} · 预设上限 {number(report.limit)} · 回复预留 {number(report.reserve)}
      <br/>保留 {report.historyCount} 条历史消息{report.historyDropped > 0 && '，未带入 '+report.historyDropped+' 条'}
      {historySize > 0 && report.historyCount >= 4 && '，按近期平均长度约可再容纳 '+number(Math.floor(report.historyAvailable * report.historyCount / (2 * historySize)))+' 轮'}
      {report.auxiliary != null && <><br/>分离模式 · 辅助请求基础资料约 {number(report.auxiliary)}，另加新正文与指令</>}
    </div>
    <div className="context-groups" aria-label="按分类筛选已加载内容">
      {groups.map(([group,count])=><button type="button" key={group} aria-pressed={!deferred && category===group}
        onClick={()=>{setCategory(group===category ? '' : group);setDeferred(false);setFilter('')}}>
        <span>{group}</span>
        <i><i style={{width:(100*count / (report.total || 1))+'%'}}/></i>
        <span>{number(count)}</span>
      </button>)}
    </div>
    <div className="context-switch">
      <button type="button" aria-pressed={!deferred} onClick={()=>{setDeferred(false);setCategory('');setFilter('')}}>
        {category || '已加载'} · {report.loaded.filter(r=>!category || r.category===category).length}
      </button>
      <button type="button" aria-pressed={deferred} onClick={()=>{setDeferred(true);setCategory('');setFilter('')}}>已暂缓 · {report.deferred.length}</button>
    </div>
    <label className="context-search"><Search size={14} aria-hidden/>
      <input type="search" value={filter} autoComplete="off" aria-label="搜索条目或原因" placeholder="搜索条目或原因"
        onChange={e=>setFilter(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
    </label>
    <div className="context-rows" tabIndex={0} key={String(deferred)+category+filter} role="list" aria-label="上下文条目">
      {visible.map(({name,reason,tokens},i)=><div role="listitem" key={i}>
        <span>{name}<small>{reason}</small></span><b>{tokens ? number(tokens) : '—'}</b>
      </div>)}
      {!visible.length && <div className="context-note">{filter ? '未找到匹配的条目' : '本轮没有相关条目'}</div>}
    </div>
    <div className="context-note">单位为 Token，按发送前文本估算。历史余量受预设限制，不含工具封装与重试。{deferred && '“—”表示原本就未命中，不计入精简量。'}</div>
  </div>
}

export function ContextMonitor({report, expanded=false}:{report?:ContextReport;expanded?:boolean}) {
  const [open,setOpen] = useState(expanded)
  if (!report || !Array.isArray(report.loaded) || !Array.isArray(report.deferred) ||
      ![report.total, report.saved, report.limit, report.reserve, report.historyAvailable,
        report.historyCount, report.historyDropped, report.auxiliary ?? 0].every(Number.isFinite)) return null
  if (open && (!report.loaded.every(row=>typeof row?.category === 'string') ||
      ![...report.loaded,...report.deferred].every(row=>typeof row?.name === 'string' &&
        typeof row.reason === 'string' && Number.isFinite(row.tokens)))) return null
  return <details className="context-monitor" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary><ChartNoAxesColumn size={16}/>上下文监控 <span>约 {number(report.total)} Token</span><ChevronDown size={14}/></summary>
    {open && <ContextDetails report={report}/>}
  </details>
}
