/* Markdown の箇条書きを Notion / Obsidian のように編集する(テキストエリア用)。
   純粋関数: 本文と選択範囲を受け取り、置き換える範囲と文字列を返す(該当しなければ null)。 */

import type { KeyboardEvent } from 'react'

export type Edit = { from: number; to: number; text: string; caret: number }
const IND = '  '
const ITEM = /^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\]\s+)?/

const lineStart = (v: string, i: number) => v.lastIndexOf('\n', i - 1) + 1
const lineEnd = (v: string, i: number) => { const e = v.indexOf('\n', i); return e < 0 ? v.length : e }

/** Enter: 箇条書きの行なら次の行にも同じ記号を付ける。中身が空の項目なら、字下げを1段戻す(字下げが無ければ記号を消す) */
export function onEnter(v: string, s: number, e: number): Edit | null {
  const ls = lineStart(v, s), le = lineEnd(v, e); const line = v.slice(ls, lineEnd(v, s))
  const m = line.match(ITEM); if (!m || s - ls < m[0].length) return null
  const [, ind, mark, sp, box] = m
  if (!line.slice(m[0].length).trim() && s === e) {
    if (ind.length) { const ni = ind.slice(Math.min(IND.length, ind.length)); const text = ni + line.slice(ind.length); return { from: ls, to: le, text, caret: ls + text.length } }
    return { from: ls, to: le, text: '', caret: ls }
  }
  const nm = /^\d+/.test(mark) ? `${Number(mark.match(/^\d+/)![0]) + 1}${mark.slice(-1)}` : mark
  const text = '\n' + ind + nm + sp + (box ? '[ ] ' : '')
  return { from: s, to: e, text, caret: s + text.length }
}

/** Tab / Shift+Tab: 選択にかかる行を1段ずつ字下げ・字上げする。anyLine=false なら箇条書きの行だけが対象 */
export function onTab(v: string, s: number, e: number, back: boolean, anyLine = true): Edit | null {
  const ls = lineStart(v, s), le = lineEnd(v, e > s && v[e - 1] === '\n' ? e - 1 : e)
  const lines = v.slice(ls, le).split('\n')
  if (!anyLine && !lines.every(l => ITEM.test(l) || !l.trim())) return null
  let d0 = 0
  const out = lines.map((l, i) => {
    if (!back) { const d = l.trim() || lines.length === 1 ? IND.length : 0; if (i === 0) d0 = d; return ' '.repeat(d) + l }
    const r = Math.min(l.match(/^ */)![0].length, IND.length); if (i === 0) d0 = -r; return l.slice(r)
  })
  const text = out.join('\n'); if (text === v.slice(ls, le)) return back ? { from: ls, to: le, text, caret: s } : null
  return { from: ls, to: le, text, caret: Math.max(ls, s + d0) }
}

/** テキストエリアのキー操作に箇条書きの編集を足す。適用したら true(呼び出し側で preventDefault 済み) */
export function listKeyDown(e: KeyboardEvent<HTMLTextAreaElement>, opts: { anyLineTab?: boolean } = {}): boolean {
  if (e.nativeEvent.isComposing || e.keyCode === 229 || e.altKey || e.metaKey || e.ctrlKey) return false
  const ta = e.currentTarget; const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd
  const ed = e.key === 'Enter' && !e.shiftKey ? onEnter(v, s, en) : e.key === 'Tab' ? onTab(v, s, en, e.shiftKey, !!opts.anyLineTab) : null
  if (!ed) return false
  e.preventDefault(); apply(ta, ed); return true
}
/** 置き換えを、元に戻す(⌘Z)が効く形で反映する。React の onChange も発火する */
function apply(ta: HTMLTextAreaElement, ed: Edit) {
  ta.focus(); ta.setSelectionRange(ed.from, ed.to)
  let ok = false
  if (ed.from === ed.to && !ed.text) { ta.setSelectionRange(ed.caret, ed.caret); return }
  try { ok = ed.text ? document.execCommand('insertText', false, ed.text) : document.execCommand('delete') } catch { ok = false }
  if (!ok || ta.value.slice(ed.from, ed.from + ed.text.length) !== ed.text) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    const v = ta.value; setter.call(ta, v.slice(0, ed.from) + ed.text + v.slice(ed.to)); ta.dispatchEvent(new Event('input', { bubbles: true }))
  }
  ta.setSelectionRange(ed.caret, ed.caret)
}
