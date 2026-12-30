/** 調べもの(コレクション research)を MCP 経由で足し、更新し、探せるか。実行: npx tsx tests/tools/research.test.ts */
import assert from 'node:assert/strict'
import worker from '../../mcp/src/worker'
import { mockGithub } from '../mock-github'

const SECRET = 'y'.repeat(32)
const pmItem = { id: 'p1', title: '方針', kind: '決定', status: '解決', u: 1 }, agItem = { id: 'a1', title: '依頼', assignee: 'Dot', status: '未着手', u: 1 }
const gh = await mockGithub({ version: 1, tasks: [], events: [], habits: [], notes: [], reviews: {}, projects: [], deleted: {}, ext: { pm: [pmItem], agents: [agItem] } })
const env = { SELFDESK_GITHUB_TOKEN: 't', SELFDESK_REPO: 'o/r', SELFDESK_MCP_SECRET: SECRET, SELFDESK_API: gh.url }
let rid = 0
const call = async (name: string, args: unknown = {}) => {
  const r = await worker.fetch(new Request(`https://w.example/${SECRET}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rid, method: 'tools/call', params: { name, arguments: args } }) }), env)
  assert.equal(r.status, 200); const res = ((await r.json()) as any).result; const txt = res.content[0].text
  return { err: !!res.isError, v: (() => { try { return JSON.parse(txt) } catch { return txt } })() }
}
const C = 'research'
let n = 0; const t = async (name: string, fn: () => Promise<void>) => { await fn(); n++; console.log('ok', name) }
const full = { name: 'テスト社', kind: '会社', target: ['A', 'B'], country: '日本', offering: '文具', products: 'ノート 1000円', model: '直販', scale: '10人(2025年)', insight: '限定品', tryout: '予約販売', rating: 'まだ見ていない', verified: '一部未確認', sources: '会社概要 https://example.com/about', researcher: 'Dot', researchedOn: '2026-12-30', related: { kind: 'agents', id: 'a1' }, tags: ['文具'] }
let id = ''

await t('collection_schemas に research が出る', async () => {
  const s = (await call('collection_schemas')).v.find((c: any) => c.id === C)
  assert.equal(s.label, '調べもの'); assert.deepEqual(s.fields.filter((f: any) => f.required).map((f: any) => f.key), ['name', 'kind'])
})
await t('必須もれと、選択肢に無い値は拒否される', async () => {
  assert.ok((await call('collection_add', { collection: C, data: { name: 'x' } })).err)
  assert.ok((await call('collection_add', { collection: C, data: { name: 'x', kind: '会社', rating: '最高' } })).err)
})
await t('全項目を足すと、そのまま読める', async () => {
  id = (await call('collection_add', { collection: C, data: full })).v.id
  const { id: _i, u: _u, ...got } = (await call('collection_list', { collection: C, query: 'テスト社' })).v.items[0]
  assert.deepEqual(got, full)
})
await t('更新は渡した項目だけ変わる', async () => {
  await call('collection_update', { collection: C, id, data: { verified: '出典で確認済み' } })
  const it = (await call('collection_list', { collection: C })).v.items[0]
  assert.equal(it.verified, '出典で確認済み'); assert.equal(it.insight, full.insight)
})
await t('pm と agents は変わらない', async () => {
  assert.deepEqual((await call('collection_list', { collection: 'pm' })).v.items, [pmItem])
  assert.deepEqual((await call('collection_list', { collection: 'agents' })).v.items, [agItem])
})
console.log(`\n${n} tests passed`); gh.close()
