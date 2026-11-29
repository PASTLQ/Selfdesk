import type { TreeNode } from '../types'
import { uid } from './date'

/** ツリー → Markdown の箇条書き(各行「- 」、子は2スペース字下げ) */
export function treeToOutline(tree: TreeNode[]): string {
  const kids = (p: string | null) => tree.filter(n => n.parent === p).sort((a, b) => a.order - b.order)
  const out: string[] = []
  const walk = (p: string | null, d: number): void => kids(p).forEach(n => { out.push('  '.repeat(d) + '- ' + n.text); walk(n.id, d + 1) })
  // 根が複数あるときは、空行で区切る(outlineToForest で元に戻る)
  kids(null).forEach((r, i) => { if (i) out.push(''); out.push('- ' + r.text); walk(r.id, 1) })
  return out.join('\n')
}
/** インデント付きテキスト(-, *, ・, 番号つきも可) → ツリー。先頭行がルート。 */
export function outlineToTree(text: string): TreeNode[] {
  const lines = text.split('\n').map(l => l.replace(/\t/g, '  ')).filter(l => l.trim())
  if (!lines.length) return [{ id: uid(), text: '中心テーマ', parent: null, order: 0 }]
  const out: TreeNode[] = []; const stack: { indent: number; id: string }[] = []; const orders = new Map<string | null, number>()
  lines.forEach((raw, i) => {
    const indent = raw.match(/^ */)![0].length; const t = raw.trim().replace(/^(#{1,6}|[-*+・•]|\d+[.)])\s+/, '')
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop()
    const parent = i === 0 ? null : (stack.length ? stack[stack.length - 1].id : out[0].id)
    const id = uid(); const o = orders.get(parent) ?? 0; orders.set(parent, o + 1)
    out.push({ id, text: t, parent, order: o }); stack.push({ indent: i === 0 ? -1 : indent, id })
  })
  return out
}

/** Markdown の箇条書き・インデント付きテキスト → ツリー(複数可)。空行で区切るごとに別のツリー。各ツリーの先頭行がルート。 */
export function outlineToForest(text: string): TreeNode[] {
  const blocks: string[][] = [[]]
  text.split('\n').forEach(l => { if (l.trim()) blocks[blocks.length - 1].push(l); else if (blocks[blocks.length - 1].length) blocks.push([]) })
  const out: TreeNode[] = []
  blocks.filter(b => b.length).forEach((b, i) => { const sub = outlineToTree(b.join('\n')); sub[0] = { ...sub[0], order: i }; out.push(...sub) })
  return out.length ? out : outlineToTree('')
}
