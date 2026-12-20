/**
 * AIタスクボード ― docs/tools/agents.md
 * Claude・Dot(OpenAI)・Muse(Meta)が MCP の collection_*(コレクション agents)で読み書きする共有ボードを、Kai が見て依頼・確認する画面。
 * データはコレクション agents だけ。タスク・プロジェクトは ref で参照する(複製しない)。
 */
import { useState } from 'react'
import { registerView, registerCommand } from '../registry'
import { useStore, useCollection, addExt, patchExt, delExt } from '../store'
import { today, fmtShort } from '../lib/date'
import { go } from '../route'
import { Seg } from '../ui'
import { AGENTS, AGENT_STATUS } from '../collections/agents'
import type { ExtItem } from '../types'

const LANES = [...AGENTS, '未割当'] as const
const CLOSED = ['完了', '中止']
const ORDER: Record<string, number> = { ブロック: 0, 差し戻し: 1, レビュー待ち: 2, 作業中: 3, 未着手: 4, 完了: 5, 中止: 6 }
const MAKER: Record<string, string> = { Claude: 'Anthropic', Dot: 'OpenAI', Muse: 'Meta', Duet: 'Claude Duet・PM', 未割当: '' }

const CSS = `
.ag-lanes { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: var(--s3); align-items: start; }
.ag-lane { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface-2); padding: var(--s3); display: flex; flex-direction: column; gap: var(--s2); min-width: 0; }
.ag-lane h2 { margin: 0; font-size: var(--t-md); display: flex; justify-content: space-between; align-items: baseline; gap: var(--s2); }
.ag-card { border: 1px solid var(--border); border-radius: var(--r); background: var(--surface); }
.ag-card[aria-current="true"] { border-color: var(--accent-line); box-shadow: 0 0 0 1px var(--accent-line); }
.ag-head { display: flex; flex-direction: column; gap: 4px; width: 100%; text-align: left; background: none; border: 0; padding: var(--s2) var(--s3); color: var(--fg); cursor: pointer; min-height: max(var(--ctl-h), var(--hit)); }
.ag-head > b { font-weight: 600; overflow-wrap: anywhere; }
.ag-meta { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: center; font-size: var(--t-xs); color: var(--muted); }
.ag-tag { display: inline-block; padding: 0 8px; border-radius: var(--r-full); border: 1px solid var(--border); font-size: var(--t-xs); color: var(--muted); white-space: nowrap; }
.ag-tag[data-s="作業中"] { color: var(--accent); border-color: var(--accent-line); }
.ag-tag[data-s="レビュー待ち"] { color: var(--ok); border-color: var(--ok); font-weight: 650; }
.ag-tag[data-s="ブロック"], .ag-tag[data-s="差し戻し"] { color: var(--warn); border-color: var(--warn); font-weight: 650; }
.ag-tag[data-s="完了"], .ag-tag[data-s="中止"] { text-decoration: line-through; }
.ag-edit { border-top: 1px solid var(--border); padding: var(--s3); display: flex; flex-direction: column; gap: var(--s3); }
.ag-in { min-height: max(var(--ctl-h), var(--hit)); padding: 0 var(--s3); border: 1px solid var(--edge); border-radius: var(--r); background: var(--surface); color: var(--fg); min-width: 0; max-width: 100%; }
.ag-in:focus-visible { outline: 2px solid var(--accent); outline-offset: 0; }
.ag-log { white-space: pre-wrap; font-size: var(--t-sm); background: var(--surface-2); border-radius: var(--r-sm); padding: var(--s2); margin: 0; max-height: 220px; overflow: auto; overflow-wrap: anywhere; }
.ag-add { display: flex; flex-wrap: wrap; gap: var(--s2); }
.ag-add > input { flex: 1 1 240px; }
`

