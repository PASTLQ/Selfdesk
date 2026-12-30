/**
 * 調べもの ― docs/tools/research.md
 * AI が MCP の collection_*(コレクション research)でためた会社・事例・製品を、Kai が探し、読み、評価を付ける画面。
 * URL: #/research(一覧) / #/research/<id>(1件を読む) / #/research/new(追加)
 */
import { useCallback, useState } from 'react'
import { registerView, registerCommand } from '../registry'
import { useStore, useCollection, addExt, patchExt, delExt } from '../store'
import { refTitle, refChoices, type Field } from '../core/collections'
import { COLLECTIONS } from '../collections'
import { research, KINDS, RATINGS } from '../collections/research'
import { today, fmtShort } from '../lib/date'
import { go } from '../route'
import { Sheet, Seg } from '../ui'
import type { ExtItem, Ref } from '../types'

const C = research.id
const UNSEEN = RATINGS[0]
const REF_KINDS: [string, string][] = [['project', 'プロジェクト'], ['task', 'タスク'], ['note', 'メモ'], ['agents', 'AIタスク']]

const CSS = `
.rs-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--s3); }
.rs-item { display: flex; flex-direction: column; gap: var(--s1); width: 100%; padding: var(--s3) var(--s1); border: 0; background: none; color: var(--fg); text-align: left; cursor: pointer; min-height: max(var(--row-h), var(--hit)); }
.rs-item:hover { background: var(--surface-2); }
.rs-item b { font-weight: 600; overflow-wrap: anywhere; }
.rs-lead { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
.rs-meta { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s2); align-items: center; font-size: var(--t-xs); color: var(--muted); }
.rs-near { color: var(--accent); font-weight: 650; }
.rs-warn { color: var(--warn); font-weight: 600; }
.rs-body { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.75; }
.rs-body a { color: var(--accent); }
`

const str = (v: unknown) => (v == null ? '' : String(v))
/** 評価が空の項目は「まだ見ていない」とみなす(AI が入れ忘れても絞り込みから漏れないように) */
const ratingOf = (i: ExtItem) => str(i.rating) || UNSEEN
/** 関係するもの。名前はデータ側だけに置き、公開されるコードには書かない */
const targetsOf = (i: ExtItem) => (i.target as string[] | undefined) ?? []
/** 画面で見える中身だけを検索する(id や更新時刻には当てない)。空白区切りはすべてを含むもの */
const textOf = (i: ExtItem) => research.fields.filter(f => f.type !== 'ref').map(f => f.key === 'rating' ? ratingOf(i) : f.type === 'tags' ? ((i[f.key] as string[]) ?? []).join(' ') : str(i[f.key])).join('\n').toLowerCase()
/** 新しい順。調べた日が同じ・無いものは追加順(新しいものが先頭)のまま */
const byNewest = (a: ExtItem, b: ExtItem) => str(b.researchedOn).localeCompare(str(a.researchedOn))

/** 本文中の http(s) の URL だけをリンクにする */
function Linked({ text }: { text: string }) {
  return <>{text.split(/(https?:\/\/[^\s<>"'、。「」（）]+)/g).map((p, n) => {
    if (n % 2 === 0) return p
    const url = p.replace(/[),.;:\]]+$/, m => m.includes(')') && p.includes('(') ? m : '')
    return <span key={n}><a href={url} target="_blank" rel="noopener noreferrer">{url}</a>{p.slice(url.length)}</span>
  })}</>
}

function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly string[] }) {
  return <label className="field"><span className="label">{label}</span><span className="sel"><select value={value} onChange={e => onChange(e.target.value)}><option value="">すべて</option>{options.map(o => <option key={o}>{o}</option>)}</select></span></label>
}

