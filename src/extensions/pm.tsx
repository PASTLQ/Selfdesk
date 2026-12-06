/**
 * PM(プロジェクトマネジメント)― docs/tools/pm.md
 * タスク・プロジェクトは SelfDesk の既存ツリーをそのまま読み書きする(複製しない)。
 * 新しく持つデータは「決定・課題ログ」(コレクション pm)だけ。
 */
import { useMemo, useState } from 'react'
import { registerView, registerCommand } from '../registry'
import { useStore, useCollection, addExt, patchExt, delExt, addTask, patchTask, addWbs, moveTask, shiftTask, toggleTask, delTask, promoteProject, demoteProject } from '../store'
import { rollup, descendants, childrenOf, hasChildren, rootProjects, wbs, subProjects, projectOf, isActionable } from '../core/tree'
import { today, fmtShort, durLabel, daysBetween, addDays, parse } from '../lib/date'
import { parseQuick } from '../lib/quick'
import { openTask } from '../ui-state'
import { go } from '../route'
import { Seg, Check } from '../ui'
import type { Task, ExtItem } from '../types'

type Tab = 'road' | 'dash' | 'log' | 'task' | 'wbs'
const OPEN = ['未対応', '対応中']
const KINDS = ['未決定', '決定', '課題', 'リスク']
const STATUS = ['未対応', '対応中', '解決', '見送り']

const CSS = `
.pm-tabs { overflow-x: auto; } .pm-tabs .seg { min-width: max-content; } .pm-tabs .seg button { flex: 1 0 auto; padding: 0 var(--s3); }
.pm-in { min-height: 28px; height: 28px; padding: 0 var(--s2); border: 1px solid var(--edge); border-radius: var(--r-sm); background: var(--surface); color: var(--fg); font-size: var(--t-sm); min-width: 0; width: 100%; }
.pm-in:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
.pm-sel { min-height: max(var(--ctl-h), var(--hit)); padding: 0 var(--s3); border: 1px solid var(--edge); border-radius: var(--r); background: var(--surface); color: var(--fg); max-width: 100%; }
.pm-gantt { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); overflow: hidden; }
.pm-grow { display: grid; grid-template-columns: minmax(104px, 200px) 1fr; border-bottom: 1px solid var(--border); min-height: 36px; align-items: center; }
.pm-grow:last-child { border-bottom: 0; }
.pm-glabel { padding: 0 var(--s2); font-size: var(--t-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; color: var(--fg); }
.pm-glabel:hover { text-decoration: underline; }
.pm-chart { position: relative; height: 36px; border-left: 1px solid var(--border); }
.pm-head .pm-chart { height: 28px; }
.pm-month { position: absolute; top: 6px; font-size: var(--t-xs); color: var(--muted); padding-left: 4px; border-left: 1px solid var(--border); height: 100%; top: 0; line-height: 28px; }
.pm-today { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--accent); opacity: .7; }
.pm-bar { position: absolute; top: 9px; height: 18px; border-radius: var(--r-sm); background: var(--accent-soft); border: 1px solid var(--accent-line); overflow: hidden; min-width: 6px; }
.pm-bar > i { display: block; height: 100%; background: var(--accent); opacity: .55; }
.pm-bar.late { border-color: var(--ng); background: var(--surface-2); } .pm-bar.late > i { background: var(--ng); }
.pm-bar.done { opacity: .6; }
.pm-ms { position: absolute; top: 12px; width: 11px; height: 11px; margin-left: -5px; transform: rotate(45deg); background: var(--fg); border: 0; padding: 0; cursor: pointer; }
.pm-ms.done { background: var(--muted); }
.pm-card { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); padding: var(--s3) var(--s4); display: flex; flex-direction: column; gap: 2px; }
.pm-card b { font-size: var(--t-xl); font-variant-numeric: tabular-nums; font-weight: 650; }
.pm-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--s3); }
.pm-list { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); padding: 0 var(--s3); }
.pm-item { display: flex; align-items: center; gap: var(--s3); min-height: var(--row-h); border-bottom: 1px solid var(--border); text-align: left; width: 100%; background: none; border-left: 0; border-right: 0; border-top: 0; padding: var(--s1) 0; color: var(--fg); cursor: pointer; text-decoration: none; }
.pm-item:last-child { border-bottom: 0; } .pm-item > span:first-child { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; }
.pm-tag { display: inline-block; padding: 0 8px; border-radius: var(--r-full); border: 1px solid var(--border); font-size: var(--t-xs); color: var(--muted); white-space: nowrap; }
.pm-tag[data-k="未決定"], .pm-tag[data-k="課題"] { color: var(--warn); border-color: var(--warn); } .pm-tag[data-k="リスク"] { color: var(--ng); border-color: var(--ng); } .pm-tag[data-k="決定"] { color: var(--ok); border-color: var(--ok); }
.pm-wscroll { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); }
.pm-wtable { min-width: 1000px; }
.pm-wrow { display: grid; grid-template-columns: 44px 24px 28px minmax(200px, 1fr) 124px 124px 70px auto; gap: var(--s1); align-items: center; min-height: 40px; padding: 0 var(--s2); border-bottom: 1px solid var(--border); }
.pm-wrow.head { font-size: var(--t-xs); color: var(--muted); min-height: 30px; }
.pm-wrow.done .pm-name { text-decoration: line-through; color: var(--muted); }
.pm-wrow .code { font-size: var(--t-xs); color: var(--muted); font-variant-numeric: tabular-nums; }
.pm-wrow .tog { padding: 0; width: 24px; min-height: 24px; }
.pm-wact { display: flex; gap: 0; }
.pm-wact .btn { padding: 0 6px; min-width: 28px; }
.pm-wact .on { color: var(--accent); }
.pm-ro { font-size: var(--t-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
`