/** 「YYYY-MM-DD HH:MM」 */
const stamp = () => { const d = new Date(); return `${today()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
const str = (v: unknown) => (v == null ? '' : String(v))

function Board() {
  const items = useCollection('agents')
  const [filter, setFilter] = useState<'open' | 'review' | 'all'>('open')
  const [openId, setOpenId] = useState<string | null>(null)
  const [title, setTitle] = useState(''); const [who, setWho] = useState<string>('Claude')
  const shown = items.filter(i => filter === 'all' || (filter === 'review' ? i.status === 'レビュー待ち' : !CLOSED.includes(str(i.status))))
  const review = items.filter(i => i.status === 'レビュー待ち').length
  const add = (e: React.FormEvent) => { e.preventDefault(); const t = title.trim(); if (!t) return
    const it = addExt('agents', { title: t, assignee: who, status: '未着手', requester: 'Kai', updatedBy: 'Kai' }); setTitle(''); setOpenId(it.id) }
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <style>{CSS}</style>
    <p className="small muted" style={{ margin: 0 }}>Claude・Dot(OpenAI)・Muse(Meta)と PM の Duet が、コレクション <code>agents</code> で同じボードを読み書きします。Kai は依頼を追加し、「レビュー待ち」を確認して完了・差し戻しにします。</p>
    <form className="ag-add" onSubmit={add}>
      <input className="ag-in" aria-label="依頼の題名" placeholder="AI に頼むこと  例: 競合3社の料金表を調べる" value={title} onChange={e => setTitle(e.target.value)} />
      <select className="ag-in" aria-label="担当" value={who} onChange={e => setWho(e.target.value)}>{LANES.map(a => <option key={a}>{a}</option>)}</select>
      <button className="btn btn-primary" type="submit">依頼を追加</button>
    </form>
    <Seg value={filter} onChange={setFilter} items={[['open', '進行中'], ['review', `レビュー待ち(${review})`], ['all', 'すべて']]} />
    <div className="ag-lanes">{LANES.map(a => {
      const list = shown.filter(i => (str(i.assignee) || '未割当') === a).sort((x, y) => (ORDER[str(x.status)] ?? 9) - (ORDER[str(y.status)] ?? 9) || str(x.due || '9999').localeCompare(str(y.due || '9999')))
      if ((a === '未割当' || a === 'Duet') && !list.length) return null // PM の Duet は担当を持つときだけ列を出す
      return <section key={a} className="ag-lane" aria-label={a + 'の担当'}>
        <h2><span>{a}{MAKER[a] && <span className="small muted"> {MAKER[a]}</span>}</span><span className="small muted">{list.length}件</span></h2>
        {list.length ? list.map(i => <Card key={i.id} i={i} items={items} open={openId === i.id} toggle={() => setOpenId(openId === i.id ? null : i.id)} />)
          : <p className="small muted" style={{ margin: 0 }}>{filter === 'review' ? 'レビュー待ちはありません。' : '担当のタスクはありません。'}</p>}
      </section> })}</div>
  </div>
}

function Card({ i, items, open, toggle }: { i: ExtItem; items: ExtItem[]; open: boolean; toggle: () => void }) {
  const tasks = useStore(s => s.tasks)
  const dep = (i.dependsOn as { id?: string } | undefined)?.id; const depItem = dep ? items.find(x => x.id === dep) : undefined
  const pid = (i.project as { id?: string } | undefined)?.id; const pj = pid ? tasks.find(t => t.id === pid) : undefined
  const waiting = depItem && depItem.status !== '完了'
  return <div className="ag-card" aria-current={open}>
    <button className="ag-head" aria-expanded={open} onClick={toggle}>
      <b>{str(i.title)}</b>
      <span className="ag-meta"><span className="ag-tag" data-s={str(i.status)}>{str(i.status)}</span>
        {i.requester ? <span>依頼: {str(i.requester)}</span> : null}
        {i.due ? <span>期限 {fmtShort(str(i.due))}</span> : null}
        {waiting ? <span>前提待ち: {str(depItem.title)}</span> : null}
        {pj ? <span>{pj.title}</span> : null}
        {i.updatedBy ? <span>更新: {str(i.updatedBy)}</span> : null}</span>
    </button>
    {open && <Edit i={i} items={items} />}
  </div>
}

function Edit({ i, items }: { i: ExtItem; items: ExtItem[] }) {
  const tasks = useStore(s => s.tasks); const projects = tasks.filter(t => t.isProject && !t.archived)
  const [note, setNote] = useState('')
  const set = (v: Record<string, unknown>) => patchExt('agents', i.id, { ...v, updatedBy: 'Kai' })
  const log = (text: string, extra: Record<string, unknown> = {}) => { const prev = str(i.progress).trimEnd(); set({ ...extra, progress: (prev ? prev + '\n' : '') + `${stamp()} [Kai] ${text}` }) }
  const comment = (e: React.FormEvent) => { e.preventDefault(); const t = note.trim(); if (t) { log(t); setNote('') } }
  const pid = (i.project as { id?: string } | undefined)?.id ?? ''; const dep = (i.dependsOn as { id?: string } | undefined)?.id ?? ''
  return <div className="ag-edit">
    <div className="field"><label>題名</label><input className="ag-in" value={str(i.title)} onChange={e => set({ title: e.target.value })} /></div>
    <div className="row" style={{ flexWrap: 'wrap' }}>
      <label className="field"><span className="label">担当</span><select className="ag-in" value={str(i.assignee)} onChange={e => set({ assignee: e.target.value })}>{LANES.map(a => <option key={a}>{a}</option>)}</select></label>
      <label className="field"><span className="label">状態</span><select className="ag-in" value={str(i.status)} onChange={e => set({ status: e.target.value })}>{AGENT_STATUS.map(s => <option key={s}>{s}</option>)}</select></label>
      <label className="field"><span className="label">期限</span><input className="ag-in" type="date" value={str(i.due)} onChange={e => set({ due: e.target.value || undefined })} /></label>
    </div>
    <div className="row" style={{ flexWrap: 'wrap' }}>
      <label className="field" style={{ flex: '1 1 200px' }}><span className="label">対象のプロジェクト</span><select className="ag-in" value={pid} onChange={e => set({ project: e.target.value ? { kind: 'project', id: e.target.value } : undefined })}><option value="">(指定なし)</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <label className="field" style={{ flex: '1 1 200px' }}><span className="label">前提のタスク</span><select className="ag-in" value={dep} onChange={e => set({ dependsOn: e.target.value ? { kind: 'agents', id: e.target.value } : undefined })}><option value="">(なし)</option>{items.filter(x => x.id !== i.id).map(x => <option key={x.id} value={x.id}>{str(x.assignee)}: {str(x.title)}</option>)}</select></label>
    </div>
    <div className="field"><label>依頼内容・完了条件</label><textarea value={str(i.instructions)} onChange={e => set({ instructions: e.target.value })} placeholder="何をどこまでやれば終わりか。出力の形式など" /></div>
    <div className="field"><label>成果・結果(担当が書く)</label>{i.result ? <pre className="ag-log">{str(i.result)}</pre> : <p className="small muted" style={{ margin: 0 }}>まだありません。</p>}</div>
    <div className="field"><label>進捗ログ</label>{i.progress ? <pre className="ag-log">{str(i.progress)}</pre> : <p className="small muted" style={{ margin: 0 }}>まだありません。</p>}</div>
    <form className="ag-add" onSubmit={comment}><input className="ag-in" aria-label="コメントを追記" placeholder="コメントを追記(進捗ログに [Kai] で残ります)" value={note} onChange={e => setNote(e.target.value)} /><button className="btn" type="submit">追記</button></form>
    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span className="row">
        {i.status === 'レビュー待ち' && <><button className="btn btn-primary btn-sm" onClick={() => log('完了にしました', { status: '完了' })}>完了にする</button>
          <button className="btn btn-sm" onClick={() => { const why = window.prompt('差し戻す理由(進捗ログに残ります)'); if (why?.trim()) log('差し戻し: ' + why.trim(), { status: '差し戻し' }) }}>差し戻す</button></>}
      </span>
      <button className="btn btn-sm" onClick={() => { if (window.confirm('このタスクを削除します。元に戻せません。')) delExt('agents', i.id) }}>削除</button>
    </div>
  </div>
}

registerView({ id: 'agents', title: 'AIタスク', icon: 'star', group: 'plan', order: 28, width: 'full', mobile: false, component: Board })
registerCommand({ id: 'agents.open', title: 'AIタスクボードを開く', section: '移動', keywords: 'ai agent エージェント claude dot muse openai meta 協働', run: () => go('agents') })