function Research({ param }: { param?: string }) {
  const items = useCollection(C)
  const [q, setQ] = useState(''); const [kind, setKind] = useState(''); const [target, setTarget] = useState(''); const [rating, setRating] = useState('')
  const close = useCallback(() => go(C), [])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  // 絞り込みの選択肢は、たまっているデータから作る
  const targets = [...new Set(items.flatMap(targetsOf))].sort((a, b) => a.localeCompare(b, 'ja'))
  const hitTarget = (i: ExtItem) => !target || targetsOf(i).includes(target)
  const shown = items.filter(i => (!kind || i.kind === kind) && hitTarget(i) && (!rating || ratingOf(i) === rating) && (!words.length || (t => words.every(w => t.includes(w)))(textOf(i)))).sort(byNewest)
  const filtered = !!(words.length || kind || target || rating)
  const clear = () => { setQ(''); setKind(''); setTarget(''); setRating('') }
  const cur = param && param !== 'new' ? items.find(i => i.id === param) : undefined
  return <div className="stack" style={{ gap: 'var(--s4)' }}>
    <style>{CSS}</style>
    <div className="row"><div className="grow"><input type="search" aria-label="調べものを検索" placeholder="名前や中身の言葉で検索" value={q} onChange={e => setQ(e.target.value)} /></div><button className="btn btn-primary" onClick={() => go(C + '/new')}>追加</button></div>
    <div className="rs-filters">
      <Pick label="種類" value={kind} onChange={setKind} options={KINDS} />
      <Pick label="関係するもの" value={target} onChange={setTarget} options={target && !targets.includes(target) ? [...targets, target] : targets} />
      <Pick label="Kaiの評価" value={rating} onChange={setRating} options={RATINGS} />
    </div>
    <div className="row small muted" role="status">{filtered ? `${items.length}件中 ${shown.length}件` : `${items.length}件`}{filtered && <button className="btn btn-quiet btn-sm" onClick={clear}>絞り込みを解除</button>}</div>
    <div className="rows">
      {shown.map(i => <button key={i.id} className="rs-item" onClick={() => go(`${C}/${i.id}`)}>
        <b>{str(i.name) || '(無題)'}</b>
        {i.offering || i.insight ? <span className="small muted rs-lead">{str(i.offering || i.insight)}</span> : null}
        <span className="rs-meta"><span className="badge">{str(i.kind)}</span>
          {targetsOf(i).length ? <span>{targetsOf(i).join('・')}</span> : null}{i.country ? <span>{str(i.country)}</span> : null}
          <span className={ratingOf(i) === '近い' ? 'rs-near' : undefined}>{ratingOf(i)}</span>
          {i.verified === '一部未確認' ? <span className="rs-warn">一部未確認</span> : null}
          {i.researchedOn ? <span>{fmtShort(str(i.researchedOn))}</span> : null}</span>
      </button>)}
      {!shown.length && <p className="muted" style={{ padding: 'var(--s5) 0' }}>{items.length ? '条件に合うものはありません。' : 'まだありません。AI が調べた内容がここにたまります。'}</p>}
    </div>
    {param === 'new' && <Sheet title="調べものを追加" onClose={close}><Form item={null} done={id => go(id ? `${C}/${id}` : C)} /></Sheet>}
    {cur && <Detail key={cur.id} i={cur} onClose={close} />}
    {param && param !== 'new' && !cur && <Sheet title="調べもの" onClose={close}><p className="muted">この項目は見つかりません。削除されたか、まだ同期されていません。</p></Sheet>}
  </div>
}

function Detail({ i, onClose }: { i: ExtItem; onClose: () => void }) {
  const data = useStore(s => s); const [edit, setEdit] = useState(false)
  const show = (f: Field) => {
    const v = i[f.key]
    if (f.type === 'tags') return ((v as string[]) ?? []).join('、')
    if (f.type === 'ref') return v ? refTitle(data, COLLECTIONS, v as Ref) ?? '(見つかりません)' : ''
    return str(v)
  }
  const body = research.fields.filter(f => f.type === 'longtext' && f.key !== 'memo' && f.key !== 'sources')
  const facts = research.fields.filter(f => ['researcher', 'researchedOn', 'verified', 'related', 'tags'].includes(f.key))
  const section = (f: Field) => show(f) && <section key={f.key}><h3 className="sec-h">{f.label}</h3><div className="rs-body"><Linked text={show(f)} /></div></section>
  if (edit) return <Sheet title="調べものを編集" onClose={onClose}><Form item={i} done={() => setEdit(false)} /></Sheet>
  return <Sheet title="調べもの" onClose={onClose} left={<button className="btn btn-quiet btn-sm" onClick={() => setEdit(true)}>編集</button>}>
    <div className="stack" style={{ gap: 'var(--s4)' }}>
      <div className="stack" style={{ gap: 'var(--s2)' }}>
        <h2 className="title" style={{ overflowWrap: 'anywhere' }}>{str(i.name) || '(無題)'}</h2>
        <span className="rs-meta"><span className="badge">{str(i.kind)}</span>{targetsOf(i).length ? <span>{targetsOf(i).join('・')}</span> : null}{i.country ? <span>{str(i.country)}</span> : null}{i.verified === '一部未確認' ? <span className="rs-warn">一部未確認</span> : null}</span>
      </div>
      <div><h3 className="sec-h">Kaiの評価</h3><Seg value={ratingOf(i)} onChange={v => patchExt(C, i.id, { rating: v })} items={RATINGS.map(r => [r, r] as [string, string])} /></div>
      {body.map(section)}
      {research.fields.filter(f => f.key === 'memo' || f.key === 'sources').map(section)}
      <hr className="rule" />
      <dl className="stack small" style={{ gap: 'var(--s1)' }}>{facts.map(f => show(f) && <div key={f.key} className="row" style={{ gap: 'var(--s2)' }}><dt className="muted">{f.label}</dt><dd style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{show(f)}</dd></div>)}</dl>
    </div>
  </Sheet>
}