function Pm({ param, nav }: { param?: string; nav: (p: string) => void }) {
  const tasks = useStore(s => s.tasks); const td = today()
  const roots = useMemo(() => rootProjects(tasks).filter(p => !p.archived).sort((a, b) => Number(a.done) - Number(b.done) || (a.order ?? 1e9) - (b.order ?? 1e9)), [tasks])
  const [tab, setTab] = useState<Tab>('road')
  const root = roots.find(p => p.id === param) ?? roots.find(p => !p.done) ?? roots[0]
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <style>{CSS}</style>
    {!root ? <div className="notice">プロジェクトがまだありません。「プロジェクト」画面で作成すると、ここで見渡せます。</div> : <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <label className="row" style={{ gap: 'var(--s2)' }}><span className="small muted">プロジェクト</span>
          <select className="pm-sel" aria-label="対象のプロジェクト" value={root.id} onChange={e => nav('pm/' + e.target.value)}>{roots.map(p => <option key={p.id} value={p.id}>{p.title}{p.done ? '(完了)' : ''}</option>)}</select></label>
        <a className="btn btn-sm" href={'#/projects/' + root.id}>プロジェクト詳細</a>
      </div>
      <div className="pm-tabs"><Seg value={tab} onChange={setTab} items={[['road', 'ロードマップ'], ['dash', 'ダッシュボード'], ['log', '決定・課題'], ['task', 'タスク'], ['wbs', 'WBS']]} /></div>
      {tab === 'road' && <Roadmap root={root} tasks={tasks} td={td} />}
      {tab === 'dash' && <Dashboard root={root} tasks={tasks} td={td} toLog={() => setTab('log')} />}
      {tab === 'log' && <Log root={root} tasks={tasks} td={td} />}
      {tab === 'task' && <TaskList root={root} tasks={tasks} td={td} />}
      {tab === 'wbs' && <Wbs root={root} tasks={tasks} td={td} />}
    </>}
  </div>
}

/** root と、その配下のプロジェクトを WBS の順に並べる(depth 付き) */
function projectRows(tasks: Task[], root: Task): { p: Task; depth: number }[] {
  const out: { p: Task; depth: number }[] = []
  const walk = (p: Task, depth: number) => { out.push({ p, depth }); subProjects(tasks, p.id).filter(c => !c.archived).forEach(c => walk(c, depth + 1)) }
  walk(root, 0); return out
}

