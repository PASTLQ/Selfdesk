/** AIタスクボード(コレクション agents)を MCP 経由で3エージェントが回せるか。実行: npx tsx tests/tools/agents.test.ts */
import assert from 'node:assert/strict'
import worker from '../../mcp/src/worker'
import { mockGithub } from '../mock-github'

const SECRET = 'y'.repeat(32)
const gh = await mockGithub({ version: 1, tasks: [], events: [], habits: [], notes: [], reviews: {}, projects: [], deleted: {} })
const env = { SELFDESK_GITHUB_TOKEN: 't', SELFDESK_REPO: 'o/r', SELFDESK_MCP_SECRET: SECRET, SELFDESK_API: gh.url }
let rid = 0
const call = async (name: string, args: unknown = {}) => {
  const r = await worker.fetch(new Request(`https://w.example/${SECRET}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name, arguments: args } }) }), env)
  assert.equal(r.status, 200); const res = ((await r.json()) as any).result; const txt = res.content[0].text
  return { err: !!res.isError, v: (() => { try { return JSON.parse(txt) } catch { return txt } })() }
}
const C = 'agents'
let n = 0; const t = async (name: string, fn: () => Promise<void>) => { await fn(); n++; console.log('ok', name) }
const mine = async (who: string) => ((await call('collection_list', { collection: C, query: who })).v.items as any[]).filter(i => i.assignee === who && ['未着手', '作業中', '差し戻し'].includes(i.status))
const append = async (id: string, who: string, line: string, data: Record<string, unknown> = {}) => {
  const cur = ((await call('collection_list', { collection: C })).v.items as any[]).find(i => i.id === id)
  return call('collection_update', { collection: C, id, data: { ...data, updatedBy: who, progress: (cur.progress ? cur.progress + '\n' : '') + `2026-12-19 10:00 [${who}] ${line}` } })
}

let taskA = '', taskB = ''
await t('スキーマに agents があり、説明文に運用ルールがある', async () => {
  const s = (await call('collection_schemas')).v.find((c: any) => c.id === C)
  assert.ok(s); assert.match(s.description, /Dot/); assert.ok(s.fields.find((f: any) => f.key === 'assignee').options.includes('Muse'))
})
await t('不正な担当・状態は拒否される', async () => {
  assert.ok((await call('collection_add', { collection: C, data: { title: 'x', assignee: 'GPT', status: '未着手' } })).err)
  assert.ok((await call('collection_add', { collection: C, data: { title: 'x', assignee: 'Dot', status: 'done' } })).err)
})
await t('Kai が依頼 → Dot が自分の担当として読める', async () => {
  taskA = (await call('collection_add', { collection: C, data: { title: '競合3社の料金表を調べる', assignee: 'Dot', status: '未着手', requester: 'Kai', instructions: '表で' } })).v.id
  assert.deepEqual((await mine('Dot')).map(i => i.id), [taskA]); assert.equal((await mine('Muse')).length, 0)
})
await t('Dot が着手し、Muse に下請けを依頼(dependsOn)', async () => {
  await append(taskA, 'Dot', '着手', { status: '作業中' })
  taskB = (await call('collection_add', { collection: C, data: { title: '料金表を要約する', assignee: 'Muse', status: '未着手', requester: 'Dot', updatedBy: 'Dot', dependsOn: { kind: C, id: taskA } } })).v.id
  assert.equal((await mine('Muse'))[0].requester, 'Dot')
})
await t('Muse と Dot の追記が両方残り、成果とレビューが回る', async () => {
  await append(taskB, 'Muse', '着手', { status: '作業中' })
  await append(taskA, 'Dot', '3社分を調査済み', { status: 'レビュー待ち', result: 'A社 1000円 / B社 1200円 / C社 900円' })
  await append(taskB, 'Muse', '要約を書いた', { status: 'レビュー待ち', result: 'C社が最安' })
  await append(taskB, 'Dot', '確認OK', { status: '完了' })
  const items = (await call('collection_list', { collection: C })).v.items as any[]
  const a = items.find(i => i.id === taskA), b = items.find(i => i.id === taskB)
  assert.equal(a.status, 'レビュー待ち'); assert.equal(a.progress.split('\n').length, 2)
  assert.equal(b.status, '完了'); assert.equal(b.updatedBy, 'Dot'); assert.deepEqual(b.progress.split('\n').map((l: string) => l.match(/\[(\w+)\]/)![1]), ['Muse', 'Muse', 'Dot'])
  assert.equal((await mine('Dot')).length, 0)
})
console.log(`\n${n} tests passed`); gh.close()