function Form({ item, done }: { item: ExtItem | null; done: (id?: string) => void }) {
  const data = useStore(s => s)
  // 変えた項目だけを持ち、保存時もそれだけを書く(編集中に AI が別の項目を更新しても巻き戻さない)
  const [ch, setCh] = useState<Record<string, unknown>>(item ? {} : { rating: UNSEEN, researchedOn: today() })
  const val = (k: string) => (k in ch ? ch[k] : item?.[k])
  const set = (k: string, v: unknown) => setCh(o => ({ ...o, [k]: v }))
  const missing = research.fields.filter(f => f.required && !str(val(f.key)).trim())
  const save = (e: React.FormEvent) => { e.preventDefault(); if (missing.length) return
    const clean = (k: string, v: unknown) => research.fields.find(f => f.key === k)?.type === 'tags' ? str(v).split(/[,、]/).map(s => s.trim()).filter(Boolean) : v === '' || (v as Ref | undefined)?.id === '' ? undefined : v
    const out = Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, clean(k, v)]))
    if (item) { if (Object.keys(out).length) patchExt(C, item.id, out); done(item.id) } else done(addExt(C, out).id) }
  const input = (f: Field) => {
    const id = 'rs-' + f.key; const v = val(f.key)
    switch (f.type) {
      case 'longtext': return <textarea id={id} value={str(v)} onChange={e => set(f.key, e.target.value)} />
      case 'date': return <input id={id} type="date" value={str(v)} onChange={e => set(f.key, e.target.value)} />
      case 'select': return <div className="sel"><select id={id} value={f.key === 'rating' ? str(v) || UNSEEN : str(v)} onChange={e => set(f.key, e.target.value)}>{f.key !== 'rating' && <option value="">未選択</option>}{f.options!.map(o => <option key={o}>{o}</option>)}</select></div>
      case 'tags': return <input id={id} type="text" placeholder="「、」で区切る" value={Array.isArray(v) ? v.join('、') : str(v)} onChange={e => set(f.key, e.target.value)} />
      case 'ref': { const r = (v as Ref | undefined) ?? { kind: 'project', id: '' }; const kinds = REF_KINDS.some(([k]) => k === r.kind) ? REF_KINDS : [...REF_KINDS, [r.kind, r.kind] as [string, string]]
        return <div className="row"><div className="sel grow"><select aria-label={f.label + 'の種類'} value={r.kind} onChange={e => set(f.key, { kind: e.target.value, id: '' })}>{kinds.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="sel grow"><select id={id} value={r.id} onChange={e => set(f.key, { kind: r.kind, id: e.target.value })}><option value="">なし</option>{refChoices(data, COLLECTIONS, r.kind).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div></div> }
      default: return <input id={id} type="text" value={str(v)} onChange={e => set(f.key, e.target.value)} data-autofocus={(!item && f.key === research.titleField) || undefined} />
    }
  }
  return <form className="stack" onSubmit={save}>
    {research.fields.map(f => <div className="field" key={f.key}><label htmlFor={'rs-' + f.key}>{f.label}{f.required ? '(必須)' : ''}</label>{input(f)}</div>)}
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <span className="row"><button className="btn btn-primary" type="submit" disabled={missing.length > 0}>保存</button><button className="btn" type="button" onClick={() => done(item?.id)}>やめる</button></span>
      {item && <button className="btn" type="button" onClick={() => { if (window.confirm(`「${str(item.name)}」を削除します。元に戻せません。`)) { delExt(C, item.id); go(C) } }}>削除</button>}
    </div>
    {missing.length > 0 && <p className="small muted">{missing.map(f => f.label).join('と')}を入れると保存できます。</p>}
  </form>
}

registerView({ id: C, title: '調べもの', icon: 'search', group: 'log', order: 55, width: 'normal', mobile: false, component: Research })
registerCommand({ id: 'research.open', title: '調べものを開く', section: '移動', keywords: 'research 調査 会社 事例 製品 リサーチ しらべもの', run: () => go(C) })
registerCommand({ id: 'research.add', title: '調べものを追加', section: '作成', keywords: 'research 調査 会社 事例 製品 しらべもの', run: () => go(C + '/new') })