/* ---------------- ロードマップ ---------------- */
function Roadmap({ root, tasks, td }: { root: Task; tasks: Task[]; td: string }) {
  const lanes = useMemo(() => projectRows(tasks, root).map(({ p, depth }) => {
    const r = rollup(tasks, p.id, td)
    const ms = descendants(tasks, p.id).filter(t => t.milestone && t.due && projectOf(tasks, t.id)?.id === p.id)
    return { p, depth, r, start: r.start, end: r.end, ms }
  }), [tasks, root, td])
  const dated = lanes.filter(l => l.start && l.end); const undated = lanes.filter(l => !(l.start && l.end))
  if (!dated.length) return <div className="stack"><div className="notice">日付の入った項目がまだありません。「WBS」で開始・期限を入れると、ここに横棒で並びます。</div><Undated rows={undated} /></div>
  const all = [td, ...dated.flatMap(l => [l.start!, l.end!, ...l.ms.map(m => m.due!)])].sort()
  let min = addDays(all[0], -3); let max = addDays(all[all.length - 1], 3)
  if (daysBetween(min, max) < 28) max = addDays(min, 28)
  const span = daysBetween(min, max); const x = (d: string) => (daysBetween(min, d) / span) * 100
  const months: { d: string; label: string }[] = []
  for (let d = parse(min), i = 0; i < 60; i++) { const first = new Date(d.getFullYear(), d.getMonth() + i, 1); const s = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-01`; if (s > max) break; if (s >= min) months.push({ d: s, label: `${first.getMonth() + 1}月` }) }
  return <div className="stack">
    <div className="pm-gantt" role="table" aria-label="ロードマップ">
      <div className="pm-grow pm-head"><div className="pm-glabel muted">{fmtShort(min)} 〜 {fmtShort(max)}</div>
        <div className="pm-chart">{months.map(m => <span key={m.d} className="pm-month" style={{ left: x(m.d) + '%' }}>{m.label}</span>)}<span className="pm-today" style={{ left: x(td) + '%' }} title="今日" /></div></div>
      {dated.map(({ p, depth, r, start, end, ms }) => {
        const left = x(start!); const w = Math.max(x(addDays(end!, 1)) - left, 0.8); const late = !p.done && end! < td
        return <div key={p.id} className="pm-grow" role="row">
          <a className="pm-glabel" href={'#/projects/' + p.id} style={{ paddingLeft: 'calc(var(--s2) + ' + depth * 12 + 'px)' }} title={p.title}>{depth ? '■ ' : ''}{p.title}</a>
          <div className="pm-chart"><span className="pm-today" style={{ left: x(td) + '%' }} />
            <span className={'pm-bar' + (late ? ' late' : '') + (p.done ? ' done' : '')} style={{ left: left + '%', width: w + '%' }} title={`${p.title} ${fmtShort(start!)}〜${fmtShort(end!)} ${r.pct}%`}><i style={{ width: (p.done ? 100 : r.pct) + '%' }} /></span>
            {ms.map(m => <button key={m.id} className={'pm-ms' + (m.done ? ' done' : '')} style={{ left: x(m.due!) + '%' }} aria-label={`◆ ${m.title} ${fmtShort(m.due!)}`} title={`◆ ${m.title} ${fmtShort(m.due!)}`} onClick={() => openTask(m.id)} />)}
          </div></div> })}
    </div>
    <p className="small muted">棒の濃い部分が進捗、◆ がマイルストーン、縦線が今日です。赤い棒は期限を過ぎて未完了のものです。</p>
    <Undated rows={undated} />
  </div>
}
function Undated({ rows }: { rows: { p: Task }[] }) {
  if (!rows.length) return null
  return <section className="stack"><h2 className="sec-h" style={{ margin: 0 }}>日付未設定</h2>
    <div className="pm-list">{rows.map(({ p }) => <a key={p.id} className="pm-item" href={'#/projects/' + p.id}><span>■ {p.title}</span><span className="small muted">WBS で期限を入れると表示されます</span></a>)}</div></section>
}

/* ---------------- ダッシュボード ---------------- */
function Dashboard({ root, tasks, td, toLog }: { root: Task; tasks: Task[]; td: string; toLog: () => void }) {
  const log = useCollection('pm'); const rows = projectRows(tasks, root); const scopeIds = new Set(rows.map(r => r.p.id))
  const r = rollup(tasks, root.id, td)
  const sub = descendants(tasks, root.id)
  const overdue = sub.filter(t => isActionable(tasks, t) && !t.done && t.due && t.due < td).sort((a, b) => a.due!.localeCompare(b.due!))
  const noNext = rows.filter(({ p }) => !p.done).map(({ p }) => {
    const leaves = descendants(tasks, p.id).filter(t => isActionable(tasks, t) && !t.archived)
    return { p, none: !leaves.length, allDone: leaves.length > 0 && leaves.every(t => t.done) }
  }).filter(x => x.none || x.allDone)
  const miles = sub.filter(t => t.milestone && !t.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 6)
  const open = log.filter(i => OPEN.includes(String(i.status)) && inScope(i, scopeIds)).sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')))
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <div className="pm-cards">
      <div className="pm-card"><span className="small muted">進捗</span><b>{r.pct}%</b><span className="small muted">{r.done}/{r.leaves} 完了</span></div>
      <div className="pm-card"><span className="small muted">期限超過</span><b className={overdue.length ? 'late' : ''}>{overdue.length}</b><span className="small muted">未完了のタスク</span></div>
      <div className="pm-card"><span className="small muted">次の一手が無い</span><b>{noNext.length}</b><span className="small muted">プロジェクト</span></div>
      <div className="pm-card"><span className="small muted">未解決の決定・課題</span><b>{open.length}</b><span className="small muted">未決定・課題・リスク</span></div>
    </div>
    <Block title="期限超過のタスク" empty="期限を過ぎた未完了のタスクはありません。">{overdue.slice(0, 8).map(t => <button key={t.id} className="pm-item" onClick={() => openTask(t.id)}><span>{t.title}<span className="small muted"> — {projectOf(tasks, t.id)?.title}</span></span><span className="small late">{fmtShort(t.due!)}</span></button>)}</Block>
    <Block title="次の一手が無いプロジェクト" empty="すべてのプロジェクトに、未完了のタスクがあります。">{noNext.map(({ p, none }) => <a key={p.id} className="pm-item" href={'#/projects/' + p.id}><span>■ {p.title}</span><span className="small muted">{none ? 'WBS(やること)がまだありません' : 'すべて完了。完了条件を満たしたら完了にします'}</span></a>)}</Block>
    <Block title="これからのマイルストーン" empty="未完了のマイルストーンはありません。">{miles.map(m => <button key={m.id} className="pm-item" onClick={() => openTask(m.id)}><span>◆ {m.title}<span className="small muted"> — {projectOf(tasks, m.id)?.title}</span></span><span className={'small ' + (m.due && m.due < td ? 'late' : 'muted')}>{m.due ? fmtShort(m.due) : '日付未設定'}</span></button>)}</Block>
    <Block title="未解決の決定・課題" empty="未解決の項目はありません。" more={open.length ? <button className="btn btn-sm" onClick={toLog}>ログを開く</button> : undefined}>{open.slice(0, 6).map(i => <button key={i.id} className="pm-item" onClick={toLog}><span><span className="pm-tag" data-k={String(i.kind)}>{String(i.kind)}</span> {String(i.title)}</span><span className={'small ' + (i.due && String(i.due) < td ? 'late' : 'muted')}>{i.due ? fmtShort(String(i.due)) : ''}</span></button>)}</Block>
  </div>
}
function Block({ title, empty, children, more }: { title: string; empty: string; children: React.ReactNode[] | React.ReactNode; more?: React.ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children
  return <section className="stack"><div className="row" style={{ justifyContent: 'space-between' }}><h2 className="sec-h" style={{ margin: 0 }}>{title}</h2>{more}</div>
    {has ? <div className="pm-list">{children}</div> : <p className="small muted">{empty}</p>}</section>
}
const inScope = (i: ExtItem, ids: Set<string>) => { const r = i.project as { id?: string } | undefined; return !r?.id || ids.has(r.id) }

/* ---------------- 決定・課題ログ ---------------- */
function Log({ root, tasks, td }: { root: Task; tasks: Task[]; td: string }) {
  const log = useCollection('pm'); const rows = projectRows(tasks, root); const ids = new Set(rows.map(r => r.p.id))
  const [filter, setFilter] = useState<'open' | 'all'>('open'); const [openId, setOpenId] = useState<string | null>(null)
  const [title, setTitle] = useState(''); const [kind, setKind] = useState('未決定'); const [pj, setPj] = useState(root.id)
  const items = log.filter(i => inScope(i, ids) && (filter === 'all' || OPEN.includes(String(i.status)))).sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')))
  const add = (e: React.FormEvent) => { e.preventDefault(); const t = title.trim(); if (!t) return
    const it = addExt('pm', { title: t, kind, status: kind === '決定' ? '解決' : '未対応', project: { kind: 'project', id: pj }, ...(kind === '決定' ? { decidedOn: td } : {}) }); setTitle(''); setOpenId(it.id) }
  const nameOf = (i: ExtItem) => { const id = (i.project as { id?: string } | undefined)?.id; return id ? tasks.find(t => t.id === id)?.title : undefined }
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <form className="stack" onSubmit={add}>
      <div className="row"><input className="pm-in" style={{ flex: '1 1 220px', height: 'auto', minHeight: 'max(var(--ctl-h), var(--hit))' }} aria-label="題名" placeholder="何についてですか  例: 映像の2方向をどう使い分けるか" value={title} onChange={e => setTitle(e.target.value)} />
        <select className="pm-sel" aria-label="種類" value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select>
        <select className="pm-sel" aria-label="対象のプロジェクト" value={pj} onChange={e => setPj(e.target.value)}>{rows.map(r => <option key={r.p.id} value={r.p.id}>{'　'.repeat(r.depth)}{r.p.title}</option>)}</select>
        <button className="btn btn-primary" type="submit">追加</button></div>
    </form>
    <Seg value={filter} onChange={setFilter} items={[['open', '未解決'], ['all', 'すべて']]} />
    {items.length ? <div className="pm-list">{items.map(i => <div key={i.id} style={{ borderBottom: '1px solid var(--border)' }}>
      <button className="pm-item" style={{ borderBottom: 0 }} aria-expanded={openId === i.id} onClick={() => setOpenId(openId === i.id ? null : i.id)}>
        <span><span className="pm-tag" data-k={String(i.kind)}>{String(i.kind)}</span> {String(i.title)}{nameOf(i) && <span className="small muted"> — {nameOf(i)}</span>}</span>
        <span className="small muted">{String(i.status)}{i.due ? ' ・ ' + fmtShort(String(i.due)) : ''}</span></button>
      {openId === i.id && <LogEdit i={i} rows={rows} td={td} close={() => setOpenId(null)} />}
    </div>)}</div> : <p className="small muted">{filter === 'open' ? '未解決の項目はありません。決めきれていないこと・気になる課題が出たら、上から追加します。' : 'まだ記録がありません。'}</p>}
  </div>
}
function LogEdit({ i, rows, td, close }: { i: ExtItem; rows: { p: Task; depth: number }[]; td: string; close: () => void }) {
  const set = (v: Record<string, unknown>) => patchExt('pm', i.id, v)
  const pid = (i.project as { id?: string } | undefined)?.id ?? ''
  return <div className="stack" style={{ padding: 'var(--s2) 0 var(--s4)' }}>
    <div className="field"><label>題名</label><input className="pm-in" value={String(i.title ?? '')} onChange={e => set({ title: e.target.value })} /></div>
    <div className="row">
      <label className="field"><span className="label">種類</span><select className="pm-sel" value={String(i.kind)} onChange={e => set({ kind: e.target.value })}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></label>
      <label className="field"><span className="label">状態</span><select className="pm-sel" value={String(i.status)} onChange={e => set({ status: e.target.value, ...(e.target.value === '解決' && !i.decidedOn ? { decidedOn: td } : {}) })}>{STATUS.map(k => <option key={k}>{k}</option>)}</select></label>
      <label className="field"><span className="label">期限</span><input className="pm-in" type="date" style={{ width: 150 }} value={String(i.due ?? '')} onChange={e => set({ due: e.target.value || undefined })} /></label>
      <label className="field"><span className="label">対象</span><select className="pm-sel" value={pid} onChange={e => set({ project: e.target.value ? { kind: 'project', id: e.target.value } : undefined })}><option value="">(指定なし)</option>{rows.map(r => <option key={r.p.id} value={r.p.id}>{'　'.repeat(r.depth)}{r.p.title}</option>)}</select></label>
    </div>
    <div className="field"><label>内容・方針(決めた内容、または選択肢と現時点の方針)</label><textarea value={String(i.decision ?? '')} onChange={e => set({ decision: e.target.value })} /></div>
    <div className="field"><label>理由・根拠</label><textarea value={String(i.rationale ?? '')} onChange={e => set({ rationale: e.target.value })} /></div>
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="small muted">{i.decidedOn ? '決めた日: ' + fmtShort(String(i.decidedOn)) : ''}</span>
      <span className="row"><button className="btn btn-sm" onClick={() => { if (window.confirm('このログを削除します。元に戻せません。')) { delExt('pm', i.id); close() } }}>削除</button><button className="btn btn-sm" onClick={close}>閉じる</button></span></div>
  </div>
}

/* ---------------- タスク(既存タスクを映す) ---------------- */
function TaskList({ root, tasks, td }: { root: Task; tasks: Task[]; td: string }) {
  const rows = projectRows(tasks, root); const [showDone, setShowDone] = useState(false); const [text, setText] = useState<Record<string, string>>({})
  const add = (pid: string, e: React.FormEvent) => { e.preventDefault(); const q = parseQuick(text[pid] || ''); if (q.title) { const { project: _p, ...rest } = q; addTask({ ...rest, parent: pid }) } setText(t => ({ ...t, [pid]: '' })) }
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <div className="row" style={{ justifyContent: 'space-between' }}><p className="small muted" style={{ margin: 0 }}>SelfDesk のタスクをそのまま映しています。タイトルを押すと詳細(時間の確保・期限の変更)が開きます。</p>
      <button className="chip" aria-pressed={showDone} onClick={() => setShowDone(v => !v)}>完了も表示</button></div>
    {rows.map(({ p, depth }) => {
      const own = descendants(tasks, p.id).filter(t => isActionable(tasks, t) && !t.archived && projectOf(tasks, t.id)?.id === p.id)
      const list = (showDone ? own : own.filter(t => !t.done)).sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'))
      return <section key={p.id} className="stack" style={{ marginLeft: depth * 12 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2 className="sec-h" style={{ margin: 0 }}><a href={'#/projects/' + p.id}>{depth ? '■ ' : ''}{p.title}</a></h2><span className="small muted">未完了 {own.filter(t => !t.done).length}</span></div>
        {list.length ? <div className="rows pm-list">{list.map(t => <div key={t.id} className="pm-item" style={{ cursor: 'default' }}>
          <Check on={t.done} onChange={() => toggleTask(t.id)} label={t.title + 'を完了'} />
          <button className="tt" style={{ flex: '1 1 0', textAlign: 'left', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', textDecoration: t.done ? 'line-through' : undefined }} onClick={() => openTask(t.id)}>{t.title}</button>
          <span className="meta">{t.est ? <span>{durLabel(t.est)}</span> : null}{t.due && <span className={!t.done && t.due < td ? 'late' : ''}>{fmtShort(t.due)}</span>}</span></div>)}</div>
          : <p className="small muted">{own.length ? '未完了のタスクはありません。' : 'やること(タスク)がまだありません。'}</p>}
        <form className="quick" onSubmit={e => add(p.id, e)}><input aria-label={p.title + 'にタスクを追加'} placeholder="タスクを追加  例: ロゴ案を3つ作る ~2h 4/30" value={text[p.id] || ''} onChange={e => setText(t => ({ ...t, [p.id]: e.target.value }))} /><button className="btn" type="submit">追加</button></form>
      </section> })}
  </div>
}

/* ---------------- WBS(作成・編集) ---------------- */
function Wbs({ root, tasks, td }: { root: Task; tasks: Task[]; td: string }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set()); const [adding, setAdding] = useState<string | null>(null); const [text, setText] = useState('')
  const [bulk, setBulk] = useState(false); const [bulkText, setBulkText] = useState(''); const [target, setTarget] = useState(root.id)
  const rows = useMemo(() => wbs(tasks, root.id, collapsed), [tasks, root.id, collapsed])
  const allRows = useMemo(() => wbs(tasks, root.id), [tasks, root.id])
  const toggle = (k: string) => setCollapsed(c => { const n = new Set(c); n.has(k) ? n.delete(k) : n.add(k); return n })
  const indent = (t: Task) => { const sib = childrenOf(tasks, t.parent); const i = sib.findIndex(x => x.id === t.id); if (i > 0) moveTask(t.id, sib[i - 1].id) }
  const outdent = (t: Task) => { const par = tasks.find(x => x.id === t.parent); if (par && par.id !== root.id) moveTask(t.id, par.parent) }
  const addUnder = (parent: string, e: React.FormEvent) => { e.preventDefault(); const q = parseQuick(text); if (q.title) { const { project: _p, ...rest } = q; addTask({ ...rest, parent }) } setText(''); setAdding(null) }
  const totalEst = rollup(tasks, root.id, td).estMin
  return <div className="stack" style={{ gap: 'var(--s3)' }}>
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="small muted">{allRows.length}項目 ・ 見積合計 {totalEst ? durLabel(totalEst) : '—'}。変更はすぐ SelfDesk のタスクに反映されます。</span>
      <button className="btn btn-sm" aria-expanded={bulk} onClick={() => setBulk(b => !b)}>一括追加</button></div>
    {bulk && <div className="stack">
      <label className="field"><span className="label">追加先</span><select className="pm-sel" value={target} onChange={e => setTarget(e.target.value)}><option value={root.id}>{root.title}(直下)</option>{allRows.map(r => <option key={r.t.id} value={r.t.id}>{'　'.repeat(r.depth + 1)}{r.t.title}</option>)}</select></label>
      <div className="field"><textarea aria-label="WBSを一括追加" style={{ minHeight: 150, fontFamily: 'var(--mono)' }} value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder={'インデントで階層を表します(2スペース)\n市場調査 ~3h 4/10\n  競合を5社調べる ~2h\n◆ 企画承認 4/30'} /></div>
      <div className="row"><button className="btn btn-primary" onClick={() => { const n = addWbs(target, bulkText); if (n) { setBulkText(''); setBulk(false) } }}>追加する</button><span className="small muted">◆=マイルストーン / ■=子プロジェクト / ~2h=見積 / 4/30=期限 / !2=優先度</span></div></div>}
    <div className="pm-wscroll"><div className="pm-wtable" role="tree">
      <div className="pm-wrow head"><span>番号</span><span /><span /><span>名称</span><span>開始</span><span>期限</span><span>見積(h)</span><span>操作</span></div>
      {rows.map(({ t, depth, code }) => { const kids = hasChildren(tasks, t.id); const rr = kids ? rollup(tasks, t.id, td) : null
        return <div key={t.id}>
          <div className={'pm-wrow' + (t.done ? ' done' : '')} role="treeitem" aria-level={depth + 1}>
            <span className="code">{code}</span>
            {kids ? <button className="btn btn-quiet btn-sm tog" aria-label={collapsed.has(t.id) ? '展開' : '折りたたむ'} aria-expanded={!collapsed.has(t.id)} onClick={() => toggle(t.id)}>{collapsed.has(t.id) ? '▸' : '▾'}</button> : <span />}
            <Check on={t.done} onChange={() => toggleTask(t.id)} label={t.title + 'を完了'} />
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, paddingLeft: depth * 16, minWidth: 0 }}>
              <span aria-hidden="true" className="small muted">{t.milestone ? '◆' : t.isProject ? '■' : ''}</span>
              <input className="pm-in pm-name" aria-label="名称" value={t.title} onChange={e => patchTask(t.id, { title: e.target.value })} /></span>
            <input className="pm-in" type="date" aria-label={t.title + 'の開始日'} value={t.start || ''} onChange={e => patchTask(t.id, { start: e.target.value || undefined })} />
            <input className="pm-in" type="date" aria-label={t.title + 'の期限'} value={t.due || ''} onChange={e => patchTask(t.id, { due: e.target.value || undefined })} />
            {kids ? <span className="pm-ro" title="子の見積の合計">{rr!.estMin ? +(rr!.estMin / 60).toFixed(2) : '—'}</span>
              : <input className="pm-in" type="number" min={0} step={0.25} aria-label={t.title + 'の見積(時間)'} value={t.est ? +(t.est / 60).toFixed(2) : ''} onChange={e => { const h = parseFloat(e.target.value); patchTask(t.id, { est: Number.isFinite(h) && h > 0 ? Math.round(h * 60) : undefined }) }} />}
            <span className="pm-wact">
              <button className="btn btn-quiet btn-sm" aria-label="子を追加" onClick={() => { setAdding(adding === t.id ? null : t.id); setText('') }}>＋</button>
              <button className="btn btn-quiet btn-sm" aria-label="上へ" onClick={() => shiftTask(t.id, -1)}>↑</button>
              <button className="btn btn-quiet btn-sm" aria-label="下へ" onClick={() => shiftTask(t.id, 1)}>↓</button>
              <button className="btn btn-quiet btn-sm" aria-label="階層を上げる" onClick={() => outdent(t)}>←</button>
              <button className="btn btn-quiet btn-sm" aria-label="階層を下げる" onClick={() => indent(t)}>→</button>
              <button className={'btn btn-quiet btn-sm' + (t.milestone ? ' on' : '')} aria-pressed={!!t.milestone} aria-label="マイルストーン" title="マイルストーン" onClick={() => patchTask(t.id, { milestone: !t.milestone })}>◆</button>
              <button className={'btn btn-quiet btn-sm' + (t.isProject ? ' on' : '')} aria-pressed={!!t.isProject} aria-label="子プロジェクト" title="プロジェクトにする" onClick={() => t.isProject ? demoteProject(t.id) : promoteProject(t.id)}>■</button>
              <button className="btn btn-quiet btn-sm" aria-label="詳細" title="詳細" onClick={() => openTask(t.id)}>⋯</button>
              <button className="btn btn-quiet btn-sm" aria-label={t.title + 'を削除'} title="削除(子は1つ上に移ります)" onClick={() => { if (window.confirm(`「${t.title}」を削除します。元に戻せません。`)) delTask(t.id) }}>×</button>
            </span>
          </div>
          {adding === t.id && <form className="quick" style={{ padding: '4px var(--s2) 4px ' + (80 + depth * 16) + 'px' }} onSubmit={e => addUnder(t.id, e)}><input autoFocus aria-label={t.title + 'の子を追加'} placeholder="子の項目名  ~2h 4/30" value={text} onChange={e => setText(e.target.value)} /><button className="btn" type="submit">追加</button></form>}
        </div> })}
      {!rows.length && <p className="small muted" style={{ padding: 'var(--s3)' }}>まだ項目がありません。下の欄から追加するか、AI に WBS を作ってもらってください。</p>}
    </div></div>
    <form className="quick" onSubmit={e => addUnder(root.id, e)}><input aria-label="項目を追加" placeholder={`${root.title} に項目を追加  例: ロゴを決める ~3h 4/10`} value={adding === null ? text : ''} onChange={e => { setAdding(null); setText(e.target.value) }} /><button className="btn btn-primary" type="submit">追加</button></form>
  </div>
}

registerView({ id: 'pm', title: 'PM', icon: 'tree', group: 'plan', order: 27, width: 'full', mobile: false, component: Pm })
registerCommand({ id: 'pm.open', title: 'PMを開く', section: '移動', keywords: 'pm ロードマップ ガント wbs 決定 課題', run: () => go('pm') })
